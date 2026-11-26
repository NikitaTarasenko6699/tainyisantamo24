export type GiftVibe = 'cozy' | 'practical' | 'funny' | 'surprise';

export interface Questionnaire {
  hobbies: string;
  favoriteColor: string;
  musicGenre: string;
  dreamGift: string;
  dislikes: string;
  newYearSalad: string;
  mondaySavior: string;
  giftVibe: GiftVibe;
  spiritAnimal: string;
}

export interface PublicUser {
  id: string;
  login: string;
  displayName: string;
  avatarEmoji: string;
  avatarColor: string;
  questionnaire: Questionnaire;
  createdAt: string;
  updatedAt: string;
}

export interface WishlistVoteUser {
  userId: string;
  displayName: string;
  avatarEmoji: string;
}

export interface WishlistComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorEmoji: string;
  text: string;
  createdAt: string;
}

export interface WishlistPost {
  id: string;
  authorId: string;
  authorName: string;
  authorEmoji: string;
  title: string;
  description: string;
  price: number | null;
  articleOrUrl: string;
  imageUrl: string;
  targetNote: string;
  likes: WishlistVoteUser[];
  dislikes: WishlistVoteUser[];
  comments: WishlistComment[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  giverId: string;
  receiverId: string;
  senderRole: 'santa' | 'recipient';
  text: string;
  createdAt: string;
}

export interface GamePublicState {
  started: boolean;
  startedAt: string | null;
  participantCount: number;
  hasOpenedEnvelope: boolean;
  recipient: PublicUser | null;
}

export interface AdminPairingRow {
  giverId: string;
  giverName: string;
  giverEmoji: string;
  receiverId: string;
  receiverName: string;
  receiverEmoji: string;
}

export interface AdminParticipantRow extends PublicUser {
  hasOpenedEnvelope: boolean;
}

export interface EncryptedBackupEnvelope {
  format: 'secret-santa-backup';
  version: number;
  exportedAt: string;
  customPassphraseProtected: boolean;
  salt: string;
  iv: string;
  authTag: string;
  ciphertext: string;
  checksum: string;
}

export interface PollOption {
  id: string;
  text: string;
  voters: WishlistVoteUser[];
}

export interface PollItem {
  id: string;
  question: string;
  allowMultiple: boolean;
  options: PollOption[];
  createdAt: string;
}

export type ParticipantActivityType =
  | 'post_created'
  | 'post_liked'
  | 'post_disliked'
  | 'comment_added'
  | 'poll_voted';

export interface ParticipantActivityItem {
  id: string;
  type: ParticipantActivityType;
  timestamp: string;
  targetTab: 'wishlist' | 'polls';
  targetId: string;
  postTitle?: string;
  postAuthorName?: string;
  postPrice?: number | null;
  postImageUrl?: string;
  commentText?: string;
  pollQuestion?: string;
  pollOptionText?: string;
}

export interface ParticipantStats {
  postsCount: number;
  likesGivenCount: number;
  dislikesGivenCount: number;
  commentsCount: number;
  pollVotesCount: number;
  totalActivityCount: number;
}

export interface ParticipantDirectoryItem {
  user: PublicUser;
  stats: ParticipantStats;
}

export interface ParticipantDetailResponse {
  user: PublicUser;
  stats: ParticipantStats;
  activity: ParticipantActivityItem[];
  posts: WishlistPost[];
}

export type NavTab =
  | 'santa'
  | 'wishlist'
  | 'polls'
  | 'participants'
  | 'chat'
  | 'profile'
  | 'admin';
