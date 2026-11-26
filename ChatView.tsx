import { useEffect, useRef, useState } from 'react';
import { Gift, Lock, MessageCircle, RefreshCw, Send } from 'lucide-react';
import { api } from '../utils/api';
import { soundFX } from '../utils/sounds';
import { SnowDriftCap } from './SnowDriftCap';

interface ThreadMessage {
  id: string;
  senderRole: 'santa' | 'recipient';
  text: string;
  createdAt: string;
}

const SANTA_QUICK_HINTS = [
  'Привет! Твой подарок уже ждёт тебя — скоро напишу, где забрать 🎁',
  'Подарок оставил под ёлкой / в шкафчике — можешь забирать!',
  'Подскажи, пожалуйста, нет ли у тебя неожиданных пожеланий или размера?',
];

interface ChatViewProps {
  unreadByChannel?: {
    to_recipient: number;
    to_santa: number;
  };
  onChannelRead?: (
    channel: 'to_recipient' | 'to_santa',
    incomingMessageIds: string[],
  ) => void;
}

export function ChatView({
  unreadByChannel = { to_recipient: 0, to_santa: 0 },
  onChannelRead,
}: ChatViewProps) {
  const [channel, setChannel] = useState<'to_recipient' | 'to_santa'>(
    'to_recipient',
  );
  const [started, setStarted] = useState(false);
  const [recipient, setRecipient] = useState<{
    id: string;
    displayName: string;
    avatarEmoji: string;
  } | null>(null);
  const [asSantaMessages, setAsSantaMessages] = useState<ThreadMessage[]>([]);
  const [asRecipientMessages, setAsRecipientMessages] = useState<
    ThreadMessage[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadChat = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getChat();
      setStarted(res.started);
      setRecipient(res.recipient);
      setAsSantaMessages(res.asSantaMessages);
      setAsRecipientMessages(res.asRecipientMessages);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить чат');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void loadChat();
    const timer = window.setInterval(() => {
      void loadChat(true);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const messages =
    channel === 'to_recipient' ? asSantaMessages : asRecipientMessages;

  useEffect(() => {
    if (!started || !onChannelRead) return;
    if (channel === 'to_recipient') {
      const incomingIds = asSantaMessages
        .filter((m) => m.senderRole === 'recipient')
        .map((m) => m.id);
      if (incomingIds.length > 0) {
        onChannelRead('to_recipient', incomingIds);
      }
    } else {
      const incomingIds = asRecipientMessages
        .filter((m) => m.senderRole === 'santa')
        .map((m) => m.id);
      if (incomingIds.length > 0) {
        onChannelRead('to_santa', incomingIds);
      }
    }
  }, [started, channel, asSantaMessages, asRecipientMessages, onChannelRead]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, channel]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await api.sendChatMessage(channel, text);
      soundFX.messageSent();
      if (channel === 'to_recipient') {
        setAsSantaMessages((prev) => [...prev, res.message]);
      } else {
        setAsRecipientMessages((prev) => [...prev, res.message]);
      }
      setDraft('');
    } catch (err) {
      soundFX.error();
      setError(err instanceof Error ? err.message : 'Не удалось отправить сообщение');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 pb-28 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#BDC9D7] dark:border-[#2A3546] pb-5">
        <div>
          <p className="text-xs font-medium text-[#57534E] dark:text-[#A3ADB8]">
            Тайная переписка без раскрытия имени
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#F4F1EA] mt-1">
            Анонимный чат
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.tap();
            void loadChat();
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-semibold text-[#1C1917] dark:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors w-fit cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Обновить
        </button>
      </div>

      {loading ? (
        <div className="h-72 rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] animate-pulse" />
      ) : !started ? (
        <div className="relative overflow-hidden rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] p-8 sm:p-10 text-center space-y-3">
          <SnowDriftCap />
          <Lock className="w-8 h-8 text-[#B45309] dark:text-[#FBBF24] mx-auto" />
          <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F4F1EA]">
            Чат откроется после старта игры
          </h2>
          <p className="text-sm text-[#57534E] dark:text-[#A3ADB8] max-w-md mx-auto">
            Как только администратор проведёт жеребьёвку, вы сможете анонимно написать своему подопечному — например, где забрать подарок — и получить письмо от своего Тайного Санты.
          </p>
        </div>
      ) : (
        <div className="relative rounded-3xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] shadow-sm overflow-hidden flex flex-col">
          <SnowDriftCap />

          {/* Channel Switcher */}
          <div className="p-3 pt-5 bg-[#E3E9F0] dark:bg-[#0E131B] border-b border-[#BDC9D7] dark:border-[#2A3546]">
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F3EFE9] dark:bg-[#161D28] rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  setChannel('to_recipient');
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap truncate flex items-center justify-center gap-1.5 cursor-pointer ${
                  channel === 'to_recipient'
                    ? 'bg-white dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA] shadow-sm'
                    : 'text-[#57534E] dark:text-[#94A3B8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA]'
                }`}
              >
                <span className="truncate">
                  Я — Санта {recipient ? `(${recipient.avatarEmoji} ${recipient.displayName})` : ''}
                </span>
                {unreadByChannel.to_recipient > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#9F1239] dark:bg-[#E11D48] text-[10px] font-bold text-white flex items-center justify-center tabular-nums shrink-0">
                    {unreadByChannel.to_recipient}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.tap();
                  setChannel('to_santa');
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap truncate flex items-center justify-center gap-1.5 cursor-pointer ${
                  channel === 'to_santa'
                    ? 'bg-white dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA] shadow-sm'
                    : 'text-[#57534E] dark:text-[#94A3B8] hover:text-[#1C1917] dark:hover:text-[#F4F1EA]'
                }`}
              >
                <span className="truncate">
                  От моего Санты ({asRecipientMessages.length})
                </span>
                {unreadByChannel.to_santa > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#9F1239] dark:bg-[#E11D48] text-[10px] font-bold text-white flex items-center justify-center tabular-nums shrink-0">
                    {unreadByChannel.to_santa}
                  </span>
                )}
              </button>
            </div>

            <p className="mt-2.5 px-2 text-xs text-[#57534E] dark:text-[#94A3B8]">
              {channel === 'to_recipient'
                ? `Вы пишете анонимно для ${recipient?.displayName || 'подопечного'}. Получатель видит только «Тайный Санта».`
                : 'Переписка с вашим Тайным Сантой. Его настоящее имя скрыто от вас.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="m-4 rounded-xl border border-[#9F1239]/30 dark:border-[#F43F5E]/40 bg-[#9F1239]/5 dark:bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#9F1239] dark:text-[#FDA4AF]"
            >
              {error}
            </div>
          )}

          {/* Messages List */}
          <div className="p-4 sm:p-6 space-y-3 min-h-[280px] max-h-[420px] overflow-y-auto bg-[#EFF3F7] dark:bg-[#161D28]">
            {messages.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <MessageCircle className="w-7 h-7 text-[#9F1239]/70 dark:text-[#FB7185]/80 mx-auto" />
                <p className="text-sm text-[#57534E] dark:text-[#A3ADB8]">
                  {channel === 'to_recipient'
                    ? 'Сообщений пока нет. Напишите подсказку, где забрать подарок!'
                    : 'Ваш Тайный Санта ещё не прислал сообщений. Можете написать ему первым!'}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine =
                  (channel === 'to_recipient' && msg.senderRole === 'santa') ||
                  (channel === 'to_santa' && msg.senderRole === 'recipient');

                const senderTitle =
                  msg.senderRole === 'santa'
                    ? '🎅 Тайный Санта'
                    : channel === 'to_recipient'
                      ? `${recipient?.avatarEmoji || '🎁'} ${recipient?.displayName || 'Подопечный'}`
                      : 'Вы';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[11px] font-medium text-[#57534E] dark:text-[#94A3B8] mb-1 px-1">
                      {isMine ? 'Вы (анонимно)' : senderTitle}
                    </span>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isMine
                          ? 'bg-[#9F1239] dark:bg-[#E11D48] text-white'
                          : 'bg-[#F3EFE9] dark:bg-[#1F2937] text-[#1C1917] dark:text-[#F4F1EA]'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-[#A8A29E] dark:text-[#64748B] mt-1 px-1 tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Starters when writing as Santa */}
          {channel === 'to_recipient' && (
            <div className="px-4 py-2.5 border-t border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] flex items-center gap-2 overflow-x-auto">
              <Gift className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
              {SANTA_QUICK_HINTS.map((hint, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundFX.tap();
                    setDraft(hint);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs text-[#57534E] dark:text-[#CBD5E1] hover:text-[#1C1917] dark:hover:text-white hover:border-[#9F1239] dark:hover:border-[#FB7185] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {hint.slice(0, 38)}…
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={handleSend}
            className="p-3 sm:p-4 border-t border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] flex items-center gap-2"
          >
            <input
              type="text"
              aria-label="Текст анонимного сообщения"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                channel === 'to_recipient'
                  ? 'Например: Подарок ждёт тебя на ресепшене...'
                  : 'Ответить своему Тайному Санте...'
              }
              className="flex-1 min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E3E9F0] dark:bg-[#0E131B] px-4 py-2 text-sm text-[#1C1917] dark:text-[#F4F1EA] placeholder:text-[#A8A29E] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-white dark:focus:bg-[#111827]"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Отправить сообщение"
              className="min-h-[44px] px-4 rounded-xl bg-[#9F1239] dark:bg-[#E11D48] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#881337] dark:hover:bg-[#BE123C] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Отправить</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
