"use client";

import { useId } from "react";
import type { AnimationPreset, SignCard } from "@/data/lessons";

type FingerShape = {
  extended: [boolean, boolean, boolean, boolean];
  thumb: "open" | "across" | "tucked" | "pinch" | "c";
  curved?: boolean;
};

type Props = {
  sign: SignCard;
  letter?: string;
  replayKey: number;
};

const openHand: FingerShape = { extended: [true, true, true, true], thumb: "open" };
const letterShapes: Record<string, FingerShape> = {
  A: { extended: [false, false, false, false], thumb: "across" },
  B: { ...openHand, thumb: "tucked" },
  C: { extended: [true, true, true, true], thumb: "c", curved: true },
  D: { extended: [true, false, false, false], thumb: "pinch" },
  E: { extended: [false, false, false, false], thumb: "tucked" },
  F: { extended: [false, true, true, true], thumb: "pinch" },
  G: { extended: [true, false, false, false], thumb: "open" },
  H: { extended: [true, true, false, false], thumb: "tucked" },
  I: { extended: [false, false, false, true], thumb: "across" },
  J: { extended: [false, false, false, true], thumb: "across" },
  K: { extended: [true, true, false, false], thumb: "open" },
  L: { extended: [true, false, false, false], thumb: "open" },
  M: { extended: [false, false, false, false], thumb: "tucked" },
  N: { extended: [false, false, false, false], thumb: "tucked" },
  O: { extended: [false, false, false, false], thumb: "c", curved: true },
  P: { extended: [true, true, false, false], thumb: "open" },
  Q: { extended: [true, false, false, false], thumb: "open" },
  R: { extended: [true, true, false, false], thumb: "tucked" },
  S: { extended: [false, false, false, false], thumb: "across" },
  T: { extended: [false, false, false, false], thumb: "pinch" },
  U: { extended: [true, true, false, false], thumb: "tucked" },
  V: { extended: [true, true, false, false], thumb: "open" },
  W: { extended: [true, true, true, false], thumb: "open" },
  X: { extended: [true, false, false, false], thumb: "tucked" },
  Y: { extended: [false, false, false, true], thumb: "open" },
  Z: { extended: [true, false, false, false], thumb: "tucked" }
};

const positions: Record<AnimationPreset, { x: number; y: number; angle: number; second?: { x: number; y: number; angle: number } }> = {
  wave: { x: 91, y: 170, angle: -12 },
  point: { x: 316, y: 254, angle: 88 },
  tap_chest: { x: 181, y: 267, angle: 5, second: { x: 226, y: 267, angle: -5 } },
  circular_motion: { x: 186, y: 277, angle: 0 },
  two_hand_meet: { x: 164, y: 275, angle: -4, second: { x: 246, y: 275, angle: 4 } },
  chin_forward: { x: 215, y: 181, angle: -7 },
  fingerspell: { x: 307, y: 240, angle: -7 }
};

const arms: Record<AnimationPreset, { left: string; right: string }> = {
  wave: {
    left: "M145 226 C120 216 105 196 96 171",
    right: "M275 226 C293 240 301 257 298 276"
  },
  point: {
    left: "M145 226 C158 243 172 254 185 265",
    right: "M275 226 C298 232 312 244 318 258"
  },
  tap_chest: {
    left: "M145 226 C155 237 166 251 181 266",
    right: "M275 226 C259 238 244 253 226 266"
  },
  circular_motion: {
    left: "M145 226 C155 244 166 258 184 273",
    right: "M275 226 C258 244 244 260 226 274"
  },
  two_hand_meet: {
    left: "M145 226 C151 245 157 260 164 273",
    right: "M275 226 C265 245 255 260 246 273"
  },
  chin_forward: {
    left: "M145 226 C161 237 173 250 181 267",
    right: "M275 226 C262 206 244 190 218 181"
  },
  fingerspell: {
    left: "M145 226 C162 235 173 249 182 266",
    right: "M275 226 C290 232 301 238 308 242"
  }
};

function handShape(preset: AnimationPreset, signId: string, letter?: string): FingerShape {
  if (preset === "fingerspell") return letterShapes[letter?.toUpperCase() ?? "A"] ?? openHand;
  if (signId === "how-are-you") return { extended: [true, true, true, true], thumb: "c", curved: true };
  if (preset === "point") return { extended: [true, false, false, false], thumb: "across" };
  if (preset === "tap_chest") return { extended: [true, true, false, false], thumb: "across" };
  if (preset === "two_hand_meet") return { extended: [true, true, false, false], thumb: "open" };
  if (preset === "circular_motion") return { extended: [true, true, true, true], thumb: "open" };
  if (preset === "wave" || preset === "chin_forward") return openHand;
  return openHand;
}

function HandIllustration({ pose, side, identity }: { pose: FingerShape; side: "left" | "right"; identity: string }) {
  const gradient = `skin-${identity}`;
  const outline = "#9c624b";
  const fingerX = [23, 40, 57, 74];
  const fingerLength = [43, 58, 52, 39];
  return (
    <g className={`anatomical-hand anatomical-hand-${side}`} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f4c9a9"/>
          <stop offset=".52" stopColor="#dfaa89"/>
          <stop offset="1" stopColor="#c9896d"/>
        </linearGradient>
        <linearGradient id={`nail-${identity}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe8d9"/>
          <stop offset="1" stopColor="#e9b9a2"/>
        </linearGradient>
      </defs>
      <path d="M29 79 C26 91 25 103 27 116 L79 116 C81 101 79 90 75 78Z" fill={`url(#${gradient})`} stroke={outline} strokeWidth="1.5"/>
      {fingerX.map((x, index) => {
        const extended = pose.extended[index];
        const length = fingerLength[index];
        const tip = extended ? 68 - length : 48 + (index % 2) * 2;
        const path = pose.curved
          ? `M${x} 68 C${x - 3} 58 ${x - 1} 49 ${x + 1} 39 Q${x + 4} 31 ${x + 10} 36 Q${x + 17} 42 ${x + 16} 52 L${x + 18} 68Z`
          : extended
            ? `M${x} 68 C${x - 3} 60 ${x - 2} 52 ${x - 2} 44 L${x - 2} ${tip + 9} Q${x + 5} ${tip} ${x + 12} ${tip + 8} L${x + 15} 53 C${x + 16} 59 ${x + 17} 64 ${x + 18} 69Z`
          : `M${x} 68 C${x - 3} 62 ${x - 2} 55 ${x} 49 Q${x + 3} ${tip - 9} ${x + 9} ${tip - 3} Q${x + 17} ${tip + 2} ${x + 16} 56 L${x + 18} 68Z`;
        return (
          <g key={x}>
            <path d={path} fill={`url(#${gradient})`} stroke={outline} strokeWidth="1.5" strokeLinejoin="round"/>
            <path d={extended ? `M${x + 2} ${tip + 10} Q${x + 6} ${tip + 6} ${x + 11} ${tip + 10}` : `M${x + 3} 53 Q${x + 8} 49 ${x + 13} 54`} fill="none" stroke="#b77b61" strokeWidth="1.15" strokeLinecap="round"/>
            {extended && <path d={`M${x + 2} ${tip + 3} Q${x + 6} ${tip - 1} ${x + 11} ${tip + 3}`} fill="none" stroke={`url(#nail-${identity})`} strokeWidth="2.2" strokeLinecap="round"/>}
          </g>
        );
      })}
      <path d="M20 63 C10 57 4 48 7 42 C10 36 17 40 23 47 L35 57 C43 52 59 52 72 57 C86 62 91 75 84 86 C78 96 65 100 48 96 L31 91 C24 86 20 76 20 63Z" fill={`url(#${gradient})`} stroke={outline} strokeWidth="1.7" strokeLinejoin="round"/>
      {pose.thumb === "open" && <path d="M25 67 C15 63 8 55 4 49 C1 44 4 39 9 40 C15 41 22 49 31 54 L41 62" fill="none" stroke={outline} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round"/>}
      {pose.thumb === "open" && <path d="M25 67 C15 63 8 55 4 49 C1 44 4 39 9 40 C15 41 22 49 31 54 L41 62" fill="none" stroke={`url(#${gradient})`} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>}
      {pose.thumb === "across" && <path d="M24 68 C14 67 11 61 14 56 C18 51 24 55 32 59 L52 67" fill="none" stroke={outline} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/>}
      {pose.thumb === "across" && <path d="M24 68 C14 67 11 61 14 56 C18 51 24 55 32 59 L52 67" fill="none" stroke={`url(#${gradient})`} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>}
      {pose.thumb === "tucked" && <path d="M25 68 C18 65 16 60 20 57 C25 54 31 60 37 64" fill="none" stroke={outline} strokeWidth="12" strokeLinecap="round"/>}
      {pose.thumb === "tucked" && <path d="M25 68 C18 65 16 60 20 57 C25 54 31 60 37 64" fill="none" stroke={`url(#${gradient})`} strokeWidth="9" strokeLinecap="round"/>}
      {pose.thumb === "pinch" && <path d="M24 67 C16 62 14 56 18 53 C23 50 30 56 36 61 L44 60" fill="none" stroke={outline} strokeWidth="12" strokeLinecap="round"/>}
      {pose.thumb === "pinch" && <path d="M24 67 C16 62 14 56 18 53 C23 50 30 56 36 61 L44 60" fill="none" stroke={`url(#${gradient})`} strokeWidth="9" strokeLinecap="round"/>}
      {pose.thumb === "c" && <path d="M24 67 C14 63 8 57 11 52 C14 47 21 51 28 56 C36 61 43 63 51 62" fill="none" stroke={outline} strokeWidth="12" strokeLinecap="round"/>}
      {pose.thumb === "c" && <path d="M24 67 C14 63 8 57 11 52 C14 47 21 51 28 56 C36 61 43 63 51 62" fill="none" stroke={`url(#${gradient})`} strokeWidth="9" strokeLinecap="round"/>}
      <path d="M34 77 Q47 83 62 78 M42 88 Q55 91 67 84 M47 64 Q55 61 64 64" fill="none" stroke="#ad7159" strokeWidth="1.25" opacity=".8" strokeLinecap="round"/>
      <path d="M31 108 Q51 112 74 108" fill="none" stroke="#f4d0b6" strokeWidth="2" opacity=".7" strokeLinecap="round"/>
    </g>
  );
}

export default function SignInstructorAvatar({ sign, letter, replayKey }: Props) {
  const reactId = useId().replace(/:/g, "");
  const hand = handShape(sign.animationPreset, sign.id, letter);
  const position = positions[sign.animationPreset];
  const arm = arms[sign.animationPreset];
  const whQuestion = sign.id === "how-are-you" || /\b(who|what|where|when|why|how)\b/i.test(sign.phrase);
  const yesNoQuestion = sign.phrase.trim().endsWith("?") && !whQuestion;
  const positionsForHands = position.second ? [position, position.second] : [position];
  const armPaths = position.second
    ? [arm.left, arm.right]
    : [sign.animationPreset === "point" || sign.animationPreset === "chin_forward" || sign.animationPreset === "fingerspell" ? arm.right : arm.left];

  return (
    <svg
      key={replayKey}
      viewBox="0 0 420 450"
      className="h-full w-full max-w-[440px] overflow-visible"
      role="img"
      aria-label={`Expressive sign demonstration for ${sign.phrase}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <radialGradient id={`studio-${reactId}`} cx="50%" cy="35%" r="65%">
          <stop offset="0" stopColor="#ffffff"/>
          <stop offset=".68" stopColor="#e0f2fe"/>
          <stop offset="1" stopColor="#bae6fd" stopOpacity=".4"/>
        </radialGradient>
        <linearGradient id={`shirt-${reactId}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#334155"/>
          <stop offset=".42" stopColor="#1e293b"/>
          <stop offset="1" stopColor="#0f172a"/>
        </linearGradient>
        <linearGradient id={`face-${reactId}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f6d5bd"/>
          <stop offset=".52" stopColor="#e9b99b"/>
          <stop offset="1" stopColor="#c88e72"/>
        </linearGradient>
        <linearGradient id={`sleeve-${reactId}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#27364b"/>
          <stop offset="1" stopColor="#172338"/>
        </linearGradient>
        <filter id={`soft-shadow-${reactId}`} x="-30%" y="-30%" width="160%" height="170%">
          <feGaussianBlur stdDeviation="7"/>
        </filter>
      </defs>

      <ellipse cx="210" cy="413" rx="120" ry="15" fill="#38bdf8" opacity=".22" filter={`url(#soft-shadow-${reactId})`}/>
      <ellipse cx="210" cy="220" rx="166" ry="186" fill={`url(#studio-${reactId})`} opacity=".9"/>
      <path d="M25 366H395" stroke="#bae6fd" strokeWidth="1.2" strokeDasharray="3 8" opacity=".75"/>

      <g className={`sign-body sign-body-${sign.animationPreset}`}>
        <path d="M144 183 C119 194 100 210 92 239 L75 383 Q207 412 345 383 L326 239 C318 210 297 194 274 183 L249 165 L170 165Z" fill={`url(#shirt-${reactId})`} stroke="#142033" strokeWidth="2"/>
        <path d="M169 167 L209 196 L248 167 L266 183 L238 224 L209 210 L180 224 L153 183Z" fill="#f1f5f9" opacity=".96"/>
        <path d="M169 168 L209 199 L248 168 L233 221 L209 208 L184 221Z" fill="#334155"/>
        <path d="M111 245 C104 290 101 333 101 376 M308 245 C315 290 318 333 318 376" fill="none" stroke="#475569" strokeWidth="2" opacity=".65"/>
        <path d="M209 221v143" stroke="#64748b" strokeWidth="1.2" opacity=".55"/>
        <circle cx="209" cy="264" r="2" fill="#94a3b8"/><circle cx="209" cy="296" r="2" fill="#94a3b8"/>
        <path d="M159 198 C139 205 125 218 119 236 M260 198 C280 205 294 218 300 236" fill="none" stroke="#475569" strokeWidth="1.8" opacity=".6"/>
      </g>

      <g className={`sign-arms sign-arms-${sign.animationPreset}`}>
        {armPaths.map((path, index) => (
          <g key={`${path}-${index}`}>
            <path d={path} fill="none" stroke="#ad765e" strokeWidth="31" strokeLinecap="round" opacity=".22"/>
            <path d={path} fill="none" stroke={`url(#face-${reactId})`} strokeWidth="26" strokeLinecap="round"/>
            <path d={path} fill="none" stroke="#ffe2cb" strokeWidth="4" strokeLinecap="round" opacity=".48"/>
          </g>
        ))}
      </g>

      <g className="instructor-head">
        <path d="M177 158 C176 174 175 184 174 194 C187 207 231 207 244 193 C241 179 240 165 241 154Z" fill={`url(#face-${reactId})`}/>
        <ellipse cx="155" cy="119" rx="12" ry="19" fill="#dca88b" stroke="#b77c61" strokeWidth="1.4"/>
        <ellipse cx="264" cy="119" rx="12" ry="19" fill="#dca88b" stroke="#b77c61" strokeWidth="1.4"/>
        <path d="M158 85 C158 47 179 27 210 27 C243 27 263 49 262 88 L258 133 C255 163 237 182 210 184 C182 181 164 162 161 132Z" fill={`url(#face-${reactId})`} stroke="#ba846a" strokeWidth="1.4"/>

        <path d="M153 98 C141 56 165 20 207 17 C249 14 275 45 267 94 L261 112 C255 97 253 81 254 65 C238 72 215 73 196 66 C184 78 170 83 158 83Z" fill="#3a2b28"/>
        <path d="M155 83 C160 53 180 33 207 32 C234 31 254 48 260 77 C239 72 223 63 214 53 C202 72 179 82 155 83Z" fill="#49352f"/>
        <path d="M167 47 C177 34 193 28 208 29 M224 31 C239 36 249 48 254 60 M162 61 C165 52 169 46 174 41" fill="none" stroke="#826051" strokeWidth="3" strokeLinecap="round" opacity=".7"/>
        <path d="M167 35 C174 25 188 19 200 18 M226 20 C241 23 254 33 260 45" fill="none" stroke="#695047" strokeWidth="2" strokeLinecap="round"/>

        <path d={whQuestion ? "M174 101 Q185 91 198 100" : yesNoQuestion ? "M174 93 Q186 84 198 94" : "M174 96 Q186 91 198 96"} fill="none" stroke="#51372f" strokeWidth="4.3" strokeLinecap="round"/>
        <path d={whQuestion ? "M222 100 Q235 91 247 101" : yesNoQuestion ? "M222 94 Q234 84 247 93" : "M222 96 Q234 91 247 96"} fill="none" stroke="#51372f" strokeWidth="4.3" strokeLinecap="round"/>
        <path d="M174 112 Q185 106 198 112 M222 112 Q234 106 247 112" fill="none" stroke="#a97861" strokeWidth="1.3" opacity=".7"/>
        <ellipse cx="186" cy="113" rx="6.3" ry="5.4" fill="#fffdf8"/>
        <ellipse cx="235" cy="113" rx="6.3" ry="5.4" fill="#fffdf8"/>
        <ellipse cx="187" cy="114" rx="2.5" ry="4" fill="#334155"/>
        <ellipse cx="234" cy="114" rx="2.5" ry="4" fill="#334155"/>
        <circle cx="188" cy="112.5" r="1" fill="white"/><circle cx="235" cy="112.5" r="1" fill="white"/>

        <path d="M210 114 C207 126 203 134 206 138 Q211 141 217 138" fill="none" stroke="#bb8367" strokeWidth="2.2" strokeLinecap="round"/>
        <path d="M203 140 Q209 143 216 140" fill="none" stroke="#d19a7d" strokeWidth="1.2" strokeLinecap="round"/>
        <path d={whQuestion ? "M196 154 Q210 150 224 154 Q211 159 196 154Z" : "M193 153 Q210 166 228 152 Q211 173 193 153Z"} fill={whQuestion ? "#9d514b" : "#b85f59"} stroke="#9e5751" strokeWidth="1.1" strokeLinejoin="round"/>
        {!whQuestion && <path d="M198 155 Q210 159 223 155" fill="none" stroke="#f4c7b1" strokeWidth="1.2" strokeLinecap="round"/>}
        <path d="M166 135 Q174 140 179 137 M240 137 Q247 140 254 134" fill="none" stroke="#d7957d" strokeWidth="2" opacity=".5" strokeLinecap="round"/>
        <path d="M175 168 Q210 178 245 168" fill="none" stroke="#c88e72" strokeWidth="1.2" opacity=".5"/>
      </g>

      <path
        d={sign.animationPreset === "circular_motion"
          ? "M142 293 C126 263 145 238 172 239 C190 240 202 254 200 269"
          : sign.animationPreset === "chin_forward"
            ? "M218 185 C243 173 267 180 280 198"
            : sign.animationPreset === "wave"
              ? "M75 185 C53 170 53 144 69 130"
              : sign.animationPreset === "fingerspell"
                ? "M331 229 C350 206 348 185 332 170"
                : "M150 274 C167 252 192 245 214 254"}
        fill="none"
        stroke="#38bdf8"
        strokeWidth="4"
        strokeDasharray="7 8"
        strokeLinecap="round"
        className={`sign-motion-trail sign-motion-${sign.animationPreset}`}
      />
      <circle cx="210" cy="264" r="7" fill="#38bdf8" opacity=".32" className="sign-joint-glow"/>

      {positionsForHands.map((handPosition, index) => {
        const side = index === 0 ? "right" : "left";
        const pose = index === 1 && sign.animationPreset === "two_hand_meet" ? openHand : hand;
        return (
          <g
            key={`${side}-${index}`}
              transform={`translate(${handPosition.x} ${handPosition.y}) rotate(${handPosition.angle}) scale(.82)`}
          >
              <g className={`gesture-hand gesture-${sign.animationPreset} ${index === 0 ? "gesture-primary" : "gesture-secondary"}`} style={{ animationDelay: `${index * 110}ms` }}>
                <HandIllustration pose={pose} side={side} identity={`${reactId}-${side}`}/>
              </g>
          </g>
        );
      })}
    </svg>
  );
}
