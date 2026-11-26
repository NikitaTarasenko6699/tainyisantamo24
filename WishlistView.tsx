import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ExternalLink,
  Gift,
  ImagePlus,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { PublicUser, WishlistPost } from '../types';
import { api } from '../utils/api';
import {
  compressImageFileToDataUrl,
  formatPriceKzt,
  isHttpUrl,
} from '../utils/constants';
import { soundFX } from '../utils/sounds';
import { SnowDriftCap } from './SnowDriftCap';

interface WishlistViewProps {
  currentUser: PublicUser | null;
  isAdmin: boolean;
  onComposerOpenChange?: (open: boolean) => void;
}

interface PostFormState {
  title: string;
  description: string;
  price: string;
  articleOrUrl: string;
  imageUrl: string;
  targetNote: string;
}

const EMPTY_FORM: PostFormState = {
  title: '',
  description: '',
  price: '',
  articleOrUrl: '',
  imageUrl: '',
  targetNote: '',
};

export function WishlistView({
  currentUser,
  isAdmin,
  onComposerOpenChange,
}: WishlistViewProps) {
  const [posts, setPosts] = useState<WishlistPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'mine' | 'liked'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<WishlistPost | null>(null);
  const [form, setForm] = useState<PostFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    onComposerOpenChange?.(modalOpen);
    return () => {
      onComposerOpenChange?.(false);
    };
  }, [modalOpen, onComposerOpenChange]);

  const loadPosts = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getWishlist();
      setPosts(res.posts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить вишлист');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (filterMode === 'mine' && currentUser && post.authorId !== currentUser.id) {
        return false;
      }
      if (
        filterMode === 'liked' &&
        currentUser &&
        !post.likes.some((v) => v.userId === currentUser.id)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.articleOrUrl.toLowerCase().includes(q)
      );
    });
  }, [posts, searchQuery, filterMode, currentUser]);

  const openCreateModal = () => {
    soundFX.tap();
    setEditingPost(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (post: WishlistPost) => {
    soundFX.tap();
    setEditingPost(post);
    setForm({
      title: post.title,
      description: post.description,
      price: post.price !== null ? String(post.price) : '',
      articleOrUrl: post.articleOrUrl,
      imageUrl: post.imageUrl,
      targetNote: post.targetNote,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
      soundFX.tap();
    } catch (err) {
      soundFX.error();
      setFormError(
        err instanceof Error ? err.message : 'Ошибка загрузки фотографии',
      );
    }
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        price: form.price.trim() === '' ? null : Number(form.price),
        articleOrUrl: form.articleOrUrl,
        imageUrl: form.imageUrl,
        targetNote: form.targetNote,
      };

      if (editingPost) {
        const res = await api.updateWishlistPost(editingPost.id, payload);
        setPosts((prev) =>
          prev.map((p) => (p.id === editingPost.id ? res.post : p)),
        );
      } else {
        const res = await api.createWishlistPost(payload);
        setPosts((prev) => [res.post, ...prev]);
      }

      soundFX.success();
      setModalOpen(false);
    } catch (err) {
      soundFX.error();
      setFormError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePost = async (post: WishlistPost) => {
    try {
      await api.deleteWishlistPost(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      soundFX.tap();
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Не удалось удалить пост');
    }
  };

  const handleVote = async (postId: string, type: 'like' | 'dislike') => {
    if (!currentUser) return;
    try {
      const res = await api.voteWishlistPost(postId, type);
      if (type === 'like') soundFX.like();
      else soundFX.dislike();
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Ошибка голосования');
    }
  };

  const handleAddComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    try {
      const res = await api.addWishlistComment(postId, text);
      soundFX.messageSent();
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setOpenComments((prev) => ({ ...prev, [postId]: true }));
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Не удалось отправить комментарий');
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      const res = await api.deleteWishlistComment(postId, commentId);
      soundFX.tap();
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Не удалось удалить комментарий');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#2A3546] pb-5">
        <div>
          <p className="text-xs font-medium text-[#57534E] dark:text-[#A3ADB8]">
            Идеи подарков клуба · Всего постов:{' '}
            <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
              {posts.length}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mt-1">
            Общий вишлист
          </h1>
        </div>

        {currentUser && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Предложить подарок
          </button>
        )}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#E3E9F0] dark:bg-[#161D28] rounded-xl w-fit border border-[#BDC9D7] dark:border-[#2A3546]">
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              setFilterMode('all');
            }}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#EFF3F7] dark:bg-[#1F2937] text-[#18202C] dark:text-[#F4F1EA] shadow-sm'
                : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
            }`}
          >
            Все идеи
          </button>
          {currentUser && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  setFilterMode('liked');
                }}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filterMode === 'liked'
                    ? 'bg-[#EFF3F7] dark:bg-[#1F2937] text-[#18202C] dark:text-[#F4F1EA] shadow-sm'
                    : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
                }`}
              >
                Мне нравится
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  setFilterMode('mine');
                }}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filterMode === 'mine'
                    ? 'bg-[#EFF3F7] dark:bg-[#1F2937] text-[#18202C] dark:text-[#F4F1EA] shadow-sm'
                    : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
                }`}
              >
                Мои посты
              </button>
            </>
          )}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#4B586B] dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Поиск по вишлисту"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по названию, автору..."
            className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] pl-10 pr-4 py-2 text-sm text-[#18202C] dark:text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185]"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {/* Posts Feed */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-80 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] animate-pulse"
            />
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-10 text-center space-y-3">
          <SnowDriftCap />
          <Gift className="w-8 h-8 text-[#9F1239] dark:text-[#FB7185] mx-auto" />
          <h2 className="font-display text-2xl font-bold text-[#18202C] dark:text-[#F4F1EA]">
            Здесь пока пусто
          </h2>
          <p className="text-sm text-[#4B586B] dark:text-[#A3ADB8] max-w-md mx-auto">
            Предложите первую идею подарка с фотографией, артикулом или ссылкой,
            чтобы друзья могли оценить и обсудить её.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {filteredPosts.map((post, idx) => {
            const canModify =
              isAdmin || (currentUser !== null && post.authorId === currentUser.id);
            const likedByMe =
              currentUser !== null &&
              post.likes.some((v) => v.userId === currentUser.id);
            const dislikedByMe =
              currentUser !== null &&
              post.dislikes.some((v) => v.userId === currentUser.id);
            const commentsExpanded = Boolean(openComments[post.id]);
            const hasImage = Boolean(post.imageUrl && !brokenImages[post.id]);

            return (
              <article
                key={post.id}
                className="relative rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] overflow-hidden shadow-sm flex flex-col"
              >
                {idx < 2 && <SnowDriftCap />}

                {/* Media */}
                {hasImage ? (
                  <div className="aspect-[16/10] w-full bg-[#F3EFE9] dark:bg-[#1F2937] overflow-hidden">
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [post.id]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-28 w-full bg-gradient-to-br from-[#F3EFE9] to-[#FAF8F5] dark:from-[#1F2937] dark:to-[#161D28] border-b border-[#E6DFD5] dark:border-[#2A3546] flex items-center justify-center gap-2 text-[#57534E] dark:text-[#94A3B8]">
                    <Gift className="w-5 h-5 text-[#9F1239]/70 dark:text-[#FB7185]/80" />
                    <span className="text-xs font-medium">Идея подарка</span>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col">
                  {/* Top metadata + Edit/Delete */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs text-[#57534E] dark:text-[#A3ADB8] flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
                        {post.authorEmoji} {post.authorName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(post.createdAt).toLocaleDateString('ru-RU', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                      {post.targetNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{post.targetNote}</span>
                        </>
                      )}
                    </div>

                    {canModify && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Редактировать пост «${post.title}»`}
                          onClick={() => openEditModal(post)}
                          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#57534E] dark:text-[#A3ADB8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA] hover:bg-[#F3EFE9] dark:hover:bg-[#1F2937] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Удалить пост «${post.title}»`}
                          onClick={() => void handleDeletePost(post)}
                          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] hover:bg-[#9F1239]/10 dark:hover:bg-[#FB7185]/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Title & Price in Tenge */}
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg sm:text-xl font-bold text-[#1C1917] dark:text-[#F4F1EA] leading-snug">
                      {post.title}
                    </h2>
                    {post.price !== null && (
                      <span className="text-base font-bold text-[#14532D] dark:text-[#34D399] tabular-nums whitespace-nowrap shrink-0">
                        {formatPriceKzt(post.price)}
                      </span>
                    )}
                  </div>

                  {post.description && (
                    <p className="text-sm text-[#57534E] dark:text-[#CBD5E1] leading-relaxed">
                      {post.description}
                    </p>
                  )}

                  {/* Link or Article SKU */}
                  {post.articleOrUrl && (
                    <div className="pt-1">
                      {isHttpUrl(post.articleOrUrl) ? (
                        <a
                          href={post.articleOrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:underline break-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          Открыть товар по ссылке
                        </a>
                      ) : (
                        <p className="text-xs text-[#57534E] dark:text-[#A3ADB8]">
                          Артикул / код:{' '}
                          <span className="font-mono font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                            {post.articleOrUrl}
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Votes Bar + Visible Voter Names */}
                  <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#2A3546] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!currentUser}
                          aria-label={`Нравится идея «${post.title}» (${post.likes.length})`}
                          onClick={() => void handleVote(post.id, 'like')}
                          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                            likedByMe
                              ? 'bg-[#14532D] dark:bg-[#059669] text-white border-[#14532D] dark:border-[#059669]'
                              : 'bg-[#FAF8F5] dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA] border-[#E6DFD5] dark:border-[#2A3546] hover:border-[#14532D] dark:hover:border-[#34D399]'
                          }`}
                        >
                          <ThumbsUp className="w-4 h-4" />
                          <span className="tabular-nums">{post.likes.length}</span>
                        </button>

                        <button
                          type="button"
                          disabled={!currentUser}
                          aria-label={`Не нравится идея «${post.title}» (${post.dislikes.length})`}
                          onClick={() => void handleVote(post.id, 'dislike')}
                          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                            dislikedByMe
                              ? 'bg-[#9F1239] dark:bg-[#E11D48] text-white border-[#9F1239] dark:border-[#E11D48]'
                              : 'bg-[#FAF8F5] dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA] border-[#E6DFD5] dark:border-[#2A3546] hover:border-[#9F1239] dark:hover:border-[#FB7185]'
                          }`}
                        >
                          <ThumbsDown className="w-4 h-4" />
                          <span className="tabular-nums">{post.dislikes.length}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          soundFX.tap();
                          setOpenComments((prev) => ({
                            ...prev,
                            [post.id]: !commentsExpanded,
                          }));
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[#57534E] dark:text-[#A3ADB8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA] hover:bg-[#F3EFE9] dark:hover:bg-[#1F2937] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        Комментарии ({post.comments.length})
                      </button>
                    </div>

                    {/* Explicit Who Liked / Disliked Breakdown */}
                    {(post.likes.length > 0 || post.dislikes.length > 0) && (
                      <div className="space-y-1 text-xs text-[#57534E] dark:text-[#A3ADB8]">
                        {post.likes.length > 0 && (
                          <p>
                            <span className="font-semibold text-[#14532D] dark:text-[#34D399]">
                              Понравилось:
                            </span>{' '}
                            {post.likes
                              .map((v) => `${v.avatarEmoji} ${v.displayName}`)
                              .join(', ')}
                          </p>
                        )}
                        {post.dislikes.length > 0 && (
                          <p>
                            <span className="font-semibold text-[#9F1239] dark:text-[#FB7185]">
                              Не зашло:
                            </span>{' '}
                            {post.dislikes
                              .map((v) => `${v.avatarEmoji} ${v.displayName}`)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Comments Thread */}
                  {commentsExpanded && (
                    <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#2A3546] space-y-3">
                      {post.comments.length === 0 ? (
                        <p className="text-xs text-[#57534E] dark:text-[#A3ADB8]">
                          Комментариев пока нет. Будьте первым!
                        </p>
                      ) : (
                        <ul className="space-y-2.5">
                          {post.comments.map((comment) => {
                            const canDelComment =
                              isAdmin ||
                              (currentUser !== null &&
                                comment.authorId === currentUser.id);
                            return (
                              <li
                                key={comment.id}
                                className="rounded-2xl bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2.5 text-xs flex items-start justify-between gap-2"
                              >
                                <div className="space-y-0.5">
                                  <span className="font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
                                    {comment.authorEmoji} {comment.authorName}
                                  </span>
                                  <p className="text-[#1C1917] dark:text-[#CBD5E1] leading-relaxed">
                                    {comment.text}
                                  </p>
                                </div>
                                {canDelComment && (
                                  <button
                                    type="button"
                                    aria-label="Удалить комментарий"
                                    onClick={() =>
                                      void handleDeleteComment(post.id, comment.id)
                                    }
                                    className="p-1 text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {currentUser && (
                        <form
                          onSubmit={(e) => void handleAddComment(post.id, e)}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            aria-label={`Написать комментарий к «${post.title}»`}
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="Написать комментарий..."
                            className="flex-1 min-h-[44px] rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2 text-xs text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                          />
                          <button
                            type="submit"
                            aria-label="Отправить комментарий"
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-white flex items-center justify-center hover:bg-[#881337] dark:hover:bg-[#BE123C] transition-colors cursor-pointer"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Post Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="wishlist-modal-title"
              className="w-full sm:max-w-xl max-h-[94dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#EFF3F7] dark:bg-[#161D28] border border-[#BDC9D7] dark:border-[#2A3546] p-6 sm:p-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-xl space-y-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="wishlist-modal-title"
                  className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]"
                >
                  {editingPost ? 'Редактировать идею' : 'Новая идея подарка'}
                </h2>
                <button
                  type="button"
                  aria-label="Закрыть окно"
                  onClick={() => setModalOpen(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#57534E] dark:text-[#A3ADB8] hover:bg-[#F3EFE9] dark:hover:bg-[#1F2937] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-3.5 py-2.5 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
                >
                  {formError}
                </div>
              )}

              <form onSubmit={handleSavePost} className="space-y-4">
                <div>
                  <label
                    htmlFor="post-title"
                    className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                  >
                    Название подарка <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="post-title"
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Например, виниловая пластинка или тёплый плед"
                    className="w-full min-h-[44px] rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="post-price"
                      className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                    >
                      Цена (₸)
                    </label>
                    <input
                      id="post-price"
                      type="number"
                      min={0}
                      value={form.price}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, price: e.target.value }))
                      }
                      placeholder="10000"
                      className="w-full min-h-[44px] rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] tabular-nums focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="post-article"
                      className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                    >
                      Ссылка или артикул
                    </label>
                    <input
                      id="post-article"
                      type="text"
                      value={form.articleOrUrl}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          articleOrUrl: e.target.value,
                        }))
                      }
                      placeholder="WB-12345678 или https://..."
                      className="w-full min-h-[44px] rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="post-target"
                    className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                  >
                    Пометка (для кого / повод)
                  </label>
                  <input
                    id="post-target"
                    type="text"
                    value={form.targetNote}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, targetNote: e.target.value }))
                    }
                    placeholder="Для меня / Идея для всей компании"
                    className="w-full min-h-[44px] rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="post-desc"
                    className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                  >
                    Описание и детали
                  </label>
                  <textarea
                    id="post-desc"
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Почему это классный подарок, какой размер или цвет лучше..."
                    className="w-full rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                  />
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                    Фотография товара
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <label className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185]" />
                      Загрузить фото
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleImageUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      aria-label="Или вставьте ссылку на картинку"
                      value={
                        form.imageUrl.startsWith('data:') ? '' : form.imageUrl
                      }
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                      }
                      placeholder="Или вставьте ссылку https://..."
                      className="flex-1 min-h-[44px] rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#0E131B] px-3.5 py-2 text-xs text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
                    />
                  </div>
                  {form.imageUrl && (
                    <div className="relative mt-2 rounded-2xl overflow-hidden border border-[#E6DFD5] dark:border-[#2A3546] h-36 bg-[#F3EFE9] dark:bg-[#1F2937]">
                      <img
                        src={form.imageUrl}
                        alt="Предпросмотр"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, imageUrl: '' }))
                        }
                        className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-medium cursor-pointer"
                      >
                        Убрать фото
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E6DFD5] dark:border-[#2A3546] text-sm font-medium text-[#57534E] dark:text-[#A3ADB8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA] cursor-pointer"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-60 cursor-pointer"
                  >
                    {saving
                      ? 'Сохраняем...'
                      : editingPost
                        ? 'Сохранить'
                        : 'Опубликовать'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
