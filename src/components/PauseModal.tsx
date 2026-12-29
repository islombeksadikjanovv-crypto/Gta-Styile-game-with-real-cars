import { Play, Map, Wrench, Trophy, Settings, Home } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onMap: () => void;
  onGarage: () => void;
  onCareer: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  onResume,
  onMap,
  onGarage,
  onCareer,
  onSettings,
  onMainMenu,
}: PauseModalProps) {
  const buttons = [
    { label: 'Resume Game', icon: Play, onClick: onResume, primary: true },
    { label: 'World Map & GPS', icon: Map, onClick: onMap },
    { label: 'Garage & Tuning', icon: Wrench, onClick: onGarage },
    { label: 'Career Events', icon: Trophy, onClick: onCareer },
    { label: 'Settings', icon: Settings, onClick: onSettings },
    { label: 'Main Menu', icon: Home, onClick: onMainMenu },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="w-full max-w-sm rounded-lg border border-white/15 bg-[#0f1422] p-6">
        <h2 className="font-display text-2xl font-bold tracking-wider text-center mb-5">
          Paused
        </h2>
        <div className="flex flex-col gap-2">
          {buttons.map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.label}
                type="button"
                onClick={b.onClick}
                className={`flex items-center justify-center gap-2.5 py-2.5 rounded text-sm font-semibold cursor-pointer border ${
                  b.primary
                    ? 'bg-[#ec4899] hover:bg-[#db2777] border-pink-400 text-white'
                    : 'bg-white/5 hover:bg-white/12 border-white/15 text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {b.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
