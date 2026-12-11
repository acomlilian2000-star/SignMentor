"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import type { AnimationPreset, ResolvedMedia, SignCard } from "@/data/lessons";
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

function isResolvedMedia(value: unknown): value is ResolvedMedia {
  if (!value || typeof value !== "object") return false;
  const media = value as Record<string, unknown>;
  return typeof media.gloss === "string"
    && (media.type === "video" || media.type === "fingerspell")
    && (media.type !== "video" || typeof media.videoUrl === "string")
    && (media.letters === undefined || (Array.isArray(media.letters) && media.letters.every((letter) => typeof letter === "string")));
}

export default function SignAnimationStage({ sign, showLabel = true, compact = false, showBreakdown = true }: Props) {
  const [slow, setSlow] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [frame, setFrame] = useState(0);
  const [step, setStep] = useState(0);
  const [inspectedFrame, setInspectedFrame] = useState<number | null>(null);
  const [loadedMedia, setLoadedMedia] = useState<{ key: string; media: ResolvedMedia } | null>(null);
  const [loadingKey, setLoadingKey] = useState("");
  const [failedVideoKey, setFailedVideoKey] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestKey = `${sign.id}:${sign.gloss}:${sign.fingerspellTarget ?? ""}`;
  const media = sign.resolvedMedia ?? (loadedMedia?.key === requestKey ? loadedMedia.media : null);
  const isLoading = !sign.resolvedMedia && loadingKey === requestKey;
  const videoActive = media?.type === "video" && media.videoUrl && failedVideoKey !== requestKey;
  const fallbackToLetters = sign.animationPreset === "fingerspell" && !videoActive;
  const rawFrames = media?.type === "fingerspell"
    ? media.letters
    : sign.fingerspellFrames ?? (fallbackToLetters ? Array.from(sign.fingerspellTarget ?? sign.gloss) : []);
  const frames = rawFrames
    ?.filter((letter) => /^[A-Z]$/i.test(letter))
    .map((letter) => letter.toUpperCase()) ?? [];
  const fingerspelling = media?.type === "fingerspell" || fallbackToLetters;
  const steps = signSteps[sign.animationPreset];

  useEffect(() => {
    if (sign.resolvedMedia) {
      setLoadingKey("");
      return;
    }
    const controller = new AbortController();
    const query = new URLSearchParams({ gloss: sign.gloss });
    if (sign.fingerspellTarget) query.set("fingerspellTarget", sign.fingerspellTarget);
    if (sign.isProperName) query.set("isProperName", "true");
    setLoadingKey(requestKey);

    void fetch(`/api/sign-video?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Sign media lookup failed with status ${response.status}.`);
        const data: unknown = await response.json();
        if (!isResolvedMedia(data)) throw new Error("Sign media lookup returned an invalid response.");
        setLoadedMedia({ key: requestKey, media: data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Sign media lookup failed; using the guided sign animation.", error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingKey((current) => current === requestKey ? "" : current);
      });

    return () => controller.abort();
  }, [requestKey, sign.gloss, sign.fingerspellTarget, sign.isProperName, sign.resolvedMedia]);

  useEffect(() => {
    setFrame(0);
    setStep(0);
    setInspectedFrame(null);
  }, [replayKey, sign.gloss, sign.id]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStep((value) => (value + 1) % steps.length);
      if (fingerspelling && frames.length > 1 && inspectedFrame === null) {
        setFrame((value) => (value + 1) % frames.length);
      }
    }, slow ? 1750 : 1250);
    return () => window.clearInterval(timer);
  }, [fingerspelling, frames.length, inspectedFrame, sign.animationPreset, sign.id, slow, steps.length]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = slow ? 0.5 : 1;
  }, [media?.videoUrl, slow, failedVideoKey]);

  function replay() {
    if (videoActive && videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch((error: unknown) => {
        console.warn("Sign video playback was blocked; using the guided sign animation.", error);
        setFailedVideoKey(requestKey);
      });
    } else {
      setReplayKey((value) => value + 1);
    }
  }

  return (
    <div className="overflow-hidden rounded-[26px] border border-sky-100 bg-white shadow-sm">
      <div className={`grid-surface relative flex items-center justify-center ${compact ? "h-[245px]" : "h-[320px] sm:h-[390px]"}`}>
        {showLabel && (
          <div className="absolute left-4 top-4 z-10 rounded-full border border-sky-100 bg-white/95 px-3 py-1.5 text-[10px] font-extrabold tracking-[.12em] text-sky-700 shadow-sm sm:left-5 sm:top-5 sm:text-[11px]">
            {sign.gloss}
          </div>
        )}
        {videoActive && (
          <div className="absolute right-4 top-4 z-10 rounded-full border border-sky-100 bg-white/95 px-3 py-1.5 text-[10px] font-extrabold text-sky-700 shadow-sm sm:right-5 sm:top-5">
            Real Human Signer · Live Stream
          </div>
        )}
        {!videoActive && fingerspelling && frames.length > 0 && (
          <div className="absolute right-4 top-4 z-10 flex min-h-12 min-w-12 items-center justify-center rounded-2xl bg-sky-500 px-3 text-2xl font-black text-white shadow-lg shadow-sky-200 sm:right-5 sm:top-5" aria-label={`Fingerspelling letter ${frames[frame]}`}>
            {frames[frame]}
          </div>
        )}
        {isLoading ? (
          <div className="flex w-[min(82%,360px)] flex-col items-center gap-4 rounded-3xl border border-sky-100 bg-white/90 p-8 shadow-sm" role="status" aria-label="Resolving sign video">
            <div className="h-24 w-24 animate-pulse rounded-full bg-sky-100"/>
            <div className="h-3 w-3/4 animate-pulse rounded-full bg-sky-100"/>
            <div className="h-3 w-1/2 animate-pulse rounded-full bg-sky-50"/>
            <span className="text-xs font-bold text-sky-700">Finding a real sign demonstration…</span>
          </div>
        ) : videoActive ? (
          <video
            ref={videoRef}
            key={media.videoUrl}
            src={media.videoUrl}
            autoPlay
            loop
            muted
            playsInline
            crossOrigin="anonymous"
            onError={() => {
              console.warn("Sign video stream failed; using the guided sign animation.");
              setFailedVideoKey(requestKey);
            }}
            className="h-full w-full object-contain"
            aria-label={`Live sign video for ${sign.gloss}`}
          />
        ) : (
          <SignInstructorAvatar sign={sign} letter={frames[frame]} replayKey={replayKey}/>
        )}
        {!compact && (
          <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 sm:bottom-4 sm:left-4 sm:right-4">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-sky-100 bg-white/95 px-2.5 py-2 shadow-sm sm:px-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-sky-100 text-[10px] font-black text-sky-700">{step + 1}</span>
              <span className="min-w-0 text-[10px] font-bold leading-tight text-slate-600 sm:text-xs">
                {videoActive ? "Watch the live signer, then try the movement yourself." : steps[step]}
              </span>
            </div>
            <div className="flex shrink-0 gap-1.5 sm:gap-2">
              <button type="button" onClick={replay} className="flex items-center gap-1 rounded-full border border-sky-100 bg-white/95 px-2.5 py-2 text-[10px] font-bold text-slate-700 shadow-sm hover:border-sky-300 sm:gap-1.5 sm:px-3 sm:text-xs" aria-label="Replay sign">
                <RotateCcw size={14}/> Replay
              </button>
              <button type="button" onClick={() => setSlow(!slow)} aria-pressed={slow} className={`flex items-center gap-1 rounded-full px-2.5 py-2 text-[10px] font-bold shadow-sm sm:gap-1.5 sm:px-3 sm:text-xs ${slow ? "bg-sky-600 text-white" : "border border-sky-100 bg-white/95 text-slate-700 hover:border-sky-300"}`}>
                {slow ? <Pause size={14}/> : <Play size={14}/>} {slow ? "0.5x" : "1x"}
              </button>
            </div>
          </div>
        )}
        {compact && <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-sky-100 bg-white/95 px-3 py-1.5 text-[10px] font-bold text-sky-700 shadow-sm"><Sparkles size={12}/> Live sign preview</span>}
      </div>
      {!compact && !isLoading && fingerspelling && frames.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-sky-50 px-4 py-3" aria-label="Inspect fingerspelling letters">
          <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Letters</span>
          {frames.map((letter, index) => (
            <button
              key={`${letter}-${index}`}
              type="button"
              onClick={() => {
                setFrame(index);
                setInspectedFrame(index);
              }}
              aria-label={`Inspect letter ${letter}, ${index + 1} of ${frames.length}`}
              aria-pressed={frame === index && inspectedFrame !== null}
              className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs font-extrabold transition ${frame === index && inspectedFrame !== null ? "bg-sky-500 text-white" : "bg-sky-50 text-sky-700 hover:bg-sky-100"}`}
            >
              {letter}
            </button>
          ))}
          {inspectedFrame !== null && (
            <button type="button" onClick={() => setInspectedFrame(null)} className="ml-auto rounded-lg px-2 py-1 text-[10px] font-bold text-sky-700 hover:bg-sky-50">
              Resume sequence
            </button>
          )}
        </div>
      )}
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
