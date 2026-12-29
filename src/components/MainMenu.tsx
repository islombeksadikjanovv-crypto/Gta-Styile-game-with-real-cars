import {
  Play,
  Trophy,
  Compass,
  Wrench,
  Car,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { MENU_SHOWCASE_IDS, VEHICLES, getVehicleById } from '../game/vehicles';

interface MainMenuProps {
  activeShowcaseIndex: number;
  onChangeShowcase: (idx: number) => void;
  onPlay: () => void;
  onCareer: () => void;
  onFreeRoam: () => void;
  onGarage: () => void;
  onCollection: () => void;
  onSettings: () => void;
  onExit: () => void;
  money: number;
  tierName: string;
}

export function MainMenu({
  activeShowcaseIndex,
  onChangeShowcase,
  onPlay,
  onCareer,
  onFreeRoam,
  onGarage,
  onCollection,
  onSettings,
  onExit,
  money,
  tierName,
}: MainMenuProps) {
  const showcaseCar = getVehicleById(MENU_SHOWCASE_IDS[activeShowcaseIndex % MENU_SHOWCASE_IDS.length]);

  const items = [
    { label: 'PLAY GAME', icon: Play, onClick: onPlay, primary: true, startAttr: true },
    { label: 'CAREER MODE', icon: Trophy, onClick: onCareer },
    { label: 'FREE ROAM', icon: Compass, onClick: onFreeRoam },
    { label: 'GARAGE', icon: Wrench, onClick: onGarage },
    { label: 'CAR COLLECTION', icon: Car, onClick: onCollection },
    { label: 'SETTINGS', icon: Settings, onClick: onSettings },
    { label: 'EXIT GAME', icon: LogOut, onClick: onExit },
  ];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle left-side scrim for crisp typography legibility over sunset */}
      <div
        className="pointer-events-none fixed inset-y-0 left-0 w-[480px] max-w-[85vw]"
        style={{
          background:
            'linear-gradient(90deg, rgba(11, 10, 24, 0.88) 0%, rgba(18, 12, 34, 0.62) 62%, rgba(18, 12, 34, 0) 100%)',
        }}
      />

      {/* Left Menu Column */}
      <div className="relative z-10 flex flex-col justify-center h-full px-8 sm:px-14 py-8 max-w-md pointer-events-auto">
        {/* Custom Inline SVG Sunset Emblem Wordmark */}
        <div className="mb-8">
          <svg
            viewBox="0 0 360 74"
            className="w-[290px] sm:w-[340px] h-auto"
            aria-label="Sunset Horizon"
          >
            <defs>
              <linearGradient id="miamiSun" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffb347" />
                <stop offset="55%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>
            <circle cx="30" cy="36" r="24" fill="url(#miamiSun)" />
            <rect x="4" y="38" width="52" height="3" fill="#130f26" />
            <rect x="4" y="45" width="52" height="3.5" fill="#130f26" />
            <rect x="4" y="53" width="52" height="4" fill="#130f26" />
            <text
              x="68"
              y="34"
              fill="#ffffff"
              fontFamily="Oxanium, sans-serif"
              fontWeight="700"
              fontSize="31"
              letterSpacing="3"
            >
              SUNSET
            </text>
            <text
              x="69"
              y="60"
              fill="#f472b6"
              fontFamily="Oxanium, sans-serif"
              fontWeight="600"
              fontSize="24"
              letterSpacing="6"
            >
              HORIZON
            </text>
          </svg>
          <div className="mt-2 flex items-center gap-3 text-xs tracking-wide text-pink-100/80 tabular-nums">
            <span>{tierName}</span>
            <span aria-hidden="true">·</span>
            <span>${money.toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span>{VEHICLES.length} Real 3D Cars</span>
          </div>
        </div>

        {/* 7 Working Menu Buttons */}
        <nav className="flex flex-col gap-2" aria-label="Main Menu">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                data-start={item.startAttr ? 'true' : undefined}
                onClick={item.onClick}
                className={`miami-menu-btn group flex items-center gap-3.5 px-5 py-3 text-left text-sm font-semibold tracking-wider whitespace-nowrap cursor-pointer border rounded-md focus-visible:outline-2 focus-visible:outline-pink-400 ${
                  item.primary
                    ? 'bg-[#ec4899] hover:bg-[#db2777] text-white border-[#f472b6]/80 shadow-lg'
                    : 'bg-[#120f24]/75 hover:bg-[#231942]/90 text-white/95 border-white/15 hover:border-pink-400/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Flat single-line control hint */}
        <p className="mt-6 text-[11px] text-white/65 tracking-wide whitespace-nowrap">
          WASD Drive · Space Handbrake · E Enter/Exit · M Map · Esc Pause
        </p>
      </div>

      {/* Bottom-Right Showcase Car Rotator */}
      <div className="fixed bottom-6 right-6 z-20 flex items-center gap-3 px-4 py-2.5 rounded-md border border-white/15 bg-[#120f24]/82 pointer-events-auto">
        <button
          type="button"
          aria-label="Previous showcase vehicle"
          onClick={() => onChangeShowcase(activeShowcaseIndex - 1)}
          className="p-1 text-white/80 hover:text-pink-400 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="min-w-[145px] text-center">
          <div className="font-display text-sm font-bold text-white tracking-wider">
            {showcaseCar.name}
          </div>
          <div className="text-[10px] text-pink-200/80">
            {showcaseCar.physics.powerHp} HP · {showcaseCar.physics.maxSpeedKmh} km/h
          </div>
        </div>
        <button
          type="button"
          aria-label="Next showcase vehicle"
          onClick={() => onChangeShowcase(activeShowcaseIndex + 1)}
          className="p-1 text-white/80 hover:text-pink-400 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
