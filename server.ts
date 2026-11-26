import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  decryptVaultText,
  encryptVaultText,
  hashPassword,
  verifyAdminPasscode,
  verifyPassword,
} from './server/crypto';
import { store, type StoredWishlistPost } from './server/store';
import type {
  AdminPairingRow,
  AdminParticipantRow,
  ChatMessage,
  EncryptedBackupEnvelope,
  GamePublicState,
  GiftVibe,
  ParticipantDirectoryItem,
  PollItem,
  Questionnaire,
} from './src/types';
import { buildParticipantActivity } from './src/utils/participantActivity';
import { generateSecretSantaPairings } from './src/utils/santaDraw';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const SESSION_KEY_PATH = path.join(DATA_DIR, '.session.key');

function getSessionSecret(): Buffer {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest();
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SESSION_KEY_PATH)) {
    const raw = fs.readFileSync(SESSION_KEY_PATH, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(SESSION_KEY_PATH, key.toString('hex'), { mode: 0o600 });
  return key;
}

const SESSION_SECRET = getSessionSecret();

interface TokenPayload {
  sub: string;
  role: 'user' | 'admin';
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string, expectedRole: 'user' | 'admin'): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (decoded.role !== expectedRole) return null;
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function appendAuthCookie(res: Response, name: string, value: string, maxAgeSeconds: number): void {
  const cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`;
  const prev = res.getHeader('Set-Cookie');
  if (!prev) {
    res.setHeader('Set-Cookie', cookie);
  } else if (Array.isArray(prev)) {
    res.setHeader('Set-Cookie', [...prev, cookie]);
  } else {
    res.setHeader('Set-Cookie', [String(prev), cookie]);
  }
}

function clearAuthCookie(res: Response, name: string): void {
  appendAuthCookie(res, name, '', 0);
}

function extractUserToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.santa_user_token || null;
}

function extractAdminToken(req: Request): string | null {
  const headerToken = req.headers['x-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.santa_admin_token || null;
}

function verifyMutationOrigin(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer ') || req.headers['x-admin-token']);
  const hasRequestedWith = req.headers['x-requested-with'] === 'XMLHttpRequest';
  if (hasBearer || hasRequestedWith) {
    return next();
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return next();
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Запрос отклонён проверкой безопасности источника.' });
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeImageUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.slice(0, 3_000_000);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed.slice(0, 2000);
    }
  } catch {
    // invalid URL
  }
  return '';
}

function sanitizeArticleOrUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, 500);
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  return trimmed;
}

function sanitizeQuestionnaire(input: unknown): Questionnaire {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const validVibes: GiftVibe[] = ['cozy', 'practical', 'funny', 'surprise'];
  const vibe = validVibes.includes(raw.giftVibe as GiftVibe)
    ? (raw.giftVibe as GiftVibe)
    : 'cozy';

  return {
    hobbies: cleanText(raw.hobbies, 600),
    favoriteColor: cleanText(raw.favoriteColor, 120),
    musicGenre: cleanText(raw.musicGenre, 180),
    dreamGift: cleanText(raw.dreamGift, 600),
    dislikes: cleanText(raw.dislikes, 400),
    newYearSalad: cleanText(raw.newYearSalad, 200),
    mondaySavior: cleanText(raw.mondaySavior, 200),
    giftVibe: vibe,
    spiritAnimal: cleanText(raw.spiritAnimal, 250),
  };
}

function buildGamePublicState(userId: string | null): GamePublicState {
  const data = store.get();
  const recipientId = userId && data.game.started ? data.game.pairings[userId] : undefined;
  const recipientStored = recipientId
    ? data.users.find((u) => u.id === recipientId) || null
    : null;
  return {
    started: data.game.started,
    startedAt: data.game.startedAt,
    participantCount: data.users.length,
    hasOpenedEnvelope: Boolean(userId && data.game.openedBy.includes(userId)),
    recipient: recipientStored ? store.toPublicUser(recipientStored) : null,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', verifyMutationOrigin);

  // Resolve current auth context helper
  function getCurrentUser(req: Request) {
    const token = extractUserToken(req);
    if (!token) return null;
    const decoded = verifyToken(token, 'user');
    if (!decoded) return null;
    return store.get().users.find((u) => u.id === decoded.sub) || null;
  }

  function isCurrentAdmin(req: Request): boolean {
    const token = extractAdminToken(req);
    if (!token) return false;
    return Boolean(verifyToken(token, 'admin'));
  }

  function requireUser(req: Request, res: Response) {
    const user = getCurrentUser(req);
    if (!user) {
      res.status(401).json({ error: 'Пожалуйста, войдите в свой профиль участника.' });
      return null;
    }
    return user;
  }

  function requireAdmin(req: Request, res: Response): boolean {
    if (!isCurrentAdmin(req)) {
      res.status(403).json({ error: 'Требуется вход в панель администратора.' });
      return false;
    }
    return true;
  }

  // ---- AUTH ROUTES ----
  app.get('/api/auth/me', (req, res) => {
    const user = getCurrentUser(req);
    const isAdmin = isCurrentAdmin(req);
    res.json({
      user: user ? store.toPublicUser(user) : null,
      isAdmin,
      game: buildGamePublicState(user?.id || null),
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const loginRaw = cleanText(req.body?.login, 40).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = cleanText(req.body?.displayName, 60);
    const avatarEmoji = cleanText(req.body?.avatarEmoji, 8) || '🎁';
    const avatarColor = /^#[0-9a-fA-F]{6}$/.test(req.body?.avatarColor)
      ? req.body.avatarColor
      : '#9F1239';

    if (!/^[a-z0-9_.-]{3,32}$/i.test(loginRaw)) {
      return res.status(400).json({
        error: 'Логин должен быть от 3 до 32 символов (латиница, цифры, ., _, -).',
      });
    }
    if (password.length < 4 || password.length > 64) {
      return res.status(400).json({
        error: 'Пароль должен содержать от 4 до 64 символов.',
      });
    }
    if (displayName.length < 2) {
      return res.status(400).json({
        error: 'Укажите ваше имя или никнейм (минимум 2 символа).',
      });
    }

    const questionnaire = sanitizeQuestionnaire(req.body?.questionnaire);
    if (!questionnaire.hobbies || !questionnaire.dreamGift) {
      return res.status(400).json({
        error: 'Заполните хотя бы хобби и пожелания к подарку, чтобы Санте было проще!',
      });
    }

    const data = store.get();
    if (data.users.some((u) => u.login.toLowerCase() === loginRaw)) {
      return res.status(409).json({
        error: 'Участник с таким логином уже зарегистрирован.',
      });
    }

    const now = new Date().toISOString();
    const newUser = {
      id: `user-${crypto.randomUUID()}`,
      login: loginRaw,
      displayName,
      avatarEmoji,
      avatarColor,
      questionnaire,
      passwordHash: hashPassword(password),
      passwordVault: encryptVaultText(password),
      createdAt: now,
      updatedAt: now,
    };

    store.save((draft) => {
      draft.users.push(newUser);
    });

    const token = signToken({
      sub: newUser.id,
      role: 'user',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
    });
    appendAuthCookie(res, 'santa_user_token', token, 60 * 60 * 24 * 30);

    res.status(201).json({
      user: store.toPublicUser(newUser),
      token,
      game: buildGamePublicState(newUser.id),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const login = cleanText(req.body?.login, 40).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!login || !password) {
      return res.status(400).json({ error: 'Введите логин и пароль.' });
    }

    const user = store.get().users.find((u) => u.login.toLowerCase() === login);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Неверный логин или пароль.' });
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
    });
    appendAuthCookie(res, 'santa_user_token', token, 60 * 60 * 24 * 30);

    res.json({
      user: store.toPublicUser(user),
      token,
      game: buildGamePublicState(user.id),
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearAuthCookie(res, 'santa_user_token');
    res.json({ ok: true });
  });

  // ---- PROFILE ----
  app.put('/api/profile', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;

    const displayName = cleanText(req.body?.displayName, 60);
    const avatarEmoji = cleanText(req.body?.avatarEmoji, 8) || current.avatarEmoji;
    const avatarColor = /^#[0-9a-fA-F]{6}$/.test(req.body?.avatarColor)
      ? req.body.avatarColor
      : current.avatarColor;
    const questionnaire = sanitizeQuestionnaire(req.body?.questionnaire);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (displayName.length < 2) {
      return res.status(400).json({ error: 'Имя должно содержать минимум 2 символа.' });
    }
    if (newPassword && (newPassword.length < 4 || newPassword.length > 64)) {
      return res.status(400).json({ error: 'Новый пароль должен быть от 4 до 64 символов.' });
    }

    let updatedPublic = store.toPublicUser(current);
    store.save((draft) => {
      const target = draft.users.find((u) => u.id === current.id);
      if (!target) return;
      target.displayName = displayName;
      target.avatarEmoji = avatarEmoji;
      target.avatarColor = avatarColor;
      target.questionnaire = questionnaire;
      target.updatedAt = new Date().toISOString();
      if (newPassword) {
        target.passwordHash = hashPassword(newPassword);
        target.passwordVault = encryptVaultText(newPassword);
      }

      // Sync author display metadata on wishlist posts/votes/comments
      for (const post of draft.wishlist) {
        if (post.authorId === target.id) {
          post.authorName = displayName;
          post.authorEmoji = avatarEmoji;
        }
        for (const v of post.likes) {
          if (v.userId === target.id) {
            v.displayName = displayName;
            v.avatarEmoji = avatarEmoji;
          }
        }
        for (const v of post.dislikes) {
          if (v.userId === target.id) {
            v.displayName = displayName;
            v.avatarEmoji = avatarEmoji;
          }
        }
        for (const c of post.comments) {
          if (c.authorId === target.id) {
            c.authorName = displayName;
            c.authorEmoji = avatarEmoji;
          }
        }
      }

      for (const poll of draft.polls) {
        for (const opt of poll.options) {
          for (const v of opt.voters) {
            if (v.userId === target.id) {
              v.displayName = displayName;
              v.avatarEmoji = avatarEmoji;
            }
          }
        }
      }

      updatedPublic = store.toPublicUser(target);
    });

    res.json({ user: updatedPublic });
  });

  // ---- GAME & ENVELOPE ----
  app.get('/api/game', (req, res) => {
    const user = getCurrentUser(req);
    res.json(buildGamePublicState(user?.id || null));
  });

  app.post('/api/game/open-envelope', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;
    const data = store.get();
    if (!data.game.started) {
      return res.status(400).json({ error: 'Жеребьёвка ещё не проведена администратором.' });
    }

    store.save((draft) => {
      if (!draft.game.openedBy.includes(current.id)) {
        draft.game.openedBy.push(current.id);
      }
    });

    res.json(buildGamePublicState(current.id));
  });

  // ---- WISHLIST ----
  app.get('/api/wishlist', (req, res) => {
    const user = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!user && !admin) {
      return res.status(401).json({ error: 'Войдите, чтобы просматривать вишлист клуба.' });
    }
    const posts = [...store.get().wishlist].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    res.json({ posts });
  });

  app.post('/api/wishlist', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;

    const title = cleanText(req.body?.title, 120);
    const description = cleanText(req.body?.description, 1500);
    const articleOrUrl = sanitizeArticleOrUrl(req.body?.articleOrUrl);
    const imageUrl = sanitizeImageUrl(req.body?.imageUrl);
    const targetNote = cleanText(req.body?.targetNote, 120);

    const rawPrice = req.body?.price;
    let price: number | null = null;
    if (rawPrice !== undefined && rawPrice !== null && rawPrice !== '') {
      const parsed = Number(rawPrice);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10_000_000) {
        return res.status(400).json({ error: 'Укажите корректную цену.' });
      }
      price = Math.round(parsed);
    }

    if (title.length < 2) {
      return res.status(400).json({ error: 'Укажите название идеи подарка.' });
    }

    const now = new Date().toISOString();
    const post: StoredWishlistPost = {
      id: `post-${crypto.randomUUID()}`,
      authorId: current.id,
      authorName: current.displayName,
      authorEmoji: current.avatarEmoji,
      title,
      description,
      price,
      articleOrUrl,
      imageUrl,
      targetNote,
      likes: [],
      dislikes: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    };

    store.save((draft) => {
      draft.wishlist.unshift(post);
    });

    res.status(201).json({ post });
  });

  app.put('/api/wishlist/:id', (req, res) => {
    const current = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!current && !admin) {
      return res.status(401).json({ error: 'Требуется авторизация.' });
    }

    const postId = req.params.id;
    const existing = store.get().wishlist.find((p) => p.id === postId);
    if (!existing) {
      return res.status(404).json({ error: 'Пост не найден.' });
    }
    if (!admin && existing.authorId !== current?.id) {
      return res.status(403).json({ error: 'Редактировать можно только свои посты (или из админки).' });
    }

    const title = cleanText(req.body?.title, 120);
    const description = cleanText(req.body?.description, 1500);
    const articleOrUrl = sanitizeArticleOrUrl(req.body?.articleOrUrl);
    const imageUrl =
      req.body?.imageUrl !== undefined
        ? sanitizeImageUrl(req.body?.imageUrl)
        : existing.imageUrl;
    const targetNote = cleanText(req.body?.targetNote, 120);

    const rawPrice = req.body?.price;
    let price: number | null = null;
    if (rawPrice !== undefined && rawPrice !== null && rawPrice !== '') {
      const parsed = Number(rawPrice);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10_000_000) {
        return res.status(400).json({ error: 'Укажите корректную цену.' });
      }
      price = Math.round(parsed);
    }

    if (title.length < 2) {
      return res.status(400).json({ error: 'Укажите название подарка.' });
    }

    let updated: StoredWishlistPost | null = null;
    store.save((draft) => {
      const target = draft.wishlist.find((p) => p.id === postId);
      if (!target) return;
      target.title = title;
      target.description = description;
      target.price = price;
      target.articleOrUrl = articleOrUrl;
      target.imageUrl = imageUrl;
      target.targetNote = targetNote;
      target.updatedAt = new Date().toISOString();
      updated = target;
    });

    res.json({ post: updated });
  });

  app.delete('/api/wishlist/:id', (req, res) => {
    const current = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!current && !admin) {
      return res.status(401).json({ error: 'Требуется авторизация.' });
    }

    const postId = req.params.id;
    const existing = store.get().wishlist.find((p) => p.id === postId);
    if (!existing) {
      return res.status(404).json({ error: 'Пост не найден.' });
    }
    if (!admin && existing.authorId !== current?.id) {
      return res.status(403).json({ error: 'Удалять можно только свои посты (или из админки).' });
    }

    store.save((draft) => {
      draft.wishlist = draft.wishlist.filter((p) => p.id !== postId);
    });

    res.json({ ok: true });
  });

  app.post('/api/wishlist/:id/vote', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;
    const voteType = req.body?.type;
    if (voteType !== 'like' && voteType !== 'dislike') {
      return res.status(400).json({ error: 'Некорректный тип оценки.' });
    }

    const postId = req.params.id;
    let updated: StoredWishlistPost | null = null;

    store.save((draft) => {
      const post = draft.wishlist.find((p) => p.id === postId);
      if (!post) return;

      const hadLike = post.likes.some((v) => v.userId === current.id);
      const hadDislike = post.dislikes.some((v) => v.userId === current.id);

      post.likes = post.likes.filter((v) => v.userId !== current.id);
      post.dislikes = post.dislikes.filter((v) => v.userId !== current.id);

      const voter = {
        userId: current.id,
        displayName: current.displayName,
        avatarEmoji: current.avatarEmoji,
        votedAt: new Date().toISOString(),
      };

      if (voteType === 'like' && !hadLike) {
        post.likes.push(voter);
      } else if (voteType === 'dislike' && !hadDislike) {
        post.dislikes.push(voter);
      }
      updated = post;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Пост не найден.' });
    }
    res.json({ post: updated });
  });

  app.post('/api/wishlist/:id/comments', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;
    const text = cleanText(req.body?.text, 600);
    if (!text) {
      return res.status(400).json({ error: 'Комментарий не может быть пустым.' });
    }

    const postId = req.params.id;
    let updated: StoredWishlistPost | null = null;

    store.save((draft) => {
      const post = draft.wishlist.find((p) => p.id === postId);
      if (!post) return;
      post.comments.push({
        id: `comment-${crypto.randomUUID()}`,
        postId,
        authorId: current.id,
        authorName: current.displayName,
        authorEmoji: current.avatarEmoji,
        text,
        createdAt: new Date().toISOString(),
      });
      updated = post;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Пост не найден.' });
    }
    res.status(201).json({ post: updated });
  });

  app.delete('/api/wishlist/:id/comments/:commentId', (req, res) => {
    const current = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!current && !admin) {
      return res.status(401).json({ error: 'Требуется авторизация.' });
    }

    const { id: postId, commentId } = req.params;
    const post = store.get().wishlist.find((p) => p.id === postId);
    if (!post) return res.status(404).json({ error: 'Пост не найден.' });
    const comment = post.comments.find((c) => c.id === commentId);
    if (!comment) return res.status(404).json({ error: 'Комментарий не найден.' });
    if (!admin && comment.authorId !== current?.id) {
      return res.status(403).json({ error: 'Недостаточно прав.' });
    }

    let updated: StoredWishlistPost | null = null;
    store.save((draft) => {
      const target = draft.wishlist.find((p) => p.id === postId);
      if (!target) return;
      target.comments = target.comments.filter((c) => c.id !== commentId);
      updated = target;
    });

    res.json({ post: updated });
  });

  // ---- POLLS ----
  app.get('/api/polls', (req, res) => {
    const user = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!user && !admin) {
      return res.status(401).json({ error: 'Войдите, чтобы участвовать в опросах.' });
    }
    const polls = [...store.get().polls].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    res.json({ polls });
  });

  app.post('/api/polls', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const question = cleanText(req.body?.question, 240);
    const allowMultiple = Boolean(req.body?.allowMultiple);
    const rawOptions = Array.isArray(req.body?.options) ? req.body.options : [];
    const optionsText = rawOptions
      .map((o: unknown) => cleanText(o, 120))
      .filter((t: string) => t.length > 0)
      .slice(0, 10);

    if (question.length < 3) {
      return res.status(400).json({ error: 'Введите текст вопроса (минимум 3 символа).' });
    }
    if (optionsText.length < 2) {
      return res.status(400).json({ error: 'Добавьте минимум 2 варианта ответа.' });
    }

    const poll: PollItem = {
      id: `poll-${crypto.randomUUID()}`,
      question,
      allowMultiple,
      options: optionsText.map((text: string) => ({
        id: `opt-${crypto.randomUUID()}`,
        text,
        voters: [],
      })),
      createdAt: new Date().toISOString(),
    };

    store.save((draft) => {
      draft.polls.unshift(poll);
    });
    res.status(201).json({ poll });
  });

  app.post('/api/polls/:id/vote', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;
    const pollId = req.params.id;
    const optionId = cleanText(req.body?.optionId, 80);
    if (!optionId) {
      return res.status(400).json({ error: 'Выберите вариант ответа.' });
    }

    let updated: PollItem | null = null;
    let notFoundOption = false;

    store.save((draft) => {
      const poll = draft.polls.find((p) => p.id === pollId);
      if (!poll) return;
      const targetOpt = poll.options.find((o) => o.id === optionId);
      if (!targetOpt) {
        notFoundOption = true;
        return;
      }

      const alreadyPicked = targetOpt.voters.some((v) => v.userId === current.id);
      const votedAt = new Date().toISOString();
      if (!poll.allowMultiple) {
        for (const opt of poll.options) {
          opt.voters = opt.voters.filter((v) => v.userId !== current.id);
        }
        if (!alreadyPicked) {
          targetOpt.voters.push({
            userId: current.id,
            displayName: current.displayName,
            avatarEmoji: current.avatarEmoji,
            votedAt,
          } as typeof targetOpt.voters[number]);
        }
      } else {
        if (alreadyPicked) {
          targetOpt.voters = targetOpt.voters.filter((v) => v.userId !== current.id);
        } else {
          targetOpt.voters.push({
            userId: current.id,
            displayName: current.displayName,
            avatarEmoji: current.avatarEmoji,
            votedAt,
          } as typeof targetOpt.voters[number]);
        }
      }
      updated = poll;
    });

    if (notFoundOption) {
      return res.status(404).json({ error: 'Вариант ответа не найден.' });
    }
    if (!updated) {
      return res.status(404).json({ error: 'Опрос не найден.' });
    }
    res.json({ poll: updated });
  });

  app.delete('/api/polls/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const pollId = req.params.id;
    const exists = store.get().polls.some((p) => p.id === pollId);
    if (!exists) {
      return res.status(404).json({ error: 'Опрос не найден.' });
    }
    store.save((draft) => {
      draft.polls = draft.polls.filter((p) => p.id !== pollId);
    });
    res.json({ ok: true });
  });

  // ---- NOTIFICATIONS SUMMARY ----
  app.get('/api/notifications/summary', (req, res) => {
    const user = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!user && !admin) {
      return res.status(401).json({ error: 'Требуется авторизация.' });
    }

    const data = store.get();
    const polls = [...data.polls]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((p) => ({
        id: p.id,
        createdAt: p.createdAt,
        hasVoted: user
          ? p.options.some((opt) => opt.voters.some((v) => v.userId === user.id))
          : true,
      }));

    const incomingChatMessages: Array<{
      id: string;
      channel: 'to_recipient' | 'to_santa';
      createdAt: string;
    }> = [];

    if (user && data.game.started) {
      const recipientId = data.game.pairings[user.id];
      for (const msg of data.chats) {
        if (
          recipientId &&
          msg.giverId === user.id &&
          msg.receiverId === recipientId &&
          msg.senderRole === 'recipient'
        ) {
          incomingChatMessages.push({
            id: msg.id,
            channel: 'to_recipient',
            createdAt: msg.createdAt,
          });
        } else if (msg.receiverId === user.id && msg.senderRole === 'santa') {
          incomingChatMessages.push({
            id: msg.id,
            channel: 'to_santa',
            createdAt: msg.createdAt,
          });
        }
      }
    }

    res.json({ polls, incomingChatMessages });
  });

  // ---- PARTICIPANTS DIRECTORY & ACTIVITY ----
  app.get('/api/participants', (req, res) => {
    const user = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!user && !admin) {
      return res.status(401).json({ error: 'Войдите, чтобы просматривать профили участников.' });
    }

    const data = store.get();
    const participants: ParticipantDirectoryItem[] = data.users.map((u) => {
      const pub = store.toPublicUser(u);
      const { stats } = buildParticipantActivity(u.id, data.wishlist, data.polls);
      return {
        user: {
          ...pub,
          login: admin || user?.id === u.id ? pub.login : '',
        },
        stats,
      };
    });

    res.json({ participants });
  });

  app.get('/api/participants/:id', (req, res) => {
    const user = getCurrentUser(req);
    const admin = isCurrentAdmin(req);
    if (!user && !admin) {
      return res.status(401).json({ error: 'Войдите, чтобы просматривать профиль участника.' });
    }

    const data = store.get();
    const target = data.users.find((u) => u.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Участник не найден.' });
    }

    const pub = store.toPublicUser(target);
    const { activity, authoredPosts, stats } = buildParticipantActivity(
      target.id,
      data.wishlist,
      data.polls,
    );

    res.json({
      user: {
        ...pub,
        login: admin || user?.id === target.id ? pub.login : '',
      },
      stats,
      activity,
      posts: authoredPosts,
    });
  });

  // ---- ANONYMOUS CHAT ----
  app.get('/api/chat', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;

    const data = store.get();
    if (!data.game.started) {
      return res.json({
        started: false,
        recipient: null,
        asSantaMessages: [],
        asRecipientMessages: [],
      });
    }

    const recipientId = data.game.pairings[current.id];
    const recipientStored = recipientId
      ? data.users.find((u) => u.id === recipientId) || null
      : null;

    // Messages where current user is the Santa (giver) -> recipient
    const asSantaMessages = data.chats
      .filter((m) => m.giverId === current.id && m.receiverId === recipientId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    // Messages where current user is the Recipient (receiving from their secret Santa)
    // Note: We strip giverId before returning so the recipient CANNOT inspect who their Santa is!
    const asRecipientMessages = data.chats
      .filter((m) => m.receiverId === current.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((m) => ({
        id: m.id,
        senderRole: m.senderRole,
        text: m.text,
        createdAt: m.createdAt,
      }));

    res.json({
      started: true,
      recipient: recipientStored
        ? {
            id: recipientStored.id,
            displayName: recipientStored.displayName,
            avatarEmoji: recipientStored.avatarEmoji,
          }
        : null,
      asSantaMessages: asSantaMessages.map((m) => ({
        id: m.id,
        senderRole: m.senderRole,
        text: m.text,
        createdAt: m.createdAt,
      })),
      asRecipientMessages,
    });
  });

  app.post('/api/chat', (req, res) => {
    const current = requireUser(req, res);
    if (!current) return;

    const data = store.get();
    if (!data.game.started) {
      return res.status(400).json({ error: 'Анонимный чат откроется сразу после старта игры.' });
    }

    const channel = req.body?.channel;
    const text = cleanText(req.body?.text, 1000);
    if (!text) {
      return res.status(400).json({ error: 'Введите текст сообщения.' });
    }
    if (channel !== 'to_recipient' && channel !== 'to_santa') {
      return res.status(400).json({ error: 'Некорректный канал чата.' });
    }

    let giverId: string | undefined;
    let receiverId: string | undefined;
    let senderRole: 'santa' | 'recipient';

    if (channel === 'to_recipient') {
      giverId = current.id;
      receiverId = data.game.pairings[current.id];
      senderRole = 'santa';
    } else {
      // Find who is gifting to current user
      const entry = Object.entries(data.game.pairings).find(([, rId]) => rId === current.id);
      giverId = entry?.[0];
      receiverId = current.id;
      senderRole = 'recipient';
    }

    if (!giverId || !receiverId) {
      return res.status(400).json({ error: 'Пара для чата не найдена.' });
    }

    const message: ChatMessage = {
      id: `msg-${crypto.randomUUID()}`,
      giverId,
      receiverId,
      senderRole,
      text,
      createdAt: new Date().toISOString(),
    };

    store.save((draft) => {
      draft.chats.push(message);
    });

    res.status(201).json({
      message: {
        id: message.id,
        senderRole: message.senderRole,
        text: message.text,
        createdAt: message.createdAt,
      },
    });
  });

  // ---- ADMIN ROUTES ----
  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!verifyAdminPasscode(passcode)) {
      return res.status(401).json({ error: 'Неверный пароль администратора.' });
    }

    const adminToken = signToken({
      sub: 'admin',
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    appendAuthCookie(res, 'santa_admin_token', adminToken, 60 * 60 * 12);
    res.json({ isAdmin: true, adminToken });
  });

  app.post('/api/admin/logout', (_req, res) => {
    clearAuthCookie(res, 'santa_admin_token');
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const data = store.get();
    const participants: AdminParticipantRow[] = data.users.map((u) => ({
      ...store.toPublicUser(u),
      hasOpenedEnvelope: data.game.openedBy.includes(u.id),
    }));

    // Deliberately NEVER return pairings here! Pairings require explicit confirmation endpoint.
    res.json({
      participants,
      gameStarted: data.game.started,
      startedAt: data.game.startedAt,
      wishlistCount: data.wishlist.length,
      pollsCount: data.polls.length,
      chatCount: data.chats.length,
    });
  });

  app.post('/api/admin/users/:id/reveal-credentials', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const user = store.get().users.find((u) => u.id === req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'Участник не найден.' });
    }
    let password = '';
    try {
      password = store.revealUserPassword(user);
    } catch {
      password = '(недоступен)';
    }
    res.json({
      id: user.id,
      displayName: user.displayName,
      login: user.login,
      password,
    });
  });

  app.delete('/api/admin/users/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const targetId = req.params.id;
    const data = store.get();
    if (!data.users.some((u) => u.id === targetId)) {
      return res.status(404).json({ error: 'Участник не найден.' });
    }
    if (data.game.started) {
      return res.status(400).json({
        error: 'Сначала сбросьте текущую жеребьёвку, чтобы удалить участника.',
      });
    }

    store.save((draft) => {
      draft.users = draft.users.filter((u) => u.id !== targetId);
      draft.wishlist = draft.wishlist.filter((p) => p.authorId !== targetId);
      for (const poll of draft.polls) {
        for (const opt of poll.options) {
          opt.voters = opt.voters.filter((v) => v.userId !== targetId);
        }
      }
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/start-game', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const data = store.get();
    if (data.users.length < 3) {
      return res.status(400).json({
        error: 'Для старта без взаимных пар нужно минимум 3 зарегистрированных участника.',
      });
    }

    const ids = data.users.map((u) => u.id);
    const pairings = generateSecretSantaPairings(ids);
    const startedAt = new Date().toISOString();

    store.save((draft) => {
      draft.game = {
        started: true,
        startedAt,
        pairings,
        openedBy: [],
      };
      draft.chats = [];
    });

    res.json({
      started: true,
      startedAt,
      participantCount: ids.length,
    });
  });

  app.post('/api/admin/reset-game', (req, res) => {
    if (!requireAdmin(req, res)) return;
    store.save((draft) => {
      draft.game = {
        started: false,
        startedAt: null,
        pairings: {},
        openedBy: [],
      };
      draft.chats = [];
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/pairings/reveal', (req, res) => {
    if (!requireAdmin(req, res)) return;
    if (req.body?.confirmReveal !== true) {
      return res.status(400).json({ error: 'Требуется явное подтверждение раскрытия пар.' });
    }
    const data = store.get();
    if (!data.game.started) {
      return res.status(400).json({ error: 'Игра ещё не начата.' });
    }

    const userMap = new Map(data.users.map((u) => [u.id, u]));
    const rows: AdminPairingRow[] = Object.entries(data.game.pairings).map(
      ([giverId, receiverId]) => {
        const giver = userMap.get(giverId);
        const receiver = userMap.get(receiverId);
        return {
          giverId,
          giverName: giver?.displayName || giverId,
          giverEmoji: giver?.avatarEmoji || '🎅',
          receiverId,
          receiverName: receiver?.displayName || receiverId,
          receiverEmoji: receiver?.avatarEmoji || '🎁',
        };
      },
    );

    res.json({ pairings: rows });
  });

  app.post('/api/admin/backup/export', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const passphrase = cleanText(req.body?.passphrase, 128);
    const envelope = store.exportEncryptedBackup(passphrase || undefined);
    const stamp = new Date().toISOString().slice(0, 10);
    res.json({
      filename: `secret-santa-backup-${stamp}.santa`,
      envelope,
    });
  });

  app.post('/api/admin/backup/import', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const envelope = req.body?.envelope as EncryptedBackupEnvelope | undefined;
    const passphrase = cleanText(req.body?.passphrase, 128);
    if (!envelope) {
      return res.status(400).json({ error: 'Не передан файл бэкапа.' });
    }
    try {
      const restored = store.importEncryptedBackup(envelope, passphrase || undefined);
      res.json({
        ok: true,
        usersCount: restored.users.length,
        wishlistCount: restored.wishlist.length,
        gameStarted: restored.game.started,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Ошибка расшифровки бэкапа.',
      });
    }
  });

  // Frontend serving (Vite dev middleware or production dist)
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Secret Santa server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
