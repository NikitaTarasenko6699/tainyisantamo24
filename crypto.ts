import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { EncryptedBackupEnvelope } from '../src/types';

const ADMIN_FALLBACK_SALT = 'santa-club-admin-salt-2026';
const ADMIN_FALLBACK_SCRYPT_HEX =
  'b0e22ab1b9b6306b815dc5229641cc924fa26146574a356b0c764a0b09b2e9f7f833a27142540016303df0766e33f1a2bc934bfa7281f9ec57a70f1843ee9c8a';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const VAULT_KEY_PATH = path.join(DATA_DIR, '.vault.key');

let cachedVaultKey: Buffer | null = null;

function getVaultKey(): Buffer {
  if (cachedVaultKey) return cachedVaultKey;
  if (process.env.BACKUP_KEY && process.env.BACKUP_KEY.trim().length >= 8) {
    cachedVaultKey = crypto
      .createHash('sha256')
      .update(process.env.BACKUP_KEY.trim())
      .digest();
    return cachedVaultKey;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(VAULT_KEY_PATH)) {
    const raw = fs.readFileSync(VAULT_KEY_PATH, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(raw)) {
      cachedVaultKey = Buffer.from(raw, 'hex');
      return cachedVaultKey;
    }
  }

  const generated = crypto.randomBytes(32);
  fs.writeFileSync(VAULT_KEY_PATH, generated.toString('hex'), {
    mode: 0o600,
  });
  cachedVaultKey = generated;
  return cachedVaultKey;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const derived = crypto.scryptSync(passcode, ADMIN_FALLBACK_SALT, 64);
  const expected = Buffer.from(ADMIN_FALLBACK_SCRYPT_HEX, 'hex');
  return crypto.timingSafeEqual(derived, expected);
}

export function encryptVaultText(plaintext: string): string {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('base64')}`;
}

export function decryptVaultText(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Некорректный формат зашифрованных данных.');
  }
  const [ivHex, tagHex, cipherB64] = parts;
  const key = getVaultKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function deriveBackupKey(saltHex: string, customPassphrase?: string): Buffer {
  const secretInput =
    customPassphrase && customPassphrase.trim().length > 0
      ? customPassphrase.trim()
      : process.env.BACKUP_KEY?.trim() || 'secret-santa-club-portable-backup-v1';
  return crypto.scryptSync(secretInput, Buffer.from(saltHex, 'hex'), 32);
}

export function encryptBackupEnvelope(
  data: unknown,
  customPassphrase?: string,
): EncryptedBackupEnvelope {
  const salt = crypto.randomBytes(16).toString('hex');
  const iv = crypto.randomBytes(12);
  const key = deriveBackupKey(salt, customPassphrase);
  const serialized = JSON.stringify(data);
  const checksum = crypto.createHash('sha256').update(serialized).digest('hex');

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(serialized, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    format: 'secret-santa-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    customPassphraseProtected: Boolean(
      customPassphrase && customPassphrase.trim().length > 0,
    ),
    salt,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('base64'),
    checksum,
  };
}

export function decryptBackupEnvelope<T = unknown>(
  envelope: EncryptedBackupEnvelope,
  customPassphrase?: string,
): T {
  if (
    !envelope ||
    envelope.format !== 'secret-santa-backup' ||
    envelope.version !== 1 ||
    !envelope.salt ||
    !envelope.iv ||
    !envelope.authTag ||
    !envelope.ciphertext
  ) {
    throw new Error('Файл не является корректным бэкапом Тайного Санты.');
  }

  if (
    envelope.customPassphraseProtected &&
    (!customPassphrase || customPassphrase.trim().length === 0)
  ) {
    throw new Error('Этот бэкап защищён паролем. Введите кодовую фразу.');
  }

  const key = deriveBackupKey(envelope.salt, customPassphrase);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.iv, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'hex'));

  let serialized: string;
  try {
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
      decipher.final(),
    ]);
    serialized = decrypted.toString('utf8');
  } catch {
    throw new Error('Не удалось расшифровать бэкап. Проверьте пароль или целостность файла.');
  }

  const checksum = crypto.createHash('sha256').update(serialized).digest('hex');
  if (checksum !== envelope.checksum) {
    throw new Error('Контрольная сумма бэкапа не совпадает.');
  }

  return JSON.parse(serialized) as T;
}
