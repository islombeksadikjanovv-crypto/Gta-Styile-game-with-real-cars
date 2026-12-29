import { useEffect, useRef } from 'react';
import {
  Map,
  Volume2,
  VolumeX,
  Pause,
  Camera,
  DoorOpen,
  Star,
  Navigation,
  Fuel,
  Shield,
  Wrench,
} from 'lucide-react';
import { HudSnapshot } from '../game/engine';
import { ROAD_GRID_LINES, WORLD_POIS } from '../game/worldData';

interface GameHUDProps {
  hud: HudSnapshot;
  money: number;
  reputation: number;
  tierName: string;
  muted: boolean;
  gpsRoute: Array<{ x: number; z: number }>;
  trafficBlips: Array<{ x: number; z: number; isPolice: boolean }>;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onOpenMap: () => void;
  onCycleCamera: () => void;
  onToggleDoors: () => void;
  onOpenGarage: () => void;
  onInteract: () => void;
}

export function GameHUD({
  hud,
  money,
  reputation,
  tierName,
  muted,
  gpsRoute,
  trafficBlips,
  onToggleMute,
  onOpenPause,
  onOpenMap,
  onCycleCamera,
  onToggleDoors,
  onOpenGarage,
  onInteract,
}: GameHUDProps) {
  const miniRef = useRef<HTMLCanvasElement | null>(null);

  // Real-time rotating GTA-style Mini-Map using EXACT unified world coordinates
  useEffect(() => {
    const canvas = miniRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.27; // pixels per world meter (~650m radar view)
    ctx.clearRect(0, 0, w, h);

    // Base land & ocean
    ctx.fillStyle = '#182430';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    // Rotate so player's heading always points UP on the minimap
    ctx.rotate(hud.heading - Math.PI);

    const drawLine = (x1: number, z1: number, x2: number, z2: number) => {
      ctx.beginPath();
      ctx.moveTo((x1 - hud.playerX) * scale, (z1 - hud.playerZ) * scale);
      ctx.lineTo((x2 - hud.playerX) * scale, (z2 - hud.playerZ) * scale);
      ctx.stroke();
    };

    // Ocean shoreline strip
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect((-1000 - hud.playerX) * scale, (685 - hud.playerZ) * scale, 2000 * scale, 500 * scale);

    // Park green patch
    ctx.fillStyle = '#1f4e34';
    ctx.fillRect((-175 - hud.playerX) * scale, (125 - hud.playerZ) * scale, 170 * scale, 170 * scale);

    // Actual world road grid
    ctx.lineCap = 'round';
    ROAD_GRID_LINES.forEach((coord) => {
      ctx.strokeStyle = Math.abs(coord) === 600 ? '#64748b' : '#475569';
      ctx.lineWidth = Math.abs(coord) === 600 ? 6 : 4.5;
      drawLine(-610, coord, 610, coord);
      drawLine(coord, -610, coord, 610);
    });

    // GPS active route line (road-following!)
    if (gpsRoute.length > 1) {
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      gpsRoute.forEach((pt, i) => {
        const px = (pt.x - hud.playerX) * scale;
        const pz = (pt.z - hud.playerZ) * scale;
        if (i === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      });
      ctx.stroke();
    }

    // Real POI markers
    WORLD_POIS.forEach((poi) => {
      const px = (poi.x - hud.playerX) * scale;
      const pz = (poi.z - hud.playerZ) * scale;
      if (Math.hypot(px, pz) > w * 0.65) return;
      ctx.fillStyle =
        poi.kind === 'garage'
          ? '#f97316'
          : poi.kind === 'dealership'
            ? '#06b6d4'
            : poi.kind === 'gas_station'
              ? '#22c55e'
              : poi.kind === 'race_event'
                ? '#ec4899'
                : '#facc15';
      ctx.beginPath();
      ctx.arc(px, pz, poi.kind === 'race_event' ? 3.8 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Traffic & Police blips
    trafficBlips.forEach((b) => {
      const px = (b.x - hud.playerX) * scale;
      const pz = (b.z - hud.playerZ) * scale;
      if (Math.hypot(px, pz) > w * 0.6) return;
      ctx.fillStyle = b.isPolice ? (hud.wantedLevel > 0 ? '#ef4444' : '#3b82f6') : '#94a3b8';
      ctx.fillRect(px - 1.6, pz - 1.6, 3.2, 3.2);
    });

    ctx.restore();

    // Player chevron arrow centered
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 7);
    ctx.lineTo(w / 2 + 5.5, h / 2 + 6);
    ctx.lineTo(w / 2, h / 2 + 3);
    ctx.lineTo(w / 2 - 5.5, h / 2 + 6);
    ctx.closePath();
    ctx.fill();
  }, [hud, gpsRoute, trafficBlips]);

  const hours = Math.floor(hud.timeOfDay);
  const mins = Math.floor((hud.timeOfDay - hours) * 60);
  const clockStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const gearLabel = hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : String(hud.gear);
  const rpmPct = Math.min(100, Math.max(5, ((hud.rpm - 900) / 7600) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row: District + Active Event / Money & Utilities */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Location & Active Race Banner */}
        <div className="flex flex-col gap-2">
          <div className="px-3.5 py-2 rounded-md border border-white/15 bg-[#0d101b]/80">
            <div className="font-display text-sm font-bold tracking-wider text-white">
              {hud.regionName}
            </div>
            <div className="text-[11px] text-white/70 tabular-nums">
              {clockStr} · {hud.timeLabel} · {hud.weatherLabel}
            </div>
          </div>

          {hud.activeCityEventTitle && !hud.activeEventTitle && (
            <div className="px-3.5 py-1.5 rounded-md border border-amber-400/50 bg-[#1a150b]/86 max-w-[235px]">
              <div className="text-[11px] font-semibold text-amber-300 tracking-wide">
                {hud.activeCityEventTitle}
              </div>
              {hud.activeCityEventDetail && (
                <div className="text-[10px] text-white/70 leading-tight mt-0.5">
                  {hud.activeCityEventDetail}
                </div>
              )}
            </div>
          )}

          {hud.activeEventTitle && (
            <div className="px-4 py-2 rounded-md border border-pink-400/70 bg-[#1a0d26]/90">
              <div className="text-xs font-semibold text-pink-300 tracking-wide">
                {hud.activeEventTitle}
              </div>
              <div className="font-display text-lg font-bold text-white tabular-nums">
                {hud.eventCheckpointIdx + 1}/{hud.eventCheckpointTotal} Checkpoints · {hud.eventTimeLeft}s
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Economy, Wanted Stars, & Utility Icon Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-md border border-white/15 bg-[#0d101b]/82 text-right tabular-nums">
              <div className="font-display text-lg font-bold text-emerald-400 leading-tight">
                ${money.toLocaleString()}
              </div>
              <div className="text-[10px] text-white/70">
                {tierName} · {reputation} REP
              </div>
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open Garage"
                onClick={(e) => { e.currentTarget.blur(); onOpenGarage(); }}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/15 bg-[#0d101b]/82 text-white hover:border-orange-400 hover:text-orange-400 cursor-pointer"
                title="Garage"
              >
                <Wrench className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open World Map"
                onClick={(e) => { e.currentTarget.blur(); onOpenMap(); }}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/15 bg-[#0d101b]/82 text-white hover:border-cyan-400 hover:text-cyan-400 cursor-pointer"
                title="World Map (M)"
              >
                <Map className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Switch Camera"
                onClick={(e) => { e.currentTarget.blur(); onCycleCamera(); }}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/15 bg-[#0d101b]/82 text-white hover:border-pink-400 hover:text-pink-400 cursor-pointer"
                title="Camera (C)"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Toggle Doors"
                onClick={(e) => { e.currentTarget.blur(); onToggleDoors(); }}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/15 bg-[#0d101b]/82 text-white hover:border-pink-400 hover:text-pink-400 cursor-pointer"
                title="Doors (O)"
              >
                <DoorOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                onClick={(e) => { e.currentTarget.blur(); onToggleMute(); }}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/15 bg-[#0d101b]/82 text-white hover:border-pink-400 hover:text-pink-400 cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Game"
                onClick={(e) => { e.currentTarget.blur(); onOpenPause(); }}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/15 bg-[#0d101b]/82 text-white hover:border-pink-400 hover:text-pink-400 cursor-pointer"
                title="Pause (Esc)"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Police Wanted Level Stars */}
          {hud.wantedLevel > 0 && (
            <div className="flex items-center gap-1 px-3 py-1 rounded-md border border-red-500/60 bg-[#2a0b11]/88">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-4 h-4 ${
                    n <= hud.wantedLevel ? 'text-amber-400 fill-amber-400' : 'text-white/25'
                  }`}
                />
              ))}
              <span className="ml-1.5 text-[11px] font-semibold text-red-200 tracking-wide">
                Wanted
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Rotating Real Mini-Map (Left) · Interact Prompt (Center) · Speedometer (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Real Mini-Map + GPS Banner */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          {hud.gpsDistanceM > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-cyan-400/50 bg-[#0d101b]/88 max-w-[210px]">
              <Navigation className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-white truncate">
                  {hud.gpsInstruction}
                </div>
                <div className="text-[10px] text-cyan-300 tabular-nums">
                  {hud.gpsDistanceM}m · {hud.gpsTargetName}
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.currentTarget.blur(); onOpenMap(); }}
            aria-label="Expand full world map"
            className="relative overflow-hidden rounded-md border-2 border-white/25 bg-[#0d101b] cursor-pointer hover:border-cyan-400 transition-colors"
            style={{ width: 176, height: 140 }}
          >
            <canvas ref={miniRef} width={176} height={140} className="block w-full h-full" />
            <span className="absolute bottom-1 right-1.5 text-[9px] font-semibold text-white/80 hud-text-shadow">
              M · Map
            </span>
          </button>
        </div>

        {/* Center Interact Prompt */}
        {hud.nearbyPoi && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto mb-2 px-4 py-2 rounded-md border border-pink-400/70 bg-[#140d21]/92 text-sm font-semibold text-white cursor-pointer hover:bg-[#ec4899] transition-colors"
          >
            [E] {hud.nearbyPoi.kind === 'gas_station'
              ? 'Refuel & Repair'
              : hud.nearbyPoi.kind === 'car_wash'
                ? 'Car Wash & Full Repair'
                : hud.nearbyPoi.kind === 'choyxona' || hud.nearbyPoi.kind === 'cafe' || hud.nearbyPoi.kind === 'restaurant'
                  ? `Visit ${hud.nearbyPoi.name}`
                  : hud.nearbyPoi.kind === 'race_event'
                    ? 'Start Race'
                    : `Enter ${hud.nearbyPoi.name}`}
          </button>
        )}

        {/* Bottom-Right: Speedometer / Tachometer / Gear / Nitro / Fuel / Condition */}
        <div className="min-w-[205px] px-4 py-3 rounded-md border border-white/15 bg-[#0d101b]/85 tabular-nums">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-[10px] font-semibold text-pink-300 tracking-wide">
                {hud.inCar ? hud.vehicleName : 'On Foot'}
              </div>
              <div className="font-display text-4xl font-bold text-white leading-none">
                {hud.inCar ? hud.speedKmh : '—'}
              </div>
              <div className="text-[10px] text-white/60 mt-0.5">
                {hud.inCar ? `km/h · ${hud.cameraMode.toUpperCase()} CAM` : 'WASD Move · Space Jump'}
              </div>
            </div>
            {hud.inCar && (
              <div className="text-right">
                <div className="text-[10px] text-white/60">GEAR</div>
                <div className="font-display text-3xl font-bold text-cyan-400 leading-none">
                  {gearLabel}
                </div>
                {hud.isDrifting && (
                  <div className="text-[10px] font-bold text-amber-400 mt-1">DRIFT</div>
                )}
              </div>
            )}
          </div>

          {hud.inCar && (
            <>
              {/* RPM bar */}
              <div className="mt-2.5 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${rpmPct}%`,
                    backgroundColor: rpmPct > 84 ? '#ef4444' : rpmPct > 65 ? '#f59e0b' : '#06b6d4',
                  }}
                />
              </div>

              {/* Nitro, Fuel & Condition readouts */}
              <div className="mt-2 flex items-center justify-between text-[10px] text-white/75">
                <span className="flex items-center gap-1 text-pink-300">
                  N2O {hud.nitro}%
                </span>
                <span className="flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-emerald-400" />
                  {hud.fuel}%
                </span>
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3 text-cyan-300" />
                  {hud.condition}%
                </span>
              </div>

              {hud.damageOverall > 0 && (
                <div className="mt-2 pt-1.5 border-t border-white/10">
                  <div className="flex items-center justify-between text-[9px] text-amber-300 font-semibold mb-1">
                    <span>DAMAGE {hud.damageOverall}%</span>
                    {(hud.damageZones.headlightsBroken || hud.damageZones.taillightsBroken) && (
                      <span className="text-red-400">
                        {hud.damageZones.headlightsBroken && hud.damageZones.taillightsBroken
                          ? 'LIGHTS OUT'
                          : hud.damageZones.headlightsBroken
                            ? 'HEADLIGHTS OUT'
                            : 'TAILLIGHTS OUT'}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[9px] text-center">
                    {[
                      { lbl: 'FR', val: hud.damageZones.front },
                      { lbl: 'RR', val: hud.damageZones.rear },
                      { lbl: 'LF', val: hud.damageZones.left },
                      { lbl: 'RT', val: hud.damageZones.right },
                    ].map((z) => (
                      <div
                        key={z.lbl}
                        className="rounded py-0.5 border border-white/10"
                        style={{
                          backgroundColor:
                            z.val >= 45
                              ? 'rgba(239,68,68,0.45)'
                              : z.val >= 15
                                ? 'rgba(245,158,11,0.35)'
                                : 'rgba(255,255,255,0.06)',
                        }}
                      >
                        <div className="text-white/70 leading-none">{z.lbl}</div>
                        <div className="text-white font-semibold leading-tight">{z.val}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
