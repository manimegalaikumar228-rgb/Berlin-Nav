import { BERLIN_HUBS } from '../constants/transit';
import type { HubPreset } from '../types/transit';

interface HeaderBarProps {
  onSelectHub: (hub: HubPreset) => void;
  selectedStopId: string | null;
  isPaused: boolean;
  onTogglePause: () => void;
}

export function HeaderBar({
  onSelectHub,
  selectedStopId,
  isPaused,
  onTogglePause,
}: HeaderBarProps) {
  const quickHubs = BERLIN_HUBS.slice(0, 5);

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 z-20">
      {/* Zone 1: Brand wordmark (single text element) */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectHub(BERLIN_HUBS[0]);
        }}
        className="font-display text-base lg:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 text-slate-900 dark:text-white"
      >
        VBB Live Radar
      </a>

      {/* Zone 2: Concise Berlin hub navigation links */}
      <nav
        aria-label="Berlin transit hubs"
        className="hidden md:flex items-center gap-6 overflow-x-auto"
      >
        {quickHubs.map((hub) => {
          const isActive = selectedStopId === hub.id;
          return (
            <button
              key={hub.id}
              type="button"
              onClick={() => onSelectHub(hub)}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 pb-0.5 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xs ${
                isActive
                  ? 'border-sky-500 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {hub.shortLabel}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onTogglePause}
          className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            isPaused
              ? 'bg-sky-600 text-white hover:bg-sky-500'
              : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white'
          }`}
        >
          {isPaused ? 'Resume Radar' : 'Pause Radar'}
        </button>
      </div>
    </header>
  );
}
