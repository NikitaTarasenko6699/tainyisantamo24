import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptBackupEnvelope,
  decryptVaultText,
  encryptBackupEnvelope,
  encryptVaultText,
  hashPassword,
  verifyAdminPasscode,
  verifyPassword,
} from './crypto';

test('password hashing verifies matching password and rejects wrong password', () => {
  const hash = hashPassword('winter-secret-99');
  assert.equal(verifyPassword('winter-secret-99', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
});

test('admin passcode verification accepts 0611 fallback and rejects wrong passcode', () => {
  assert.equal(verifyAdminPasscode('0611'), true);
  assert.equal(verifyAdminPasscode('0000'), false);
});

test('vault encryption round-trips user credentials cleanly', () => {
  const encrypted = encryptVaultText('MyClubPass2026!');
  assert.notEqual(encrypted, 'MyClubPass2026!');
  assert.equal(decryptVaultText(encrypted), 'MyClubPass2026!');
});

test('backup envelope round-trips with default key and with custom passphrase, and rejects tampering', () => {
  const sample = {
    users: [{ id: '1', login: 'anna' }],
    pairings: { '1': '2' },
  };

  const portable = encryptBackupEnvelope(sample);
  assert.deepEqual(decryptBackupEnvelope(portable), sample);

  const locked = encryptBackupEnvelope(sample, 'sleigh-bells');
  assert.equal(locked.customPassphraseProtected, true);
  assert.throws(() => decryptBackupEnvelope(locked));
  assert.throws(() => decryptBackupEnvelope(locked, 'wrong-phrase'));
  assert.deepEqual(decryptBackupEnvelope(locked, 'sleigh-bells'), sample);

  const tampered = { ...portable, checksum: 'deadbeef' };
  assert.throws(() => decryptBackupEnvelope(tampered));
});
