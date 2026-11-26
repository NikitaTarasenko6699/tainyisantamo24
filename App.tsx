import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Moon, Snowflake, Sun, Volume2, VolumeX } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { BottomNav } from './components/BottomNav';
import { ChatView } from './components/ChatView';
import { ParticipantsView } from './components/ParticipantsView';
import { PollsView } from './components/PollsView';
import { ProfileView } from './components/ProfileView';
import { SantaHomeView } from './components/SantaHomeView';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { WishlistView } from './components/WishlistView';
import type { GamePublicState, NavTab, PublicUser } from './types';
import { api, setUserTokenMemory } from './utils/api';
import {
  computeUnreadNotifications,
  type NotificationSummaryPayload,
} from './utils/notifications';
import { soundFX } from './utils/sounds';

function readSeenSet(storageKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeSeenSet(storageKey: string, ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...ids].slice(-500)));
  } catch {
    // ignore
  }
}

const INITIAL_GAME: GamePublicState = {
  started: false,
  startedAt: null,
  participantCount: 0,
  hasOpenedEnvelope: false,
  recipient: null,
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [game, setGame] = useState<GamePublicState>(INITIAL_GAME);
  const [activeTab, setActiveTab] = useState<NavTab>('santa');
  const [hideBottomNav, setHideBottomNav] = useState(false);
  const [muted, setMuted] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('santa_snow') !== 'off';
    } catch {
      return true;
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('santa_theme') !== 'light';
    } catch {
      return true;
    }
  });

  const [notificationSummary, setNotificationSummary] =
    useState<NotificationSummaryPayload>({
      polls: [],
      incomingChatMessages: [],
    });
  const [seenPollIds, setSeenPollIds] = useState<Set<string>>(() => new Set());
  const [seenChatIds, setSeenChatIds] = useState<Set<string>>(() => new Set());
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const initialSummaryLoadedRef = useRef(false);
  const activeTabRef = useRef<NavTab>(activeTab);
  activeTabRef.current = activeTab;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('santa_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('santa_snow', snowEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [snowEnabled]);

  useEffect(() => {
    if (!user) {
      setSeenPollIds(new Set());
      setSeenChatIds(new Set());
      setNotificationSummary({ polls: [], incomingChatMessages: [] });
      notifiedIdsRef.current = new Set();
      initialSummaryLoadedRef.current = false;
      return;
    }
    setSeenPollIds(readSeenSet(`santa_seen_polls_${user.id}`));
    setSeenChatIds(readSeenSet(`santa_seen_chat_${user.id}`));
    notifiedIdsRef.current = new Set();
    initialSummaryLoadedRef.current = false;
  }, [user?.id]);

  const markPollsSeen = useCallback(
    (pollIds: string[]) => {
      if (!user || pollIds.length === 0) return;
      setSeenPollIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const id of pollIds) {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        if (!changed) return prev;
        writeSeenSet(`santa_seen_polls_${user.id}`, next);
        return next;
      });
    },
    [user],
  );

  const markChatMessagesSeen = useCallback(
    (_channel: 'to_recipient' | 'to_santa', messageIds: string[]) => {
      if (!user || messageIds.length === 0) return;
      setSeenChatIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const id of messageIds) {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        if (!changed) return prev;
        writeSeenSet(`santa_seen_chat_${user.id}`, next);
        return next;
      });
    },
    [user],
  );

  const refreshNotifications = useCallback(async () => {
    if (!user && !isAdmin) return;
    try {
      const summary = await api.getNotificationsSummary();
      setNotificationSummary(summary);

      if (user) {
        const currentSeenPolls = readSeenSet(`santa_seen_polls_${user.id}`);
        const currentSeenChats = readSeenSet(`santa_seen_chat_${user.id}`);

        // If user is currently on Polls tab, mark active polls as seen automatically
        if (activeTabRef.current === 'polls' && summary.polls.length > 0) {
          const allPollIds = summary.polls.map((p) => p.id);
          allPollIds.forEach((id) => currentSeenPolls.add(id));
          writeSeenSet(`santa_seen_polls_${user.id}`, currentSeenPolls);
          setSeenPollIds(new Set(currentSeenPolls));
        }

        const computed = computeUnreadNotifications(
          summary,
          currentSeenPolls,
          currentSeenChats,
          notifiedIdsRef.current,
        );

        if (computed.newlyArrivedIds.length > 0) {
          for (const id of computed.newlyArrivedIds) {
            notifiedIdsRef.current.add(id);
          }
          // Play notification chime whenever new unread item arrives
          if (initialSummaryLoadedRef.current) {
            soundFX.notification();
          }
        }
        initialSummaryLoadedRef.current = true;
      }
    } catch {
      // ignore transient network polling failure
    }
  }, [user, isAdmin]);

  const unreadState = useMemo(() => {
    if (!user) {
      return {
        pollsBadgeCount: 0,
        chatBadgeCount: 0,
        unseenChatByChannel: { to_recipient: [], to_santa: [] },
      };
    }
    return computeUnreadNotifications(
      notificationSummary,
      seenPollIds,
      seenChatIds,
      notifiedIdsRef.current,
    );
  }, [user, notificationSummary, seenPollIds, seenChatIds]);

  const refreshGlobal = useCallback(async () => {
    try {
      const me = await api.getMe();
      setUser(me.user);
      setIsAdmin(me.isAdmin);
      setGame(me.game);
    } catch {
      // ignore transient boot error
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void refreshGlobal();
  }, [refreshGlobal]);

  useEffect(() => {
    if (!user && !isAdmin) return;
    void refreshNotifications();
    const timer = window.setInterval(() => {
      void refreshNotifications();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [user, isAdmin, refreshNotifications]);

  const handleToggleSound = () => {
    const next = !muted;
    setMuted(next);
    soundFX.setMuted(next);
    if (!next) {
      soundFX.tap();
    }
  };

  const handleToggleSnow = () => {
    soundFX.tap();
    setSnowEnabled((prev) => !prev);
  };

  const handleToggleTheme = () => {
    soundFX.tap();
    setDarkMode((prev) => !prev);
  };

  const handleLogout = async () => {
    await api.logout();
    setUserTokenMemory(null);
    setUser(null);
    setActiveTab('santa');
    await refreshGlobal();
  };

  const handleAuthenticated = (nextUser: PublicUser, nextGame: GamePublicState) => {
    setUser(nextUser);
    setGame(nextGame);
    setActiveTab('santa');
  };

  return (
    <div className="min-h-dvh bg-[#D7DFE8] dark:bg-[#0D1219] text-[#18202C] dark:text-[#F4F1EA] relative flex flex-col transition-colors duration-200">
      <SnowfallOverlay enabled={snowEnabled} />

      {/* Festive Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#BDC9D7] dark:border-[#2A3546] bg-[#E5EBF2]/92 dark:bg-[#0D1219]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              soundFX.tap();
              setActiveTab('santa');
            }}
            className="font-display text-2xl font-bold tracking-tight text-[#18202C] dark:text-[#F4F1EA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            🎄 Тайный Санта
          </button>

          <div className="hidden md:flex items-center gap-4 text-xs text-[#4B586B] dark:text-[#A3ADB8] whitespace-nowrap">
            <span>
              Участников:{' '}
              <strong className="tabular-nums text-[#18202C] dark:text-[#F4F1EA]">
                {game.participantCount}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{game.started ? 'Жеребьёвка проведена' : 'Сбор анкет'}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSnow}
              aria-pressed={snowEnabled}
              aria-label={snowEnabled ? 'Выключить снег' : 'Включить снег'}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                snowEnabled
                  ? 'border-[#0369A1]/40 dark:border-[#38BDF8]/40 bg-[#C8E4F8] dark:bg-[#0369A1]/25 text-[#075985] dark:text-[#7DD3FC]'
                  : 'border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-[#4B586B] dark:text-[#94A3B8]'
              }`}
            >
              <Snowflake className="w-4 h-4" />
              <span className="hidden sm:inline">Снег</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-pressed={darkMode}
              aria-label={darkMode ? 'Включить светлую тему' : 'Включить тёмную тему'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 sm:px-3 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-medium text-[#4B586B] dark:text-[#E2E8F0] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#FBBF24]" />
              ) : (
                <Moon className="w-4 h-4 text-[#1E3A8A]" />
              )}
              <span className="hidden sm:inline">
                {darkMode ? 'Светлая' : 'Тёмная'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={muted ? 'Включить звуковые эффекты' : 'Выключить звуковые эффекты'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 sm:px-3 rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#EFF3F7] dark:bg-[#161D28] text-xs font-medium text-[#4B586B] dark:text-[#A3ADB8] hover:text-[#18202C] dark:hover:text-[#F4F1EA] hover:border-[#9F1239] dark:hover:border-[#FB7185] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#9F1239] dark:text-[#FB7185]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#14532D] dark:text-[#34D399]" />
              )}
              <span className="hidden sm:inline">
                {muted ? 'Тихо' : 'Звук'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1">
        {booting ? (
          <div className="mx-auto max-w-4xl px-4 py-14 space-y-4">
            <div className="h-10 w-56 rounded-2xl bg-[#C2CEDC] dark:bg-[#1F2937] animate-pulse" />
            <div className="h-64 rounded-3xl bg-[#EFF3F7] dark:bg-[#161D28] border border-[#BDC9D7] dark:border-[#2A3546] animate-pulse" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${user ? 'in' : 'out'}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
            >
              {activeTab === 'admin' ? (
                <AdminView
                  isAdmin={isAdmin}
                  onAdminChanged={(next) => setIsAdmin(next)}
                  onRefreshGlobal={refreshGlobal}
                  onOpenPolls={() => setActiveTab('polls')}
                />
              ) : activeTab === 'wishlist' && (user || isAdmin) ? (
                <WishlistView
                  currentUser={user}
                  isAdmin={isAdmin}
                  onComposerOpenChange={setHideBottomNav}
                />
              ) : activeTab === 'polls' && (user || isAdmin) ? (
                <PollsView
                  currentUser={user}
                  isAdmin={isAdmin}
                  onPollsSeen={markPollsSeen}
                  onPollsChanged={() => void refreshNotifications()}
                />
              ) : activeTab === 'participants' && (user || isAdmin) ? (
                <ParticipantsView
                  currentUser={user}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              ) : !user ? (
                <AuthView
                  participantCount={game.participantCount}
                  onAuthenticated={handleAuthenticated}
                  onOpenAdminGate={() => setActiveTab('admin')}
                />
              ) : activeTab === 'santa' ? (
                <SantaHomeView
                  user={user}
                  game={game}
                  onGameUpdated={(next) => setGame(next)}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              ) : activeTab === 'chat' ? (
                <ChatView
                  unreadByChannel={{
                    to_recipient: unreadState.unseenChatByChannel.to_recipient.length,
                    to_santa: unreadState.unseenChatByChannel.to_santa.length,
                  }}
                  onChannelRead={markChatMessagesSeen}
                />
              ) : activeTab === 'profile' ? (
                <ProfileView
                  user={user}
                  onUserUpdated={(next) => setUser(next)}
                  onLogout={() => void handleLogout()}
                />
              ) : (
                <SantaHomeView
                  user={user}
                  game={game}
                  onGameUpdated={(next) => setGame(next)}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelect={(tab) => setActiveTab(tab)}
        isLoggedIn={Boolean(user)}
        isAdmin={isAdmin}
        hidden={hideBottomNav}
        chatBadgeCount={unreadState.chatBadgeCount}
        pollsBadgeCount={unreadState.pollsBadgeCount}
      />
    </div>
  );
}
