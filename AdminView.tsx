import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AdminPairingRow,
  AdminParticipantRow,
  EncryptedBackupEnvelope,
} from '../types';
import { api, setAdminTokenMemory } from '../utils/api';
import { soundFX } from '../utils/sounds';
import { SnowDriftCap } from './SnowDriftCap';

interface AdminViewProps {
  isAdmin: boolean;
  onAdminChanged: (nextAdmin: boolean) => void;
  onRefreshGlobal: () => Promise<void>;
  onOpenPolls: () => void;
}

export function AdminView({
  isAdmin,
  onAdminChanged,
  onRefreshGlobal,
  onOpenPolls,
}: AdminViewProps) {
  const [passcode, setPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [participants, setParticipants] = useState<AdminParticipantRow[]>([]);
  const [gameStarted, setGameStarted] = useState(false);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [pollsCount, setPollsCount] = useState(0);
  const [chatCount, setChatCount] = useState(0);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [revealedCredentials, setRevealedCredentials] = useState<
    Record<string, { login: string; password: string }>
  >({});

  const [pairingsConfirmOpen, setPairingsConfirmOpen] = useState(false);
  const [revealedPairings, setRevealedPairings] = useState<
    AdminPairingRow[] | null
  >(null);

  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');

  const loadOverview = async () => {
    setLoadingOverview(true);
    setActionError('');
    try {
      const res = await api.adminOverview();
      setParticipants(res.participants);
      setGameStarted(res.gameStarted);
      setStartedAt(res.startedAt);
      setWishlistCount(res.wishlistCount);
      setPollsCount(res.pollsCount ?? 0);
      setChatCount(res.chatCount);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось загрузить данные админки',
      );
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadOverview();
    }
  }, [isAdmin]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await api.adminLogin(passcode);
      setAdminTokenMemory(res.adminToken);
      soundFX.success();
      setPasscode('');
      onAdminChanged(true);
    } catch (err) {
      soundFX.error();
      setAuthError(err instanceof Error ? err.message : 'Неверный пароль');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    await api.adminLogout();
    setAdminTokenMemory(null);
    setRevealedPairings(null);
    setRevealedCredentials({});
    soundFX.tap();
    onAdminChanged(false);
  };

  const handleStartGame = async () => {
    setActionError('');
    setActionNotice('');
    try {
      await api.adminStartGame();
      soundFX.gameStarted();
      setRevealedPairings(null);
      setActionNotice(
        'Игра запущена! Каждому участнику выбран подопечный без взаимных совпадений.',
      );
      await loadOverview();
      await onRefreshGlobal();
    } catch (err) {
      soundFX.error();
      setActionError(err instanceof Error ? err.message : 'Не удалось начать игру');
    }
  };

  const handleResetGame = async () => {
    setActionError('');
    setActionNotice('');
    try {
      await api.adminResetGame();
      soundFX.tap();
      setRevealedPairings(null);
      setActionNotice('Жеребьёвка сброшена. Можно добавить участников и запустить заново.');
      await loadOverview();
      await onRefreshGlobal();
    } catch (err) {
      soundFX.error();
      setActionError(err instanceof Error ? err.message : 'Ошибка сброса игры');
    }
  };

  const handleRevealPairings = async () => {
    setActionError('');
    try {
      const res = await api.adminRevealPairings();
      soundFX.envelopeReveal();
      setRevealedPairings(res.pairings);
      setPairingsConfirmOpen(false);
    } catch (err) {
      soundFX.error();
      setActionError(err instanceof Error ? err.message : 'Ошибка получения пар');
      setPairingsConfirmOpen(false);
    }
  };

  const handleToggleCredentials = async (userId: string) => {
    if (revealedCredentials[userId]) {
      soundFX.tap();
      setRevealedCredentials((prev) => {
        const copy = { ...prev };
        delete copy[userId];
        return copy;
      });
      return;
    }
    try {
      const res = await api.adminRevealCredentials(userId);
      soundFX.tap();
      setRevealedCredentials((prev) => ({
        ...prev,
        [userId]: { login: res.login, password: res.password },
      }));
    } catch (err) {
      soundFX.error();
      setActionError(
        err instanceof Error ? err.message : 'Не удалось показать данные входа',
      );
    }
  };

  const handleDeleteUser = async (userId: string) => {
    setActionError('');
    try {
      await api.adminDeleteUser(userId);
      soundFX.tap();
      setActionNotice('Участник удалён.');
      await loadOverview();
      await onRefreshGlobal();
    } catch (err) {
      soundFX.error();
      setActionError(
        err instanceof Error ? err.message : 'Не удалось удалить участника',
      );
    }
  };

  const handleExportBackup = async () => {
    setActionError('');
    setActionNotice('');
    try {
      const res = await api.adminExportBackup(backupPassphrase);
      const blob = new Blob([JSON.stringify(res.envelope, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      soundFX.success();
      setActionNotice(
        `Зашифрованный бэкап (${res.filename}) скачан. Его можно использовать для переноса данных при обновлении приложения.`,
      );
    } catch (err) {
      soundFX.error();
      setActionError(err instanceof Error ? err.message : 'Ошибка экспорта');
    }
  };

  const handleImportBackup = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setActionError('');
    setActionNotice('');
    try {
      const text = await file.text();
      const envelope = JSON.parse(text) as EncryptedBackupEnvelope;
      const res = await api.adminImportBackup(envelope, importPassphrase);
      soundFX.success();
      setRevealedPairings(null);
      setRevealedCredentials({});
      setActionNotice(
        `Данные восстановлены: участников ${res.usersCount}, постов в вишлисте ${res.wishlistCount}.`,
      );
      await loadOverview();
      await onRefreshGlobal();
    } catch (err) {
      soundFX.error();
      setActionError(
        err instanceof Error ? err.message : 'Ошибка восстановления из бэкапа',
      );
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 pb-28">
        <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 pt-8 shadow-sm space-y-5">
          <SnowDriftCap />
          <div className="w-12 h-12 rounded-2xl bg-[#9F1239]/10 dark:bg-[#FB7185]/15 flex items-center justify-center text-[#9F1239] dark:text-[#FB7185]">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
              Админ-панель
            </h1>
            <p className="text-sm text-[#57534E] dark:text-[#A3ADB8] mt-1">
              Введите пароль администратора для управления жеребьёвкой, опросами, анкетами и модерацией вишлиста.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-3.5 py-2.5 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
              >
                Пароль администратора
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••"
                className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {authLoading ? 'Проверяем...' : 'Войти в админ-панель'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BDC9D7] dark:border-[#2A3546] pb-5">
        <div>
          <p className="text-xs font-medium text-[#14532D] dark:text-[#34D399]">
            Режим администратора активен · Модерация вишлиста и опросов включена
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mt-1">
            Управление клубом
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              onOpenPolls();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24]" />
            Создать / открыть опросы
          </button>
          <button
            type="button"
            onClick={() => void handleAdminLogout()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            Выйти из админки
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
        >
          {actionError}
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className="rounded-2xl border border-[#14532D]/30 dark:border-[#34D399]/40 bg-[#14532D]/5 dark:bg-[#14532D]/20 px-4 py-3 text-sm text-[#14532D] dark:text-[#6EE7B7] flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Game Draw Control + Stats */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="relative overflow-hidden lg:col-span-7 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 pt-8 shadow-sm space-y-4">
          <SnowDriftCap />
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
              Жеребьёвка Тайного Санты
            </h2>
            <span
              className={`text-xs font-semibold ${
                gameStarted
                  ? 'text-[#14532D] dark:text-[#34D399]'
                  : 'text-[#B45309] dark:text-[#FBBF24]'
              }`}
            >
              {gameStarted ? 'Игра идёт' : 'Ожидает старта'}
            </span>
          </div>

          <p className="text-sm text-[#57534E] dark:text-[#A3ADB8] leading-relaxed">
            Алгоритм гарантирует, что никто не выпадет сам себе и не возникнет взаимных пар (если А дарит Б, то Б точно не дарит А). Для старта нужно минимум 3 участника.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={participants.length < 3}
              onClick={() => void handleStartGame()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {gameStarted ? 'Провести заново' : 'Начать игру'}
            </button>

            {gameStarted && (
              <button
                type="button"
                onClick={() => void handleResetGame()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Сбросить игру
              </button>
            )}
          </div>
        </div>

        <div className="relative overflow-hidden lg:col-span-5 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 pt-8 shadow-sm grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-4 items-center text-center">
          <SnowDriftCap />
          <div>
            <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA] tabular-nums">
              {participants.length}
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#A3ADB8] mt-1">Участников</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA] tabular-nums">
              {wishlistCount}
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#A3ADB8] mt-1">Идей подарков</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA] tabular-nums">
              {pollsCount}
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#A3ADB8] mt-1">Опросов</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#F4F1EA] tabular-nums">
              {chatCount}
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#A3ADB8] mt-1">Сообщений</p>
          </div>
          {startedAt && (
            <p className="col-span-full pt-3 border-t border-[#BDC9D7] dark:border-[#2A3546] text-xs text-[#57534E] dark:text-[#A3ADB8]">
              Старт игры: {new Date(startedAt).toLocaleString('ru-RU')}
            </p>
          )}
        </div>
      </section>

      {/* Hidden Pairings Section (Confirmation Required!) */}
      <section className="rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
              Кто кому дарит подарок
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A3ADB8] mt-0.5">
              Список скрыт по умолчанию, чтобы вы тоже могли играть и не видеть чужих пар случайно.
            </p>
          </div>

          {gameStarted && !revealedPairings && (
            <button
              type="button"
              onClick={() => {
                soundFX.tap();
                setPairingsConfirmOpen(true);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185]" />
              Показать распределение пар
            </button>
          )}

          {revealedPairings && (
            <button
              type="button"
              onClick={() => {
                soundFX.tap();
                setRevealedPairings(null);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
              Скрыть пары
            </button>
          )}
        </div>

        {!gameStarted ? (
          <p className="text-sm text-[#57534E] dark:text-[#A3ADB8]">
            Жеребьёвка ещё не проведена.
          </p>
        ) : revealedPairings ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {revealedPairings.map((row) => (
              <div
                key={row.giverId}
                className="rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] px-4 py-3 text-sm flex items-center justify-between gap-2"
              >
                <span className="font-semibold text-[#1C1917] dark:text-[#F4F1EA] truncate">
                  {row.giverEmoji} {row.giverName}
                </span>
                <span className="text-[#9F1239] dark:text-[#FB7185] font-bold shrink-0">→</span>
                <span className="font-medium text-[#14532D] dark:text-[#34D399] truncate">
                  {row.receiverEmoji} {row.receiverName}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] border border-[#BDC9D7] dark:border-[#2A3546] p-4 text-xs text-[#57534E] dark:text-[#A3ADB8] flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
            Пары надёжно скрыты. Нажмите кнопку выше, если действительно нужно проверить распределение.
          </div>
        )}
      </section>

      {/* Participants Directory + Forgotten Credentials Recovery */}
      <section className="rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
            Участники и восстановление входа
          </h2>
          <span className="text-xs text-[#57534E] dark:text-[#A3ADB8] tabular-nums">
            Всего: {participants.length}
          </span>
        </div>

        {loadingOverview ? (
          <div className="h-32 rounded-2xl bg-[#E3E9F0] dark:bg-[#0E131B] animate-pulse" />
        ) : participants.length === 0 ? (
          <p className="text-sm text-[#57534E] dark:text-[#A3ADB8]">
            Пока никто не зарегистрировался.
          </p>
        ) : (
          <div className="divide-y divide-[#E6DFD5] dark:divide-[#2A3546]">
            {participants.map((p) => {
              const creds = revealedCredentials[p.id];
              return (
                <div
                  key={p.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-lg">{p.avatarEmoji}</span>
                      <span className="font-semibold text-sm text-[#1C1917] dark:text-[#F4F1EA]">
                        {p.displayName}
                      </span>
                      <span className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                        · @{p.login}
                      </span>
                      {gameStarted && (
                        <span
                          className={`text-xs font-medium ${
                            p.hasOpenedEnvelope
                              ? 'text-[#14532D] dark:text-[#34D399]'
                              : 'text-[#B45309] dark:text-[#FBBF24]'
                          }`}
                        >
                          · {p.hasOpenedEnvelope ? 'конверт открыт' : 'не открывал(а)'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A3ADB8] truncate">
                      Хобби: {p.questionnaire.hobbies || '—'} · Хочет:{' '}
                      {p.questionnaire.dreamGift || '—'}
                    </p>

                    {creds && (
                      <div className="mt-2 rounded-xl bg-[#E3E9F0] dark:bg-[#0E131B] border border-[#BDC9D7] dark:border-[#2A3546] px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#F4F1EA] inline-flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span>
                          Логин: <strong>{creds.login}</strong>
                        </span>
                        <span>
                          Пароль: <strong>{creds.password}</strong>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleCredentials(p.id)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#FAF8F5] dark:bg-[#1F2937] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24]" />
                      {creds ? 'Скрыть пароль' : 'Логин и пароль'}
                    </button>

                    {!gameStarted && (
                      <button
                        type="button"
                        aria-label={`Удалить участника ${p.displayName}`}
                        onClick={() => void handleDeleteUser(p.id)}
                        className="min-w-[44px] min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] flex items-center justify-center text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Encrypted Backup Export / Import for Future Updates */}
      <section className="rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 shadow-sm space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
            Зашифрованный бэкап для обновлений
          </h2>
          <p className="text-sm text-[#57534E] dark:text-[#A3ADB8] mt-1 leading-relaxed">
            Скачайте зашифрованный файл <code className="font-mono text-xs bg-[#F3EFE9] dark:bg-[#0E131B] px-1.5 py-0.5 rounded">.santa</code> со всеми анкетами, паролями, вишлистом, опросами, комментариями, парами и чатами. Вы сможете загрузить его обратно сюда или передать для переноса в обновлённую версию приложения.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          <div className="rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
              Скачать данные (экспорт)
            </h3>
            <input
              type="password"
              aria-label="Кодовая фраза для экспорта (необязательно)"
              value={backupPassphrase}
              onChange={(e) => setBackupPassphrase(e.target.value)}
              placeholder="Свой пароль для файла (необязательно)"
              className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] px-3.5 py-2 text-xs text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185]"
            />
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#14532D] dark:bg-[#059669] text-xs font-semibold text-white hover:bg-[#0f3f22] dark:hover:bg-[#047857] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Скачать зашифрованный бэкап
            </button>
          </div>

          <div className="rounded-2xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F4F1EA]">
              Восстановить из файла (импорт)
            </h3>
            <input
              type="password"
              aria-label="Кодовая фраза бэкапа (если задавалась)"
              value={importPassphrase}
              onChange={(e) => setImportPassphrase(e.target.value)}
              placeholder="Пароль файла (если был задан при экспорте)"
              className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] px-3.5 py-2 text-xs text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185]"
            />
            <label className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors cursor-pointer">
              <Upload className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185]" />
              Загрузить файл .santa
              <input
                type="file"
                accept=".santa,application/json"
                onChange={(e) => void handleImportBackup(e)}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Confirmation Modal for Pairings Reveal */}
      <AnimatePresence>
        {pairingsConfirmOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="reveal-confirm-title"
              className="w-full max-w-md rounded-3xl bg-[#EFF3F7] dark:bg-[#161D28] border border-[#BDC9D7] dark:border-[#2A3546] p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center gap-3 text-[#B45309] dark:text-[#FBBF24]">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h3
                  id="reveal-confirm-title"
                  className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]"
                >
                  Точно раскрыть все пары?
                </h3>
              </div>
              <p className="text-sm text-[#57534E] dark:text-[#A3ADB8] leading-relaxed">
                Вы увидите полный список, кто кому дарит подарок, включая вашего собственного Тайного Санту. Если вы хотите сохранить интригу для себя, лучше оставить список скрытым.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPairingsConfirmOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] text-sm font-medium text-[#57534E] dark:text-[#A3ADB8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA] cursor-pointer"
                >
                  Оставить в тайне
                </button>
                <button
                  type="button"
                  onClick={() => void handleRevealPairings()}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] cursor-pointer"
                >
                  Да, показать пары
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
