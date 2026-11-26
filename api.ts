import type {
  AdminPairingRow,
  AdminParticipantRow,
  EncryptedBackupEnvelope,
  GamePublicState,
  ParticipantDetailResponse,
  ParticipantDirectoryItem,
  PollItem,
  PublicUser,
  Questionnaire,
  WishlistPost,
} from '../types';
import type { NotificationSummaryPayload } from './notifications';

let userTokenMemory: string | null = null;
let adminTokenMemory: string | null = null;

export function setUserTokenMemory(token: string | null): void {
  userTokenMemory = token;
}

export function setAdminTokenMemory(token: string | null): void {
  adminTokenMemory = token;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (userTokenMemory) {
    headers.set('Authorization', `Bearer ${userTokenMemory}`);
  }
  if (adminTokenMemory) {
    headers.set('X-Admin-Token', adminTokenMemory);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data as T;
}

export const api = {
  getMe: () =>
    request<{
      user: PublicUser | null;
      isAdmin: boolean;
      game: GamePublicState;
    }>('/api/auth/me'),

  register: (payload: {
    login: string;
    password: string;
    displayName: string;
    avatarEmoji: string;
    avatarColor: string;
    questionnaire: Questionnaire;
  }) =>
    request<{ user: PublicUser; token: string; game: GamePublicState }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  login: (payload: { login: string; password: string }) =>
    request<{ user: PublicUser; token: string; game: GamePublicState }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: {
    displayName: string;
    avatarEmoji: string;
    avatarColor: string;
    questionnaire: Questionnaire;
    newPassword?: string;
  }) =>
    request<{ user: PublicUser }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getGame: () => request<GamePublicState>('/api/game'),

  openEnvelope: () =>
    request<GamePublicState>('/api/game/open-envelope', { method: 'POST' }),

  getWishlist: () => request<{ posts: WishlistPost[] }>('/api/wishlist'),

  createWishlistPost: (payload: {
    title: string;
    description: string;
    price: number | null;
    articleOrUrl: string;
    imageUrl: string;
    targetNote: string;
  }) =>
    request<{ post: WishlistPost }>('/api/wishlist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateWishlistPost: (
    id: string,
    payload: {
      title: string;
      description: string;
      price: number | null;
      articleOrUrl: string;
      imageUrl: string;
      targetNote: string;
    },
  ) =>
    request<{ post: WishlistPost }>(`/api/wishlist/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteWishlistPost: (id: string) =>
    request<{ ok: boolean }>(`/api/wishlist/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  voteWishlistPost: (id: string, type: 'like' | 'dislike') =>
    request<{ post: WishlistPost }>(
      `/api/wishlist/${encodeURIComponent(id)}/vote`,
      {
        method: 'POST',
        body: JSON.stringify({ type }),
      },
    ),

  addWishlistComment: (id: string, text: string) =>
    request<{ post: WishlistPost }>(
      `/api/wishlist/${encodeURIComponent(id)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      },
    ),

  deleteWishlistComment: (postId: string, commentId: string) =>
    request<{ post: WishlistPost }>(
      `/api/wishlist/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' },
    ),

  getPolls: () => request<{ polls: PollItem[] }>('/api/polls'),

  createPoll: (payload: {
    question: string;
    options: string[];
    allowMultiple: boolean;
  }) =>
    request<{ poll: PollItem }>('/api/polls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  votePoll: (pollId: string, optionId: string) =>
    request<{ poll: PollItem }>(`/api/polls/${encodeURIComponent(pollId)}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    }),

  deletePoll: (pollId: string) =>
    request<{ ok: boolean }>(`/api/polls/${encodeURIComponent(pollId)}`, {
      method: 'DELETE',
    }),

  getParticipants: () =>
    request<{ participants: ParticipantDirectoryItem[] }>('/api/participants'),

  getParticipantDetail: (id: string) =>
    request<ParticipantDetailResponse>(
      `/api/participants/${encodeURIComponent(id)}`,
    ),

  getNotificationsSummary: () =>
    request<NotificationSummaryPayload>('/api/notifications/summary'),

  getChat: () =>
    request<{
      started: boolean;
      recipient: { id: string; displayName: string; avatarEmoji: string } | null;
      asSantaMessages: Array<{
        id: string;
        senderRole: 'santa' | 'recipient';
        text: string;
        createdAt: string;
      }>;
      asRecipientMessages: Array<{
        id: string;
        senderRole: 'santa' | 'recipient';
        text: string;
        createdAt: string;
      }>;
    }>('/api/chat'),

  sendChatMessage: (channel: 'to_recipient' | 'to_santa', text: string) =>
    request<{
      message: {
        id: string;
        senderRole: 'santa' | 'recipient';
        text: string;
        createdAt: string;
      };
    }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ channel, text }),
    }),

  adminLogin: (passcode: string) =>
    request<{ isAdmin: boolean; adminToken: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogout: () =>
    request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),

  adminOverview: () =>
    request<{
      participants: AdminParticipantRow[];
      gameStarted: boolean;
      startedAt: string | null;
      wishlistCount: number;
      pollsCount?: number;
      chatCount: number;
    }>('/api/admin/overview'),

  adminRevealCredentials: (userId: string) =>
    request<{
      id: string;
      displayName: string;
      login: string;
      password: string;
    }>(`/api/admin/users/${encodeURIComponent(userId)}/reveal-credentials`, {
      method: 'POST',
    }),

  adminDeleteUser: (userId: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),

  adminStartGame: () =>
    request<{ started: boolean; startedAt: string; participantCount: number }>(
      '/api/admin/start-game',
      { method: 'POST' },
    ),

  adminResetGame: () =>
    request<{ ok: boolean }>('/api/admin/reset-game', { method: 'POST' }),

  adminRevealPairings: () =>
    request<{ pairings: AdminPairingRow[] }>('/api/admin/pairings/reveal', {
      method: 'POST',
      body: JSON.stringify({ confirmReveal: true }),
    }),

  adminExportBackup: (passphrase?: string) =>
    request<{ filename: string; envelope: EncryptedBackupEnvelope }>(
      '/api/admin/backup/export',
      {
        method: 'POST',
        body: JSON.stringify({ passphrase: passphrase || '' }),
      },
    ),

  adminImportBackup: (
    envelope: EncryptedBackupEnvelope,
    passphrase?: string,
  ) =>
    request<{
      ok: boolean;
      usersCount: number;
      wishlistCount: number;
      gameStarted: boolean;
    }>('/api/admin/backup/import', {
      method: 'POST',
      body: JSON.stringify({ envelope, passphrase: passphrase || '' }),
    }),
};
