import React, { useRef, useState } from 'react';
import { computeVirtualJoystickVector } from '../game/physics';
import type { HudSnapshot } from '../game/types';

interface PhoneControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number, sprinting: boolean) => void;
  onSwingChange: (active: boolean) => void;
  onJump: () => void;
  onJumpRelease: () => void;
  onStrike: () => void;
  onShot: () => void;
  onDodge: () => void;
  onSlam: () => void;
  onTalk: () => void;
}

export const PhoneControls: React.FC<PhoneControlsProps> = ({
  hud,
  onMove,
  onSwingChange,
  onJump,
  onJumpRelease,
  onStrike,
  onShot,
  onDodge,
  onSlam,
  onTalk,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const [stickOffset, setStickOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const safeCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture?.(pointerId);
    } catch {
      // Ignore if pointer is synthetic or already released
    }
  };

  const maxRadius = 38;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vec = computeVirtualJoystickVector(clientX - cx, clientY - cy, maxRadius);
    setStickOffset({ x: vec.clampedX, y: vec.clampedY });
    setSprinting(vec.sprinting);
    onMove(vec.moveX, vec.moveY, vec.sprinting);
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    setStickOffset({ x: 0, y: 0 });
    setSprinting(false);
    onMove(0, 0, false);
  };

  const airborne = hud.altitudeM > 2 && hud.isSwinging;

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none select-none"
      data-testid="phone-controls"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Left Virtual Analog Thumbstick */}
      <div
        ref={padRef}
        data-testid="phone-joystick"
        role="application"
        aria-label="Move thumbstick"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          if (stickPointerIdRef.current !== null) return;
          stickPointerIdRef.current = e.pointerId;
          safeCapture(e.currentTarget, e.pointerId);
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== stickPointerIdRef.current) return;
          e.stopPropagation();
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerId !== stickPointerIdRef.current) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (e.pointerId !== stickPointerIdRef.current) return;
          e.stopPropagation();
          resetStick();
        }}
        className={`fixed bottom-4 left-3 sm:bottom-8 sm:left-8 w-[116px] h-[116px] sm:w-[132px] sm:h-[132px] rounded-full border-2 pointer-events-auto touch-none flex items-center justify-center transition-colors ${
          sprinting ? 'border-red-500/85' : 'border-slate-500/45'
        }`}
        style={{ backgroundColor: 'rgba(10, 14, 24, 0.72)' }}
      >
        {/* Subtle cardinal ticks */}
        <span className="absolute top-2 w-1 h-2 rounded-full bg-slate-400/40" aria-hidden="true" />
        <span className="absolute bottom-2 w-1 h-2 rounded-full bg-slate-400/40" aria-hidden="true" />
        <span className="absolute left-2 w-2 h-1 rounded-full bg-slate-400/40" aria-hidden="true" />
        <span className="absolute right-2 w-2 h-1 rounded-full bg-slate-400/40" aria-hidden="true" />

        {/* Thumbstick Puck */}
        <div
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center shadow-lg ${
            sprinting
              ? 'bg-red-600/90 border-red-300'
              : 'bg-slate-800/95 border-slate-300/70'
          }`}
          style={{
            transform: `translate3d(${stickOffset.x}px, ${stickOffset.y}px, 0)`,
          }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-slate-100/90" aria-hidden="true" />
        </div>
      </div>

      {/* Right Ergonomic Action Pad */}
      <div className="fixed bottom-4 right-3 sm:bottom-8 sm:right-8 w-[206px] h-[142px] pointer-events-none">
        {/* SWING (Primary Thumb Anchor — Hold to Swing) */}
        <button
          type="button"
          aria-label="Hold to Web-Swing"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            safeCapture(e.currentTarget, e.pointerId);
            onSwingChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onSwingChange(false);
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            onSwingChange(false);
          }}
          className={`absolute right-0 bottom-0 w-[72px] h-[72px] rounded-full border-2 pointer-events-auto touch-none flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[11px] uppercase tracking-wider shadow-lg active:scale-95 transition-transform cursor-pointer ${
            hud.isSwinging
              ? 'bg-red-600 border-red-200 text-white'
              : hud.hasSwingTarget
              ? 'bg-red-700/90 border-red-400 text-white'
              : 'border-red-500/75 text-slate-100'
          }`}
          style={
            hud.isSwinging || hud.hasSwingTarget
              ? undefined
              : { backgroundColor: 'rgba(127, 29, 29, 0.84)' }
          }
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M4 20Q12 6 20 4" />
            <circle cx="20" cy="4" r="2" fill="currentColor" />
          </svg>
          <span>Swing</span>
        </button>

        {/* JUMP / VAULT */}
        <button
          type="button"
          aria-label="Jump or Vault"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            safeCapture(e.currentTarget, e.pointerId);
            onJump();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onJumpRelease();
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            onJumpRelease();
          }}
          className="absolute right-[82px] bottom-[4px] w-[56px] h-[56px] rounded-full border-2 border-slate-400/70 text-slate-50 pointer-events-auto touch-none flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] uppercase tracking-wider shadow-md active:scale-95 transition-transform cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.86)' }}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
          <span>Jump</span>
        </button>

        {/* IMPACT WEB-SHOT */}
        <button
          type="button"
          aria-label="Fire Web-Shot"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onShot();
          }}
          className="absolute right-[148px] bottom-[8px] w-[52px] h-[52px] rounded-full border-2 border-sky-400/65 text-sky-100 pointer-events-auto touch-none flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] uppercase tracking-wider shadow-md active:scale-95 transition-transform cursor-pointer"
          style={{ backgroundColor: 'rgba(12, 34, 58, 0.86)' }}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
            <circle cx="12" cy="12" r="7" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
          <span>Shot</span>
        </button>

        {/* SPIDER-SENSE DODGE */}
        <button
          type="button"
          aria-label="Spider-Sense Dodge"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onDodge();
          }}
          className={`absolute right-[6px] bottom-[82px] w-[54px] h-[54px] rounded-full border-2 pointer-events-auto touch-none flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] uppercase tracking-wider shadow-md active:scale-95 transition-transform cursor-pointer ${
            hud.spiderSenseActive
              ? 'bg-amber-500 border-amber-200 text-slate-950'
              : 'border-amber-400/70 text-amber-200'
          }`}
          style={
            hud.spiderSenseActive
              ? undefined
              : { backgroundColor: 'rgba(38, 28, 12, 0.86)' }
          }
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M13 3L4 14h7l-1 7 9-11h-7l1-7z" />
          </svg>
          <span>Dodge</span>
        </button>

        {/* WEB-STRIKE / ZIP */}
        <button
          type="button"
          aria-label="Web-Strike or Zip"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onStrike();
          }}
          className={`absolute right-[72px] bottom-[70px] w-[58px] h-[58px] rounded-full border-2 pointer-events-auto touch-none flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] uppercase tracking-wider shadow-md active:scale-95 transition-transform cursor-pointer ${
            hud.hasStrikeTarget
              ? 'bg-red-600 border-amber-300 text-white'
              : 'border-slate-400/70 text-slate-100'
          }`}
          style={
            hud.hasStrikeTarget
              ? undefined
              : { backgroundColor: 'rgba(15, 23, 42, 0.86)' }
          }
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <polygon points="12,3 21,12 12,21 3,12" />
          </svg>
          <span>Strike</span>
        </button>

        {/* WEB SLAM (Air Dive Slam) */}
        <button
          type="button"
          aria-label="Air Web Slam"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onSlam();
          }}
          className={`absolute right-[140px] bottom-[74px] w-[50px] h-[50px] rounded-full border-2 pointer-events-auto touch-none flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[10px] uppercase tracking-wider shadow-md active:scale-95 transition-transform cursor-pointer ${
            airborne
              ? 'border-red-400 text-red-200'
              : 'border-slate-500/65 text-slate-200'
          }`}
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.84)' }}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M12 4v14M6 12l6 6 6-6" />
          </svg>
          <span>Slam</span>
        </button>

        {/* TALK TO CITIZEN (Appears when near street pedestrians) */}
        {hud.nearbyCitizenName && (
          <button
            type="button"
            data-testid="phone-talk-btn"
            aria-label={`Talk to ${hud.nearbyCitizenName}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onTalk();
            }}
            className="absolute right-[72px] bottom-[136px] px-3 py-1.5 rounded-full border-2 border-emerald-400 bg-emerald-900/90 text-emerald-100 pointer-events-auto touch-none flex items-center gap-1 font-display font-bold text-[10px] uppercase tracking-wider shadow-lg active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
          >
            <span>Talk</span>
          </button>
        )}
      </div>
    </div>
  );
};
