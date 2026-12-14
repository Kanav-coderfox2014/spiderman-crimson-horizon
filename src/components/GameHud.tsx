import React from 'react';
import type { HudSnapshot } from '../game/types';
import { PhoneControls } from './PhoneControls';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onToggleCameraLock: () => void;
  onToggleCameraMode: () => void;
  onTogglePhoneMode: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSkipTutorial: () => void;
  onTalk: () => void;
  onVirtualMove: (x: number, y: number, sprinting: boolean) => void;
  onVirtualSwing: (active: boolean) => void;
  onVirtualJump: () => void;
  onVirtualJumpRelease: () => void;
  onVirtualStrike: () => void;
  onVirtualShot: () => void;
  onVirtualDodge: () => void;
  onVirtualSlam: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onToggleMute,
  onToggleCameraLock,
  onToggleCameraMode,
  onTogglePhoneMode,
  onPause,
  onRestart,
  onSkipTutorial,
  onTalk,
  onVirtualMove,
  onVirtualSwing,
  onVirtualJump,
  onVirtualJumpRelease,
  onVirtualStrike,
  onVirtualShot,
  onVirtualDodge,
  onVirtualSlam,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));
  const lowHp = hud.hp <= 30;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {lowHp && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(185,28,28,0) 56%, rgba(185,28,28,0.42) 100%)',
          }}
        />
      )}

      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between p-2 sm:p-6 gap-1.5 sm:gap-4">
        {/* Top-Left: Suit Vitality, Web-Zip Charges, Sector Status */}
        <div
          className="px-2 py-1 sm:px-4 sm:py-3 rounded-md border border-slate-700/60 shrink-0"
          style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
        >
          <div className="flex items-baseline justify-between gap-1.5 sm:gap-6 mb-1 sm:mb-1.5">
            <span className="text-[9px] sm:text-[11px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
              Suit
            </span>
            <span
              data-testid="hud-hp"
              className={`font-mono-num text-xs sm:text-xl font-bold leading-none ${
                lowHp ? 'text-red-400' : 'text-slate-50'
              }`}
            >
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="relative w-16 sm:w-56 h-1.5 sm:h-2.5 bg-slate-800 rounded-xs overflow-hidden mb-1 sm:mb-3">
            <div
              className="absolute inset-y-0 left-0 bg-amber-400/75"
              style={{ width: `${ghostPct}%` }}
            />
            <div
              className={`absolute inset-y-0 left-0 transition-colors ${
                lowHp ? 'bg-red-500' : 'bg-red-600'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-1.5 sm:gap-4">
            <div
              className="flex items-center gap-0.5 sm:gap-1.5"
              aria-label={`Web-Zip Charges ${hud.zipCharges} of ${hud.maxZipCharges}`}
            >
              <span className="hidden sm:inline text-[11px] font-semibold tracking-wider text-slate-400 uppercase mr-1">
                Zip
              </span>
              {Array.from({ length: hud.maxZipCharges }).map((_, idx) => {
                const filled = idx < hud.zipCharges;
                return (
                  <svg
                    key={idx}
                    viewBox="0 0 20 20"
                    className="w-2.5 h-2.5 sm:w-4 sm:h-4"
                    aria-hidden="true"
                  >
                    <polygon
                      points="10,2 17,6 17,14 10,18 3,14 3,6"
                      fill={filled ? '#f8fafc' : 'rgba(30,41,59,0.85)'}
                      stroke={filled ? '#dc2626' : '#475569'}
                      strokeWidth="1.8"
                    />
                  </svg>
                );
              })}
            </div>

            <div className="text-[9px] sm:text-xs text-slate-300 font-mono-num whitespace-nowrap">
              {hud.tutorial.active ? (
                <span className="text-sky-300 font-semibold">AI Train</span>
              ) : (
                <>
                  <span data-testid="hud-wave">S{hud.wave}/{hud.totalWaves}</span>
                  <span aria-hidden="true" className="mx-0.5 sm:mx-1 text-slate-500">·</span>
                  <span data-testid="hud-threats">{hud.enemiesRemaining}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right: Score, Dollars, Speed/Alt & Utility Icon Controls */}
        <div className="flex items-start gap-1 sm:gap-3 ml-auto">
          <div
            className="px-2 py-1 sm:px-4 sm:py-3 rounded-md border border-slate-700/60 text-right"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
          >
            <div className="flex items-baseline justify-end gap-1 sm:gap-3">
              {hud.combo > 0 && (
                <span className="font-display text-xs sm:text-lg font-bold text-amber-400 leading-none">
                  x{hud.combo}
                </span>
              )}
              <span
                data-testid="hud-score"
                className="font-mono-num text-sm sm:text-2xl font-bold text-slate-50 leading-none hud-stroke"
              >
                {hud.score.toLocaleString()}
              </span>
            </div>

            {hud.combo > 0 ? (
              <div className="w-full h-1 bg-slate-800 rounded-xs overflow-hidden mt-1 mb-0.5 sm:mt-1.5 sm:mb-1">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.comboTimerPct * 100)}%` }}
                />
              </div>
            ) : (
              <div className="text-[9px] sm:text-[11px] font-mono-num font-semibold tracking-wider text-emerald-400 uppercase mt-0.5 mb-0.5">
                ${hud.dollars.toLocaleString()}
              </div>
            )}

            <div className="text-[9px] sm:text-xs text-slate-300 font-mono-num whitespace-nowrap">
              <span>{hud.speedKmh} km/h</span>
              <span aria-hidden="true" className="mx-0.5 sm:mx-1 text-slate-500">·</span>
              <span>{hud.altitudeM}m</span>
            </div>
          </div>

          {/* Utility Square Icon Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-camera-mode"
              aria-label={hud.cameraMode === 'first' ? 'Switch to 3rd Person View (G)' : 'Switch to 1st Person View (G)'}
              aria-pressed={hud.cameraMode === 'first'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCameraMode();
              }}
              className={`w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border font-mono-num text-[10px] sm:text-xs font-bold transition-colors cursor-pointer ${
                hud.cameraMode === 'first'
                  ? 'border-red-400 text-red-200 bg-red-950/85'
                  : 'border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:text-white'
              }`}
              style={hud.cameraMode === 'first' ? undefined : { backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
              title="Toggle 1st / 3rd Person (G)"
            >
              {hud.cameraMode === 'first' ? '1P' : '3P'}
            </button>

            {!hud.phoneMode && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.cameraLockActive ? 'Disable mouse look (V)' : 'Enable mouse look (V)'}
                aria-pressed={hud.cameraLockActive}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCameraLock();
                }}
                className={`hidden sm:flex w-7 h-7 sm:w-10 sm:h-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                  hud.cameraLockActive
                    ? 'border-sky-400 text-sky-300 bg-sky-950/80'
                    : 'border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:text-white'
                }`}
                style={hud.cameraLockActive ? undefined : { backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
                title="Toggle Mouse Look (V)"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                  <circle cx="12" cy="12" r="2.5" />
                </svg>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.phoneMode ? 'Disable Phone Mode' : 'Enable Phone Mode'}
              aria-pressed={hud.phoneMode}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePhoneMode();
              }}
              className={`w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border transition-colors cursor-pointer ${
                hud.phoneMode
                  ? 'border-sky-400 text-sky-300 bg-sky-950/85'
                  : 'border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:text-white'
              }`}
              style={hud.phoneMode ? undefined : { backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
              title="Toggle Phone Mode"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="2" />
                <circle cx="12" cy="18" r="1" fill="currentColor" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {hud.muted ? (
                  <path d="M22 9l-6 6M16 9l6 6" stroke="#f87171" />
                ) : (
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="currentColor" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart patrol (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Suit AI Tutorial Tactical Overlay */}
      {hud.tutorial.active && (
        <div className="fixed top-20 sm:top-6 left-1/2 -translate-x-1/2 w-[92vw] max-w-md pointer-events-auto">
          <div
            data-testid="tutorial-card"
            className="px-3.5 py-2.5 sm:px-4 sm:py-3.5 rounded-md border border-sky-500/60 shadow-xl"
            style={{ backgroundColor: 'rgba(10, 16, 28, 0.92)' }}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-sky-400">
                {hud.tutorial.speaker} · Step {hud.tutorial.stepIndex}/{hud.tutorial.totalSteps}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSkipTutorial();
                }}
                className="text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer"
              >
                {hud.tutorial.completed ? 'Start Patrol →' : 'Skip to Patrol'}
              </button>
            </div>
            <div className="font-display text-sm sm:text-base font-bold text-slate-50 mb-0.5 sm:mb-1">
              {hud.tutorial.title}
            </div>
            <p className="text-xs sm:text-sm text-slate-200 mb-1">
              {hud.tutorial.instruction}
            </p>
            <p className="text-[10px] sm:text-[11px] text-sky-300/90">
              {hud.tutorial.aiTip}
            </p>
          </div>
        </div>
      )}

      {/* Top-Center: Boss Bar or Transient Combat Callout */}
      {!hud.tutorial.active && (hud.bossHpPct !== null || hud.actionCallout) && (
        <div className="fixed top-20 sm:top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 sm:gap-2 pointer-events-none">
          {hud.bossHpPct !== null && (
            <div
              className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-md border border-red-800/70 min-w-[210px] sm:min-w-[240px]"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
            >
              <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-red-300 mb-1">
                <span>{hud.bossName}</span>
                <span className="font-mono-num">{hud.bossHpPct}%</span>
              </div>
              <div className="w-full h-1.5 sm:h-2 bg-slate-800 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${hud.bossHpPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.actionCallout && (
            <div className="font-display text-sm sm:text-lg font-bold tracking-wider uppercase text-amber-300 hud-stroke whitespace-nowrap">
              {hud.actionCallout}
            </div>
          )}
        </div>
      )}

      {/* Exact Center Gaze Reticle & Spider-Sense Indicator */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <div className="relative w-12 h-12 flex items-center justify-center">
          {hud.spiderSenseActive && (
            <svg
              viewBox="0 0 64 64"
              className="absolute inset-0 w-12 h-12"
              style={{ transform: `rotate(${hud.spiderSenseAngleRad}rad)` }}
              aria-hidden="true"
            >
              <path
                d="M 14 14 L 22 8 L 26 14 L 32 6 L 38 14 L 42 8 L 50 14"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          )}

          <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
            {hud.hasStrikeTarget ? (
              <polygon
                points="16,3 29,16 16,29 3,16"
                fill="none"
                stroke="#ef4444"
                strokeWidth="2"
              />
            ) : hud.hasSwingTarget ? (
              <circle
                cx="16"
                cy="16"
                r="9"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
            ) : (
              <circle
                cx="16"
                cy="16"
                r="6"
                fill="none"
                stroke="rgba(226,232,240,0.45)"
                strokeWidth="1.2"
              />
            )}
            <circle
              cx="16"
              cy="16"
              r="1.8"
              fill={hud.hasStrikeTarget ? '#ef4444' : '#f8fafc'}
            />
          </svg>
        </div>

        {hud.hasStrikeTarget && (
          <span className="mt-1 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-red-300 hud-stroke whitespace-nowrap">
            {hud.phoneMode ? `Strike · ${hud.strikeTargetLabel}` : `Web-Strike [F] · ${hud.strikeTargetLabel}`}
          </span>
        )}
      </div>

      {/* Citizen Talk Prompt & Dialogue Exchange Card */}
      {hud.citizenDialogue && (
        <div
          data-testid="citizen-dialogue-card"
          className={`fixed left-1/2 -translate-x-1/2 z-20 w-[90vw] max-w-md px-4 py-3 rounded-lg border border-sky-400/60 shadow-xl pointer-events-none ${
            hud.phoneMode ? 'bottom-44' : 'bottom-14'
          }`}
          style={{ backgroundColor: 'rgba(9, 14, 24, 0.92)' }}
        >
          <div className="mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-400 mr-2">
              {hud.citizenDialogue.speaker}
            </span>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug">
              &ldquo;{hud.citizenDialogue.text}&rdquo;
            </p>
          </div>
          <div className="pt-1.5 border-t border-slate-700/70">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mr-2">
              {hud.citizenDialogue.replySpeaker}
            </span>
            <p className="text-xs sm:text-sm text-emerald-100/95 leading-snug">
              &ldquo;{hud.citizenDialogue.replyText}&rdquo;
            </p>
          </div>
        </div>
      )}

      {!hud.citizenDialogue && hud.nearbyCitizenName && !hud.phoneMode && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            type="button"
            data-testid="talk-prompt"
            onClick={(e) => {
              e.currentTarget.blur();
              onTalk();
            }}
            className="px-3.5 py-1.5 rounded-md border border-emerald-400/75 text-emerald-200 hover:bg-emerald-950/90 font-display text-xs sm:text-sm font-semibold tracking-wide shadow-lg cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(9, 18, 28, 0.9)' }}
          >
            [T] Talk to {hud.nearbyCitizenName}
          </button>
        </div>
      )}

      {/* Phone Virtual Thumbstick & Action Buttons OR Desktop Control Strip */}
      {hud.phoneMode ? (
        <PhoneControls
          hud={hud}
          onMove={onVirtualMove}
          onSwingChange={onVirtualSwing}
          onJump={onVirtualJump}
          onJumpRelease={onVirtualJumpRelease}
          onStrike={onVirtualStrike}
          onShot={onVirtualShot}
          onDodge={onVirtualDodge}
          onSlam={onVirtualSlam}
          onTalk={onTalk}
        />
      ) : (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 px-4 pointer-events-none max-w-[96vw]">
          <p className="text-[11px] sm:text-xs text-slate-300/90 tracking-wide whitespace-nowrap overflow-hidden text-ellipsis hud-stroke">
            WASD Move · Space Jump/Boost · E/Click Swing · F/Right-Click Strike · Q Shot · T Talk · C Slam · Shift Dodge · G {hud.cameraMode === 'first' ? '1st' : '3rd'} · V Look ({hud.cameraLockActive ? 'ON' : 'OFF'})
          </p>
        </div>
      )}
    </div>
  );
};
