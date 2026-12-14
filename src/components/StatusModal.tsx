import React from 'react';
import type { CameraMode, GamePhase, RunSummary, TimeOfDay } from '../game/types';

interface StatusModalProps {
  phase: GamePhase;
  summary: RunSummary | null;
  timeOfDay: TimeOfDay;
  phoneMode: boolean;
  cameraMode: CameraMode;
  volume: number;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onTogglePhoneMode: () => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangeVolume: (vol: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenArmory: () => void;
  onTitle: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  phase,
  summary,
  timeOfDay,
  phoneMode,
  cameraMode,
  volume,
  onChangeTimeOfDay,
  onTogglePhoneMode,
  onChangeCameraMode,
  onChangeVolume,
  onResume,
  onRestart,
  onOpenArmory,
  onTitle,
}) => {
  if (phase !== 'paused' && phase !== 'victory' && phase !== 'gameover') {
    return null;
  }

  const isVictoryStage = phase === 'victory';

  return (
    <div
      className={`fixed inset-0 z-30 flex justify-center p-3 sm:p-5 ${
        isVictoryStage ? 'items-end pointer-events-none' : 'items-center'
      }`}
      style={isVictoryStage ? undefined : { backgroundColor: 'rgba(7, 9, 15, 0.76)' }}
      role="dialog"
      aria-modal="true"
    >
      <div
        data-testid={isVictoryStage ? 'victory-stage-card' : 'status-modal-card'}
        className={`pointer-events-auto w-full overflow-y-auto rounded-xl border border-slate-700/80 shadow-2xl ${
          isVictoryStage
            ? 'max-w-2xl max-h-[44dvh] p-4 sm:p-5'
            : 'max-w-md max-h-[90dvh] p-5 sm:p-8'
        }`}
        style={{ backgroundColor: isVictoryStage ? 'rgba(10, 14, 24, 0.9)' : '#0c111d' }}
      >
        {phase === 'paused' && (
          <>
            <p className="text-xs font-semibold tracking-[0.2em] text-red-400 uppercase mb-1">
              Patrol Suspended
            </p>
            <h2 className="font-display text-3xl font-bold text-slate-50 mb-4">
              Game Paused
            </h2>

            {/* Quick Time-of-Day & Season Switcher */}
            <div className="mb-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Skyline Time &amp; Season
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  { tod: 'day' as const, label: 'Day' },
                  { tod: 'evening' as const, label: 'Evening' },
                  { tod: 'night' as const, label: 'Night' },
                  { tod: 'christmas' as const, label: 'Christmas' },
                  { tod: 'newyear' as const, label: 'New Year' },
                ]).map((opt) => (
                  <button
                    key={opt.tod}
                    type="button"
                    onClick={() => onChangeTimeOfDay(opt.tod)}
                    className={`px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-md transition-colors cursor-pointer ${
                      timeOfDay === opt.tod
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Perspective & Phone Controls */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => onChangeCameraMode(cameraMode === 'first' ? 'third' : 'first')}
                className={`py-2.5 px-3 text-xs font-semibold uppercase tracking-wider rounded-md border transition-colors cursor-pointer flex items-center justify-between ${
                  cameraMode === 'first'
                    ? 'bg-red-600/85 border-red-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <span>View</span>
                <span>{cameraMode === 'first' ? '1st Person' : '3rd Person'}</span>
              </button>

              <button
                type="button"
                aria-pressed={phoneMode}
                onClick={onTogglePhoneMode}
                className={`py-2.5 px-3 text-xs font-semibold uppercase tracking-wider rounded-md border transition-colors cursor-pointer flex items-center justify-between ${
                  phoneMode
                    ? 'bg-sky-600/85 border-sky-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <span>Phone</span>
                <span>{phoneMode ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* Master Volume Slider */}
            <div className="mb-5 px-3.5 py-2.5 rounded-md bg-slate-900/90 border border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                <span>Master Volume</span>
                <span className="font-mono-num text-slate-200">{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                aria-label="Master Volume"
                onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                className="w-full accent-red-500 cursor-pointer h-1.5"
              />
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onResume();
                }}
                className="w-full py-3 px-5 bg-red-600 hover:bg-red-500 text-white font-display font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer"
              >
                Resume Patrol
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-full py-3 px-5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold rounded-md transition-colors cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTitle();
                }}
                className="w-full py-2.5 px-5 text-slate-400 hover:text-slate-100 text-sm font-medium transition-colors cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </>
        )}

        {(phase === 'victory' || phase === 'gameover') && summary && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p
                  className={`text-[11px] font-semibold tracking-[0.2em] uppercase mb-0.5 ${
                    summary.victory ? 'text-amber-400' : 'text-red-400'
                  }`}
                >
                  {summary.victory ? 'Civic Stage Award Ceremony' : 'Suit Integrity Critical'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
                  {summary.victory ? 'Key to the City Awarded!' : 'Patrol Fallen'}
                </h2>
              </div>

              <div className="px-3 py-2 rounded-md bg-emerald-950/50 border border-emerald-700/60 text-right">
                <div className="font-mono-num text-lg sm:text-xl font-bold text-emerald-400 leading-none">
                  +${summary.dollarsEarned}
                </div>
                <div className="text-[10px] font-mono-num text-slate-300 mt-1">
                  Total ${summary.totalDollars.toLocaleString()}
                </div>
              </div>
            </div>

            {/* 3 Tabular Stat Tiles */}
            <div className="grid grid-cols-3 gap-2.5 mb-3.5">
              <div className="p-2.5 rounded-md bg-slate-900/90 border border-slate-800">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                  Score
                </div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-slate-50">
                  {summary.score.toLocaleString()}
                </div>
                <div className="font-mono-num text-[10px] text-slate-400">
                  Best {summary.bestScore.toLocaleString()}
                </div>
              </div>

              {summary.victory ? (
                <div className="p-2.5 rounded-md bg-slate-900/90 border border-slate-800">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                    Clear Time
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-bold text-slate-50">
                    {formatTime(summary.elapsedTime)}
                  </div>
                  {summary.bestClearTime !== null && (
                    <div className="font-mono-num text-[10px] text-slate-400">
                      Best {formatTime(summary.bestClearTime)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-2.5 rounded-md bg-slate-900/90 border border-slate-800">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                    Sector
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-bold text-slate-50">
                    {summary.waveReached}/{summary.totalWaves}
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400">
                    {summary.threatsCleared} Cleared
                  </div>
                </div>
              )}

              <div className="p-2.5 rounded-md bg-slate-900/90 border border-slate-800">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                  Max Combo
                </div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-amber-400">
                  x{Math.max(1, summary.maxCombo)}
                </div>
                {summary.bossHpPct !== null && !summary.victory && (
                  <div className="font-mono-num text-[10px] text-red-400">
                    Boss {summary.bossHpPct}%
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenArmory();
                }}
                className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-display text-xs sm:text-sm font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer"
              >
                Peter&apos;s House (${summary.totalDollars.toLocaleString()})
              </button>
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="py-2.5 px-3 bg-red-600 hover:bg-red-500 text-white font-display text-xs sm:text-sm font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer"
              >
                {summary.victory ? 'Play Again' : 'Try Again'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTitle();
                }}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer"
              >
                Return to Title
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
