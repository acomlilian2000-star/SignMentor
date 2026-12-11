"use client";

import { Check, X } from "lucide-react";
import SignAnimationStage from "@/components/SignAnimationStage";
import type { SignCard } from "@/data/lessons";

type Props = {
  sign: SignCard;
  choices: string[];
  onAnswer: (answer: string) => void;
  onClose: () => void;
};

export default function InteractiveDrillModal({ sign, choices, onAnswer, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="drill-title" className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-[28px] bg-white p-5 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-700">Checkpoint · identify the sign</span>
            <h2 id="drill-title" className="mb-0 mt-3 text-2xl font-black tracking-tight text-slate-900">What does this sign mean?</h2>
          </div>
          <button type="button" aria-label="Close quiz" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X size={20}/></button>
        </div>
        <SignAnimationStage sign={sign} showLabel={false} compact showBreakdown={false}/>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {choices.map((choice) => (
            <button key={choice} type="button" onClick={() => onAnswer(choice)} className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3.5 text-left text-sm font-bold text-slate-700 transition hover:border-sky-400 hover:bg-sky-50">
              {choice}<Check className="text-sky-500" size={17}/>
            </button>
          ))}
        </div>
        <p className="mb-0 mt-4 flex items-center gap-2 text-xs leading-relaxed text-slate-500"><span className="text-sky-600">✦</span> Signs can vary by region and community. This practice aid is a starting point, not a substitute for Deaf-led instruction.</p>
      </section>
    </div>
  );
}
