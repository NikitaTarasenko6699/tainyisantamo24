import {
  BarChart3,
  Gift,
  HeartHandshake,
  MessageCircle,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import type { NavTab } from '../types';
import { soundFX } from '../utils/sounds';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  isLoggedIn: boolean;
  isAdmin: boolean;
  hidden?: boolean;
  chatBadgeCount?: number;
  pollsBadgeCount?: number;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof Gift;
}> = [
  { id: 'santa', label: 'Санта', icon: Gift },
  { id: 'wishlist', label: 'Вишлист', icon: HeartHandshake },
  { id: 'polls', label: 'Опросы', icon: BarChart3 },
  { id: 'participants', label: 'Участники', icon: Users },
  { id: 'chat', label: 'Чат', icon: MessageCircle },
  { id: 'profile', label: 'Профиль', icon: UserRound },
  { id: 'admin', label: 'Админ', icon: ShieldCheck },
];

export function BottomNav({
  activeTab,
  onSelect,
  isLoggedIn,
  isAdmin,
  hidden = false,
  chatBadgeCount = 0,
  pollsBadgeCount = 0,
}: BottomNavProps) {
  if (hidden) return null;

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!isLoggedIn) {
      return (
        item.id === 'santa' ||
        item.id === 'admin' ||
        (isAdmin &&
          (item.id === 'wishlist' ||
            item.id === 'polls' ||
            item.id === 'participants'))
      );
    }
    return true;
  });

  return (
    <nav
      aria-label="Основная навигация"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#BDC9D7] dark:border-[#2A3546] bg-[#E5EBF2]/95 dark:bg-[#111722]/95 backdrop-blur-md"
    >
      <div className="mx-auto max-w-4xl px-1 sm:px-3 pb-[env(safe-area-inset-bottom)]">
        <div
          className="grid items-center h-16"
          style={{
            gridTemplateColumns: `repeat(${visibleItems.length}, minmax(0, 1fr))`,
          }}
        >
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badgeCount =
              item.id === 'chat'
                ? chatBadgeCount
                : item.id === 'polls'
                  ? pollsBadgeCount
                  : 0;
            const badgeText = badgeCount > 99 ? '99+' : String(badgeCount);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundFX.tap();
                  onSelect(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                aria-label={
                  badgeCount > 0 ? `${item.label}, новых: ${badgeCount}` : item.label
                }
                className={`relative flex flex-col items-center justify-center min-h-[44px] py-1.5 px-0.5 rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'text-[#9F1239] dark:text-[#FB7185]'
                    : 'text-[#4B586B] dark:text-[#94A3B8] hover:text-[#18202C] dark:hover:text-[#F4F1EA]'
                }`}
              >
                <div className="relative">
                  <Icon
                    className="w-4 h-4 sm:w-5 sm:h-5"
                    strokeWidth={active ? 2.4 : 1.8}
                  />
                  {badgeCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#9F1239] dark:bg-[#E11D48] text-[10px] leading-none font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-[#E5EBF2] dark:ring-[#111722]">
                      {badgeText}
                    </span>
                  )}
                </div>
                <span className="mt-1 text-[9.5px] sm:text-[11px] font-semibold tracking-[-0.02em] sm:tracking-tight whitespace-nowrap shrink-0">
                  {item.label}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 w-6 h-0.5 rounded-full bg-[#9F1239] dark:bg-[#FB7185]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
