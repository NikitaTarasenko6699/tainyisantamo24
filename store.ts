import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ChatMessage,
  EncryptedBackupEnvelope,
  PollItem,
  PublicUser,
  Questionnaire,
  WishlistComment,
  WishlistPost,
} from '../src/types';
import {
  decryptBackupEnvelope,
  decryptVaultText,
  encryptBackupEnvelope,
  encryptVaultText,
  hashPassword,
} from './crypto';
import { INITIAL_ENCRYPTED_BACKUP } from './initialBackup';

export interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordVault: string; // AES-256-GCM encrypted password for admin forgotten-credential recovery
}

export interface StoredVote {
  userId: string;
  displayName: string;
  avatarEmoji: string;
  votedAt?: string;
}

export interface StoredWishlistPost extends Omit<WishlistPost, 'likes' | 'dislikes' | 'comments'> {
  likes: StoredVote[];
  dislikes: StoredVote[];
  comments: WishlistComment[];
}

export interface StoreData {
  version: number;
  users: StoredUser[];
  game: {
    started: boolean;
    startedAt: string | null;
    pairings: Record<string, string>; // giverId -> receiverId
    openedBy: string[]; // userIds who clicked "open envelope"
  };
  wishlist: StoredWishlistPost[];
  polls: PollItem[];
  chats: ChatMessage[];
}

interface PortableBackupPayload {
  version: number;
  users: Array<
    Omit<StoredUser, 'passwordVault'> & {
      recoverablePassword: string;
    }
  >;
  game: StoreData['game'];
  wishlist: StoredWishlistPost[];
  polls?: PollItem[];
  chats: ChatMessage[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function createSeedStore(): StoreData {
  const now = new Date().toISOString();

  const makeUser = (
    id: string,
    login: string,
    plainPass: string,
    displayName: string,
    avatarEmoji: string,
    avatarColor: string,
    questionnaire: Questionnaire,
  ): StoredUser => ({
    id,
    login,
    displayName,
    avatarEmoji,
    avatarColor,
    questionnaire,
    passwordHash: hashPassword(plainPass),
    passwordVault: encryptVaultText(plainPass),
    createdAt: now,
    updatedAt: now,
  });

  const users: StoredUser[] = [
    makeUser(
      'seed-alisa',
      'alisa',
      'santa123',
      'Алиса Морозова',
      '🦊',
      '#9F1239',
      {
        hobbies: 'Керамика, настольные игры, прогулки с термосом по зимнему лесу',
        favoriteColor: 'Хвойный зелёный и винный',
        musicGenre: 'Инди-фолк и синти-поп',
        dreamGift: 'Красивая кружка ручной работы или тёплый плед',
        dislikes: 'Приторно-сладкие духи и статуэтки-пылесборники',
        newYearSalad: 'Оливье с говядиной и зелёным яблоком',
        mondaySavior: 'Двойной флэт-уайт и 15 минут тишины',
        giftVibe: 'cozy',
        spiritAnimal: 'Лиса в вязаном шарфе, которая греет лапки у камина',
      },
    ),
    makeUser(
      'seed-max',
      'max',
      'santa123',
      'Макс Соколов',
      '🦌',
      '#14532D',
      {
        hobbies: 'Спешелти кофе, винил, вечерние пробежки и киберпанк-комиксы',
        favoriteColor: 'Графитовый и янтарный',
        musicGenre: 'Lo-fi хип-хоп, электроника и старый рок',
        dreamGift: 'Свежеобжаренные зёрна, прикольные носки или гаджет для стола',
        dislikes: 'Кокос, горький шоколад и ежедневники (уже три пустых лежат)',
        newYearSalad: 'Мимоза, но чтобы никто не видел, сколько я её съел',
        mondaySavior: 'Плейлист с бодрым фанком и тёплый круассан',
        giftVibe: 'practical',
        spiritAnimal: 'Северный олень в солнечных очках за диджейским пультом',
      },
    ),
    makeUser(
      'seed-lena',
      'lena',
      'santa123',
      'Лена Волкова',
      '❄️',
      '#B45309',
      {
        hobbies: 'Акварель, пленочная фотография, выпечка синнабонов и йога',
        favoriteColor: 'Сливочный беж и пыльная роза',
        musicGenre: 'Джаз, босса-нова и рождественский Синатра',
        dreamGift: 'Ароматическая свеча с деревом, скетчбук или набор вкусного чая',
        dislikes: 'Арахис (аллергия!) и слишком кислотные цвета',
        newYearSalad: 'Тазик мандаринов считается салатом?',
        mondaySavior: 'Какао с маршмеллоу и мем от друзей',
        giftVibe: 'surprise',
        spiritAnimal: 'Белый медвежонок, который уронил ёлку, но очень старался',
      },
    ),
  ];

  const wishlist: StoredWishlistPost[] = [
    {
      id: 'seed-post-1',
      authorId: 'seed-alisa',
      authorName: 'Алиса Морозова',
      authorEmoji: '🦊',
      title: 'Уютный набор: керамическая кружка, свеча и шарф',
      description:
        'Идеальный вариант для тех, кто любит долгие зимние вечера. Кружка толстостенная, долго держит тепло, а свеча пахнет кедром и ванилью.',
      price: 12500,
      articleOrUrl: 'WB-218493021',
      imageUrl: '/src/assets/images/wishlist_curated_gift_1795627440603.jpg',
      targetNote: 'Подойдёт кому угодно из клуба',
      likes: [
        { userId: 'seed-max', displayName: 'Макс Соколов', avatarEmoji: '🦌' },
        { userId: 'seed-lena', displayName: 'Лена Волкова', avatarEmoji: '❄️' },
      ],
      dislikes: [],
      comments: [
        {
          id: 'seed-comment-1',
          postId: 'seed-post-1',
          authorId: 'seed-lena',
          authorName: 'Лена Волкова',
          authorEmoji: '❄️',
          text: 'Оо, такой подсвечник из латуни просто мечта!',
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-post-2',
      authorId: 'seed-max',
      authorName: 'Макс Соколов',
      authorEmoji: '🦌',
      title: 'Настолка «Бункер» или компактная карточная игра',
      description:
        'Чтобы на нашей новогодней тусовке сразу было во что зарубиться всей компанией. В бюджете до 10 000 тенге — супер вариант.',
      price: 8900,
      articleOrUrl: 'https://ozon.ru/t/example-bunker',
      imageUrl: '',
      targetNote: 'Отличный общий подарок',
      likes: [
        { userId: 'seed-alisa', displayName: 'Алиса Морозова', avatarEmoji: '🦊' },
      ],
      dislikes: [
        { userId: 'seed-lena', displayName: 'Лена Волкова', avatarEmoji: '❄️' },
      ],
      comments: [
        {
          id: 'seed-comment-2',
          postId: 'seed-post-2',
          authorId: 'seed-alisa',
          authorName: 'Алиса Морозова',
          authorEmoji: '🦊',
          text: 'Я за! Только не самую сложную, чтобы после оливье правила понять 😄',
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const polls: PollItem[] = [
    {
      id: 'seed-poll-1',
      question: 'Какой бюджет подарков выбираем на этот Новый год?',
      allowMultiple: false,
      createdAt: now,
      options: [
        {
          id: 'opt-1',
          text: 'До 5 000 ₸',
          voters: [],
        },
        {
          id: 'opt-2',
          text: '5 000 – 10 000 ₸',
          voters: [
            { userId: 'seed-alisa', displayName: 'Алиса Морозова', avatarEmoji: '🦊' },
            { userId: 'seed-max', displayName: 'Макс Соколов', avatarEmoji: '🦌' },
          ],
        },
        {
          id: 'opt-3',
          text: '10 000 – 15 000 ₸',
          voters: [
            { userId: 'seed-lena', displayName: 'Лена Волкова', avatarEmoji: '❄️' },
          ],
        },
        {
          id: 'opt-4',
          text: 'Сюрприз без ограничений',
          voters: [],
        },
      ],
    },
  ];

  return {
    version: 1,
    users,
    game: {
      started: false,
      startedAt: null,
      pairings: {},
      openedBy: [],
    },
    wishlist,
    polls,
    chats: [],
  };
}

function hydrateFromPortableBackup(
  envelope: EncryptedBackupEnvelope,
  customPassphrase?: string,
): StoreData {
  const payload = decryptBackupEnvelope<PortableBackupPayload>(
    envelope,
    customPassphrase,
  );
  if (
    !payload ||
    !Array.isArray(payload.users) ||
    !payload.game ||
    !Array.isArray(payload.wishlist) ||
    !Array.isArray(payload.chats)
  ) {
    throw new Error('Структура бэкапа повреждена или неполна.');
  }

  const users: StoredUser[] = payload.users.map((u) => {
    const { recoverablePassword, ...rest } = u;
    return {
      ...rest,
      passwordVault: encryptVaultText(recoverablePassword || ''),
    };
  });

  return {
    version: payload.version || 1,
    users,
    game: {
      started: Boolean(payload.game.started),
      startedAt: payload.game.startedAt || null,
      pairings: payload.game.pairings || {},
      openedBy: Array.isArray(payload.game.openedBy) ? payload.game.openedBy : [],
    },
    wishlist: payload.wishlist,
    polls: Array.isArray(payload.polls) ? payload.polls : [],
    chats: payload.chats,
  };
}

class StoreManager {
  private data: StoreData;

  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as StoreData;
        if (!Array.isArray(parsed.polls)) {
          parsed.polls = [];
        }
        this.data = parsed;
      } catch {
        this.data = this.initializeFreshStore();
      }
    } else {
      this.data = this.initializeFreshStore();
    }
  }

  private initializeFreshStore(): StoreData {
    let initial: StoreData;
    if (INITIAL_ENCRYPTED_BACKUP) {
      initial = hydrateFromPortableBackup(INITIAL_ENCRYPTED_BACKUP);
    } else {
      initial = createSeedStore();
    }
    this.writeAtomic(initial);
    return initial;
  }

  private writeAtomic(nextData: StoreData): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextData, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  public get(): StoreData {
    return this.data;
  }

  public save(updater: (draft: StoreData) => StoreData | void): StoreData {
    const clone = structuredClone(this.data);
    const result = updater(clone);
    const next = result ?? clone;
    this.writeAtomic(next);
    this.data = next;
    return this.data;
  }

  public toPublicUser(user: StoredUser): PublicUser {
    const { passwordHash: _ph, passwordVault: _pv, ...publicUser } = user;
    return publicUser;
  }

  public revealUserPassword(user: StoredUser): string {
    return decryptVaultText(user.passwordVault);
  }

  public exportEncryptedBackup(customPassphrase?: string): EncryptedBackupEnvelope {
    const payload: PortableBackupPayload = {
      version: this.data.version,
      users: this.data.users.map((u) => {
        const { passwordVault, ...rest } = u;
        let recoverablePassword = '';
        try {
          recoverablePassword = decryptVaultText(passwordVault);
        } catch {
          recoverablePassword = '';
        }
        return {
          ...rest,
          recoverablePassword,
        };
      }),
      game: this.data.game,
      wishlist: this.data.wishlist,
      polls: this.data.polls,
      chats: this.data.chats,
    };
    return encryptBackupEnvelope(payload, customPassphrase);
  }

  public importEncryptedBackup(
    envelope: EncryptedBackupEnvelope,
    customPassphrase?: string,
  ): StoreData {
    const next = hydrateFromPortableBackup(envelope, customPassphrase);
    this.writeAtomic(next);
    this.data = next;
    return this.data;
  }

  public resetToEmpty(): StoreData {
    const empty: StoreData = {
      version: 1,
      users: [],
      game: {
        started: false,
        startedAt: null,
        pairings: {},
        openedBy: [],
      },
      wishlist: [],
      polls: [],
      chats: [],
    };
    this.writeAtomic(empty);
    this.data = empty;
    return this.data;
  }
}

export const store = new StoreManager();
