import { useState } from 'react';
import { X, Settings as SettingsIcon } from 'lucide-react';
import { GameSettings, WeatherMode, DEFAULT_KEY_BINDINGS, KeyBindings } from '../game/saveData';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const KEY_LABELS: Array<{ field: keyof KeyBindings; label: string }> = [
  { field: 'forward', label: 'Accelerate / Forward' },
  { field: 'backward', label: 'Brake / Reverse' },
  { field: 'left', label: 'Turn Left' },
  { field: 'right', label: 'Turn Right' },
  { field: 'handbrake', label: 'Handbrake / Jump' },
  { field: 'nitro', label: 'Nitro / Sprint' },
  { field: 'interact', label: 'Enter/Exit / Interact' },
  { field: 'camera', label: 'Switch Camera' },
  { field: 'doors', label: 'Open/Close Doors' },
  { field: 'map', label: 'World Map' },
];

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const [rebinding, setRebinding] = useState<keyof KeyBindings | null>(null);

  const handleRebind = (field: keyof KeyBindings) => {
    setRebinding(field);
    const listener = (e: KeyboardEvent) => {
      e.preventDefault();
      window.removeEventListener('keydown', listener);
      setRebinding(null);
      onChange({
        ...settings,
        keyBindings: { ...settings.keyBindings, [field]: e.code },
      });
    };
    window.addEventListener('keydown', listener);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl rounded-lg border border-white/15 bg-[#0f1422] overflow-hidden max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <SettingsIcon className="w-5 h-5 text-cyan-400" />
            <h2 className="font-display text-lg font-bold tracking-wider">Settings & Controls</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded border border-white/15 hover:border-pink-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-5 text-sm">
          {/* Weather & Time of Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-white/75 mb-1.5">Weather</label>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    ['clear', 'Sunny'],
                    ['sunset', 'Sunset'],
                    ['cloudy', 'Cloudy'],
                    ['rain', 'Rain'],
                    ['heavy_rain', 'Heavy'],
                    ['fog', 'Fog'],
                    ['wind', 'Windy'],
                    ['storm', 'Storm'],
                  ] as Array<[WeatherMode, string]>
                ).map(([w, label]) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onChange({ ...settings, weather: w })}
                    className={`py-1.5 rounded text-[11px] font-semibold cursor-pointer border ${
                      settings.weather === w
                        ? 'bg-pink-500 border-pink-400 text-white'
                        : 'border-white/15 bg-white/5 text-white/75'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/75 mb-1.5 tabular-nums">
                Time of Day ({Math.floor(settings.timeOfDay)}:00)
              </label>
              <input
                type="range"
                min={0}
                max={23.9}
                step={0.1}
                value={settings.timeOfDay}
                onChange={(e) => onChange({ ...settings, timeOfDay: Number(e.target.value), autoCycleTime: false })}
                className="w-full accent-pink-500"
              />
              <label className="mt-1 flex items-center gap-2 text-xs text-white/65 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoCycleTime}
                  onChange={(e) => onChange({ ...settings, autoCycleTime: e.target.checked })}
                />
                Dynamic 24-hour cycle
              </label>
            </div>
          </div>

          {/* Transmission & Audio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-center justify-between p-3 rounded border border-white/10 bg-white/5 cursor-pointer">
              <div>
                <div className="font-semibold text-xs text-white">Manual Transmission</div>
                <div className="text-[11px] text-white/55">Q shift up · R shift down</div>
              </div>
              <input
                type="checkbox"
                checked={settings.manualTransmission}
                onChange={(e) => onChange({ ...settings, manualTransmission: e.target.checked })}
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded border border-white/10 bg-white/5 cursor-pointer">
              <div>
                <div className="font-semibold text-xs text-white">Mute All Audio</div>
                <div className="text-[11px] text-white/55">Engine, synthwave & SFX</div>
              </div>
              <input
                type="checkbox"
                checked={settings.audioMuted}
                onChange={(e) => onChange({ ...settings, audioMuted: e.target.checked })}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-white/75 mb-1 tabular-nums">
                Music Volume ({Math.round(settings.musicVolume * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => onChange({ ...settings, musicVolume: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs text-white/75 mb-1 tabular-nums">
                Effects Volume ({Math.round(settings.sfxVolume * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Customizable Keyboard Controls */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-semibold text-white/80">PC Key Bindings</div>
              <button
                type="button"
                onClick={() => onChange({ ...settings, keyBindings: { ...DEFAULT_KEY_BINDINGS } })}
                className="text-[11px] text-cyan-300 hover:underline cursor-pointer"
              >
                Reset defaults
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {KEY_LABELS.map(({ field, label }) => (
                <div key={field} className="flex items-center justify-between px-3 py-1.5 rounded bg-white/5 border border-white/10">
                  <span className="text-xs text-white/80">{label}</span>
                  <button
                    type="button"
                    onClick={() => handleRebind(field)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer border ${
                      rebinding === field
                        ? 'border-pink-400 bg-pink-500/30 text-white'
                        : 'border-white/15 bg-black/40 text-cyan-300'
                    }`}
                  >
                    {rebinding === field ? 'Press key…' : settings.keyBindings[field].replace('Key', '').replace('Left', '')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
