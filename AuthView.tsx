import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Gift, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import type { GamePublicState, PublicUser, Questionnaire } from '../types';
import { api, setUserTokenMemory } from '../utils/api';
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  EMPTY_QUESTIONNAIRE,
} from '../utils/constants';
import { soundFX } from '../utils/sounds';
import { QuestionnaireFields } from './QuestionnaireFields';
import { SnowDriftCap } from './SnowDriftCap';

interface AuthViewProps {
  participantCount: number;
  onAuthenticated: (user: PublicUser, game: GamePublicState) => void;
  onOpenAdminGate: () => void;
}

export function AuthView({
  participantCount,
  onAuthenticated,
  onOpenAdminGate,
}: AuthViewProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState('🦊');
  const [avatarColor, setAvatarColor] = useState('#9F1239');
  const [questionnaire, setQuestionnaire] =
    useState<Questionnaire>(EMPTY_QUESTIONNAIRE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await api.login({ login, password });
        setUserTokenMemory(res.token);
        soundFX.success();
        onAuthenticated(res.user, res.game);
      } else {
        const res = await api.register({
          login,
          password,
          displayName,
          avatarEmoji,
          avatarColor,
          questionnaire,
        });
        setUserTokenMemory(res.token);
        soundFX.envelopeReveal();
        onAuthenticated(res.user, res.game);
      }
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Произошла ошибка');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10 pb-28">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Editorial Left Column */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="lg:col-span-5 space-y-6"
        >
          <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] shadow-sm">
            <SnowDriftCap variant="deep" />
            <div className="relative aspect-[16/10] w-full bg-[#F3EFE9] dark:bg-[#1F2937] overflow-hidden">
              <img
                src="/src/assets/images/hero_santa_atelier_1795627440376.jpg"
                alt="Упакованные новогодние подарки с бархатными лентами и сургучом"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <p className="text-xs font-medium tracking-wide text-white/85">
                  Новогодний клуб · {participantCount} в списке
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight mt-1">
                  Тайный Санта
                </h1>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm sm:text-base text-[#57534E] dark:text-[#A3ADB8] leading-relaxed">
                Заполните короткую анкету, чтобы ваш будущий Санта точно угадал с
                подарком, делитесь идеями в вишлисте, голосуйте в опросах и общайтесь анонимно после жеребьёвки.
              </p>

              <div className="pt-3 border-t border-[#BDC9D7] dark:border-[#2A3546] space-y-2.5 text-sm text-[#1C1917] dark:text-[#E2E8F0]">
                <div className="flex items-start gap-3">
                  <Gift className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185] mt-0.5 shrink-0" />
                  <span>Честная жеребьёвка без взаимных совпадений (если А → Б, то Б ≠ А)</span>
                </div>
                <div className="flex items-start gap-3">
                  <UserPlus className="w-4 h-4 text-[#14532D] dark:text-[#34D399] mt-0.5 shrink-0" />
                  <span>Общий вишлист в тенге (₸) с реакциями и комментариями</span>
                </div>
                <div className="flex items-start gap-3">
                  <KeyRound className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] mt-0.5 shrink-0" />
                  <span>Анонимный чат, чтобы подсказать, где забрать свой подарок</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#BDC9D7] dark:border-[#2A3546] flex items-center justify-between gap-3">
                <span className="text-xs text-[#57534E] dark:text-[#A3ADB8]">
                  Организуете игру?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.tap();
                    onOpenAdminGate();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185]" />
                  Админ-панель
                </button>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Auth & Questionnaire Form Column */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.04 }}
          className="lg:col-span-7"
        >
          <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 pt-8 shadow-sm">
            <SnowDriftCap />

            <div className="flex items-center gap-1 p-1 bg-[#E3E9F0] dark:bg-[#0E131B] rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA] shadow-sm'
                    : 'text-[#57534E] dark:text-[#94A3B8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA]'
                }`}
              >
                Регистрация и анкета
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA] shadow-sm'
                    : 'text-[#57534E] dark:text-[#94A3B8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA]'
                }`}
              >
                У меня уже есть аккаунт
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="auth-login"
                    className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                  >
                    Логин (латиницей) <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="auth-login"
                    type="text"
                    required
                    autoComplete="username"
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    placeholder="например, winter_fox"
                    className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                  >
                    Пароль <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete={
                      mode === 'register' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="минимум 4 символа"
                    className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827] transition-colors"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-displayName"
                      className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
                    >
                      Имя в клубе <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
                    </label>
                    <input
                      id="auth-displayName"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Как вас знают друзья"
                      className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827] transition-colors"
                    />
                  </div>

                  {/* Expanded Avatar Picker */}
                  <div className="space-y-3 rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] p-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border border-black/10 dark:border-white/15"
                        style={{ backgroundColor: `${avatarColor}22` }}
                        aria-hidden="true"
                      >
                        {avatarEmoji}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA]">
                          Выберите аватарку и цвет
                        </p>
                        <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                          Доступно {AVATAR_EMOJIS.length} новогодних и уютных вариантов
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          aria-label={`Выбрать значок ${emoji}`}
                          onClick={() => {
                            soundFX.tap();
                            setAvatarEmoji(emoji);
                          }}
                          className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition-colors cursor-pointer ${
                            avatarEmoji === emoji
                              ? 'border-[#9F1239] dark:border-[#FB7185] bg-[#9F1239]/12 dark:bg-[#FB7185]/20'
                              : 'border-transparent bg-[#EFF3F7] dark:bg-[#161D28] hover:border-[#E6DFD5] dark:hover:border-[#334155]'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-xs font-medium text-[#57534E] dark:text-[#94A3B8]">
                        Цвет карточки:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {AVATAR_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Выбрать цвет ${hex}`}
                            onClick={() => setAvatarColor(hex)}
                            className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                              avatarColor === hex
                                ? 'border-[#1C1917] dark:border-white scale-110'
                                : 'border-white dark:border-[#161D28]'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#BDC9D7] dark:border-[#2A3546]">
                    <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mb-1">
                      Анкета для вашего Санты
                    </h2>
                    <p className="text-xs text-[#57534E] dark:text-[#94A3B8] mb-4">
                      Эти ответы увидит только тот, кто будет дарить вам подарок.
                    </p>
                    <QuestionnaireFields
                      value={questionnaire}
                      onChange={setQuestionnaire}
                      idPrefix="reg"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] px-6 py-3 text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading
                  ? 'Секунду...'
                  : mode === 'register'
                    ? 'Вступить в Тайного Санту'
                    : 'Войти в клуб'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
