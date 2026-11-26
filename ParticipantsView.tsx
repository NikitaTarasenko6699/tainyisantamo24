import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Gift,
  HeartHandshake,
  MessageSquare,
  Search,
  Snowflake,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  Users,
} from 'lucide-react';
import type {
  NavTab,
  ParticipantActivityItem,
  ParticipantDetailResponse,
  ParticipantDirectoryItem,
  PublicUser,
} from '../types';
import { api } from '../utils/api';
import { formatPriceKzt, GIFT_VIBE_LABELS } from '../utils/constants';
import { soundFX } from '../utils/sounds';
import { SnowDriftCap } from './SnowDriftCap';

interface ParticipantsViewProps {
  currentUser: PublicUser | null;
  onNavigate: (tab: NavTab) => void;
}

type ActivityFilter = 'all' | 'posts' | 'reactions' | 'polls';

export function ParticipantsView({
  currentUser,
  onNavigate,
}: ParticipantsViewProps) {
  const [participants, setParticipants] = useState<ParticipantDirectoryItem[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ParticipantDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailTab, setDetailTab] = useState<'profile' | 'activity'>('profile');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

  const loadDirectory = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getParticipants();
      setParticipants(res.participants);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось загрузить участников',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDirectory();
  }, []);

  const openMember = async (userId: string, initialTab: 'profile' | 'activity' = 'profile') => {
    soundFX.tap();
    setSelectedId(userId);
    setDetailTab(initialTab);
    setActivityFilter('all');
    setLoadingDetail(true);
    setDetailError('');
    try {
      const res = await api.getParticipantDetail(userId);
      setDetail(res);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Не удалось загрузить профиль',
      );
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeMember = () => {
    soundFX.tap();
    setSelectedId(null);
    setDetail(null);
    setDetailError('');
  };

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(({ user }) => {
      return (
        user.displayName.toLowerCase().includes(q) ||
        user.questionnaire.hobbies.toLowerCase().includes(q) ||
        user.questionnaire.dreamGift.toLowerCase().includes(q) ||
        user.questionnaire.musicGenre.toLowerCase().includes(q)
      );
    });
  }, [participants, searchQuery]);

  const filteredActivity = useMemo(() => {
    if (!detail) return [];
    return detail.activity.filter((item) => {
      if (activityFilter === 'all') return true;
      if (activityFilter === 'posts') return item.type === 'post_created';
      if (activityFilter === 'reactions') {
        return (
          item.type === 'post_liked' ||
          item.type === 'post_disliked' ||
          item.type === 'comment_added'
        );
      }
      return item.type === 'poll_voted';
    });
  }, [detail, activityFilter]);

  const renderActivityIcon = (type: ParticipantActivityItem['type']) => {
    switch (type) {
      case 'post_created':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#9F1239]/12 dark:bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4" />
          </div>
        );
      case 'post_liked':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#14532D]/12 dark:bg-[#34D399]/15 text-[#14532D] dark:text-[#34D399] flex items-center justify-center shrink-0">
            <ThumbsUp className="w-4 h-4" />
          </div>
        );
      case 'post_disliked':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#9F1239]/12 dark:bg-[#FB7185]/15 text-[#9F1239] dark:text-[#FB7185] flex items-center justify-center shrink-0">
            <ThumbsDown className="w-4 h-4" />
          </div>
        );
      case 'comment_added':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#0369A1]/12 dark:bg-[#38BDF8]/15 text-[#0369A1] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
        );
      case 'poll_voted':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#B45309]/12 dark:bg-[#FBBF24]/15 text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
        );
    }
  };

  if (selectedId) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-6">
        <button
          type="button"
          onClick={closeMember}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#18202C] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Все участники
        </button>

        {loadingDetail ? (
          <div className="h-72 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] animate-pulse" />
        ) : detailError || !detail ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
          >
            {detailError || 'Профиль не найден'}
          </div>
        ) : (
          <>
            {/* Member Header Card */}
            <section className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 pt-8 shadow-sm space-y-6">
              <SnowDriftCap />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0 border border-black/10 dark:border-white/15"
                    style={{ backgroundColor: `${detail.user.avatarColor}26` }}
                    aria-hidden="true"
                  >
                    {detail.user.avatarEmoji}
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#4B586B] dark:text-[#A3ADB8]">
                      Участник клуба · {GIFT_VIBE_LABELS[detail.user.questionnaire.giftVibe]}
                      {currentUser?.id === detail.user.id ? ' · Это вы' : ''}
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#18202C] dark:text-[#F4F1EA]">
                      {detail.user.displayName}
                    </h1>
                  </div>
                </div>

                {/* Profile vs Activity Tab Switch */}
                <div className="flex items-center gap-1 p-1 bg-[#E3E9F0] dark:bg-[#0E131B] rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] w-fit">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.tap();
                      setDetailTab('profile');
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                      detailTab === 'profile'
                        ? 'bg-[#EFF3F7] dark:bg-[#1F2937] text-[#18202C] dark:text-[#F4F1EA] shadow-sm'
                        : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
                    }`}
                  >
                    <UserRound className="w-3.5 h-3.5" />
                    Анкета
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.tap();
                      setDetailTab('activity');
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                      detailTab === 'activity'
                        ? 'bg-[#EFF3F7] dark:bg-[#1F2937] text-[#18202C] dark:text-[#F4F1EA] shadow-sm'
                        : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
                    }`}
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    Активность ({detail.stats.totalActivityCount})
                  </button>
                </div>
              </div>

              {/* Activity Counters Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#BDC9D7] dark:border-[#2A3546]">
                <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] px-4 py-3">
                  <p className="text-lg font-bold tabular-nums text-[#18202C] dark:text-[#F4F1EA]">
                    {detail.stats.postsCount}
                  </p>
                  <p className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                    Идей в вишлисте
                  </p>
                </div>
                <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] px-4 py-3">
                  <p className="text-lg font-bold tabular-nums text-[#18202C] dark:text-[#F4F1EA]">
                    {detail.stats.likesGivenCount + detail.stats.dislikesGivenCount}
                  </p>
                  <p className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                    Оценок подарков
                  </p>
                </div>
                <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] px-4 py-3">
                  <p className="text-lg font-bold tabular-nums text-[#18202C] dark:text-[#F4F1EA]">
                    {detail.stats.commentsCount}
                  </p>
                  <p className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                    Комментариев
                  </p>
                </div>
                <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] px-4 py-3">
                  <p className="text-lg font-bold tabular-nums text-[#18202C] dark:text-[#F4F1EA]">
                    {detail.stats.pollVotesCount}
                  </p>
                  <p className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                    Ответов в опросах
                  </p>
                </div>
              </div>
            </section>

            {/* Tab 1: Questionnaire & Authored Posts */}
            {detailTab === 'profile' ? (
              <div className="space-y-6">
                <section className="rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 shadow-sm">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-medium text-[#4B586B] dark:text-[#94A3B8]">
                          Хобби и увлечения
                        </p>
                        <p className="text-sm sm:text-base text-[#18202C] dark:text-[#F4F1EA] mt-1 leading-relaxed">
                          {detail.user.questionnaire.hobbies || 'Не указано'}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-[#4B586B] dark:text-[#94A3B8]">
                          Что точно порадует в подарок
                        </p>
                        <p className="text-sm sm:text-base text-[#18202C] dark:text-[#F4F1EA] mt-1 leading-relaxed">
                          {detail.user.questionnaire.dreamGift || 'Не указано'}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
                          Чего точно не дарить (табу и аллергии)
                        </p>
                        <p className="text-sm sm:text-base text-[#18202C] dark:text-[#F4F1EA] mt-1 leading-relaxed">
                          {detail.user.questionnaire.dislikes || 'Особых ограничений нет'}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] border border-[#BDC9D7] dark:border-[#2A3546] p-5 space-y-3.5 text-sm">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                        <Snowflake className="w-4 h-4" />
                        Детали анкеты
                      </div>
                      {detail.user.questionnaire.favoriteColor && (
                        <div>
                          <span className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                            Любимый цвет:
                          </span>
                          <p className="font-medium text-[#18202C] dark:text-[#F4F1EA]">
                            {detail.user.questionnaire.favoriteColor}
                          </p>
                        </div>
                      )}
                      {detail.user.questionnaire.musicGenre && (
                        <div>
                          <span className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                            Музыка:
                          </span>
                          <p className="font-medium text-[#18202C] dark:text-[#F4F1EA]">
                            {detail.user.questionnaire.musicGenre}
                          </p>
                        </div>
                      )}
                      {detail.user.questionnaire.newYearSalad && (
                        <div>
                          <span className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                            Новогодний салат:
                          </span>
                          <p className="font-medium text-[#18202C] dark:text-[#F4F1EA]">
                            {detail.user.questionnaire.newYearSalad}
                          </p>
                        </div>
                      )}
                      {detail.user.questionnaire.mondaySavior && (
                        <div>
                          <span className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                            Спасение в понедельник:
                          </span>
                          <p className="font-medium text-[#18202C] dark:text-[#F4F1EA]">
                            {detail.user.questionnaire.mondaySavior}
                          </p>
                        </div>
                      )}
                      {detail.user.questionnaire.spiritAnimal && (
                        <div>
                          <span className="text-xs text-[#4B586B] dark:text-[#94A3B8]">
                            Тотем подарка:
                          </span>
                          <p className="font-medium text-[#18202C] dark:text-[#F4F1EA]">
                            {detail.user.questionnaire.spiritAnimal}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Member's Wishlist Posts */}
                <section className="rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 shadow-sm space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl font-bold text-[#18202C] dark:text-[#F4F1EA]">
                      Посты в вишлисте ({detail.posts.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.tap();
                        onNavigate('wishlist');
                      }}
                      className="text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:underline cursor-pointer"
                    >
                      Открыть вишлист →
                    </button>
                  </div>

                  {detail.posts.length === 0 ? (
                    <p className="text-sm text-[#4B586B] dark:text-[#94A3B8]">
                      Участник ещё не предлагал идей в вишлист.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {detail.posts.map((post) => (
                        <div
                          key={post.id}
                          className="rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] p-4 space-y-2"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="font-semibold text-sm text-[#18202C] dark:text-[#F4F1EA]">
                              {post.title}
                            </p>
                            {post.price !== null && (
                              <span className="text-xs font-bold text-[#14532D] dark:text-[#34D399] tabular-nums whitespace-nowrap shrink-0">
                                {formatPriceKzt(post.price)}
                              </span>
                            )}
                          </div>
                          {post.description && (
                            <p className="text-xs text-[#4B586B] dark:text-[#A3ADB8] line-clamp-2">
                              {post.description}
                            </p>
                          )}
                          <p className="text-[11px] text-[#4B586B] dark:text-[#94A3B8] tabular-nums">
                            👍 {post.likes.length} · 👎 {post.dislikes.length} · 💬 {post.comments.length}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : (
              /* Tab 2: Member Activity Timeline */
              <section className="rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold text-[#18202C] dark:text-[#F4F1EA]">
                    Активность участника
                  </h2>

                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E3E9F0] dark:bg-[#0E131B] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] w-fit">
                    {(
                      [
                        ['all', 'Все'],
                        ['posts', 'Посты'],
                        ['reactions', 'Лайки и комменты'],
                        ['polls', 'Опросы'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          soundFX.tap();
                          setActivityFilter(key);
                        }}
                        className={`min-h-[36px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          activityFilter === key
                            ? 'bg-[#EFF3F7] dark:bg-[#1F2937] text-[#18202C] dark:text-[#F4F1EA] shadow-sm'
                            : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredActivity.length === 0 ? (
                  <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] p-8 text-center text-sm text-[#4B586B] dark:text-[#94A3B8]">
                    В этом разделе активности пока нет.
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {filteredActivity.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] p-4 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {renderActivityIcon(item.type)}
                          <div className="space-y-1 min-w-0">
                            {item.type === 'post_created' && (
                              <p className="text-sm text-[#18202C] dark:text-[#F4F1EA]">
                                Опубликовал(а) идею{' '}
                                <strong className="font-semibold">
                                  «{item.postTitle}»
                                </strong>
                                {item.postPrice !== null &&
                                  item.postPrice !== undefined && (
                                    <span className="ml-1.5 font-semibold text-[#14532D] dark:text-[#34D399] tabular-nums">
                                      ({formatPriceKzt(item.postPrice)})
                                    </span>
                                  )}
                              </p>
                            )}

                            {item.type === 'post_liked' && (
                              <p className="text-sm text-[#18202C] dark:text-[#F4F1EA]">
                                Понравилась идея{' '}
                                <strong className="font-semibold">
                                  «{item.postTitle}»
                                </strong>
                                {item.postAuthorName && (
                                  <span className="text-[#4B586B] dark:text-[#94A3B8]">
                                    {' '}
                                    от {item.postAuthorName}
                                  </span>
                                )}
                              </p>
                            )}

                            {item.type === 'post_disliked' && (
                              <p className="text-sm text-[#18202C] dark:text-[#F4F1EA]">
                                Не зашла идея{' '}
                                <strong className="font-semibold">
                                  «{item.postTitle}»
                                </strong>
                              </p>
                            )}

                            {item.type === 'comment_added' && (
                              <div className="space-y-1.5">
                                <p className="text-sm text-[#18202C] dark:text-[#F4F1EA]">
                                  Написал(а) комментарий к{' '}
                                  <strong className="font-semibold">
                                    «{item.postTitle}»
                                  </strong>
                                </p>
                                {item.commentText && (
                                  <p className="rounded-xl bg-[#EFF3F7] dark:bg-[#161D28] border border-[#BDC9D7] dark:border-[#2A3546] px-3 py-2 text-xs text-[#18202C] dark:text-[#CBD5E1]">
                                    «{item.commentText}»
                                  </p>
                                )}
                              </div>
                            )}

                            {item.type === 'poll_voted' && (
                              <div className="space-y-1">
                                <p className="text-sm text-[#18202C] dark:text-[#F4F1EA]">
                                  Проголосовал(а) в опросе{' '}
                                  <strong className="font-semibold">
                                    «{item.pollQuestion}»
                                  </strong>
                                </p>
                                <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
                                  Выбранный ответ: {item.pollOptionText}
                                </p>
                              </div>
                            )}

                            <p className="text-[11px] text-[#4B586B] dark:text-[#94A3B8] tabular-nums">
                              {new Date(item.timestamp).toLocaleString('ru-RU', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            soundFX.tap();
                            onNavigate(item.targetTab);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#18202C] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {item.targetTab === 'wishlist' ? 'К вишлисту' : 'К опросам'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BDC9D7] dark:border-[#2A3546] pb-5">
        <div>
          <p className="text-xs font-medium text-[#4B586B] dark:text-[#A3ADB8]">
            Люди новогоднего клуба · Всего:{' '}
            <span className="tabular-nums font-semibold text-[#18202C] dark:text-[#F4F1EA]">
              {participants.length}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#18202C] dark:text-[#F4F1EA] mt-1">
            Участники
          </h1>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#4B586B] dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Поиск участника"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по имени или интересам..."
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

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-52 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] animate-pulse"
            />
          ))}
        </div>
      ) : filteredParticipants.length === 0 ? (
        <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-10 text-center space-y-3">
          <SnowDriftCap />
          <Users className="w-8 h-8 text-[#9F1239] dark:text-[#FB7185] mx-auto" />
          <h2 className="font-display text-2xl font-bold text-[#18202C] dark:text-[#F4F1EA]">
            Никого не найдено
          </h2>
          <p className="text-sm text-[#4B586B] dark:text-[#A3ADB8]">
            Попробуйте изменить запрос поиска.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredParticipants.map(({ user, stats }, idx) => (
            <article
              key={user.id}
              className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-5 pt-7 shadow-sm flex flex-col justify-between gap-4 hover:border-[#9F1239]/50 dark:hover:border-[#FB7185]/50 transition-colors"
            >
              {idx < 3 && <SnowDriftCap />}

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border border-black/10 dark:border-white/15"
                    style={{ backgroundColor: `${user.avatarColor}24` }}
                    aria-hidden="true"
                  >
                    {user.avatarEmoji}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[#18202C] dark:text-[#F4F1EA] truncate">
                      {user.displayName}
                      {currentUser?.id === user.id ? ' (вы)' : ''}
                    </h2>
                    <p className="text-xs text-[#4B586B] dark:text-[#94A3B8] truncate">
                      {GIFT_VIBE_LABELS[user.questionnaire.giftVibe]}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="text-[#18202C] dark:text-[#CBD5E1] line-clamp-2">
                    <span className="font-semibold text-[#4B586B] dark:text-[#94A3B8]">
                      Хобби:{' '}
                    </span>
                    {user.questionnaire.hobbies || 'Не указано'}
                  </p>
                  <p className="text-[#18202C] dark:text-[#CBD5E1] line-clamp-2">
                    <span className="font-semibold text-[#4B586B] dark:text-[#94A3B8]">
                      Пожелания:{' '}
                    </span>
                    {user.questionnaire.dreamGift || 'Не указано'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#BDC9D7] dark:border-[#2A3546] space-y-3">
                <p className="text-[11px] text-[#4B586B] dark:text-[#94A3B8] tabular-nums">
                  Постов: {stats.postsCount} · Оценок:{' '}
                  {stats.likesGivenCount + stats.dislikesGivenCount} · Комм.:{' '}
                  {stats.commentsCount}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void openMember(user.id, 'profile')}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#1F2937] text-xs font-semibold text-[#18202C] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Профиль
                  </button>
                  <button
                    type="button"
                    onClick={() => void openMember(user.id, 'activity')}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-xs font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Активность ({stats.totalActivityCount})
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
