import { X, Trophy, Play, Navigation, CheckCircle2, Lock } from 'lucide-react';
import { CAREER_EVENTS, CAREER_TIERS, CareerEvent, getTierForRep, getNextTier } from '../game/careerData';

interface CareerModalProps {
  reputation: number;
  completedIds: string[];
  bestTimes: Record<string, number>;
  onStartEvent: (evt: CareerEvent) => void;
  onSetGps: (evt: CareerEvent) => void;
  onClose: () => void;
}

export function CareerModal({
  reputation,
  completedIds,
  bestTimes,
  onStartEvent,
  onSetGps,
  onClose,
}: CareerModalProps) {
  const tier = getTierForRep(reputation);
  const nextTier = getNextTier(reputation);
  const progressPct = nextTier
    ? Math.min(100, Math.round(((reputation - tier.minRep) / Math.max(1, nextTier.minRep - tier.minRep)) * 100))
    : 100;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl rounded-lg border border-white/15 bg-[#0f1422] overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider">Career Mode</h2>
              <div className="text-xs text-white/60">
                {tier.name} · {reputation} REP {nextTier ? `· Next: ${nextTier.name} (${nextTier.minRep} REP)` : '· Max Rank'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close career"
            className="p-2 rounded border border-white/15 hover:border-pink-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Rank Ladder */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#141a2b]">
          <div className="grid grid-cols-5 gap-2 mb-2">
            {CAREER_TIERS.map((t) => {
              const reached = reputation >= t.minRep;
              return (
                <div
                  key={t.level}
                  className={`p-2 rounded border text-center ${
                    reached ? 'border-pink-400/70 bg-pink-500/15 text-white' : 'border-white/10 bg-white/5 text-white/45'
                  }`}
                >
                  <div className="font-display text-xs font-bold">{t.name}</div>
                  <div className="text-[10px] tabular-nums">{t.minRep} REP</div>
                </div>
              );
            })}
          </div>
          <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-[#ec4899]" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {/* Events List */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3">
          {CAREER_EVENTS.map((evt) => {
            const unlocked = tier.level >= evt.tier;
            const done = completedIds.includes(evt.id);
            return (
              <div
                key={evt.id}
                className="p-4 rounded-md border border-white/12 bg-white/5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-pink-300">{evt.type} · {evt.regionName}</div>
                      <h3 className="font-display text-base font-bold text-white">{evt.title}</h3>
                    </div>
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : !unlocked ? (
                      <Lock className="w-4 h-4 text-white/40 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-xs text-white/65 mt-1.5 leading-relaxed">{evt.storyLine}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-white/75 tabular-nums">
                    <span className="text-emerald-400 font-semibold">${evt.rewardMoney.toLocaleString()}</span>
                    <span>·</span>
                    <span className="text-amber-300 font-semibold">+{evt.rewardRep} REP</span>
                    <span>·</span>
                    <span>Rival: {evt.rivalName}</span>
                  </div>
                  {bestTimes[evt.id] !== undefined && (
                    <div className="mt-1 text-[10px] text-cyan-300 tabular-nums">
                      Best time: {bestTimes[evt.id].toFixed(1)}s
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onStartEvent(evt)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-bold ${
                      unlocked
                        ? 'bg-[#ec4899] hover:bg-[#db2777] text-white cursor-pointer'
                        : 'bg-white/10 text-white/40'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {unlocked ? 'Start Event' : `Tier ${evt.tier + 1} Required`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetGps(evt)}
                    aria-label={`Set GPS to ${evt.title}`}
                    className="p-2 rounded border border-white/15 hover:border-cyan-400 text-cyan-300 cursor-pointer"
                    title="Set GPS Route"
                  >
                    <Navigation className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
