import { useState } from 'react';
import { Check, LogOut, Save } from 'lucide-react';
import type { PublicUser, Questionnaire } from '../types';
import { api } from '../utils/api';
import { AVATAR_COLORS, AVATAR_EMOJIS } from '../utils/constants';
import { soundFX } from '../utils/sounds';
import { QuestionnaireFields } from './QuestionnaireFields';
import { SnowDriftCap } from './SnowDriftCap';

interface ProfileViewProps {
  user: PublicUser;
  onUserUpdated: (next: PublicUser) => void;
  onLogout: () => void;
}

export function ProfileView({
  user,
  onUserUpdated,
  onLogout,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [avatarEmoji, setAvatarEmoji] = useState(user.avatarEmoji);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [questionnaire, setQuestionnaire] = useState<Questionnaire>(
    user.questionnaire,
  );
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedNotice(false);

    try {
      const res = await api.updateProfile({
        displayName,
        avatarEmoji,
        avatarColor,
        questionnaire,
        newPassword: newPassword.trim() || undefined,
      });
      soundFX.success();
      onUserUpdated(res.user);
      setNewPassword('');
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3500);
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Ошибка обновления профиля');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BDC9D7] dark:border-[#2A3546] pb-5">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 border border-black/10 dark:border-white/15"
            style={{ backgroundColor: `${avatarColor}22` }}
            aria-hidden="true"
          >
            {avatarEmoji}
          </div>
          <div>
            <p className="text-xs font-medium text-[#57534E] dark:text-[#A3ADB8]">
              Логин:{' '}
              <span className="font-mono text-[#1C1917] dark:text-[#F4F1EA]">
                {user.login}
              </span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
              Мой профиль
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.tap();
            onLogout();
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#57534E] dark:text-[#A3ADB8] hover:text-[#9F1239] dark:hover:text-[#FB7185] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors w-fit cursor-pointer whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Выйти из аккаунта
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#9F1239] dark:text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="rounded-2xl border border-[#14532D]/30 dark:border-[#34D399]/40 bg-[#14532D]/5 dark:bg-[#14532D]/20 px-4 py-3 text-sm text-[#14532D] dark:text-[#6EE7B7] flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          Изменения сохранены и сразу видны вашему Тайному Санте.
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-6 sm:p-8 pt-8 shadow-sm space-y-6"
      >
        <SnowDriftCap />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="prof-name"
              className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
            >
              Имя в клубе
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
            />
          </div>

          <div>
            <label
              htmlFor="prof-pass"
              className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
            >
              Новый пароль (если хотите сменить)
            </label>
            <input
              id="prof-pass"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Оставьте пустым, чтобы не менять"
              className="w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <span className="block text-xs font-medium text-[#57534E] dark:text-[#A3ADB8]">
            Значок и цвет карточки ({AVATAR_EMOJIS.length} аватарок)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {AVATAR_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`Значок ${emoji}`}
                onClick={() => {
                  soundFX.tap();
                  setAvatarEmoji(emoji);
                }}
                className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center border transition-colors cursor-pointer ${
                  avatarEmoji === emoji
                    ? 'border-[#9F1239] dark:border-[#FB7185] bg-[#9F1239]/12 dark:bg-[#FB7185]/20'
                    : 'border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] hover:bg-[#F3EFE9] dark:hover:bg-[#1F2937]'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {AVATAR_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Цвет ${hex}`}
                onClick={() => setAvatarColor(hex)}
                className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                  avatarColor === hex
                    ? 'border-[#1C1917] dark:border-white scale-110'
                    : 'border-white dark:border-[#161D28]'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-[#BDC9D7] dark:border-[#2A3546]">
          <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mb-4">
            Мои ответы для Тайного Санты
          </h2>
          <QuestionnaireFields
            value={questionnaire}
            onChange={setQuestionnaire}
            idPrefix="prof"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#9F1239] dark:bg-[#E11D48] text-sm font-semibold text-white hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Сохраняем...' : 'Сохранить изменения'}
          </button>
        </div>
      </form>
    </div>
  );
}
