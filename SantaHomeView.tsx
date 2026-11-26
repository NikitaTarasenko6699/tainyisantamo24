import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart3,
  Eye,
  EyeOff,
  Gift,
  HeartHandshake,
  MailOpen,
  MessageCircle,
  Snowflake,
  UserRound,
} from 'lucide-react';
import type { GamePublicState, NavTab, PublicUser } from '../types';
import { api } from '../utils/api';
import { GIFT_VIBE_LABELS } from '../utils/constants';
import { soundFX } from '../utils/sounds';
import { SnowDriftCap } from './SnowDriftCap';

interface SantaHomeViewProps {
  user: PublicUser;
  game: GamePublicState;
  onGameUpdated: (next: GamePublicState) => void;
  onNavigate: (tab: NavTab) => void;
}

export function SantaHomeView({
  user,
  game,
  onGameUpdated,
  onNavigate,
}: SantaHomeViewProps) {
  const [opening, setOpening] = useState(false);
  const [privacyHidden, setPrivacyHidden] = useState(false);
  const [error, setError] = useState('');

  const handleOpenEnvelope = async () => {
    setError('');
    setOpening(true);
    try {
      const next = await api.openEnvelope();
      soundFX.envelopeReveal();
      onGameUpdated(next);
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Не удалось открыть конверт');
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-8">
      {/* Greeting Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BDC9D7] dark:border-[#2A3546] pb-5">
        <div>
          <p className="text-xs font-medium text-[#57534E] dark:text-[#A3ADB8]">
            Новогодний клуб · Участников:{' '}
            <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
              {game.participantCount}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mt-1">
            Привет, {user.displayName} {user.avatarEmoji}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              onNavigate('wishlist');
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185]" />
            Вишлист идей
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              onNavigate('polls');
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24]" />
            Опросы
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              onNavigate('profile');
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserRound className="w-4 h-4 text-[#57534E] dark:text-[#94A3B8]" />
            Моя анкета
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {/* Main Stage: Waiting vs Envelope vs Revealed Dossier */}
      {!game.started ? (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] overflow-hidden shadow-sm"
        >
          <SnowDriftCap variant="deep" />
          <div className="lg:col-span-6 relative min-h-[240px] bg-[#F3EFE9] dark:bg-[#1F2937]">
            <img
              src="/src/assets/images/hero_santa_atelier_1795627440376.jpg"
              alt="Новогодние подарки в ожидании жеребьёвки"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#B45309] dark:text-[#FBBF24]">
              Этап сбора анкет
            </p>
            <h2 className="font-display text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA] leading-tight">
              Жеребьёвка скоро начнётся
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#A3ADB8] leading-relaxed">
              Сейчас в клубе уже зарегистрировались{' '}
              <strong className="text-[#1C1917] dark:text-[#F4F1EA] tabular-nums">
                {game.participantCount}
              </strong>{' '}
              чел. Как только все заполнят анкеты, администратор запустит игру — и здесь появится ваш запечатанный конверт с именем подопечного.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  onNavigate('wishlist');
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] transition-colors cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                Предложить идею в вишлист
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  onNavigate('polls');
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer"
              >
                Ответить в опросах
              </button>
            </div>
          </div>
        </motion.section>
      ) : !game.hasOpenedEnvelope ? (
        <motion.section
          initial={{ opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] overflow-hidden shadow-sm"
        >
          <SnowDriftCap variant="deep" />
          <div className="lg:col-span-6 relative min-h-[260px] bg-[#F3EFE9] dark:bg-[#1F2937]">
            <img
              src="/src/assets/images/gift_envelope_seal_1795627440504.jpg"
              alt="Запечатанный сургучной печатью конверт Тайного Санты"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center space-y-5">
            <p className="text-xs font-semibold tracking-wide text-[#14532D] dark:text-[#34D399]">
              Жеребьёвка завершена
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA] leading-tight">
              Ваш конверт готов к открытию
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#A3ADB8] leading-relaxed">
              Убедитесь, что никто не подглядывает в экран. Внутри — имя человека, для которого вы станете Тайным Сантой, и его подробная анкета.
            </p>
            <div>
              <button
                type="button"
                disabled={opening}
                onClick={handleOpenEnvelope}
                className="inline-flex items-center gap-2.5 min-h-[48px] px-7 py-3 rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-60 transition-transform active:scale-[0.98] cursor-pointer"
              >
                <MailOpen className="w-5 h-5" />
                {opening ? 'Вскрываем печать...' : 'Открыть конверт'}
              </button>
            </div>
          </div>
        </motion.section>
      ) : (
        <AnimatePresence mode="wait">
          {game.recipient && (
            <motion.section
              key="recipient-dossier"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 pt-8 shadow-sm space-y-6"
            >
              <SnowDriftCap />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#BDC9D7] dark:border-[#2A3546]">
                <div className="flex items-center gap-4">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 border border-black/10 dark:border-white/15"
                    style={{ backgroundColor: `${game.recipient.avatarColor}22` }}
                    aria-hidden="true"
                  >
                    {privacyHidden ? '🤫' : game.recipient.avatarEmoji}
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-[#9F1239] dark:text-[#FB7185]">
                      Вы дарите подарок
                    </p>
                    <h2 className="font-display text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mt-0.5">
                      {privacyHidden
                        ? 'Имя временно скрыто'
                        : game.recipient.displayName}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.tap();
                      setPrivacyHidden((v) => !v);
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {privacyHidden ? (
                      <>
                        <Eye className="w-4 h-4" /> Показать анкету
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-4 h-4" /> Скрыть от посторонних
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.tap();
                      onNavigate('chat');
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#14532D] dark:bg-[#059669] text-xs font-semibold text-white hover:bg-[#0f3f22] dark:hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Написать анонимно
                  </button>
                </div>
              </div>

              {!privacyHidden && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-medium text-[#57534E] dark:text-[#94A3B8]">
                        Хобби и увлечения
                      </p>
                      <p className="text-sm sm:text-base text-[#1C1917] dark:text-[#F4F1EA] mt-1 leading-relaxed">
                        {game.recipient.questionnaire.hobbies || 'Не указано'}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#57534E] dark:text-[#94A3B8]">
                        Что точно порадует
                      </p>
                      <p className="text-sm sm:text-base text-[#1C1917] dark:text-[#F4F1EA] mt-1 leading-relaxed">
                        {game.recipient.questionnaire.dreamGift || 'Не указано'}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
                        Чего точно не дарить (табу и аллергии)
                      </p>
                      <p className="text-sm sm:text-base text-[#1C1917] dark:text-[#F4F1EA] mt-1 leading-relaxed">
                        {game.recipient.questionnaire.dislikes || 'Особых ограничений нет'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] border border-[#BDC9D7] dark:border-[#2A3546] p-5 space-y-3.5 text-sm">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                      <Snowflake className="w-4 h-4" />
                      Детали характера
                    </div>
                    <div>
                      <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">Настрой подарка:</span>
                      <p className="font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                        {GIFT_VIBE_LABELS[game.recipient.questionnaire.giftVibe]}
                      </p>
                    </div>
                    {game.recipient.questionnaire.favoriteColor && (
                      <div>
                        <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">Любимый цвет:</span>
                        <p className="font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                          {game.recipient.questionnaire.favoriteColor}
                        </p>
                      </div>
                    )}
                    {game.recipient.questionnaire.musicGenre && (
                      <div>
                        <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">Музыка:</span>
                        <p className="font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                          {game.recipient.questionnaire.musicGenre}
                        </p>
                      </div>
                    )}
                    {game.recipient.questionnaire.newYearSalad && (
                      <div>
                        <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">Новогодний салат:</span>
                        <p className="font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                          {game.recipient.questionnaire.newYearSalad}
                        </p>
                      </div>
                    )}
                    {game.recipient.questionnaire.mondaySavior && (
                      <div>
                        <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">Спасение в понедельник:</span>
                        <p className="font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                          {game.recipient.questionnaire.mondaySavior}
                        </p>
                      </div>
                    )}
                    {game.recipient.questionnaire.spiritAnimal && (
                      <div>
                        <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">Тотем подарка:</span>
                        <p className="font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                          {game.recipient.questionnaire.spiritAnimal}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
