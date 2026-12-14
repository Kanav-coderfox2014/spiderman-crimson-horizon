import React, { useRef } from 'react';
import { getSuitById } from '../game/physics';
import type { CameraMode, SuitId, TimeOfDay } from '../game/types';

interface TitleScreenProps {
  bestScore: number;
  bestClearTime: number | null;
  dollars: number;
  equippedSuit: SuitId;
  timeOfDay: TimeOfDay;
  phoneMode: boolean;
  cameraMode: CameraMode;
  volume: number;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onTogglePhoneMode: () => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangeVolume: (vol: number) => void;
  onStartPatrol: () => void;
  onStartTutorial: () => void;
  onOpenArmory: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const DESKTOP_CONTROLS = [
  { key: 'WASD', action: 'Run / Sprint with Shift · Wall-climb buildings' },
  { key: 'Space', action: 'Jump / Release Web-Swing at peak for altitude vault' },
  { key: 'E / Left-Click', action: 'Hold while airborne to attach & swing on web-line' },
  { key: 'F / Right-Click', action: 'Web-Strike targeted foe or Web-Zip forward' },
  { key: 'Q', action: 'Fire pressurized Impact Web-Shot (stuns enemies)' },
  { key: 'T', action: 'Talk to nearby citizens on sidewalks & plazas (+$10)' },
  { key: 'C / Ctrl', action: 'Airborne Web-Slam ground shockwave attack' },
  { key: 'Shift', action: 'Spider-Sense Dodge (triggers slow-mo on warning)' },
  { key: 'V', action: 'Toggle Mouse Look camera steering' },
  { key: 'G', action: 'Switch between 3rd-Person and 1st-Person visor view' },
  { key: 'J / L or Arrows', action: 'Rotate camera manually without mouse lock' },
  { key: 'M / P / R', action: 'Mute audio · Pause game · Restart patrol' },
];

const PHONE_CONTROLS = [
  { key: 'Left Thumbstick', action: 'Move & Sprint (push outer ring to sprint faster)' },
  { key: 'Drag Open Sky', action: 'Smoothly rotate 360° camera around Spider-Man' },
  { key: 'Swing (Hold)', action: 'Launch into air & swing from nearest skyscraper' },
  { key: 'Jump (Tap)', action: 'Leap off rooftops or vault upward from a swing' },
  { key: 'Strike (Tap)', action: 'Auto-lock Web-Strike enemies or Web-Zip ahead' },
  { key: 'Talk / Shot / Dodge', action: 'Chat with citizens nearby, fire web-shots & dodge' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestScore,
  bestClearTime,
  dollars,
  equippedSuit,
  timeOfDay,
  phoneMode,
  cameraMode,
  volume,
  onChangeTimeOfDay,
  onTogglePhoneMode,
  onChangeCameraMode,
  onChangeVolume,
  onStartPatrol,
  onStartTutorial,
  onOpenArmory,
}) => {
  const suitName = getSuitById(equippedSuit).name;
  const scrollRootRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<HTMLElement | null>(null);
  const volumePct = Math.round(volume * 100);

  return (
    <div
      ref={scrollRootRef}
      data-testid="title-scroll-container"
      className="fixed inset-0 z-20 overflow-y-auto pointer-events-auto"
      style={{ touchAction: 'pan-y' }}
    >
      {/* Fixed left-third negative-space dark scrim so copy reads cleanly over Day, Evening, or Night sky */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,9,15,0.88) 0%, rgba(7,9,15,0.62) 48%, rgba(7,9,15,0.12) 78%, rgba(7,9,15,0.2) 100%)',
        }}
      />

      {/* Hero Above-the-Fold Section */}
      <section className="relative z-10 min-h-[100dvh] flex flex-col justify-between">
        <div className="flex-1 flex items-center px-5 py-5 sm:px-14 lg:px-20">
          <div className="max-w-xl">
            {/* Bespoke SVG Angular Spider Crest Lockup */}
            <div className="mb-3 sm:mb-4 flex items-center gap-3">
              <svg
                viewBox="0 0 64 64"
                className="w-9 h-9 sm:w-11 sm:h-11 shrink-0"
                aria-hidden="true"
              >
                <polygon
                  points="32,4 44,18 58,12 48,28 60,40 44,38 38,60 32,46 26,60 20,38 4,40 16,28 6,12 20,18"
                  fill="#dc2626"
                  stroke="#07090f"
                  strokeWidth="2.5"
                />
                <polygon points="32,16 37,27 32,40 27,27" fill="#0b1120" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-semibold tracking-[0.22em] text-red-400 uppercase">
                Skyline Patrol · 2 Sectors
              </span>
            </div>

            <h1
              className="font-display text-3xl sm:text-6xl font-bold tracking-tight text-slate-50 leading-[1.02] mb-2.5 sm:mb-3"
              style={{ textWrap: 'balance' }}
            >
              Spider-Man: Crimson Horizon
            </h1>

            <p className="text-slate-300 text-xs sm:text-base leading-relaxed max-w-md mb-4 sm:mb-5">
              Swing over wide avenues, talk with citizens on the street, and face each skyline&apos;s unique boss—from Rhino Exo-Titan and Electro Storm-Lord to Krampus and Mysterio.
            </p>

            {/* Clean unboxed metadata readout */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs sm:text-sm text-slate-200 mb-4 sm:mb-5 font-mono-num">
              <span className="text-emerald-400 font-bold" data-testid="title-dollars">
                ${dollars.toLocaleString()}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{suitName}</span>
              {bestScore > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Best {bestScore.toLocaleString()}</span>
                </>
              )}
              {bestClearTime !== null && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>{formatTime(bestClearTime)}</span>
                </>
              )}
            </div>

            {/* Skyline Time, Perspective View, Phone Mode & Volume */}
            <div className="flex flex-wrap items-end gap-3 sm:gap-4 mb-5 sm:mb-6">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Skyline Time &amp; Season
                </div>
                <div
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md border border-slate-700/70"
                  style={{ backgroundColor: 'rgba(12, 17, 29, 0.9)' }}
                  role="group"
                  aria-label="Time of Day"
                >
                  {([
                    { tod: 'day' as const, label: 'Day' },
                    { tod: 'evening' as const, label: 'Evening' },
                    { tod: 'night' as const, label: 'Night' },
                    { tod: 'christmas' as const, label: 'Christmas' },
                    { tod: 'newyear' as const, label: 'New Year' },
                  ]).map((opt) => {
                    const active = timeOfDay === opt.tod;
                    return (
                      <button
                        key={opt.tod}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeTimeOfDay(opt.tod)}
                        className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-red-600 text-white'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Camera View
                </div>
                <div
                  className="inline-flex items-center gap-1 p-1 rounded-md border border-slate-700/70"
                  style={{ backgroundColor: 'rgba(12, 17, 29, 0.9)' }}
                  role="group"
                  aria-label="Camera Perspective"
                >
                  {([
                    { mode: 'third' as const, label: '3rd Person' },
                    { mode: 'first' as const, label: '1st Person' },
                  ]).map((opt) => {
                    const active = cameraMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeCameraMode(opt.mode)}
                        className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-red-600 text-white'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Controls
                </div>
                <button
                  type="button"
                  aria-pressed={phoneMode}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePhoneMode();
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    phoneMode
                      ? 'bg-sky-600/90 border-sky-400 text-white'
                      : 'border-slate-700/70 text-slate-200 hover:bg-slate-800'
                  }`}
                  style={phoneMode ? undefined : { backgroundColor: 'rgba(12, 17, 29, 0.9)' }}
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="6" y="2" width="12" height="20" rx="2" />
                    <circle cx="12" cy="18" r="1" fill="currentColor" />
                  </svg>
                  <span>Phone: {phoneMode ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div
                className="px-3 py-1.5 rounded-md border border-slate-700/70 min-w-[165px]"
                style={{ backgroundColor: 'rgba(12, 17, 29, 0.9)' }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  <span>Volume</span>
                  <span className="font-mono-num text-slate-200" data-testid="title-volume-pct">
                    {volumePct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volumePct}
                  aria-label="Master Volume"
                  onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                  className="w-full accent-red-500 cursor-pointer h-1.5"
                />
              </div>
            </div>

            {/* Primary Actions (<= 3 total) */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartPatrol();
                }}
                className="px-6 py-3 sm:px-7 sm:py-3.5 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-display font-bold text-sm sm:text-base tracking-wide uppercase rounded-md shadow-lg shadow-red-950/50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                Start Patrol
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartTutorial();
                }}
                className="px-4 py-3 sm:px-5 sm:py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs sm:text-sm tracking-wide rounded-md border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Suit AI Tutorial
              </button>

              <button
                type="button"
                data-testid="open-peters-house"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenArmory();
                }}
                className="px-4 py-3 sm:px-5 sm:py-3.5 bg-slate-900 hover:bg-slate-800 text-emerald-300 font-semibold text-xs sm:text-sm tracking-wide rounded-md border border-emerald-700/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Peter&apos;s House
              </button>
            </div>
          </div>
        </div>

        {/* Bottom safe-margin strip with smooth scroll cue to full controls */}
        <div
          className="px-5 sm:px-14 lg:px-20 pt-5 sm:pt-8 pb-4 sm:pb-6 flex flex-wrap items-center justify-between gap-3"
          style={{
            background:
              'linear-gradient(to top, rgba(7,9,15,0.92) 0%, rgba(7,9,15,0.48) 60%, rgba(7,9,15,0) 100%)',
          }}
        >
          <p className="text-[11px] sm:text-sm text-slate-300 tracking-wide truncate max-w-[72vw]">
            {phoneMode
              ? 'Left Stick Move · Drag Sky Look · Hold Swing · Tap Talk/Actions'
              : 'WASD Move · Space Jump/Boost · E/Click Swing · F Strike · T Talk · G 1st/3rd · V Look'}
          </p>
          <button
            type="button"
            onClick={() => controlsRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="text-xs font-semibold uppercase tracking-wider text-red-400 hover:text-red-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            All Controls ↓
          </button>
        </div>
      </section>

      {/* Below-the-Fold Complete Controls Guide */}
      <section
        ref={controlsRef}
        id="controls-guide"
        data-testid="controls-guide"
        className="relative z-10 px-5 sm:px-14 lg:px-20 py-10 sm:py-14"
        style={{ backgroundColor: 'rgba(7, 9, 15, 0.94)' }}
      >
        <div className="max-w-4xl border-t border-slate-800 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-400 mb-1">
                Field Manual
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
                Complete Controls &amp; Abilities
              </h2>
            </div>
            <button
              type="button"
              onClick={() => scrollRootRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
              className="px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md border border-slate-700 transition-colors cursor-pointer"
            >
              Back to Top ↑
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Desktop Controls Table */}
            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-5">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-slate-100 mb-3.5">
                Desktop &amp; Mouse Controls
              </h3>
              <dl className="space-y-2.5">
                {DESKTOP_CONTROLS.map((row) => (
                  <div key={row.key} className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-2 last:border-b-0 last:pb-0">
                    <dt className="font-mono-num text-xs font-semibold text-red-300 shrink-0 min-w-[115px]">
                      {row.key}
                    </dt>
                    <dd className="text-xs text-slate-300 text-right leading-relaxed">
                      {row.action}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Phone Controls Table */}
            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-5">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-sky-300 mb-3.5">
                Phone Touch Controls
              </h3>
              <dl className="space-y-2.5 mb-5">
                {PHONE_CONTROLS.map((row) => (
                  <div key={row.key} className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-2 last:border-b-0 last:pb-0">
                    <dt className="font-mono-num text-xs font-semibold text-sky-300 shrink-0 min-w-[115px]">
                      {row.key}
                    </dt>
                    <dd className="text-xs text-slate-300 text-right leading-relaxed">
                      {row.action}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="p-3 rounded-md border border-emerald-800/50 bg-emerald-950/30 text-xs text-emerald-200/90 leading-relaxed">
                Tip: Complete the <strong className="text-emerald-300">Suit AI Tutorial</strong> for a quick $150 stipend, then clear the 2-sector patrol to earn Mayor payouts for armored suits and upgrades.
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
