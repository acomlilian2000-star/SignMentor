"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import type { AnimationPreset, SignCard } from "@/data/lessons";
import SignInstructorAvatar from "@/components/SignInstructorAvatar";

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

const signSteps: Record<AnimationPreset, [string, string]> = {
  wave: ["Set your open hand by the brow", "Wave outward to greet"],
  point: ["Shape a relaxed index point", "Direct the point toward your listener"],
  tap_chest: ["Touch the center of your chest", "Meet hands to form the next idea"],
  circular_motion: ["Place your open palm at the chest", "Trace a small, smooth circle"],
  two_hand_meet: ["Bring both handshapes into view", "Meet or rotate them through the sign"],
  chin_forward: ["Step 1: Touch chin", "Step 2: Extend forward"],
  fingerspell: ["Form the highlighted letter", "Hold briefly, then move to the next"]
};

export default function SignAnimationStage({ sign, showLabel = true, compact = false, showBreakdown = true }: Props) {
  const [slow, setSlow] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [frame, setFrame] = useState(0);
  const [step, setStep] = useState(0);
  const frames = sign.fingerspellFrames ?? [];
  const steps = signSteps[sign.animationPreset];

  useEffect(() => {
    setFrame(0);
    setStep(0);
    const timer = window.setInterval(() => {
      setStep((value) => (value + 1) % steps.length);
      if (sign.animationPreset === "fingerspell" && frames.length > 1) {
        setFrame((value) => (value + 1) % frames.length);
      }
    }, slow ? 1750 : 1250);
    return () => window.clearInterval(timer);
  }, [frames.length, replayKey, sign.animationPreset, sign.id, slow, steps.length]);

  return (
    <div className="overflow-hidden rounded-[26px] border border-sky-100 bg-white shadow-sm">
      <div className={`grid-surface relative flex items-center justify-center ${compact ? "h-[245px]" : "h-[320px] sm:h-[390px]"}`}>
        {showLabel && (
          <div className="absolute left-4 top-4 z-10 rounded-full border border-sky-100 bg-white/95 px-3 py-1.5 text-[10px] font-extrabold tracking-[.12em] text-sky-700 shadow-sm sm:left-5 sm:top-5 sm:text-[11px]">
            {sign.gloss}
          </div>
        )}
        {sign.animationPreset === "fingerspell" && frames.length > 0 && (
          <div className="absolute right-4 top-4 z-10 flex min-h-12 min-w-12 items-center justify-center rounded-2xl bg-sky-500 px-3 text-2xl font-black text-white shadow-lg shadow-sky-200 sm:right-5 sm:top-5" aria-label={`Fingerspelling letter ${frames[frame]}`}>
            {frames[frame]}
          </div>
        )}
        <SignInstructorAvatar sign={sign} letter={frames[frame]} replayKey={replayKey}/>
        {!compact && (
          <>
            <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 sm:bottom-4 sm:left-4 sm:right-4">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-sky-100 bg-white/95 px-2.5 py-2 shadow-sm sm:px-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-sky-100 text-[10px] font-black text-sky-700">{step + 1}</span>
                <span className="min-w-0 text-[10px] font-bold leading-tight text-slate-600 sm:text-xs">{steps[step]}</span>
              </div>
              <div className="flex shrink-0 gap-1.5 sm:gap-2">
              <button type="button" onClick={() => setReplayKey((value) => value + 1)} className="flex items-center gap-1 rounded-full border border-sky-100 bg-white/95 px-2.5 py-2 text-[10px] font-bold text-slate-700 shadow-sm hover:border-sky-300 sm:gap-1.5 sm:px-3 sm:text-xs" aria-label="Replay sign">
                <RotateCcw size={14}/> Replay
              </button>
              <button type="button" onClick={() => setSlow(!slow)} className={`flex items-center gap-1 rounded-full px-2.5 py-2 text-[10px] font-bold shadow-sm sm:gap-1.5 sm:px-3 sm:text-xs ${slow ? "bg-sky-600 text-white" : "border border-sky-100 bg-white/95 text-slate-700 hover:border-sky-300"}`}>
                {slow ? <Pause size={14}/> : <Play size={14}/>} {slow ? "0.5x On" : "0.5x"}
              </button>
              </div>
            </div>
          </>
        )}
        {compact && <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-sky-100 bg-white/95 px-3 py-1.5 text-[10px] font-bold text-sky-700 shadow-sm"><Sparkles size={12}/> Live sign preview</span>}
      </div>
      {showBreakdown && (
        <div className="grid gap-3 p-4 sm:grid-cols-2">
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
