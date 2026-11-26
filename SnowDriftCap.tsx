interface SnowDriftCapProps {
  variant?: 'soft' | 'deep';
}

export function SnowDriftCap({ variant = 'soft' }: SnowDriftCapProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-[1px] left-0 right-0 z-10 overflow-hidden leading-none select-none"
    >
      <svg
        viewBox="0 0 1200 32"
        preserveAspectRatio="none"
        className={`w-full drop-shadow-[0_2px_3px_rgba(71,85,105,0.22)] dark:drop-shadow-none ${variant === 'deep' ? 'h-5 sm:h-6' : 'h-4 sm:h-5'}`}
      >
        <path
          d="M0,0 L1200,0 L1200,12 C1120,26 1050,6 960,16 C870,26 780,8 690,18 C600,28 510,7 420,16 C330,25 230,9 140,19 C70,27 25,14 0,18 Z"
          className="fill-[#C8D6E5] dark:fill-[#DCE6F2] opacity-95"
        />
        <path
          d="M0,0 L1200,0 L1200,8 C1130,19 1045,4 960,12 C865,21 785,5 690,13 C595,22 505,4 420,11 C325,19 235,5 140,14 C75,20 28,10 0,13 Z"
          className="fill-white dark:fill-[#F8FAFC]"
        />
      </svg>
    </div>
  );
}
