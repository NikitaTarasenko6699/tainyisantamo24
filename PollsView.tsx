import { useEffect, useRef, useState } from 'react';
import { BarChart3, Check, Plus, Trash2, X } from 'lucide-react';
import type { PollItem, PublicUser } from '../types';
import { api } from '../utils/api';
import { applyOptimisticPollVote } from '../utils/pollVote';
import { soundFX } from '../utils/sounds';
import { SnowDriftCap } from './SnowDriftCap';

interface PollsViewProps {
  currentUser: PublicUser | null;
  isAdmin: boolean;
  onPollsSeen?: (pollIds: string[]) => void;
  onPollsChanged?: () => void;
}

export function PollsView({
  currentUser,
  isAdmin,
  onPollsSeen,
  onPollsChanged,
}: PollsViewProps) {
  const [polls, setPolls] = useState<PollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Per-poll sequential queue and click sequence counter to avoid lag & race conditions
  const voteQueuesRef = useRef<Record<string, Promise<void>>>({});
  const voteSeqRef = useRef<Record<string, number>>({});

  // Admin create poll form
  const [showCreator, setShowCreator] = useState(false);
  const [question, setQuestion] = useState('');
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [optionInputs, setOptionInputs] = useState<string[]>(['', '']);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const loadPolls = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPolls();
      setPolls(res.polls);
      if (res.polls.length > 0) {
        onPollsSeen?.(res.polls.map((p) => p.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить опросы');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPolls();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddOptionField = () => {
    if (optionInputs.length >= 10) return;
    soundFX.tap();
    setOptionInputs((prev) => [...prev, '']);
  };

  const handleRemoveOptionField = (idx: number) => {
    if (optionInputs.length <= 2) return;
    soundFX.tap();
    setOptionInputs((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const res = await api.createPoll({
        question,
        options: optionInputs,
        allowMultiple,
      });
      soundFX.success();
      setPolls((prev) => [res.poll, ...prev]);
      onPollsSeen?.([res.poll.id]);
      onPollsChanged?.();
      setQuestion('');
      setAllowMultiple(false);
      setOptionInputs(['', '']);
      setShowCreator(false);
    } catch (err) {
      soundFX.error();
      setCreateError(
        err instanceof Error ? err.message : 'Не удалось создать опрос',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleVote = (pollId: string, optionId: string) => {
    if (!currentUser) return;
    setError('');

    // 1. Instant visual & audio feedback (0ms delay)
    soundFX.like();
    const nextSeq = (voteSeqRef.current[pollId] || 0) + 1;
    voteSeqRef.current[pollId] = nextSeq;

    setPolls((prev) =>
      prev.map((p) =>
        p.id === pollId ? applyOptimisticPollVote(p, optionId, currentUser) : p,
      ),
    );
    onPollsSeen?.([pollId]);

    // 2. Serialize server sync per poll so rapid taps never overwrite each other out of order
    const previousTask = voteQueuesRef.current[pollId] || Promise.resolve();
    voteQueuesRef.current[pollId] = previousTask.then(async () => {
      try {
        const res = await api.votePoll(pollId, optionId);
        // Only apply server snapshot if no newer optimistic tap occurred while in flight
        if (voteSeqRef.current[pollId] === nextSeq) {
          setPolls((prev) => prev.map((p) => (p.id === pollId ? res.poll : p)));
          onPollsChanged?.();
        }
      } catch (err) {
        soundFX.error();
        setError(err instanceof Error ? err.message : 'Не удалось проголосовать');
        // Refresh authoritative poll list on failure
        try {
          const fresh = await api.getPolls();
          setPolls(fresh.polls);
        } catch {
          // ignore
        }
      }
    });
  };

  const handleDeletePoll = async (pollId: string) => {
    setError('');
    try {
      await api.deletePoll(pollId);
      soundFX.tap();
      setPolls((prev) => prev.filter((p) => p.id !== pollId));
      onPollsChanged?.();
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Не удалось удалить опрос');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BDC9D7] dark:border-[#2A3546] pb-5">
        <div>
          <p className="text-xs font-medium text-[#57534E] dark:text-[#A3ADB8]">
            Голосования клуба · Активных опросов:{' '}
            <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
              {polls.length}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mt-1">
            Опросы группы
          </h1>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              setShowCreator((v) => !v);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showCreator ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showCreator ? 'Скрыть форму' : 'Создать опрос'}
          </button>
        )}
      </div>

      {/* Admin Poll Creator */}
      {isAdmin && showCreator && (
        <section className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 pt-8 shadow-sm space-y-4">
          <SnowDriftCap />
          <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
            Новый опрос для участников
          </h2>

          {createError && (
            <div
              role="alert"
              className="rounded-xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-3.5 py-2.5 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
            >
              {createError}
            </div>
          )}

          <form onSubmit={handleCreatePoll} className="space-y-4">
            <div>
              <label
                htmlFor="poll-question"
                className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
              >
                Вопрос <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
              </label>
              <input
                id="poll-question"
                type="text"
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Например: В какой день собираемся дарить подарки?"
                className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                Варианты ответа
              </span>
              {optionInputs.map((optVal, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    aria-label={`Вариант ответа ${idx + 1}`}
                    value={optVal}
                    onChange={(e) =>
                      setOptionInputs((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item)),
                      )
                    }
                    placeholder={`Вариант ${idx + 1}`}
                    className="flex-1 min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185]"
                  />
                  {optionInputs.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Удалить вариант ${idx + 1}`}
                      onClick={() => handleRemoveOptionField(idx)}
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] flex items-center justify-center text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              {optionInputs.length < 10 && (
                <button
                  type="button"
                  onClick={handleAddOptionField}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Добавить вариант
                </button>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#1C1917] dark:text-[#F4F1EA] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="w-4 h-4 accent-[#9F1239] rounded"
              />
              Разрешить выбирать несколько вариантов
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={creating}
                className="min-h-[44px] px-6 py-2 rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] disabled:opacity-60 cursor-pointer"
              >
                {creating ? 'Публикуем...' : 'Опубликовать опрос'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {/* Polls List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-52 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] animate-pulse"
            />
          ))}
        </div>
      ) : polls.length === 0 ? (
        <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-10 text-center space-y-3">
          <SnowDriftCap />
          <BarChart3 className="w-8 h-8 text-[#9F1239] dark:text-[#FB7185] mx-auto" />
          <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
            Опросов пока нет
          </h2>
          <p className="text-sm text-[#57534E] dark:text-[#A3ADB8] max-w-md mx-auto">
            Администратор может добавить вопросы с вариантами ответов, чтобы группа могла выбрать дату, место или формат праздника.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {polls.map((poll, index) => {
            const totalVotes = poll.options.reduce(
              (acc, opt) => acc + opt.voters.length,
              0,
            );

            return (
              <article
                key={poll.id}
                className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-5 sm:p-7 pt-8 shadow-sm space-y-4"
              >
                {index === 0 && <SnowDriftCap />}

                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#57534E] dark:text-[#A3ADB8]">
                      {poll.allowMultiple ? 'Несколько вариантов' : 'Один вариант'} · Всего голосов:{' '}
                      <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
                        {totalVotes}
                      </span>
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
                      {poll.question}
                    </h2>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      aria-label={`Удалить опрос «${poll.question}»`}
                      onClick={() => void handleDeletePoll(poll.id)}
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] hover:bg-[#F3EFE9] dark:hover:bg-[#1F2937] transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {poll.options.map((opt) => {
                    const count = opt.voters.length;
                    const percent =
                      totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                    const selectedByMe =
                      currentUser !== null &&
                      opt.voters.some((v) => v.userId === currentUser.id);

                    return (
                      <div key={opt.id} className="space-y-1.5">
                        <button
                          type="button"
                          disabled={!currentUser}
                          onClick={() => handleVote(poll.id, opt.id)}
                          aria-pressed={selectedByMe}
                          className={`relative w-full min-h-[46px] rounded-2xl border overflow-hidden text-left transition-colors cursor-pointer disabled:cursor-default ${
                            selectedByMe
                              ? 'border-[#14532D] dark:border-[#34D399] bg-[#14532D]/5 dark:bg-[#14532D]/20'
                              : 'border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#1F2937]/70 hover:border-[#9F1239]/50 dark:hover:border-[#FB7185]/50'
                          }`}
                        >
                          <div
                            aria-hidden="true"
                            className={`absolute inset-0 origin-left transition-transform duration-200 will-change-transform ${
                              selectedByMe
                                ? 'bg-[#14532D]/15 dark:bg-[#34D399]/20'
                                : 'bg-[#E6DFD5]/45 dark:bg-[#334155]/45'
                            }`}
                            style={{ transform: `scaleX(${percent / 100})` }}
                          />
                          <div className="relative z-10 px-4 py-2.5 flex items-center justify-between gap-3">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
                              {selectedByMe && (
                                <Check className="w-4 h-4 text-[#14532D] dark:text-[#34D399] shrink-0" />
                              )}
                              <span>{opt.text}</span>
                            </span>
                            <span className="text-xs font-semibold text-[#57534E] dark:text-[#CBD5E1] tabular-nums whitespace-nowrap shrink-0">
                              {count} ({percent}%)
                            </span>
                          </div>
                        </button>

                        {/* Always show who picked this option */}
                        {opt.voters.length > 0 && (
                          <p className="px-2 text-xs text-[#57534E] dark:text-[#A3ADB8]">
                            Выбрали:{' '}
                            <span className="text-[#1C1917] dark:text-[#E2E8F0]">
                              {opt.voters
                                .map((v) => `${v.avatarEmoji} ${v.displayName}`)
                                .join(', ')}
                            </span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
