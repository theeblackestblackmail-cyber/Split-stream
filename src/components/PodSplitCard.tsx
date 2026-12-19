import React from 'react';
import { ArrowLeftRight, Headphones } from 'lucide-react';

interface PodSplitCardProps {
  enabled: boolean;
  swapped: boolean;
  streamATitle: string;
  streamBTitle: string;
  leftEarLevel: number;
  rightEarLevel: number;
  onToggle: () => void;
  onSwap: () => void;
}

export const PodSplitCard: React.FC<PodSplitCardProps> = ({
  enabled,
  swapped,
  streamATitle,
  streamBTitle,
  leftEarLevel,
  rightEarLevel,
  onToggle,
  onSwap,
}) => {
  const leftLabel = swapped ? `Stream B · ${streamBTitle}` : `Stream A · ${streamATitle}`;
  const rightLabel = swapped ? `Stream A · ${streamATitle}` : `Stream B · ${streamBTitle}`;

  return (
    <section
      className={`rounded-3xl bg-[#14171D] border p-5 sm:p-6 transition-colors ${
        enabled ? 'border-[#3B82F6]/60' : 'border-white/[0.08]'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Headphones className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-white">Split Left / Right Earbud</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Zero-root PCM channel isolation panning Stream A and Stream B into separate earbuds simultaneously.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Toggle Split Left and Right Earbud mode"
          onClick={onToggle}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
            enabled ? 'bg-[#3B82F6]' : 'bg-[#262C39]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* L and R Earbud Channel Visual Indicators */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        {/* Left Earbud */}
        <div className="rounded-2xl bg-[#0E1117] border border-white/[0.06] p-4">
          <div className="flex items-center justify-between">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                enabled
                  ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/40'
                  : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              L
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {enabled ? '100% L' : 'Stereo'}
            </span>
          </div>
          <div className="mt-3 text-xs font-medium text-white truncate">
            {enabled ? leftLabel : 'Shared Stereo Mix'}
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-[#1C212C] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.min(100, Math.round(leftEarLevel * 100))}%`,
                backgroundColor: enabled ? '#38BDF8' : '#64748B',
              }}
            />
          </div>
        </div>

        {/* Right Earbud */}
        <div className="rounded-2xl bg-[#0E1117] border border-white/[0.06] p-4">
          <div className="flex items-center justify-between">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                enabled
                  ? 'bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40'
                  : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              R
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {enabled ? '100% R' : 'Stereo'}
            </span>
          </div>
          <div className="mt-3 text-xs font-medium text-white truncate">
            {enabled ? rightLabel : 'Shared Stereo Mix'}
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-[#1C212C] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.min(100, Math.round(rightEarLevel * 100))}%`,
                backgroundColor: enabled ? '#F59E0B' : '#64748B',
              }}
            />
          </div>
        </div>
      </div>

      {/* Swap L/R Action */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400">
          {enabled
            ? 'Put on earbuds and play both streams to test live L/R isolation.'
            : 'Enable to route each stream to an individual earbud.'}
        </span>
        <button
          type="button"
          onClick={onSwap}
          disabled={!enabled}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E2430] hover:bg-[#272F3F] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Swap L / R
        </button>
      </div>
    </section>
  );
};
