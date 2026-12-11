"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import Image from "next/image";
import type { ResolvedMedia, SignCard } from "@/data/lessons";

type Props = {
  sign: SignCard;
  showLabel?: boolean;
  compact?: boolean;
  showBreakdown?: boolean;
};

const breakdown = [
  { title: "Handshape", key: "handshape" as const },
  { title: "Location", key: "location" as const },
  { title: "Movement", key: "movement" as const }
];

const details = [
  ...breakdown,
  { title: "Facial Expression", key: "facialExpression" as const }
];

function isResolvedMedia(value: unknown): value is ResolvedMedia {
  if (!value || typeof value !== "object") return false;
  const media = value as Record<string, unknown>;
  if (typeof media.gloss !== "string") return false;
  if (media.type === "video") return typeof media.streamUrl === "string";
  return media.type === "fingerspell"
    && Array.isArray(media.letters)
    && media.letters.every((letter) => typeof letter === "string")
    && !!media.letterImages
    && typeof media.letterImages === "object";
}

export default function SignAnimationStage({ sign, showLabel = true, compact = false, showBreakdown = true }: Props) {
  const [slow, setSlow] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [frame, setFrame] = useState(0);
  const [inspectedFrame, setInspectedFrame] = useState<number | null>(null);
  const [loadedMedia, setLoadedMedia] = useState<{ key: string; media: ResolvedMedia } | null>(null);
  const [failedLookupKey, setFailedLookupKey] = useState("");
  const [failedVideoKey, setFailedVideoKey] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const fingerspellWord = sign.fingerspellWord ?? sign.fingerspellTarget;
  const requestKey = `${sign.id}:${sign.gloss}:${fingerspellWord ?? ""}`;
  const attachedMedia = isResolvedMedia(sign.resolvedMedia) ? sign.resolvedMedia : null;
  const hasLoadedMedia = loadedMedia?.key === requestKey;
  const media = attachedMedia ?? (hasLoadedMedia ? loadedMedia.media : null);
  const isLoading = !attachedMedia && !hasLoadedMedia && failedLookupKey !== requestKey;
  const videoActive = media?.type === "video" && failedVideoKey !== requestKey;
  const frames = (media?.type === "fingerspell" ? media.letters : fingerspellWord ? Array.from(fingerspellWord.toUpperCase()) : [])
    .filter((letter) => /^[A-Z]$/.test(letter));
  const showFingerspelling = media?.type === "fingerspell" || Boolean(fingerspellWord);
  const showMovementCard = !isLoading && !videoActive && !showFingerspelling;
  const streamUrl = media?.type === "video" ? media.streamUrl : "";

  useEffect(() => {
    if (attachedMedia) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ gloss: sign.gloss });
    if (fingerspellWord) query.set("fingerspellWord", fingerspellWord);
    if (sign.isProperName) query.set("isProperName", "true");
    setFailedLookupKey("");

    void fetch(`/api/sign-video?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Sign media lookup failed with status ${response.status}.`);
        const data: unknown = await response.json();
        if (!isResolvedMedia(data)) throw new Error("Sign media lookup returned an invalid response.");
        setLoadedMedia({ key: requestKey, media: data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFailedLookupKey(requestKey);
        console.error("Sign media lookup failed; showing text-only lesson guidance.", error);
      });
    return () => controller.abort();
  }, [attachedMedia, requestKey, sign.gloss, sign.isProperName, fingerspellWord]);

  useEffect(() => {
    setFrame(0);
    setInspectedFrame(null);
  }, [requestKey, replayKey]);

  useEffect(() => {
    if (!showFingerspelling || frames.length < 2 || inspectedFrame !== null) return;
    const timer = window.setInterval(() => {
      setFrame((value) => (value + 1) % frames.length);
    }, slow ? 1800 : 1100);
    return () => window.clearInterval(timer);
  }, [frames.length, inspectedFrame, replayKey, showFingerspelling, slow]);

  useEffect(() => {
    if (videoRef.current && streamUrl) videoRef.current.playbackRate = slow ? 0.5 : 1;
  }, [failedVideoKey, slow, streamUrl]);

  function replay() {
    if (videoActive && videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch((error: unknown) => {
        console.warn("Proxied sign video playback failed; showing text-only lesson guidance.", error);
        setFailedVideoKey(requestKey);
      });
    } else {
      setFrame(0);
      setInspectedFrame(null);
      setReplayKey((value) => value + 1);
    }
  }

  function movementCard() {
    return (
      <div className="w-full max-w-3xl rounded-3xl border border-sky-100 bg-white/95 p-5 shadow-sm sm:p-7" aria-label="Three-step sign movement card">
        <p className="mb-4 text-center text-xs font-extrabold uppercase tracking-[.14em] text-sky-700">Three-step movement guide</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {breakdown.map((item, index) => (
            <section key={item.key} className="rounded-2xl bg-sky-50/80 p-4">
              <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-sky-600">Step {index + 1} · {item.title}</p>
              <p className="m-0 text-sm font-semibold leading-relaxed text-slate-700">{sign[item.key]}</p>
            </section>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[26px] border border-sky-100 bg-white shadow-sm">
      <div className={`grid-surface relative flex items-center justify-center p-4 ${compact ? "h-[245px]" : "min-h-[320px] sm:min-h-[390px]"}`}>
        {showLabel && (
          <div className="absolute left-4 top-4 z-10 rounded-full border border-sky-100 bg-white/95 px-3 py-1.5 text-[10px] font-extrabold tracking-[.12em] text-sky-700 shadow-sm sm:left-5 sm:top-5 sm:text-[11px]">
            {sign.gloss}
          </div>
        )}
        {isLoading ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-sky-100 bg-white/95 px-6 py-7 text-center shadow-sm" role="status">
            <LoaderCircle size={30} className="animate-spin text-sky-500" aria-hidden="true"/>
            <span className="text-sm font-bold text-sky-800">Finding real human signer for &apos;{sign.phrase}&apos;...</span>
          </div>
        ) : videoActive && media?.type === "video" ? (
          <video
            ref={videoRef}
            key={media.streamUrl}
            src={media.streamUrl}
            autoPlay
            loop
            muted
            playsInline
            onError={() => {
              console.warn("Proxied sign stream failed; showing text-only lesson guidance.");
              setFailedVideoKey(requestKey);
            }}
            className={`${compact ? "h-[210px]" : "h-80"} w-full rounded-2xl bg-slate-950 object-cover`}
            aria-label={`Real human ASL video for ${sign.phrase}`}
          />
        ) : showFingerspelling ? (
          <div className="flex w-full max-w-3xl flex-col items-center gap-5 rounded-3xl border border-sky-100 bg-white/95 p-5 shadow-sm sm:p-7" aria-label="Real ASL fingerspelling hand guide">
            {frames.length > 0 ? (
              <>
                <div className="flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-sky-50 sm:h-56">
                  {media?.type === "fingerspell" && media.letterImages[frames[frame]] ? (
                    <Image
                      key={`${frames[frame]}-${media.letterImages[frames[frame]]}`}
                      src={media.letterImages[frames[frame]]}
                      alt={`Wikimedia Commons ASL fingerspelling handshape for ${frames[frame]}`}
                      className="h-full max-w-full object-contain"
                      width={360}
                      height={300}
                      unoptimized
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="text-center">
                      <span className="block text-8xl font-black leading-none text-sky-600">{frames[frame]}</span>
                      <span className="mt-3 block text-xs font-semibold text-slate-500">A Wikimedia hand image is not available for this letter.</span>
                    </div>
                  )}
                </div>
                <div className="flex w-full flex-wrap items-center justify-center gap-2" aria-label="Fingerspelling sequence">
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
                      className={`grid h-12 min-w-12 place-items-center rounded-xl px-3 text-xl font-black transition ${frame === index ? "bg-sky-500 text-white shadow-md shadow-sky-200" : "bg-sky-50 text-sky-700 hover:bg-sky-100"}`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
                <p className="m-0 text-xs font-semibold text-slate-500">
                  {inspectedFrame === null ? "Letters advance automatically. Select a tile to inspect its handshape." : `Inspecting letter ${frames[frame]}.`}
                </p>
              </>
            ) : (
              <p className="m-0 text-sm font-semibold text-slate-600">No A–Z letters were found for this fingerspelling sequence.</p>
            )}
          </div>
        ) : (
          movementCard()
        )}
      </div>

      {!compact && !isLoading && (
        <div className="flex items-center justify-between gap-3 border-t border-sky-50 px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-sky-700">
            {videoActive ? <Sparkles size={13}/> : null}
            {videoActive ? "Real human signer · Proxied stream" : showFingerspelling ? "ASL fingerspelling" : "Text-only movement guide"}
          </span>
          <div className="flex gap-2">
            {showFingerspelling && inspectedFrame !== null && (
              <button type="button" onClick={() => setInspectedFrame(null)} className="rounded-full border border-sky-100 px-3 py-2 text-xs font-bold text-sky-700 hover:bg-sky-50">
                Resume sequence
              </button>
            )}
            {(videoActive || showFingerspelling) && (
              <>
                <button type="button" onClick={replay} className="inline-flex items-center gap-1.5 rounded-full border border-sky-100 px-3 py-2 text-xs font-bold text-slate-700 hover:border-sky-300" aria-label="Replay sign">
                  <RotateCcw size={14}/> Replay
                </button>
                <button type="button" onClick={() => setSlow(!slow)} aria-pressed={slow} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ${slow ? "bg-sky-600 text-white" : "border border-sky-100 text-slate-700 hover:border-sky-300"}`}>
                  {slow ? <Pause size={14}/> : <Play size={14}/>} {slow ? "0.5x" : "1x"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {showBreakdown && !showMovementCard && (
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {details.map((item) => (
            <div key={item.key} className="rounded-2xl bg-sky-50/70 p-3.5">
              <div className="mb-1.5 text-xs font-extrabold text-sky-700">{item.title}</div>
              <p className="m-0 text-[12px] leading-relaxed text-slate-600">{sign[item.key]}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
