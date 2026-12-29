import { useRef, useState } from 'react';
import {
  X,
  Check,
  Lock,
  Palette,
  Wrench,
  Gauge,
  ShoppingCart,
  Upload,
  RotateCw,
  Trash2,
  ExternalLink,
  Box,
  Sparkles,
  Car,
} from 'lucide-react';
import {
  VEHICLES,
  VehicleCategory,
  VehicleCustomization,
  PAINT_SWATCHES,
  WHEEL_OPTIONS,
  SPOILER_OPTIONS,
  createDefaultCustomization,
  computeUpgradedPhysics,
  getUpgradeCost,
  getSellValue,
} from '../game/vehicles';

interface GarageModalProps {
  mode: 'garage' | 'collection';
  money: number;
  careerTier: number;
  ownedIds: string[];
  selectedId: string;
  customizations: Record<string, VehicleCustomization>;
  activePreviewId: string;
  onPreviewVehicle: (id: string, cust: VehicleCustomization) => void;
  onUpdateCustomization: (id: string, cust: VehicleCustomization, cost: number) => void;
  onBuyVehicle: (id: string, price: number) => void;
  onSellVehicle: (id: string, value: number) => void;
  onSelectVehicle: (id: string) => void;
  importedGlbName: string | null;
  onImportGlb: (id: string, file: File) => void;
  onFlipGlb: (id: string) => void;
  onRemoveGlb: (id: string) => void;
  onClose: () => void;
}

const CATEGORIES: Array<'All' | VehicleCategory> = [
  'All',
  ...Array.from(new Set(VEHICLES.map((v) => v.category))),
];

function shortCategoryLabel(c: 'All' | VehicleCategory): string {
  if (c === 'All') return `All (${VEHICLES.length})`;
  if (c === 'Supercar & GT') return 'Supercar';
  if (c === 'Hypercar') return 'Hypercar';
  if (c === 'JDM & Drift') return 'JDM';
  return 'Classic';
}

export function GarageModal({
  mode,
  money,
  careerTier,
  ownedIds,
  selectedId,
  customizations,
  activePreviewId,
  onPreviewVehicle,
  onUpdateCustomization,
  onBuyVehicle,
  onSellVehicle,
  onSelectVehicle,
  importedGlbName,
  onImportGlb,
  onFlipGlb,
  onRemoveGlb,
  onClose,
}: GarageModalProps) {
  const [catFilter, setCatFilter] = useState<'All' | VehicleCategory>('All');
  const [tab, setTab] = useState<'paint' | 'tuning'>('paint');
  const [viewMode, setViewMode] = useState<'sketchfab' | 'mesh'>('mesh');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = VEHICLES.filter((v) => catFilter === 'All' || v.category === catFilter);
  const car = VEHICLES.find((v) => v.id === activePreviewId) ?? VEHICLES[0];
  const isOwned = ownedIds.includes(car.id);
  const isSelected = selectedId === car.id;
  const isUnlocked = careerTier >= car.unlockTier || isOwned;
  const cust = customizations[car.id] ?? createDefaultCustomization(car);
  const stats = computeUpgradedPhysics(car.physics, cust);
  const sellValue = getSellValue(car, cust);

  const hasSketchfabEmbed = Boolean(car.sketchfab.embedUrl);
  const showSketchfabEmbed = viewMode === 'sketchfab' && hasSketchfabEmbed;
  const embedSrc = hasSketchfabEmbed
    ? `${car.sketchfab.embedUrl}?autostart=0&ui_theme=dark&ui_hint=0&ui_stop=0&ui_settings=0&ui_inspector=0&ui_ar=0&ui_vr=0&ui_help=0`
    : '';

  const handleSelectCar = (id: string) => {
    const spec = VEHICLES.find((v) => v.id === id)!;
    onPreviewVehicle(id, customizations[id] ?? createDefaultCustomization(spec));
  };

  const applyUpgrade = (
    key: 'engineLevel' | 'brakeLevel' | 'suspensionLevel' | 'tiresLevel' | 'bodyKitLevel',
    cat: 'engine' | 'brakes' | 'suspension' | 'tires' | 'bodykit',
    maxLvl: number,
  ) => {
    const curLvl = cust[key];
    if (curLvl >= maxLvl) return;
    const cost = getUpgradeCost(curLvl, cat);
    if (money < cost) return;
    const next = { ...cust, [key]: curLvl + 1 };
    onUpdateCustomization(car.id, next, cost);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none p-4 sm:p-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 pointer-events-auto flex-wrap">
        <div className="px-4 py-2 rounded-md border border-white/15 bg-[#0e1320]/95 flex items-center gap-3">
          <Wrench className="w-5 h-5 text-orange-400" />
          <div>
            <h2 className="font-display text-lg font-bold tracking-wider leading-tight">
              {mode === 'collection' ? 'Real 3D Car Collection' : '3D Garage Showroom'}
            </h2>
            <div className="text-[11px] text-white/65">
              {VEHICLES.length} bundled CC-licensed real 3D .GLB cars
            </div>
          </div>
        </div>

        {/* Center Preview Toggle */}
        <div className="flex items-center gap-1 p-1 rounded-md border border-white/15 bg-[#0e1320]/95">
          {hasSketchfabEmbed && (
            <button
              type="button"
              onClick={() => setViewMode('sketchfab')}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                showSketchfabEmbed
                  ? 'bg-pink-500 text-white'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Sketchfab 3D
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode('mesh')}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              !showSketchfabEmbed
                ? 'bg-cyan-500 text-[#04131c]'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            Real 3D .GLB
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-md border border-white/15 bg-[#0e1320]/95 font-display text-lg font-bold text-emerald-400 tabular-nums">
            ${money.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garage"
            className="flex items-center gap-2 px-4 py-2 rounded-md border border-white/20 bg-[#0e1320]/95 hover:border-pink-400 text-sm font-semibold cursor-pointer"
          >
            <X className="w-4 h-4" />
            Drive
          </button>
        </div>
      </div>

      {/* Side Split + Live Center Sketchfab Embed */}
      <div className="flex-1 flex items-center justify-between gap-4 min-h-0 my-3">
        {/* Left: Free Sketchfab Vehicle List */}
        <div className="pointer-events-auto w-[275px] max-h-[74vh] rounded-md border border-white/15 bg-[#0e1320]/95 flex flex-col overflow-hidden shrink-0">
          <div className="p-2 border-b border-white/10 flex flex-wrap gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-2 py-1 text-[10px] font-semibold rounded cursor-pointer whitespace-nowrap ${
                  catFilter === c ? 'bg-pink-500 text-white' : 'bg-white/5 text-white/70 hover:text-white'
                }`}
              >
                {shortCategoryLabel(c)}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1.5">
            {filtered.map((v) => {
              const owned = ownedIds.includes(v.id);
              const active = v.id === car.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelectCar(v.id)}
                  className={`flex items-center gap-2.5 p-1.5 rounded text-left text-xs cursor-pointer border ${
                    active
                      ? 'bg-pink-500/25 border-pink-400 text-white'
                      : 'border-transparent bg-white/5 hover:bg-white/10 text-white/85'
                  }`}
                >
                  {v.sketchfab.thumbnail ? (
                    <img
                      src={v.sketchfab.thumbnail}
                      alt={v.name}
                      loading="lazy"
                      className="w-12 h-9 rounded object-cover shrink-0 bg-[#14192a]"
                    />
                  ) : (
                    <div
                      className="w-12 h-9 rounded shrink-0 bg-[#14192a] flex items-center justify-center border border-white/10"
                      style={{
                        background: `linear-gradient(135deg, ${v.defaultColor}33 0%, #14192a 75%)`,
                      }}
                    >
                      <Car className="w-5 h-5" style={{ color: v.defaultColor }} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-bold tracking-wide truncate text-[11px]">{v.name}</div>
                    <div className="text-[10px] text-white/55 truncate">
                      {v.physics.powerHp} HP · {v.physics.drivetrain}
                    </div>
                  </div>
                  <div className="text-right tabular-nums text-[10px] font-semibold shrink-0 pr-1">
                    {owned ? (
                      <span className="text-emerald-400">Owned</span>
                    ) : (
                      <span className="text-amber-300">${(v.price / 1000).toFixed(0)}k</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Real Interactive Sketchfab 3D Model Viewer (or clear window for Three.js turntable) */}
        <div
          className={`flex-1 h-full max-h-[72vh] flex flex-col items-center min-w-0 ${
            showSketchfabEmbed ? 'justify-center' : 'justify-end'
          }`}
        >
          {showSketchfabEmbed ? (
            <div className="pointer-events-auto w-full h-full max-w-[680px] rounded-md border border-white/15 bg-[#090c14] overflow-hidden flex flex-col shadow-2xl">
              <div className="flex-1 relative min-h-[260px]">
                <iframe
                  key={car.sketchfab.uid}
                  title={car.sketchfab.viewerUrl}
                  src={embedSrc}
                  className="absolute inset-0 w-full h-full border-0"
                  allow="autoplay; fullscreen; xr-spatial-tracking"
                />
              </div>
              <div className="px-3 py-1.5 bg-[#0d111d] border-t border-white/10 flex items-center justify-between gap-2 text-[10px] text-white/70">
                <div className="truncate">
                  <span className="text-white/90 font-semibold">{car.inspiration}</span>
                  {' · by '}
                  <a
                    href={car.sketchfab.authorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-300 hover:underline"
                  >
                    {car.sketchfab.author}
                  </a>
                  {' · Free ('}
                  {car.sketchfab.license}
                  {')'}
                </div>
                <a
                  href={car.sketchfab.viewerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 flex items-center gap-1 text-pink-300 hover:text-pink-200 font-semibold"
                >
                  Open on Sketchfab
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-white/75 bg-[#0e1320]/85 border border-white/10 px-3 py-1 rounded">
              {importedGlbName
                ? `${importedGlbName} · ${car.sketchfab.license} · Drag background to orbit`
                : 'Drag background to orbit real 3D model'}
            </div>
          )}
        </div>

        {/* Right: Vehicle Spec & Customization Controls */}
        <div className="pointer-events-auto w-[295px] max-h-[74vh] rounded-md border border-white/15 bg-[#0e1320]/95 flex flex-col overflow-hidden shrink-0">
          <div className="p-3.5 border-b border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-white truncate">{car.name}</h3>
              <span className="text-[10px] text-cyan-300 font-semibold shrink-0">{car.physics.drivetrain}</span>
            </div>
            <div className="text-[10px] font-semibold text-pink-300/90 mt-0.5 truncate">
              by {car.sketchfab.author} · {car.sketchfab.likes} likes · {(car.sketchfab.faces / 1000).toFixed(0)}k tris
            </div>
            <p className="text-[11px] text-white/65 mt-1 leading-snug">{car.description}</p>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="p-1.5 rounded bg-white/5">
                <div className="text-[9px] text-white/55">POWER</div>
                <div className="font-display text-sm font-bold text-white">{stats.powerHp}</div>
              </div>
              <div className="p-1.5 rounded bg-white/5">
                <div className="text-[9px] text-white/55">TOP KM/H</div>
                <div className="font-display text-sm font-bold text-white">{stats.maxSpeedKmh}</div>
              </div>
              <div className="p-1.5 rounded bg-white/5">
                <div className="text-[9px] text-white/55">MASS KG</div>
                <div className="font-display text-sm font-bold text-white">{car.physics.massKg}</div>
              </div>
            </div>
          </div>

          {isOwned ? (
            <>
              <div className="flex border-b border-white/10">
                <button
                  type="button"
                  onClick={() => setTab('paint')}
                  className={`flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'paint' ? 'text-pink-300 border-b-2 border-pink-400' : 'text-white/60'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" /> Styling
                </button>
                <button
                  type="button"
                  onClick={() => setTab('tuning')}
                  className={`flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'tuning' ? 'text-cyan-300 border-b-2 border-cyan-400' : 'text-white/60'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" /> Upgrades
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3">
                {tab === 'paint' ? (
                  <>
                    <div>
                      <div className="text-[11px] font-semibold text-white/80 mb-1.5">Paint Color</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {PAINT_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Paint ${hex}`}
                            onClick={() => {
                              setViewMode('mesh');
                              onUpdateCustomization(car.id, { ...cust, paintColor: hex }, 0);
                            }}
                            className={`h-7 rounded border-2 cursor-pointer ${
                              cust.paintColor === hex ? 'border-white scale-105' : 'border-white/20'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-semibold text-white/80 mb-1.5">Wheels</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {WHEEL_OPTIONS.map((w, idx) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              setViewMode('mesh');
                              onUpdateCustomization(car.id, { ...cust, wheelIndex: idx }, 0);
                            }}
                            className={`px-2 py-1.5 text-[10px] rounded border cursor-pointer text-left truncate ${
                              cust.wheelIndex === idx
                                ? 'bg-pink-500/25 border-pink-400 text-white'
                                : 'border-white/10 bg-white/5 text-white/75'
                            }`}
                          >
                            {w.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-semibold text-white/80 mb-1.5">Rear Wing</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SPOILER_OPTIONS.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setViewMode('mesh');
                              onUpdateCustomization(car.id, { ...cust, spoilerIndex: idx }, 0);
                            }}
                            className={`px-2 py-1.5 text-[10px] rounded border cursor-pointer text-left truncate ${
                              cust.spoilerIndex === idx
                                ? 'bg-cyan-500/25 border-cyan-400 text-white'
                                : 'border-white/10 bg-white/5 text-white/75'
                            }`}
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    {[
                      { label: 'Engine', key: 'engineLevel' as const, cat: 'engine' as const, max: 3 },
                      { label: 'Brakes', key: 'brakeLevel' as const, cat: 'brakes' as const, max: 3 },
                      { label: 'Suspension', key: 'suspensionLevel' as const, cat: 'suspension' as const, max: 3 },
                      { label: 'Tires', key: 'tiresLevel' as const, cat: 'tires' as const, max: 3 },
                      { label: 'Body Kit', key: 'bodyKitLevel' as const, cat: 'bodykit' as const, max: 2 },
                    ].map((u) => {
                      const lvl = cust[u.key];
                      const maxed = lvl >= u.max;
                      const cost = getUpgradeCost(lvl, u.cat);
                      return (
                        <div
                          key={u.label}
                          className="flex items-center justify-between p-2 rounded bg-white/5 border border-white/10"
                        >
                          <div>
                            <div className="text-xs font-semibold text-white">{u.label}</div>
                            <div className="text-[10px] text-white/55">Stage {lvl}/{u.max}</div>
                          </div>
                          <button
                            type="button"
                            disabled={maxed || money < cost}
                            onClick={() => applyUpgrade(u.key, u.cat, u.max)}
                            className={`px-2.5 py-1 rounded text-[11px] font-bold tabular-nums ${
                              maxed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : money >= cost
                                  ? 'bg-cyan-500 hover:bg-cyan-400 text-[#051018] cursor-pointer'
                                  : 'bg-white/10 text-white/35'
                            }`}
                          >
                            {maxed ? 'MAX' : `$${cost.toLocaleString()}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-white/10 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onSelectVehicle(car.id)}
                  className={`w-full py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-300'
                      : 'bg-pink-500 hover:bg-pink-400 text-white'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {isSelected ? 'Currently Active' : 'Select & Drive'}
                </button>
                {ownedIds.length > 1 && car.price > 0 && (
                  <button
                    type="button"
                    onClick={() => onSellVehicle(car.id, sellValue)}
                    className="w-full py-1.5 rounded border border-red-400/40 hover:bg-red-500/20 text-red-200 text-[11px] font-semibold cursor-pointer tabular-nums"
                  >
                    Sell Vehicle (+${sellValue.toLocaleString()})
                  </button>
                )}

                <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                  <a
                    href={car.sketchfab.viewerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-1.5 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-white/85 text-[10px] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Download Free .GLB from Sketchfab
                  </a>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".glb,.gltf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setViewMode('mesh');
                        onImportGlb(car.id, file);
                      }
                      e.target.value = '';
                    }}
                  />
                  {importedGlbName ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFlipGlb(car.id)}
                        title="Flip forward direction 180°"
                        className="flex-1 py-1.5 px-2 rounded border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer truncate"
                      >
                        <RotateCw className="w-3 h-3 shrink-0" />
                        Flip
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 py-1.5 px-2 rounded border border-white/20 bg-white/5 hover:bg-white/10 text-white/85 text-[10px] font-semibold truncate cursor-pointer"
                        title={importedGlbName}
                      >
                        Swap .GLB
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveGlb(car.id)}
                        aria-label="Reset to built-in car model"
                        title="Reset to built-in 3D model"
                        className="p-1.5 rounded border border-red-400/35 bg-red-500/10 hover:bg-red-500/25 text-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-1.5 rounded border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import .GLB to Drive
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="p-4 flex-1 flex flex-col justify-end gap-2">
              {!isUnlocked ? (
                <div className="p-3 rounded border border-amber-400/40 bg-amber-500/10 text-xs text-amber-200 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  Reach Career Tier {car.unlockTier + 1} to unlock purchase.
                </div>
              ) : null}
              <a
                href={car.sketchfab.viewerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-1.5 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-white/85 text-[11px] font-semibold flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Free Model on Sketchfab
              </a>
              <button
                type="button"
                disabled={!isUnlocked || money < car.price}
                onClick={() => onBuyVehicle(car.id, car.price)}
                className={`w-full py-2.5 rounded text-sm font-bold flex items-center justify-center gap-2 tabular-nums ${
                  isUnlocked && money >= car.price
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#04140e] cursor-pointer'
                    : 'bg-white/10 text-white/40'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                Buy for ${car.price.toLocaleString()}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
