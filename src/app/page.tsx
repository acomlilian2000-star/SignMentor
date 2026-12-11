"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronRight,
  CirclePlay, Clock3, Eye, EyeOff, Gauge, Hand, HeartHandshake, Home, Lightbulb, LoaderCircle, LockKeyhole,
  MessageCircle, Mic, Play, Sparkles, Target, Volume2, VolumeX,
  WandSparkles
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import InteractiveDrillModal from "@/components/InteractiveDrillModal";
import SignAnimationStage from "@/components/SignAnimationStage";
import { coreLessons, lessonsForUser, type SignCard, type UserProfile } from "@/data/lessons";

type Provider = "openai" | "ollama" | "fallback";
type AgentReply = { spokenMessage: string; visualTip: string; provider: Provider; latencyMs: number };
type CustomLessonResponse = {
  cards: SignCard[];
  provider: Provider;
  telemetry?: { videoCount?: number; fingerspelledGlosses?: string[] };
};

const starterPrompts = [
  "How do I say I am a software developer?",
  "Emergency help phrases",
  "Polite everyday greetings"
];

function say(message: string, enabled: boolean) {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.rate = 0.94;
  window.speechSynthesis.speak(utterance);
}

export default function HomePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [pace, setPace] = useState<"Relaxed" | "Fast-Track">("Relaxed");
  const [voiceOn, setVoiceOn] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mode, setMode] = useState<"core" | "custom">("core");
  const [customCards, setCustomCards] = useState<SignCard[]>([]);
  const [customInput, setCustomInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState<Provider>("fallback");
  const [agentReply, setAgentReply] = useState<AgentReply | null>(null);
  const [quizSign, setQuizSign] = useState<SignCard | null>(null);
  const [quizFeedback, setQuizFeedback] = useState("");

  const lessonCards = useMemo(() => user ? lessonsForUser(user.fullName) : coreLessons, [user]);
  const activeCards = mode === "custom" && customCards.length ? customCards : lessonCards;
  const activeSign = activeCards[Math.min(activeIndex, activeCards.length - 1)];
  const masteredCount = user?.masteredSigns.filter((id) => lessonCards.some((lesson) => lesson.id === id)).length ?? 0;
  const firstName = user?.fullName.split(/\s+/)[0] || "";

  useEffect(() => {
    if (!user || activeCards.length < 2) return;
    const nextSign = activeCards[(activeIndex + 1) % activeCards.length];
    if (nextSign.resolvedMedia) return;
    const query = new URLSearchParams({ gloss: nextSign.gloss });
    const fingerspellWord = nextSign.fingerspellWord ?? nextSign.fingerspellTarget;
    if (fingerspellWord) query.set("fingerspellWord", fingerspellWord);
    if (nextSign.isProperName) query.set("isProperName", "true");
    const controller = new AbortController();

    void fetch(`/api/sign-video?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Upcoming sign lookup failed with status ${response.status}.`);
        await response.json();
      })
      .catch((prefetchError: unknown) => {
        if (!controller.signal.aborted) console.warn("Could not prefetch the next sign's media.", prefetchError);
      });

    return () => controller.abort();
  }, [activeCards, activeIndex, user]);

  const postAgent = useCallback(async (eventType: string, currentSign?: SignCard, quizContext?: unknown) => {
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType, user, currentSign, elapsedSeconds: 12, quizContext })
      });
      if (!response.ok) throw new Error("The coaching service is unavailable right now.");
      const data = await response.json() as AgentReply;
      setAgentReply(data);
      setProvider(data.provider);
      say(data.spokenMessage, voiceOn);
      return data;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The coaching service is unavailable.");
      return null;
    }
  }, [user, voiceOn]);

  async function enterClassroom(profile: UserProfile, eventType?: string) {
    setUser(profile);
    setActiveIndex(0);
    setMode("core");
    setCustomCards([]);
    setError("");
    if (eventType) {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType, user: profile, currentSign: lessonsForUser(profile.fullName)[0] })
      });
      if (response.ok) {
        const reply = await response.json() as AgentReply;
        setAgentReply(reply);
        setProvider(reply.provider);
        say(reply.spokenMessage, voiceOn);
      }
    }
  }

  async function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "signup", fullName, email, password, pace })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create your learner profile.");
      setPassword("");
      await enterClassroom(data.user as UserProfile, "USER_SIGNED_UP");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "login", email, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Invalid email or password.");
      setPassword("");
      await enterClassroom(data.user as UserProfile);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Invalid email or password.");
    } finally {
      setBusy(false);
    }
  }

  async function quickDemo() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "demo" })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not launch the demo.");
      await enterClassroom(data.user as UserProfile);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not launch the demo.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProgress(nextProfile: UserProfile) {
    setUser(nextProfile);
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "update", email: nextProfile.email, masteredSigns: nextProfile.masteredSigns, customLessons: nextProfile.customLessons, pace: nextProfile.pace })
      });
      if (!response.ok) throw new Error("Progress could not be saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Progress could not be saved.");
    }
  }

  async function advanceLesson() {
    if (!user || !activeSign) return;
    if (mode === "core" && !user.masteredSigns.includes(activeSign.id)) {
      const nextMastered = [...user.masteredSigns, activeSign.id];
      const nextProfile = { ...user, masteredSigns: nextMastered };
      await saveProgress(nextProfile);
      const count = nextMastered.filter((id) => lessonCards.some((lesson) => lesson.id === id)).length;
      void postAgent("SIGN_MASTERED", activeSign);
      if (count > 0 && count % 2 === 0) {
        setQuizSign(lessonCards[(activeIndex + 1) % lessonCards.length]);
        setQuizFeedback("");
        void postAgent("CHECKPOINT_QUIZ", activeSign, { masteredCount: count });
      }
    }
    setActiveIndex((index) => (index + 1) % activeCards.length);
    setFeedback("Sign practiced — nice work!");
    window.setTimeout(() => setFeedback(""), 2400);
  }

  async function buildCustomLesson(event?: FormEvent<HTMLFormElement>, promptOverride?: string) {
    event?.preventDefault();
    const prompt = promptOverride ?? customInput;
    if (!prompt.trim()) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const response = await fetch("/api/custom-lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, userName: user?.fullName })
      });
      const data = await response.json() as CustomLessonResponse & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not build that lesson.");
      if (!Array.isArray(data.cards) || data.cards.length < 2) throw new Error("The generated lesson did not contain valid sign cards.");
      const videoCount = Number.isInteger(data.telemetry?.videoCount) ? data.telemetry?.videoCount ?? 0 : 0;
      const fingerspelledGlosses = Array.isArray(data.telemetry?.fingerspelledGlosses) ? data.telemetry.fingerspelledGlosses : [];
      setCustomCards(data.cards);
      setProvider(data.provider);
      setMode("custom");
      setActiveIndex(0);
      setCustomInput(prompt);
      setFeedback(`${data.cards.length} practice cards are ready. Observe -> Decide -> Act: ${videoCount} live videos found; auto-fingerspelled ${fingerspelledGlosses.length ? fingerspelledGlosses.join(", ") : "none"}.`);
      if (user) {
        const nextUser = { ...user, customLessons: [...user.customLessons, data.cards] };
        await saveProgress(nextUser);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not build that lesson.");
    } finally {
      setBusy(false);
    }
  }

  async function answerQuiz(answer: string) {
    if (!quizSign) return;
    if (answer === quizSign.phrase) {
      setQuizFeedback("That's right! You noticed the movement and expression together.");
      say("That's right. Well done!", voiceOn);
      window.setTimeout(() => setQuizSign(null), 1200);
    } else {
      const reply = await postAgent("QUIZ_MISTAKE", quizSign, { selectedAnswer: answer, correctAnswer: quizSign.phrase });
      setQuizFeedback(reply?.spokenMessage ?? "Compare the handshape and movement, then try again.");
    }
  }

  function launchQuiz() {
    const target = lessonCards[(activeIndex + 1) % lessonCards.length];
    setQuizSign(target);
    setQuizFeedback("");
    void postAgent("CHECKPOINT_QUIZ", activeSign);
  }

  function switchUser() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setUser(null);
    setQuizSign(null);
    setError("");
  }

  useEffect(() => {
    if (!user || !activeSign) return;
    const timer = window.setTimeout(() => {
      void postAgent("STUDY_PAUSE", activeSign);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [activeSign, activeIndex, customCards, mode, postAgent, user]);

  const providerName = provider === "openai" ? "OpenAI · gpt-4o-mini" : provider === "ollama" ? "Ollama · llama3.2:3b" : "Offline coach";

  if (user && activeSign) {
    return (
      <main className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-30 border-b border-sky-100 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5 lg:px-8">
            <button type="button" onClick={switchUser} className="border-0 bg-transparent p-0"><BrandMark/></button>
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <span className="hidden items-center gap-2 rounded-full bg-sky-50 px-3 py-2 text-[11px] font-bold text-sky-700 sm:inline-flex"><span className="h-2 w-2 rounded-full bg-emerald-500"/> AI Engine · {providerName}</span>
              <div className="min-w-[130px]">
                <div className="mb-1.5 flex justify-between text-[11px] font-bold text-slate-500"><span>Core signs</span><span>{masteredCount} / 8</span></div>
                <div className="h-2 w-32 overflow-hidden rounded-full bg-sky-100 sm:w-40"><div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${masteredCount / 8 * 100}%` }}/></div>
              </div>
              <button type="button" onClick={() => setVoiceOn(!voiceOn)} className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold ${voiceOn ? "border-sky-200 bg-sky-50 text-sky-700" : "border-slate-200 text-slate-500"}`} aria-label={voiceOn ? "Turn voice coach off" : "Turn voice coach on"}>
                {voiceOn ? <Volume2 size={15}/> : <VolumeX size={15}/>}<span className="hidden sm:inline">Voice {voiceOn ? "On" : "Off"}</span>
              </button>
              <button type="button" onClick={switchUser} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-sky-700"><ArrowLeft size={15}/> Switch user</button>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.14em] text-sky-600"><Sparkles size={14}/> Your learning studio</p>
              <h1 className="m-0 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">What do you want to learn today, {firstName}?</h1>
              <p className="mb-0 mt-2 text-sm text-slate-500">A calm space to explore, practice, and grow at your pace.</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white px-3 py-2 text-xs font-semibold text-slate-500"><Clock3 size={14} className="text-sky-500"/>{user.pace} pace</span>
          </div>

          <form onSubmit={(event) => void buildCustomLesson(event)} className="mb-7 rounded-[22px] border-2 border-sky-200 bg-white p-3 shadow-soft sm:flex sm:items-center sm:gap-3 sm:p-3.5">
            <div className="flex flex-1 items-center gap-3 px-2">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-600"><WandSparkles size={20}/></span>
              <input id="custom-lesson-prompt" value={customInput} onChange={(event) => setCustomInput(event.target.value)} placeholder="Type any phrase or real-world scenario you want to learn…" className="h-11 w-full border-0 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" aria-label="Custom sign-language lesson prompt"/>
            </div>
            <button disabled={busy || !customInput.trim()} className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-50 sm:mt-0 sm:w-auto">
              {busy ? <LoaderCircle size={16} className="animate-spin"/> : <Sparkles size={16}/>} Create lesson
            </button>
          </form>

          <div className="mb-7 flex flex-wrap gap-2">
            <span className="mr-1 self-center text-xs font-bold text-slate-400">Try:</span>
            {starterPrompts.map((prompt) => <button key={prompt} type="button" onClick={() => void buildCustomLesson(undefined, prompt)} className="rounded-full border border-sky-100 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-sky-300 hover:bg-sky-50">{prompt}</button>)}
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="rounded-[22px] border border-sky-100 bg-white p-3 shadow-sm lg:sticky lg:top-24">
              <p className="mb-2 px-3 pt-2 text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-400">Learning studio</p>
              <nav aria-label="Classroom sidebar" className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
                <button type="button" onClick={() => { setMode("core"); setActiveIndex(0); }} aria-current={mode === "core" ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition ${mode === "core" ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-50"}`}><BookOpen size={16}/> Core introductions</button>
                <button type="button" onClick={() => { if (customCards.length) setMode("custom"); else document.getElementById("custom-lesson-prompt")?.focus(); }} aria-current={mode === "custom" ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition ${mode === "custom" ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-50"}`}><WandSparkles size={16}/> Custom AI lesson</button>
                <a href="#your-path" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-extrabold text-slate-600 no-underline transition hover:bg-slate-50 hover:text-sky-700"><Gauge size={16}/> My progress</a>
                <a href="#coach" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-extrabold text-slate-600 no-underline transition hover:bg-slate-50 hover:text-sky-700"><Lightbulb size={16}/> Coach tips</a>
                <button type="button" onClick={switchUser} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold text-slate-600 transition hover:bg-slate-50 hover:text-sky-700"><Home size={16}/> Back to landing</button>
              </nav>
              <div className="mt-4 rounded-xl bg-sky-50 p-3">
                <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold text-slate-500"><span>CORE MASTERY</span><span>{masteredCount}/8</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-sky-100"><div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${masteredCount / 8 * 100}%` }}/></div>
              </div>
            </aside>

            <div className="min-w-0">
              {(error || feedback) && <div role={error ? "alert" : "status"} className={`mb-5 rounded-xl px-4 py-3 text-sm font-semibold ${error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{error || feedback}</div>}
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.8fr)]">
            <section id="sign-studio">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex rounded-xl bg-slate-100 p-1">
                  <button type="button" onClick={() => { setMode("core"); setActiveIndex(0); }} className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition ${mode === "core" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>Core Introductions (8)</button>
                  <button type="button" onClick={() => { if (customCards.length) { setMode("custom"); setActiveIndex(0); } }} className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition ${mode === "custom" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"} ${!customCards.length ? "opacity-50" : ""}`}>Custom AI Lesson</button>
                </div>
                <span className="text-xs font-bold text-slate-400">{activeIndex + 1} of {activeCards.length}</span>
              </div>
              <SignAnimationStage sign={activeSign}/>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={() => setActiveIndex((index) => (index - 1 + activeCards.length) % activeCards.length)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"><ArrowLeft size={16}/> Previous</button>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={launchQuiz} className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-3 text-sm font-bold text-sky-700 hover:bg-sky-50"><Target size={16}/> Take checkpoint quiz</button>
                  <button type="button" onClick={() => void advanceLesson()} className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-sky-200 transition hover:bg-sky-600">I Practiced This — Next <ArrowRight size={16}/></button>
                </div>
              </div>
            </section>

            <aside className="space-y-4">
              <section id="your-path" className="rounded-[24px] border border-sky-100 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div><p className="mb-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-600">Your path</p><h2 className="m-0 text-lg font-black text-slate-900">Core introductions</h2></div>
                  <BookOpen size={20} className="text-sky-500"/>
                </div>
                <div className="space-y-1">
                  {lessonCards.map((lesson, index) => {
                    const mastered = user.masteredSigns.includes(lesson.id);
                    return <button type="button" key={lesson.id} onClick={() => { setMode("core"); setActiveIndex(index); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${mode === "core" && activeIndex === index ? "bg-sky-50" : "hover:bg-slate-50"}`}>
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-extrabold ${mastered ? "bg-emerald-100 text-emerald-700" : mode === "core" && activeIndex === index ? "bg-sky-500 text-white" : "bg-slate-100 text-slate-500"}`}>{mastered ? <Check size={14}/> : index + 1}</span>
                      <span className="flex-1 truncate text-sm font-bold text-slate-700">{lesson.phrase}</span>
                      {mode === "core" && activeIndex === index && <ChevronRight size={16} className="text-sky-500"/>}
                    </button>;
                  })}
                </div>
              </section>

              <section id="coach" className="rounded-[24px] border border-sky-100 bg-gradient-to-br from-sky-50 to-white p-5">
                <div className="mb-3 flex items-center gap-2 text-sky-700"><AudioLines size={17}/><span className="text-xs font-extrabold uppercase tracking-widest">Proactive coach</span></div>
                <p className="mb-2 text-sm font-bold leading-relaxed text-slate-800">{agentReply?.spokenMessage ?? `I’m here with you, ${firstName}. Take your time noticing the shape and flow of each sign.`}</p>
                <p className="mb-0 text-xs leading-relaxed text-slate-600">{agentReply?.visualTip ?? activeSign.memoryTip}</p>
                <button type="button" onClick={() => void postAgent("STUDY_PAUSE", activeSign)} className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-sky-700 hover:text-sky-900"><Lightbulb size={14}/> Give me a practice tip</button>
              </section>

              <section className="rounded-[24px] border border-sky-100 bg-white p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600"><HeartHandshake size={18}/></span>
                  <div><h3 className="mb-1 mt-0 text-sm font-extrabold text-slate-800">Learn with community</h3><p className="m-0 text-xs leading-relaxed text-slate-500">Signs vary between regions and communities. Seek Deaf-led resources and local signers as you grow.</p></div>
                </div>
              </section>
            </aside>
          </div>
            </div>
          </div>
        </div>
        {quizSign && <InteractiveDrillModal sign={quizSign} choices={[quizSign.phrase, ...lessonCards.filter((lesson) => lesson.id !== quizSign.id).slice(0, 3).map((lesson) => lesson.phrase)]} onAnswer={(answer) => void answerQuiz(answer)} onClose={() => setQuizSign(null)}/>}
        {quizFeedback && quizSign && <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{quizFeedback}</div>}
      </main>
    );
  }

  return (
    <main id="top" className="min-h-screen overflow-hidden bg-white">
      <header className="sticky top-0 z-30 border-b border-sky-100/80 bg-white/90 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 lg:px-8" aria-label="Main navigation">
          <a href="#" className="no-underline"><BrandMark/></a>
          <div className="hidden items-center gap-7 md:flex">
            <a href="#how-it-works" className="text-sm font-bold text-slate-600 no-underline hover:text-sky-700">How It Works</a>
            <a href="#proactive-ai" className="text-sm font-bold text-slate-600 no-underline hover:text-sky-700">Proactive AI</a>
            <a href="#curriculum" className="text-sm font-bold text-slate-600 no-underline hover:text-sky-700">Curriculum</a>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void quickDemo()} disabled={busy} className="hidden rounded-xl border border-sky-200 px-3.5 py-2.5 text-xs font-extrabold text-sky-700 transition hover:bg-sky-50 sm:inline-flex">{busy ? "Starting…" : "1-Click Judge Demo"}</button>
            <a href="#signup" className="rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-extrabold text-white no-underline shadow-sm shadow-sky-200 transition hover:bg-sky-600 sm:text-sm">Start Learning Free</a>
          </div>
        </nav>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-b from-sky-50/80 via-white to-white">
        <div className="pointer-events-none absolute -right-36 -top-32 h-[490px] w-[490px] rounded-full bg-sky-100/70 blur-3xl"/>
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-20 pt-14 md:grid-cols-[1.05fr_.95fr] md:pb-24 md:pt-20 lg:px-8">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white/90 px-3 py-1.5 text-xs font-extrabold text-sky-700 shadow-sm"><span className="h-2 w-2 rounded-full bg-sky-500"/> Your personal sign language learning studio</span>
            <h1 className="mb-0 mt-6 max-w-2xl text-[42px] font-black leading-[1.08] tracking-[-.045em] text-slate-900 sm:text-5xl lg:text-[60px]">Learn Sign Language with an AI Teacher That <span className="text-sky-500">Guides You Proactively</span></h1>
            <p className="mb-0 mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">Practice through expressive animated sign demonstrations — no webcam or special hardware. Get thoughtful, timely coaching that helps each sign stick.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#signup" className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3.5 text-sm font-extrabold text-white no-underline shadow-lg shadow-sky-200 transition hover:-translate-y-0.5 hover:bg-sky-600">Start Learning Free <ArrowRight size={17}/></a>
              <button type="button" onClick={() => void quickDemo()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-extrabold text-slate-700 shadow-sm transition hover:border-sky-300 hover:text-sky-700"><CirclePlay size={18} className="text-sky-500"/> Launch Instant Demo</button>
            </div>
            <div className="mt-6 flex items-center gap-3 text-xs font-semibold text-slate-500"><span className="flex text-amber-400">★★★★★</span> Friendly practice, on your schedule <span className="text-slate-300">·</span> Free to start</div>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-sky-100 pt-5 text-xs font-bold text-slate-500">
              <span className="inline-flex items-center gap-2"><Check size={15} className="text-sky-500"/> No webcam needed</span>
              <span className="inline-flex items-center gap-2"><Check size={15} className="text-sky-500"/> Learn at your pace</span>
              <span className="inline-flex items-center gap-2"><Check size={15} className="text-sky-500"/> Practice real phrases</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[540px]">
            <div className="rounded-[30px] border border-sky-100 bg-white p-3 shadow-[0_30px_90px_-45px_rgba(2,132,199,.38)] sm:p-4">
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2"><BrandMark compact/><div><p className="m-0 text-xs font-extrabold text-slate-800">Sign studio</p><p className="m-0 text-[10px] font-semibold text-slate-400">Lesson 01 · Greetings</p></div></div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700"><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500"/>LIVE</span>
              </div>
              <SignAnimationStage sign={coreLessons[0]} compact showBreakdown={false}/>
              <div className="flex items-center justify-between px-2 pb-1 pt-3">
                <div><p className="m-0 text-sm font-black text-slate-900">Hello</p><p className="mb-0 mt-1 text-[11px] font-medium text-slate-500">A small wave from the forehead</p></div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-2 text-xs font-extrabold text-sky-700"><Play size={12} fill="currentColor"/> Watch sign</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="proactive-ai" className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
        <div className="mx-auto mb-11 max-w-2xl text-center">
          <span className="text-xs font-extrabold uppercase tracking-[.16em] text-sky-600">A new kind of practice partner</span>
          <h2 className="mb-0 mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Why SignMentor?</h2>
          <p className="mb-0 mt-3 text-sm leading-6 text-slate-500 sm:text-base">A thoughtful blend of visual learning and timely coaching — built to make getting started feel simple.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: <MessageCircle size={21}/>, number: "01", title: "Proactive Observe → Decide → Act Teacher", text: "Get a helpful nudge when you pause, a memory trick when you need one, and friendly checkpoints as you progress." },
            { icon: <Hand size={21}/>, number: "02", title: "Zero Hardware or Webcam Required", text: "Follow looping SVG sign demonstrations, slow them to half speed, explore handshape breakdowns, and fingerspell your own name." },
            { icon: <WandSparkles size={21}/>, number: "03", title: "Learn Any Custom Phrase on Demand", text: "Try a work introduction, everyday greeting, or emergency scenario and turn it into bite-sized practice cards." }
          ].map((item) => <article key={item.number} className="rounded-[24px] border border-sky-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-soft">
            <div className="mb-5 flex items-center justify-between"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-100 text-sky-600">{item.icon}</span><span className="text-sm font-black text-sky-200">{item.number}</span></div>
            <h3 className="mb-2 text-lg font-extrabold leading-snug text-slate-900">{item.title}</h3><p className="mb-0 text-sm leading-6 text-slate-500">{item.text}</p>
          </article>)}
        </div>
      </section>

      <section id="how-it-works" className="bg-sky-50/70 py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div><span className="text-xs font-extrabold uppercase tracking-[.16em] text-sky-600">Your first steps</span><h2 className="mb-0 mt-3 text-3xl font-black tracking-tight text-slate-900">How it works</h2></div>
            <p className="mb-1 max-w-md text-sm leading-6 text-slate-500">Start with the essentials, then let curiosity lead. Your learning studio is ready whenever you are.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: <LockKeyhole size={21}/>, title: "Make it yours", text: "Enter your name and choose a relaxed or fast-track pace. No lengthy setup." },
              { icon: <Play size={21}/>, title: "Watch, notice, practice", text: "Explore a clear visual demonstration and break each sign into manageable parts." },
              { icon: <Sparkles size={21}/>, title: "Get a timely nudge", text: "Your coach offers helpful memory tips, celebrates progress, and checks what you remember." }
            ].map((item, index) => <article key={item.title} className="relative rounded-[22px] border border-sky-100 bg-white p-6">
              <span className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-sky-500 text-white shadow-md shadow-sky-200">{item.icon}</span>
              <span className="absolute right-5 top-5 text-xs font-black text-sky-200">STEP 0{index + 1}</span>
              <h3 className="mb-2 text-base font-extrabold text-slate-900">{item.title}</h3><p className="mb-0 text-sm leading-6 text-slate-500">{item.text}</p>
            </article>)}
          </div>
        </div>
      </section>

      <section id="curriculum" className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[.16em] text-sky-600">Start with what matters</span>
            <h2 className="mb-0 mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Core introductions, made approachable.</h2>
            <p className="mb-0 mt-4 text-sm leading-6 text-slate-500">Build a friendly foundation with eight practical phrases. Each lesson guides your eyes to handshape, location, movement, and expression.</p>
            <a href="#signup" className="mt-6 inline-flex items-center gap-2 text-sm font-extrabold text-sky-700 no-underline hover:text-sky-900">Explore the curriculum <ArrowRight size={16}/></a>
            <p className="mb-0 mt-8 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><span>✦</span><span>Sign languages are complete, living languages with regional and community variation. Our visual practice aids are a starting point — learn with Deaf-led resources too.</span></p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {coreLessons.map((lesson, index) => <div key={lesson.id} className="rounded-2xl border border-sky-100 bg-white p-4 shadow-sm transition hover:border-sky-300 hover:shadow-soft">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sm font-black text-sky-600">{String(index + 1).padStart(2, "0")}</div>
              <p className="mb-1 text-sm font-extrabold text-slate-800">{lesson.phrase}</p>
              <p className="m-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">{lesson.category}</p>
            </div>)}
          </div>
        </div>
      </section>

      <section id="signup" className="bg-gradient-to-br from-sky-600 to-sky-500 py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-[1fr_.85fr] lg:px-8">
          <div className="text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-extrabold"><Sparkles size={14}/> SignMentor by SignBridge Labs</span>
            <h2 className="mb-0 mt-5 max-w-xl text-3xl font-black tracking-tight sm:text-5xl">Your first sign is closer than you think.</h2>
            <p className="mb-0 mt-4 max-w-lg text-sm leading-6 text-sky-50 sm:text-base">Create a free learner profile and start practicing right away. Or jump into a sample classroom in one click.</p>
            <div className="mt-7 flex flex-wrap gap-4 text-xs font-bold text-white/90"><span className="inline-flex items-center gap-2"><Check size={15}/> Free to get started</span><span className="inline-flex items-center gap-2"><Check size={15}/> No webcam or setup</span></div>
            <a href="#top" className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-white/80 no-underline hover:text-white"><ArrowDown size={14}/> Back to top</a>
          </div>
          <div className="rounded-[28px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-100 text-sky-600"><Mic size={20}/></span><div><h3 className="m-0 text-xl font-black text-slate-900">{authMode === "signup" ? "Start learning free" : "Welcome back"}</h3><p className="mb-0 mt-1 text-xs text-slate-500">{authMode === "signup" ? "Create your account and start your first lesson." : "Sign in to pick up where you left off."}</p></div></div>
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Account access">
              <button type="button" role="tab" aria-selected={authMode === "signup"} onClick={() => { setAuthMode("signup"); setError(""); }} className={`rounded-lg px-3 py-2.5 text-xs font-extrabold transition ${authMode === "signup" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>Create Account</button>
              <button type="button" role="tab" aria-selected={authMode === "login"} onClick={() => { setAuthMode("login"); setError(""); }} className={`rounded-lg px-3 py-2.5 text-xs font-extrabold transition ${authMode === "login" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>Sign In</button>
            </div>
            <form onSubmit={(event) => void (authMode === "signup" ? submitSignup(event) : submitLogin(event))} className="space-y-4">
              {authMode === "signup" && <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">Full Name</span><input required autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Alex Rivera" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"/></label>}
              <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">Email Address</span><input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"/></label>
              <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">Password</span><span className="relative block"><input required type={showPassword ? "text" : "password"} minLength={authMode === "signup" ? 6 : undefined} autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 pr-12 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"/><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-sky-700">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span>{authMode === "signup" && <span className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold ${password.length >= 6 ? "text-emerald-600" : "text-slate-400"}`}><Check size={13}/> At least 6 characters</span>}{authMode === "login" && password.length > 0 && password.length < 6 && <span className="mt-1.5 block text-[11px] font-semibold text-rose-600">Password must be at least 6 characters.</span>}</label>
              {authMode === "signup" && <fieldset><legend className="mb-2 text-xs font-bold text-slate-700">Learning Pace</legend><div className="grid grid-cols-2 gap-2">
                {(["Relaxed", "Fast-Track"] as const).map((option) => <button type="button" key={option} onClick={() => setPace(option)} aria-pressed={pace === option} className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${pace === option ? "border-sky-400 bg-sky-50 text-sky-700 ring-2 ring-sky-100" : "border-slate-200 text-slate-500 hover:border-sky-200"}`}>{option === "Relaxed" ? "☁ " : "⚡ "}{option}</button>)}
              </div></fieldset>}
              {error && <p role="alert" className="m-0 rounded-lg bg-rose-50 p-2.5 text-xs font-semibold text-rose-700">{error}</p>}
              <button type="submit" disabled={busy || (authMode === "signup" && password.length < 6)} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 text-sm font-extrabold text-white shadow-md shadow-sky-200 transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle size={17} className="animate-spin"/> : null}{authMode === "signup" ? "Create Account" : "Sign In"} <ArrowRight size={16}/></button>
            </form>
            <div className="my-4 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-slate-300"><span className="h-px flex-1 bg-slate-100"/>OR<span className="h-px flex-1 bg-slate-100"/></div>
            <button type="button" onClick={() => void quickDemo()} disabled={busy} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white text-xs font-extrabold text-sky-700 transition hover:bg-sky-50 disabled:opacity-50"><CirclePlay size={16}/> Launch Instant Demo</button>
            <p className="mb-0 mt-4 text-center text-[10px] leading-relaxed text-slate-400">Your password is securely hashed before it is stored. Learner progress is saved locally by this demo app.</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-sky-100 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 lg:px-8">
          <div className="flex items-center gap-3"><BrandMark/><span className="hidden h-5 w-px bg-slate-200 sm:block"/><span className="text-xs font-semibold text-slate-400">by SignBridge Labs</span></div>
          <p className="m-0 text-xs text-slate-400">Made for curious minds and kinder conversations.</p>
          <span className="text-[11px] font-bold text-slate-400">© 2026 SignBridge Labs</span>
        </div>
      </footer>
    </main>
  );
}
