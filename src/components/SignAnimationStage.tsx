"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import type { SignCard } from "@/data/lessons";

type Props = {
  sign: SignCard;
  showLabel?: boolean;
  compact?: boolean;
  showBreakdown?: boolean;
};

const breakdown = [
  { title: "Handshape", key: "handshape" as const, icon: "✦" },
  { title: "Location", key: "location" as const, icon: "◎" },
  { title: "Movement", key: "movement" as const, icon: "↗" },
  { title: "Expression", key: "facialExpression" as const, icon: "☺" }
];

export default function SignAnimationStage({ sign, showLabel = true, compact = false, showBreakdown = true }: Props) {
  const [slow, setSlow] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [frame, setFrame] = useState(0);
  const frames = sign.fingerspellFrames ?? [];

  useEffect(() => {
    if (sign.animationPreset !== "fingerspell" || frames.length < 2) return;
    const timer = window.setInterval(() => setFrame((value) => (value + 1) % frames.length), slow ? 1600 : 950);
    return () => window.clearInterval(timer);
  }, [sign.animationPreset, frames.length, slow, replayKey]);

  const wave = sign.animationPreset === "wave";
  return (
    <div className={`overflow-hidden rounded-[26px] border border-sky-100 bg-white shadow-sm ${compact ? "" : ""}`}>
      <div className={`grid-surface relative flex items-center justify-center ${compact ? "h-[245px]" : "h-[320px] sm:h-[360px]"}`}>
        {showLabel && (
          <div className="absolute left-5 top-5 z-10 rounded-full border border-sky-100 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold tracking-[.12em] text-sky-700 shadow-sm">
            {sign.gloss}
          </div>
        )}
        {sign.animationPreset === "fingerspell" && frames.length > 0 && (
          <div className="absolute right-5 top-5 z-10 flex h-11 min-w-11 items-center justify-center rounded-xl bg-sky-500 px-3 text-xl font-black text-white shadow-lg shadow-sky-200 transition-all">
            {frames[frame]}
          </div>
        )}
        <svg key={replayKey} viewBox="0 0 360 310" className={`h-full w-full max-w-[430px] ${wave ? "hand-wave" : ""}`} role="img" aria-label={`Illustrated sign demonstration for ${sign.phrase}`}>
          <ellipse cx="180" cy="279" rx="98" ry="12" fill="#bae6fd" opacity=".55"/>
          <path d="M118 160c8-20 27-32 62-32s54 12 62 32l14 104H104l14-104Z" fill="#dbeafe"/>
          <path d="M180 145v111" stroke="#bae6fd" strokeWidth="4" strokeLinecap="round"/>
          <path d="M157 133c0 12 10 20 23 20s23-8 23-20v-9h-46v9Z" fill="#f3c7a6"/>
          <path d="M144 75c0-25 16-42 36-42s36 17 36 42v38c0 23-16 39-36 39s-36-16-36-39V75Z" fill="#f5d0b5"/>
          <path d="M143 79c-7-32 11-56 38-56 24 0 40 19 39 48-8-4-13-11-15-21-9 13-27 21-60 19l-2 10Z" fill="#334155"/>
          <path d="M156 94c4 2 8 2 12 0m24 0c4 2 8 2 12 0" stroke="#475569" strokeWidth="3" strokeLinecap="round"/>
          <path d="M166 116c8 5 19 5 27 0" stroke="#b4535b" strokeWidth="2.5" strokeLinecap="round"/>
          <path d="M180 104v6" stroke="#d19b7c" strokeWidth="2" strokeLinecap="round"/>
          <path d="M119 157c-18 17-28 37-31 63m153-63c18 17 28 37 31 63" fill="none" stroke="#f3c7a6" strokeWidth="17" strokeLinecap="round"/>
          <path d="M89 220c-7 4-12 9-15 17m185-17c8 4 13 9 16 17" fill="none" stroke="#f3c7a6" strokeWidth="13" strokeLinecap="round"/>
          <path d="M174 175c-12 13-20 28-23 45m36-45c13 11 19 25 21 42" fill="none" stroke="#f3c7a6" strokeWidth="12" strokeLinecap="round"/>
          <g className="float-soft" style={{ animationDuration: slow ? "5s" : "2.6s" }}>
            {sign.animationPreset === "wave" ? (
              <g transform="translate(83 217) rotate(-35)">
                <path d="M0 4V-20m8 24V-25m8 28V-23m8 27V-17m0 11c9-7 16-3 13 3l-9 13H4L0 4" fill="none" stroke="#0ea5e9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="7" cy="-25" r="3" fill="#38bdf8"/><circle cx="16" cy="-23" r="3" fill="#38bdf8"/>
              </g>
            ) : sign.animationPreset === "point" ? (
              <g transform="translate(239 197) rotate(-16)">
                <path d="M4 13V-16m8 30V-1m8 15V1m8 13V5m-24 0c-6-4-9 4-3 12l8 7h20l5-12c3-8-6-11-10-4" fill="none" stroke="#0ea5e9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
              </g>
            ) : (
              <g transform="translate(176 210)">
                <path d="M0 17V-4m7 21V-9m7 26V-8m7 25V-2m0 5c8-6 14 0 10 7l-6 10H4L0 17" fill="none" stroke="#0ea5e9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="7" cy="-10" r="3" fill="#38bdf8"/><circle cx="14" cy="-9" r="3" fill="#38bdf8"/>
              </g>
            )}
          </g>
          <path d={sign.animationPreset === "circular_motion" ? "M130 218c-12-24 4-45 26-45" : sign.animationPreset === "chin_forward" ? "M184 189c20-12 35-8 48 2" : sign.animationPreset === "wave" ? "M64 195c-17-10-18-28-3-39" : "M147 194c12-19 33-24 52-13"} fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="6 7" strokeLinecap="round" className="motion-dash"/>
          <circle cx="155" cy="181" r="5" fill="#0ea5e9" className="pulse-dot"/>
          <circle cx="205" cy="181" r="5" fill="#0ea5e9" className="pulse-dot"/>
        </svg>
        {!compact && (
          <div className="absolute bottom-4 right-4 flex gap-2">
            <button type="button" onClick={() => setReplayKey((value) => value + 1)} className="flex items-center gap-1.5 rounded-full border border-sky-100 bg-white/95 px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:border-sky-300" aria-label="Replay sign">
              <RotateCcw size={14}/> Replay
            </button>
            <button type="button" onClick={() => setSlow(!slow)} className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold shadow-sm ${slow ? "bg-sky-600 text-white" : "border border-sky-100 bg-white/95 text-slate-700 hover:border-sky-300"}`}>
              {slow ? <Pause size={14}/> : <Play size={14}/>} {slow ? "0.5x On" : "0.5x"}
            </button>
          </div>
        )}
        {compact && <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-sky-700"><Sparkles size={13}/> Live sign preview</span>}
      </div>
      {showBreakdown && (
        <div className={`grid gap-3 p-4 ${compact ? "grid-cols-2" : "sm:grid-cols-2"}`}>
          {breakdown.map((item) => (
            <div key={item.key} className="rounded-2xl bg-sky-50/70 p-3.5">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-sky-700"><span className="text-base">{item.icon}</span>{item.title}</div>
              <p className="m-0 text-[12px] leading-relaxed text-slate-600">{sign[item.key]}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
