import { useState, useRef, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, Navigation, Compass } from 'lucide-react';
import {
  ROAD_GRID_LINES,
  REGIONS,
  WORLD_POIS,
  WORLD_HALF_SIZE,
  WorldPoi,
} from '../game/worldData';

interface WorldMapModalProps {
  playerX: number;
  playerZ: number;
  gpsRoute: Array<{ x: number; z: number }>;
  onSelectGps: (x: number, z: number, name: string) => void;
  onClearGps: () => void;
  onFastTravel: (x: number, z: number, name: string) => void;
  onClose: () => void;
}

export function WorldMapModal({
  playerX,
  playerZ,
  gpsRoute,
  onSelectGps,
  onClearGps,
  onFastTravel,
  onClose,
}: WorldMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [selectedPoi, setSelectedPoi] = useState<WorldPoi | null>(WORLD_POIS[0]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = (Math.min(w, h) / (WORLD_HALF_SIZE * 2.05)) * zoom;
    const toScreen = (wx: number, wz: number): [number, number] => [
      w / 2 + wx * scale,
      h / 2 + wz * scale,
    ];

    ctx.fillStyle = '#0e1726';
    ctx.fillRect(0, 0, w, h);

    // Ocean shoreline
    const [, shoreY] = toScreen(0, 685);
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, shoreY, w, h - shoreY);

    // Regions circles & names
    REGIONS.forEach((r) => {
      const [rx, ry] = toScreen(r.x, r.z);
      ctx.fillStyle = r.groundColor;
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      ctx.arc(rx, ry, r.radius * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // Actual unified roads
    ROAD_GRID_LINES.forEach((coord) => {
      ctx.strokeStyle = Math.abs(coord) === 600 ? '#94a3b8' : '#475569';
      ctx.lineWidth = Math.max(2, (Math.abs(coord) === 600 ? 11 : 8) * scale);
      const [hx1, hy1] = toScreen(-605, coord);
      const [hx2, hy2] = toScreen(605, coord);
      ctx.beginPath(); ctx.moveTo(hx1, hy1); ctx.lineTo(hx2, hy2); ctx.stroke();

      const [vx1, vy1] = toScreen(coord, -605);
      const [vx2, vy2] = toScreen(coord, 605);
      ctx.beginPath(); ctx.moveTo(vx1, vy1); ctx.lineTo(vx2, vy2); ctx.stroke();
    });

    // Active GPS route line (road-following!)
    if (gpsRoute.length > 1) {
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      gpsRoute.forEach((pt, idx) => {
        const [gx, gy] = toScreen(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      });
      ctx.stroke();
    }

    // Region labels with collision culling so neighboring district names never overlap
    ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const sortedRegions = [...REGIONS].sort((a, b) => b.radius - a.radius);
    sortedRegions.forEach((r) => {
      const [rx, ry] = toScreen(r.x, r.z);
      const shortLabel = zoom < 1.3 ? r.name.replace(' District', '').replace(' Neighborhood', '').replace(' Area', '').replace(' & Service Row', '') : r.name;
      const tw = ctx.measureText(shortLabel).width;
      const pad = 4;
      const box = { x1: rx - tw * 0.5 - pad, y1: ry - 14, x2: rx + tw * 0.5 + pad, y2: ry - 1 };
      const overlaps = placedBoxes.some(
        (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2),
      );
      if (overlaps) return;
      placedBoxes.push(box);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(11,18,32,0.88)';
      ctx.strokeText(shortLabel, rx, ry - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillText(shortLabel, rx, ry - 4);
    });

    // POI dots
    WORLD_POIS.forEach((poi) => {
      const [px, py] = toScreen(poi.x, poi.z);
      const isSel = selectedPoi?.id === poi.id;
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
      ctx.arc(px, py, isSel ? 7.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });

    // Player marker
    const [plx, ply] = toScreen(playerX, playerZ);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(plx, ply, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 3;
    ctx.stroke();
  }, [zoom, playerX, playerZ, gpsRoute, selectedPoi]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const scale = (Math.min(canvas.width, canvas.height) / (WORLD_HALF_SIZE * 2.05)) * zoom;
    const wx = (cx - canvas.width / 2) / scale;
    const wz = (cy - canvas.height / 2) / scale;

    // Snap to closest POI if near, otherwise route to clicked road coordinates
    let nearest: WorldPoi | null = null;
    let bestD = 90;
    for (const poi of WORLD_POIS) {
      const d = Math.hypot(poi.x - wx, poi.z - wz);
      if (d < bestD) {
        bestD = d;
        nearest = poi;
      }
    }
    if (nearest) {
      setSelectedPoi(nearest);
      onSelectGps(nearest.x, nearest.z, nearest.name);
    } else {
      onSelectGps(wx, wz, 'Custom Pin');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-5xl rounded-lg border border-white/15 bg-[#0f1422] overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-cyan-400" />
            <h2 className="font-display text-lg font-bold tracking-wider">
              World Map & Road GPS
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, z - 0.25))}
              aria-label="Zoom out"
              className="p-2 rounded border border-white/15 hover:border-cyan-400 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, z + 0.25))}
              aria-label="Zoom in"
              className="p-2 rounded border border-white/15 hover:border-cyan-400 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close map"
              className="p-2 rounded border border-white/15 hover:border-pink-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] flex-1 min-h-0">
          <div className="relative bg-[#0b1220] flex items-center justify-center p-2">
            <canvas
              ref={canvasRef}
              width={720}
              height={540}
              onClick={handleCanvasClick}
              className="w-full h-auto max-h-[68vh] rounded cursor-crosshair border border-white/10"
            />
          </div>

          <aside className="p-4 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="text-xs font-semibold text-cyan-300 mb-2">
                Selected Location
              </div>
              {selectedPoi ? (
                <div className="mb-4">
                  <div className="font-display text-base font-bold text-white">
                    {selectedPoi.name}
                  </div>
                  <div className="text-xs text-white/60 mt-0.5 capitalize">
                    {selectedPoi.kind.replace('_', ' ')} · ({selectedPoi.x}, {selectedPoi.z})
                  </div>
                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectGps(selectedPoi.x, selectedPoi.z, selectedPoi.name)}
                      className="flex items-center justify-center gap-2 px-3 py-2 rounded bg-cyan-500 hover:bg-cyan-400 text-[#041016] text-xs font-bold cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Set Road GPS
                    </button>
                    <button
                      type="button"
                      onClick={() => onFastTravel(selectedPoi.x, selectedPoi.z, selectedPoi.name)}
                      className="px-3 py-2 rounded border border-pink-400/60 hover:bg-pink-500/20 text-pink-200 text-xs font-semibold cursor-pointer"
                    >
                      Fast Travel Here
                    </button>
                    <button
                      type="button"
                      onClick={onClearGps}
                      className="px-3 py-1.5 rounded border border-white/15 hover:border-white/40 text-white/70 text-xs cursor-pointer"
                    >
                      Clear GPS Route
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="text-xs font-semibold text-white/70 mt-4 mb-2">
                Key Locations
              </div>
              <div className="flex flex-col gap-1 max-h-[230px] overflow-y-auto pr-1">
                {WORLD_POIS.map((poi) => (
                  <button
                    key={poi.id}
                    type="button"
                    onClick={() => {
                      setSelectedPoi(poi);
                      onSelectGps(poi.x, poi.z, poi.name);
                    }}
                    className={`px-2.5 py-1.5 rounded text-left text-xs cursor-pointer border ${
                      selectedPoi?.id === poi.id
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                        : 'border-transparent hover:bg-white/5 text-white/75'
                    }`}
                  >
                    {poi.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-2 gap-1.5 text-[10px] text-white/65">
              <span>● Orange: Garage</span>
              <span>● Cyan: Dealership</span>
              <span>● Green: Gas/Service</span>
              <span>● Pink: Race Event</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
