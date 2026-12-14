import React, { useEffect, useState } from 'react';
import { computeHeroStats, getSuitById, SUIT_CATALOG, UPGRADE_CATALOG } from '../game/physics';
import type { SuitId, UpgradeKey, UpgradeLevels } from '../game/types';

interface ArmoryModalProps {
  open: boolean;
  dollars: number;
  equippedSuit: SuitId;
  unlockedSuits: SuitId[];
  upgrades: UpgradeLevels;
  onPreviewSuit: (id: SuitId) => void;
  onSelectSuit: (id: SuitId) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onClose: () => void;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  open,
  dollars,
  equippedSuit,
  unlockedSuits,
  upgrades,
  onPreviewSuit,
  onSelectSuit,
  onBuyUpgrade,
  onClose,
}) => {
  const [previewedSuit, setPreviewedSuit] = useState<SuitId>(equippedSuit);

  useEffect(() => {
    if (open) {
      setPreviewedSuit(equippedSuit);
    }
  }, [open, equippedSuit]);

  if (!open) return null;

  const activeSuitId = previewedSuit || equippedSuit;
  const previewDef = getSuitById(activeSuitId);
  const stats = computeHeroStats(equippedSuit, upgrades);

  const handlePreview = (id: SuitId) => {
    setPreviewedSuit(id);
    onPreviewSuit(id);
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-end md:flex-row md:justify-end md:items-stretch p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Peter's House Suit and Gadget Workshop"
    >
      <div
        data-testid="peters-house-panel"
        className="pointer-events-auto w-full md:w-[460px] lg:w-[500px] max-h-[54dvh] md:max-h-full overflow-y-auto rounded-xl border border-slate-700/80 p-4 sm:p-5 shadow-2xl flex flex-col gap-4"
        style={{ backgroundColor: 'rgba(10, 14, 24, 0.92)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-400 uppercase mb-0.5">
              Peter&apos;s House · Apartment Lab
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-50">
              Suits &amp; Workbench
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Treasury
              </div>
              <div
                data-testid="armory-dollars"
                className="font-mono-num text-lg sm:text-xl font-bold text-emerald-400"
              >
                ${dollars.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              data-testid="workshop-close"
              onClick={onClose}
              className="px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>

        {/* Live Crafting Preview Banner */}
        <div className="p-3 rounded-lg border border-sky-500/40 bg-slate-900/90 flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-md border border-slate-500 shrink-0 flex items-center justify-center"
            style={{ backgroundColor: hexToCss(previewDef.primaryColor) }}
            aria-hidden="true"
          >
            <span
              className="w-3.5 h-3.5 rounded-xs"
              style={{ backgroundColor: hexToCss(previewDef.trimColor) }}
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-sky-300 uppercase tracking-wider truncate">
              Crafting: {previewDef.name}
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              {previewDef.deviceLabel}
            </div>
          </div>
        </div>

        {/* Active Equipped Stats Summary */}
        <div className="grid grid-cols-4 gap-2">
          <div className="p-2 rounded-md bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">HP</div>
            <div className="font-mono-num text-sm font-bold text-slate-50">{stats.maxHp}</div>
          </div>
          <div className="p-2 rounded-md bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Power</div>
            <div className="font-mono-num text-sm font-bold text-amber-400">
              {Math.round(stats.damageMult * 100)}%
            </div>
          </div>
          <div className="p-2 rounded-md bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Speed</div>
            <div className="font-mono-num text-sm font-bold text-sky-400">
              {Math.round(stats.speedMult * 100)}%
            </div>
          </div>
          <div className="p-2 rounded-md bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Regen</div>
            <div className="font-mono-num text-sm font-bold text-emerald-400">
              {stats.regenPerSec.toFixed(1)}/s
            </div>
          </div>
        </div>

        {/* Suits List (7 Suits — clicking previews Peter crafting it!) */}
        <div>
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
            Combat Suits (Click to Craft Preview)
          </h3>
          <div className="flex flex-col gap-2">
            {SUIT_CATALOG.map((suit) => {
              const unlocked = unlockedSuits.includes(suit.id);
              const equipped = equippedSuit === suit.id;
              const previewing = activeSuitId === suit.id;
              const canAfford = dollars >= suit.cost;

              return (
                <div
                  key={suit.id}
                  className={`p-2 sm:p-2.5 rounded-md border flex items-center justify-between gap-2.5 transition-colors ${
                    equipped
                      ? 'border-red-500/80 bg-red-950/25'
                      : previewing
                      ? 'border-sky-400/75 bg-sky-950/20'
                      : 'border-slate-800 bg-slate-900/75 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`suit-preview-${suit.id}`}
                    onClick={() => handlePreview(suit.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div
                      className="w-8 h-8 rounded-md border border-slate-600 shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: hexToCss(suit.primaryColor) }}
                      aria-hidden="true"
                    >
                      <span
                        className="w-3 h-3 rounded-xs"
                        style={{ backgroundColor: hexToCss(suit.trimColor) }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-xs sm:text-sm text-slate-100 truncate">
                        {suit.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {suit.tagline}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid={`suit-action-${suit.id}`}
                    disabled={equipped || (!unlocked && !canAfford)}
                    onClick={() => {
                      handlePreview(suit.id);
                      onSelectSuit(suit.id);
                    }}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                      equipped
                        ? 'bg-red-600/30 text-red-300 border border-red-500/50 cursor-default'
                        : unlocked
                        ? 'bg-slate-700 hover:bg-slate-600 text-white cursor-pointer'
                        : canAfford
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? 'Equipped' : unlocked ? 'Equip' : `$${suit.cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upgrades List (6 Tracks) */}
        <div>
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
            Suit Tech Upgrades
          </h3>
          <div className="flex flex-col gap-2">
            {UPGRADE_CATALOG.map((upg) => {
              const lv = upgrades[upg.key] ?? 0;
              const maxed = lv >= upg.maxLevel;
              const nextCost = maxed ? 0 : upg.costs[lv];
              const canAfford = !maxed && dollars >= nextCost;

              return (
                <div
                  key={upg.key}
                  className="p-2.5 sm:p-3 rounded-md border border-slate-800 bg-slate-900/75 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold text-xs sm:text-sm text-slate-100 truncate">
                        {upg.name}
                      </span>
                      <span className="font-mono-num text-[11px] text-amber-400">
                        Lv.{lv}/{upg.maxLevel}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mb-1.5">
                      {upg.effectLabel}
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: upg.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-1.5 w-6 rounded-xs ${
                            i < lv ? 'bg-amber-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !canAfford}
                    onClick={() => onBuyUpgrade(upg.key)}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                      maxed
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-default'
                        : canAfford
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {maxed ? 'Maxed' : `$${nextCost}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
