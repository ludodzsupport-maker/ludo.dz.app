import { useId, useState } from "react";
import { motion, AnimatePresence, useReducedMotion, type MotionProps } from "framer-motion";
import { RotateCcw, X, Check, ChevronRight } from "lucide-react";
import { playIconTap, playNavBack, playSelection, playStartPress, playToggleClick } from "../lib/sound-manager";
import { supportsDvh } from "../lib/utils";
import { readSavedGame, type SavedGameSnapshot } from "../lib/saved-game";
import { BOARD_STYLES } from "../lib/board-style-pref";
import type { BoardStyle } from "../App";
import * as DZ from "../lib/board-theme-dz";
import * as NM from "../lib/board-theme-normal";
import * as FLAG from "../lib/board-theme-flag";
import { BoardThemeThumbnail, BOARD_THEME_ACCENTS } from "./BoardThemeThumbnail";
import { MascotCharacter } from "./MascotCharacter";
import { GamePiece } from "./GamePiece";
import { DEFAULT_NEW_MATCH_MAGIC_TOOLS, normalizeNewMatchMagicTools, type MagicToolFlags } from "../lib/magic/magic-tools";
import { DEFAULT_CAPTURE_FX, type CaptureFxId } from "../lib/capture-fx";
import type { MagicDiePlacement } from "../lib/magic/magic-dice";
import { MagicDiceLayer } from "./magic/MagicDiceLayer";
import { MagicGate } from "./magic/MagicGate";
import { MagicSpider } from "./magic/MagicSpider";
import {
  MAGIC_SWITCH_ARROW_BOTTOM,
  MAGIC_SWITCH_ARROW_PALETTE,
  MAGIC_SWITCH_ARROW_TOP,
} from "./magic/magic-switch-geometry";

// ─── Public types ─────────────────────────────────────────────────────────────
export interface SelectedMode {
  id:    string;
  neon:  string;
  label: string;
}

export type Rule = "classic" | "quick" | "teamup";

export interface GameConfig {
  rule:    Rule;
  players: number;
  modeId:  string;
  humanColor?: number;
  excludedColor?: number;
  magicMode?: boolean;
  /**
   * Which Magic Mode tools are active for this match (Magic Mode only).
   * Optional: saves written before this field existed omit it and resolve to
   * all four tools active (see lib/magic/magic-tools).
   */
  magicTools?: MagicToolFlags;
  /**
   * Which Capture Effect plays on an ordinary pawn capture. Optional: saves
   * written before this field existed omit it and resolve to "original",
   * keeping the Original capture visuals untouched (see lib/capture-fx).
   */
  captureFx?: CaptureFxId;
}

interface GameConfigOverlayProps {
  mode:    SelectedMode;
  lang:    "fr" | "ar";
  onClose: () => void;
  onStart: (config: GameConfig) => void;
  /** Called with the paused game that belongs to this mode, when the player resumes it. */
  onResume: (snapshot: SavedGameSnapshot) => void;
  boardStyle: BoardStyle;
  /** Live board-style updates from the quick switcher (same persisted preference as Settings). */
  onBoardStyleChange: (style: BoardStyle) => void;
}

// ─── Translations ─────────────────────────────────────────────────────────────
const T = {
  fr: {
    configTitle:    "Configuration",
    rules:          "Règles du jeu",
    players:        "Joueurs",
    start:          "Commencer",
    chooseColor:    "Choisissez votre couleur",
    chooseColorSub: "Votre pion sera associé à cette couleur pour la partie",
    colorSection:   "Votre couleur",
    colorBack:      "Configuration",
    excludeTitle:   "Coin à laisser libre",
    excludeSub:     "Choisissez la couleur qui ne participera pas à cette partie",
    inPlay:         "Couleurs en jeu",
    resume:         "Reprendre",
    resumeHint:     "Partie en pause disponible pour ce mode",
    classic:        "Classique",
    classicSub:     "4 pions — règles complètes",
    quick:          "Rapide",
    quickSub:       "2 pions — partie courte",
    teamup:         "Paramètres",
    teamupSub:      "Attaque · Passe de Tour",
    settingsTitle:  "Paramètres d'équipe",
    // board-theme quick switcher (same wording as the Settings sheet)
    themeLabel:     "Style du plateau",
    themeNeon:      "Neon Board",
    themeClassic:   "Classic Board",
    themeDz:        "DZ Board",
    themeNormal:    "Normal Board",
    themeFlag:      "Flag Board",
    // team-mode specific
    sectionTeam:    "Options d'équipe",
    playersFixed:   "4 joueurs — mode équipe",
    teamAttack:     "Attaque Alliée",
    teamAttackSub:  "Les coéquipiers peuvent s'éliminer entre eux",
    turnPass:       "Passe de Tour",
    turnPassSub:    "Jouer les pions du partenaire après victoire",
    magicMode:      "Mode Magique",
    magicModeSub:   "Des objets utiles et des pièges apparaissent sur le plateau",
    magicDice:      "Dés magiques",
    magicGate:      "Portail de téléportation",
    magicSwitch:    "Échange",
    magicSpider:    "Araignée",
    captureFx:      "Effets de capture",
    captureFxSub:   "Choisissez l'animation jouée lors d'une capture",
    captureFxOriginal: "Original",
    captureFxOriginalSub: "Le pion capturé tournoie et regagne sa base",
    captureFxShotgun: "Double canon",
    captureFxShotgunSub: "Tir double avant la prise",
  },
  ar: {
    configTitle:    "الإعداد",
    rules:          "قواعد اللعبة",
    players:        "اللاعبون",
    start:          "ابدأ اللعبة",
    chooseColor:    "اختر لونك",
    chooseColorSub: "سيتم تخصيص هذا اللون لقطعك في هذه الجولة",
    colorSection:   "لونك",
    colorBack:      "الإعدادات",
    excludeTitle:   "الزاوية المستبعدة",
    excludeSub:     "اختر اللون الذي لن يشارك في هذه الجولة",
    inPlay:         "الألوان المشاركة",
    resume:         "استئناف",
    resumeHint:     "توجد مباراة متوقفة لهذا الوضع",
    classic:        "كلاسيكي",
    classicSub:     "٤ قطع — القواعد الكاملة",
    quick:          "سريع",
    quickSub:       "قطعتان — جولة قصيرة",
    teamup:         "إعدادات اللعب",
    teamupSub:      "هجوم · تمرير الدور",
    settingsTitle:  "إعدادات اللعبة",
    // board-theme quick switcher (same wording as the Settings sheet)
    themeLabel:     "نمط اللوحة",
    themeNeon:      "نيون بورد",
    themeClassic:   "بورد كلاسيكي",
    themeDz:        "لوحة DZ",
    themeNormal:    "البورد العادي",
    themeFlag:      "بورد العلم",
    // team-mode specific
    sectionTeam:    "خيارات الفريق",
    playersFixed:   "٤ لاعبين — وضع الفريق",
    teamAttack:     "هجوم الفريق",
    teamAttackSub:  "يمكن للزملاء أسر قطع بعضهم البعض",
    turnPass:       "تمرير الدور",
    turnPassSub:    "تحريك قطع الشريك بعد إيصال كل قطعه للبيت",
    magicMode:      "الأدوات السحرية",
    magicModeSub:   "أدوات مفيدة ومعرقلة تظهر على البورد",
    magicDice:      "النرد السحري",
    magicGate:      "بوابة الانتقال",
    magicSwitch:    "التبديل",
    magicSpider:    "العنكبوت",
    captureFx:      "تأثيرات الأكل",
    captureFxSub:   "اختر الحركة التي تظهر عند أكل قطعة الخصم",
    captureFxOriginal: "الأصلي",
    captureFxOriginalSub: "القطعة المأكولة تدور وتعود إلى قاعدتها",
    captureFxShotgun: "البارود",
    captureFxShotgunSub: "طلقة مزدوجة قبل الأكل",
  },
} as const;

// ─── Rule config table ────────────────────────────────────────────────────────
const RULES: Array<{ id: Rule; neon: string; cardBg: string }> = [
  { id: "classic", neon: "#1E90FF", cardBg: "linear-gradient(145deg,#040d22 0%,#071a45 100%)" },
  { id: "quick",   neon: "#FFD700", cardBg: "linear-gradient(145deg,#1a1200 0%,#352400 100%)" },
  { id: "teamup",  neon: "#FF2855", cardBg: "linear-gradient(145deg,#180008 0%,#32000f 100%)" },
];

// ─── Selection animation constants ───────────────────────────────────────────
// Immutable shared references: framer-motion restarts an animation whenever its
// `animate`/`transition` value changes. The old code rebuilt keyframe literals
// on every selection change, which restarted the 2.2s glow pulse from its first
// keyframe on each reselect (the visible blink), while AnimatePresence exit
// copies plus the shared-layout (`layoutId`) dot morph piled up during fast
// switching (the growing dot). These constants keep the pulse permanently
// running and never restarted — selection only fades an envelope in/out, and
// the dot retargets one spring on one persistent node per card. The spring is
// damped to ζ≈0.8 (was 0.5): springs carry velocity between retargets, and a
// bouncy spring rings up bigger and bigger when retargeted at speed — ζ≥0.707
// is provably free of retarget resonance, so fast switching can never grow the
// dot, while the pop keeps a small overshoot of its own.
const DOT_SPRING: MotionProps["transition"] = { type: "spring", stiffness: 400, damping: 32 };
const GLOW_PULSE_LO: MotionProps["animate"] = { opacity: [1, 0, 1] };
const GLOW_PULSE_HI: MotionProps["animate"] = { opacity: [0, 1, 0] };
const GLOW_PULSE_T: MotionProps["transition"] = { duration: 2.2, repeat: Infinity, ease: "easeOut" };
/** CSS crossfade for selection layers — interruptible, retargets from the live value. */
const FADE = "opacity 0.22s ease";
// Magic Mode card open/close: one calm height move for the tool list (~280ms,
// gentle ease-in-out, no bounce). The card's ring cross-fades on the same curve
// via CSS so border and motion land together.
const MAGIC_CARD_MOTION: { duration: number; ease: [number, number, number, number] } = {
  duration: 0.28,
  ease: [0.4, 0, 0.2, 1],
};

// ─── SVG Icons ────────────────────────────────────────────────────────────────

// Each rule card stacks muted-body / neon-body / shadow-only copies of its icon,
// so the SVG filter and gradient IDs must be unique per mounted copy (otherwise
// every copy resolves `url(#…)` to the first copy's `<defs>`).
function useIconIds(prefix: string) {
  const suffix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return { f: `${prefix}-f${suffix}`, g: `${prefix}-g${suffix}` };
}

/** Classic — Ludo board cross silhouette with 4 pawn dots in corners */
function ClassicIcon({ neon }: { neon: string }) {
  const ids = useIconIds("ci");
  return (
    <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <defs>
        <filter id={ids.f} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <radialGradient id={ids.g} cx="33%" cy="22%" r="72%">
          <stop offset="0%"   stopColor="#c0e0ff"/>
          <stop offset="55%"  stopColor={neon}/>
          <stop offset="100%" stopColor="#001840"/>
        </radialGradient>
      </defs>
      {/* Board cross */}
      <path
        d="M18 4 h20 v14 h14 v20 h-14 v14 h-20 v-14 h-14 v-20 h14 z"
        fill="rgba(255,255,255,0.05)"
        stroke={neon} strokeWidth="1.5" strokeLinejoin="round"
        filter={`url(#${ids.f})`}
      />
      {/* Centre tile */}
      <rect x="20" y="20" width="16" height="16" rx="3"
        fill={neon} opacity="0.20" filter={`url(#${ids.f})`}/>
      {/* Star inside centre */}
      <path
        d="M28,22 l1.6,3.8 4,.3 -2.9,2.6 .9,3.9L28,31.2l-3.6,1.4 .9-3.9L22.4,26.1l4-.3Z"
        fill={neon} opacity="0.55"
      />
      {/* 4 corner pawns */}
      {[[8,8],[48,8],[8,48],[48,48]].map(([cx,cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="5" fill={`url(#${ids.g})`} filter={`url(#${ids.f})`}/>
          <circle cx={cx-1.5} cy={cy-2} r="1.8" fill="white" opacity="0.45"/>
        </g>
      ))}
    </svg>
  );
}

/** Quick — Hourglass body with lightning bolt overlay */
function QuickIcon({ neon }: { neon: string }) {
  const ids = useIconIds("qi");
  return (
    <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <defs>
        <filter id={ids.f} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <radialGradient id={ids.g} cx="33%" cy="22%" r="72%">
          <stop offset="0%"   stopColor="#fffacc"/>
          <stop offset="55%"  stopColor={neon}/>
          <stop offset="100%" stopColor="#4a3000"/>
        </radialGradient>
      </defs>
      {/* Hourglass outline */}
      <path
        d="M12 5 h32 L28 27 L44 51 H12 L28 27 Z"
        fill="rgba(255,255,255,0.06)"
        stroke={neon} strokeWidth="1.5" strokeLinejoin="round"
        filter={`url(#${ids.f})`}
      />
      {/* Sand top */}
      <path d="M15 8 L28 24 L41 8 Z" fill={neon} opacity="0.28"/>
      {/* Sand bottom */}
      <path d="M28 32 L38 49 H18 Z" fill={neon} opacity="0.50" filter={`url(#${ids.f})`}/>
      {/* Pinch line */}
      <line x1="16" y1="27" x2="40" y2="27" stroke={neon} strokeWidth="1.2" opacity="0.50"/>
      {/* Lightning bolt */}
      <path
        d="M31 12 L24 26 h5.5 L25 44 L37 24 h-6.5 Z"
        fill={`url(#${ids.g})`} filter={`url(#${ids.f})`}
      />
      {/* Specular */}
      <ellipse cx="19" cy="12" rx="3.5" ry="2" fill="white" opacity="0.30" transform="rotate(-15 19 12)"/>
    </svg>
  );
}

/** Team Up — Two pawns side-by-side with alliance arc and VS badge (2v2) */
function TeamUpIcon({ neon }: { neon: string }) {
  const ids = useIconIds("tu");
  return (
    <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <defs>
        <filter id={ids.f} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <radialGradient id={ids.g} cx="33%" cy="22%" r="70%">
          <stop offset="0%"   stopColor="#ffaabb"/>
          <stop offset="50%"  stopColor={neon}/>
          <stop offset="100%" stopColor="#3a0008"/>
        </radialGradient>
      </defs>
      {/* Left pawn */}
      <g transform="translate(-1,4) scale(0.66)">
        <path d="M14 54 Q17 44 20 36 Q20 29 24 25 Q28 29 28 36 Q31 44 34 54 Q39 54 39 60 L9 60 Q9 54 14 54 Z"
          fill={`url(#${ids.g})`} stroke={neon} strokeWidth="1.5" strokeLinejoin="round" filter={`url(#${ids.f})`}/>
        <circle cx="24" cy="25" r="12" fill={`url(#${ids.g})`} stroke={neon} strokeWidth="1.5" filter={`url(#${ids.f})`}/>
        <ellipse cx="19" cy="19" rx="4.5" ry="3" fill="white" opacity="0.38" transform="rotate(-15 19 19)"/>
      </g>
      {/* Right pawn */}
      <g transform="translate(23,4) scale(0.66)">
        <path d="M14 54 Q17 44 20 36 Q20 29 24 25 Q28 29 28 36 Q31 44 34 54 Q39 54 39 60 L9 60 Q9 54 14 54 Z"
          fill={`url(#${ids.g})`} stroke={neon} strokeWidth="1.5" strokeLinejoin="round" filter={`url(#${ids.f})`}/>
        <circle cx="24" cy="25" r="12" fill={`url(#${ids.g})`} stroke={neon} strokeWidth="1.5" filter={`url(#${ids.f})`}/>
        <ellipse cx="19" cy="19" rx="4.5" ry="3" fill="white" opacity="0.38" transform="rotate(-15 19 19)"/>
      </g>
      {/* Alliance arc across both pawns */}
      <path d="M8 8 Q28 1 48 8" stroke={neon} strokeWidth="2.4" fill="none" strokeLinecap="round" filter={`url(#${ids.f})`}/>
      {/* VS badge centred between the two pawns */}
      <circle cx="28" cy="37" r="8" fill="#200005" stroke={neon} strokeWidth="1.6" filter={`url(#${ids.f})`}/>
      <text x="28" y="41" textAnchor="middle" fontSize="9" fontWeight="bold"
        fill="white" fontFamily="Arial,sans-serif" letterSpacing="0.5">VS</text>
    </svg>
  );
}

/** Settings — two toggle rows (one ON, one OFF) */
function SettingsIcon({ neon }: { neon: string }) {
  const ids = useIconIds("si");
  return (
    <svg viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <defs>
        <filter id={ids.f} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.8" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <radialGradient id={ids.g} cx="33%" cy="22%" r="72%">
          <stop offset="0%" stopColor="#ffaabb"/>
          <stop offset="55%" stopColor={neon}/>
          <stop offset="100%" stopColor="#3a0008"/>
        </radialGradient>
      </defs>
      {/* Toggle 1 — ON */}
      <rect x="6" y="11" width="38" height="11" rx="5.5" fill={`${neon}20`} stroke={neon} strokeWidth="1.5" filter={`url(#${ids.f})`}/>
      <circle cx="38" cy="16.5" r="6" fill={`url(#${ids.g})`} filter={`url(#${ids.f})`}/>
      <ellipse cx="36.2" cy="14.5" rx="2" ry="1.2" fill="white" opacity="0.42"/>
      <circle cx="15" cy="16.5" r="1.6" fill={neon} opacity="0.38"/>
      {/* Toggle 2 — OFF */}
      <rect x="12" y="34" width="38" height="11" rx="5.5" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" filter={`url(#${ids.f})`}/>
      <circle cx="18" cy="39.5" r="6" fill="rgba(255,255,255,0.26)" filter={`url(#${ids.f})`}/>
      <circle cx="43" cy="39.5" r="1.6" fill="rgba(255,255,255,0.20)"/>
    </svg>
  );
}

// ─── Static magic-tool icons (reuse the in-game artwork, no animation) ───────
// Magic dice: the exact board marker (MagicDiceLayer) cropped to one die per
// colour — ivory + red — at 11 px each. No CSS, no animation, no filters.
// Same row, two columns: MagicDiceLayer translates by (col + 0.5, row + 0.5),
// so columns -0.38 / 0.38 put the two dice side by side (x = 0.12 / 0.88).
const ICON_DICE: readonly MagicDiePlacement[] = [
  { kind: "normal", cell: [0, -0.38], face: 5 },
  { kind: "red", cell: [0, 0.38], face: 4 },
];

function MagicDiceIcon() {
  // One layer, two dice side by side: a single <defs> (the layer's gradient
  // ids appear once in the page, exactly like the board).
  return (
    <svg viewBox="-0.26 0.11 1.52 0.78" width="28" height="14" aria-hidden="true" style={{ display: "block" }}>
      <MagicDiceLayer placements={ICON_DICE}/>
    </svg>
  );
}

// Teleport gate: the exact in-game MagicGate artwork, mounted paused (the
// spin animation is held at 0°, so it is a still picture: no frames, no
// motion) and scaled down from the board by its own viewBox.
function MagicGateIcon() {
  return (
    <svg className="gco-magic-static" viewBox="-0.55 -0.55 1.10 1.10" width="26" height="26" aria-hidden="true" style={{ display: "block" }}>
      {/* Hard-freeze the gate's spin inside this icon only: even paused, the
          in-game stylesheet would keep a will-change layer reserved. */}
      <style>{`.gco-magic-static .magic-gate__spin { animation: none !important; will-change: auto !important; }`}</style>
      <MagicGate x={0} y={0} paused phase="idle"/>
    </svg>
  );
}

// Switch tile: the same two arrow paths the board marker draws
// (magic-switch-geometry), rendered still — one flat gradient, no CSS.
function MagicSwitchIcon() {
  const gradId = `gco-msw-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="14 9 72 72" width="22" height="22" aria-hidden="true" style={{ display: "block" }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={MAGIC_SWITCH_ARROW_PALETTE.dark.start}/>
          <stop offset="1" stopColor={MAGIC_SWITCH_ARROW_PALETTE.dark.end}/>
        </linearGradient>
      </defs>
      <g fill={`url(#${gradId})`} stroke={MAGIC_SWITCH_ARROW_PALETTE.dark.stroke} strokeWidth="3" strokeLinejoin="round">
        <path d={MAGIC_SWITCH_ARROW_TOP}/>
        <path d={MAGIC_SWITCH_ARROW_BOTTOM}/>
      </g>
    </svg>
  );
}

// Spider: the exact static board drawing, scaled into the existing icon well.
function MagicSpiderIcon() {
  return (
    <svg viewBox="0 0 100 100" width="26" height="26" aria-hidden="true" style={{ display: "block" }}>
      <MagicSpider/>
    </svg>
  );
}

// ─── Capture Effects icon ─────────────────────────────────────────────────────
// Original artwork: two REAL game pawns (the same <GamePiece> the board and the
// menu cards draw) frozen at the capture moment — the captor leaning into the
// strike while the captured pawn is knocked off its seat, with a white impact
// spark in the collision gap. Each pawn is the untouched board artwork nested
// via its own viewBox and placed by a transform, so the silhouettes, gradients
// and highlights are literally the pieces players recognise from the board.
// Static SVG only: no filters, no CSS animation, no idle work.
function CaptureFxIcon({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style={{ display: "block" }}>
      {/* Ground shadows — under both pieces */}
      <ellipse cx="24" cy="58" rx="15" ry="3.2" fill="rgba(0,0,0,0.35)"/>
      <ellipse cx="45" cy="56.5" rx="11" ry="2.6" fill="rgba(0,0,0,0.25)"/>
      {/* Captured pawn — knocked back on its seat */}
      <g transform="translate(46 57) rotate(26) scale(0.47) translate(-32 -63)">
        <GamePiece color="#1E90FF"/>
      </g>
      {/* Captor — planted, leaning into the strike */}
      <g transform="translate(22 58) rotate(9) scale(0.55) translate(-32 -63)">
        <GamePiece color="#DC143C"/>
      </g>
      {/* Impact spark in the collision gap */}
      <path d="M 39 22.5 Q 39.9 26.1 43 27 Q 39.9 27.9 39 31.5 Q 38.1 27.9 35 27 Q 38.1 26.1 39 22.5 Z"
        fill="white" opacity="0.97"/>
      <circle cx="44.5" cy="19.5" r="1.15" fill="#FFD700" opacity="0.92"/>
      <circle cx="33" cy="20.5" r="0.9" fill="white" opacity="0.85"/>
      <circle cx="43.5" cy="33.5" r="0.85" fill="#FFD700" opacity="0.55"/>
      <circle cx="34" cy="35" r="0.75" fill="white" opacity="0.45"/>
    </svg>
  );
}

// ─── Capture Effects icon: Double canon / البارود ────────────────────────────
// Original artwork: a stylized cartoon double-barrel shotgun in clean side
// profile, muzzle to the right — two parallel barrel tubes with twin muzzle
// bores (the "double" read), a break-action receiver with hinge pin, and a
// warm walnut stock and fore-end. STRICTLY no hands, no arms, no gloves: it
// is a floating prop, exactly as the capture effect will present it beside
// the capturing pawn. Calibrated for a 30 px well on a dark card: bold 2-unit
// near-black outlines, high-contrast steel/wood fills, minimal fine detail.
// Static SVG only: flat fills + two tiny gradients, no filters, no animation.
function CaptureFxShotgunIcon({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style={{ display: "block" }}>
      <defs>
        <linearGradient id="cfx-sg-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d2e2"/>
          <stop offset="1" stopColor="#5f6a80"/>
        </linearGradient>
        <linearGradient id="cfx-sg-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b06a34"/>
          <stop offset="1" stopColor="#5e3314"/>
        </linearGradient>
      </defs>
      <g transform="rotate(-16 32 32)" stroke="#0a0c11" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        {/* Stock — walnut L-shape: comb, butt, pistol-grip underside (empty
            grip: no hands). Drawn first so the receiver overlaps its joint. */}
        <path d="M13.6 19.4 C9.6 20.4 5.8 22.2 3.8 25.2 L2.9 38.8 C2.8 40.1 4.2 41.2 5.8 41.3 L8 41 C11.4 40.2 13.2 37.2 13.8 33 Z" fill="url(#cfx-sg-wood)"/>
        {/* Butt plate */}
        <path d="M4.8 26.4 L3.1 38.7 C3.05 39.8 4 40.7 5.3 40.85 L5.2 39.1 C4.55 39 4.2 38.55 4.2 37.8 L4.95 27 Z" fill="#1c2028" strokeWidth="1.3"/>
        {/* Trigger guard + trigger (parts of the gun only) */}
        <path d="M18.6 33.2 C19.4 37 22.6 38.2 25 35.8" fill="none"/>
        <path d="M21.2 34 C21.5 35.2 21.7 35.9 22.1 36.5" strokeWidth="1.8" fill="none"/>
        {/* Fore-end — walnut, clamping the barrels from below */}
        <rect x="28" y="29.4" width="11" height="5.2" rx="2.2" fill="url(#cfx-sg-wood)"/>
        {/* Receiver — break-action block with hinge pin */}
        <rect x="13.4" y="18.2" width="13.2" height="15" rx="2.8" fill="url(#cfx-sg-steel)"/>
        <circle cx="17.2" cy="30.2" r="2" fill="#2c3342" strokeWidth="1.4"/>
        {/* Barrel pair — two parallel tubes, the double-barrel read */}
        <rect x="25" y="18.4" width="36" height="4.7" rx="2" fill="url(#cfx-sg-steel)"/>
        <rect x="25" y="24.8" width="36" height="4.7" rx="2" fill="url(#cfx-sg-steel)"/>
        <path d="M26.5 23.95 L59 23.95" stroke="#39414f" strokeWidth="1"/>
        <rect x="26.9" y="19.3" width="32.4" height="1.3" rx="0.65" fill="#eef3fa" stroke="none" opacity="0.9"/>
        <rect x="26.9" y="25.7" width="32.4" height="1.3" rx="0.65" fill="#b9c4d6" stroke="none" opacity="0.8"/>
        {/* Muzzle face + twin bores */}
        <ellipse cx="60.6" cy="23.9" rx="1.8" ry="5.7" fill="#39414f" strokeWidth="1.6"/>
        <circle cx="60.7" cy="20.9" r="1.45" fill="#0a0c11" strokeWidth="1"/>
        <circle cx="60.7" cy="26.9" r="1.45" fill="#0a0c11" strokeWidth="1"/>
        {/* Brass bead sight */}
        <circle cx="55.4" cy="17.2" r="1.3" fill="#e8c168" strokeWidth="1.2"/>
      </g>
    </svg>
  );
}

// ─── Config toggle (used inside team options rows) ────────────────────────────
// RTL fix: the sheet sets dir="rtl" for Arabic. Without isolation the knob's
// static position for the absolutely-positioned thumb is computed against the
// parent's inline direction, so the same x values appear visually reversed in
// RTL (ON seemed to slide to the opposite side vs French/LTR). The switch is
// a physical control — it should slide to the same physical side for ON/OFF
// in both directions. Isolate the control to ltr so its coordinate system is
// stable and the knob always slides right for ON, left for OFF, matching
// French/LTR behaviour exactly.
function ConfigToggle({
  value,
  onChange,
  neon,
  disabled = false,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  neon: string;
  disabled?: boolean;
}) {
  return (
    <motion.button
      dir="ltr"
      disabled={disabled}
      aria-disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        const next = !value;
        playToggleClick(next);
        onChange(next);
      }}
      className="relative flex-shrink-0"
      style={{
        width: 46,
        height: 26,
        borderRadius: 13,
        direction: "ltr",
        cursor: disabled ? "default" : undefined,
        background: value
          ? `linear-gradient(135deg, ${neon}90, ${neon}55)`
          : "rgba(255,255,255,0.10)",
        border: `1.5px solid ${value ? neon : "rgba(255,255,255,0.16)"}`,
        boxShadow: value ? `0 0 14px ${neon}55` : "none",
        transition: "background 0.22s, border-color 0.22s, box-shadow 0.22s",
      }}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      aria-pressed={value}
      role="switch"
      aria-checked={value}
    >
      <motion.div
        className="absolute top-[3px] left-0"
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          background: value ? "white" : "rgba(255,255,255,0.42)",
          boxShadow: value ? `0 2px 8px ${neon}70` : "none",
        }}
        animate={{ x: value ? 22 : 3 }}
        initial={false}
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
      />
    </motion.button>
  );
}

// ─── Section label (with neon accent matching the selected mode) ──────────────
function SectionLabel({ label, neon }: { label: string; neon: string }) {
  return (
    <div className="flex items-center gap-2.5 mb-3">
      <div className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${neon}60, transparent)` }}/>
      <span
        className="font-heading font-bold uppercase"
        style={{ fontSize: "10px", letterSpacing: "0.22em", color: `${neon}cc` }}
      >
        {label}
      </span>
      <div className="h-px flex-1" style={{ background: `linear-gradient(270deg, ${neon}60, transparent)` }}/>
    </div>
  );
}

// ─── Board-theme quick switcher ───────────────────────────────────────────────
// A deliberately quiet one-row control: a small muted label + four mini-board
// swatches (the exact artwork the Settings picker shows, condensed). It sits
// below the primary match-setup choices (rules, players, colour) in both size
// and brightness, so it reads as an appearance nicety — a quick "which board
// do I see" — rather than a match option. It writes the same persisted
// BoardStyle preference as Settings (single source of truth).
type ConfigCopy = (typeof T)["fr"] | (typeof T)["ar"];

function BoardThemeSwitcher({ boardStyle, onChange, t }: {
  boardStyle: BoardStyle;
  onChange: (style: BoardStyle) => void;
  t: ConfigCopy;
}) {
  const themeName = (s: BoardStyle) =>
    s === "neon" ? t.themeNeon : s === "classic" ? t.themeClassic : s === "dz" ? t.themeDz : s === "flag" ? t.themeFlag : t.themeNormal;
  return (
    <div className="flex items-center gap-2.5 mb-5" role="group" aria-label={t.themeLabel}>
      {/* Muted, start-aligned micro-label — one visual tier below SectionLabel */}
      <span
        className="font-heading font-bold uppercase flex-shrink-0"
        style={{ fontSize: "9px", letterSpacing: "0.16em", color: "rgba(255,255,255,0.42)" }}
      >
        {t.themeLabel}
      </span>
      <div className="flex items-center gap-1.5 flex-shrink-0 ms-auto">
        {BOARD_STYLES.map((s) => {
          const active = boardStyle === s;
          const accent = BOARD_THEME_ACCENTS[s];
          return (
            <motion.button
              key={s}
              onClick={() => { if (!active) { playSelection(); onChange(s); } }}
              whileHover={{ scale: active ? 1 : 1.08 }}
              whileTap={{ scale: 0.90 }}
              aria-label={themeName(s)}
              aria-pressed={active}
              className="relative rounded-[9px] flex items-center justify-center flex-shrink-0"
              style={{
                width: "38px",
                height: "38px",
                background: active ? `${accent}1c` : "rgba(255,255,255,0.04)",
                border: `1.5px solid ${active ? accent : "rgba(255,255,255,0.12)"}`,
                boxShadow: active ? `0 0 12px ${accent}40` : "none",
                opacity: active ? 1 : 0.72,
                transition: "background 0.20s ease, border-color 0.20s ease, box-shadow 0.20s ease, opacity 0.20s ease",
              }}
            >
              <BoardThemeThumbnail boardStyle={s} size={28} style={{ display: "block", borderRadius: "5px" }}/>
              {active && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 22 }}
                  className="absolute rounded-full flex items-center justify-center"
                  style={{
                    width: "14px",
                    height: "14px",
                    top: "-4px",
                    insetInlineEnd: "-4px",
                    background: accent,
                    boxShadow: `0 0 7px ${accent}90`,
                  }}
                >
                  <Check className="text-black" style={{ width: "9px", height: "9px" }} strokeWidth={3.5}/>
                </motion.span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Small pawn silhouette for player-count chips ────────────────────────────
function PawnSilhouette({ color, size = 10 }: { color: string; size?: number }) {
  return (
    <svg viewBox="0 0 20 32" width={size} height={size * 1.6} fill="none">
      <path
        d="M5 30 Q6 23 8 19 Q8 14 10 11 Q12 14 12 19 Q14 23 15 30 Q19 30 19 32 H1 Q1 30 5 30 Z"
        fill={color}
      />
      <circle cx="10" cy="11" r="5.5" fill={color}/>
      <ellipse cx="8" cy="8.5" rx="2.5" ry="1.6" fill="white" opacity="0.38" transform="rotate(-15 8 8.5)"/>
    </svg>
  );
}

// Player colour palette
const PLAYER_COLORS = ["#DC143C", "#1E90FF", "#FFD700", "#00A550"];
const CLASSIC_PLAYER_COLORS = ["#C31024", "#1542B0", "#E8A800", "#1C6B2E"];

function themePlayerColors(boardStyle: BoardStyle): readonly string[] {
  if (boardStyle === "dz") return DZ.HOME_COLORS;
  if (boardStyle === "classic") return CLASSIC_PLAYER_COLORS;
  if (boardStyle === "normal") return NM.HOME_COLORS;
  if (boardStyle === "flag") return FLAG.HOME_COLORS;
  return PLAYER_COLORS;
}

// ─── Main overlay ─────────────────────────────────────────────────────────────
export function GameConfigOverlay({ mode, lang, onClose, onStart, onResume, boardStyle, onBoardStyleChange }: GameConfigOverlayProps) {
  const [rule,         setRule]         = useState<Rule>("classic");
  const [players,      setPlayers]      = useState(4);
  const [humanColor,   setHumanColor]  = useState(0);
  const [excludedColor, setExcludedColor] = useState<number | undefined>(undefined);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [teamAttack,   setTeamAttack]   = useState(false);
  const [turnPass,     setTurnPass]     = useState(true);
  const [magicMode, setMagicMode] = useState(false);
  // Reduced motion: the tool list snaps open/closed instead of animating.
  const reduceMotion = useReducedMotion() ?? false;
  // New matches start with the approved three-tool selection. The last active
  // switch stays protected, and a fourth tool cannot be enabled in setup.
  const [magicTools, setMagicTools] = useState<MagicToolFlags>(DEFAULT_NEW_MATCH_MAGIC_TOOLS);
  // Capture Effects — independent of Magic Mode and its tool limit. The picker
  // opens under its own row; the choice lives for the whole setup session and
  // is carried on GameConfig (and therefore in the saved-game snapshot).
  // Stage 1 wires selection + config/save only: capture gameplay visuals are
  // still 100% Original regardless of this choice.
  const [captureFxOpen, setCaptureFxOpen] = useState(false);
  const [captureFx, setCaptureFx] = useState<CaptureFxId>(DEFAULT_CAPTURE_FX);
  const [showSettings, setShowSettings] = useState(false);
  // A paused game is surfaced only inside the mode it belongs to. The sheet is
  // mounted fresh each time a mode is opened, so this read is always current.
  const [savedGame] = useState<SavedGameSnapshot | null>(() => {
    const snapshot = readSavedGame();
    return snapshot && snapshot.config.modeId === mode.id ? snapshot : null;
  });

  const t   = T[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";
  const activeMagicTools = (magicTools.dice ? 1 : 0) + (magicTools.gate ? 1 : 0) + (magicTools.switch ? 1 : 0) + (magicTools.spider ? 1 : 0);
  const toggleMagicTool = (tool: keyof MagicToolFlags) => {
    setMagicTools(prev => {
      // Enforce both bounds in the state updater so rapid row/toggle clicks
      // cannot bypass the three-tool cap or disable the final active tool.
      const activeCount = (prev.dice ? 1 : 0) + (prev.gate ? 1 : 0) + (prev.switch ? 1 : 0) + (prev.spider ? 1 : 0);
      if (prev[tool]) {
        if (activeCount <= 1) return prev;
      } else if (activeCount >= 3) {
        return prev;
      }
      return { ...prev, [tool]: !prev[tool] };
    });
  };
  // Re-enabling Magic Mode returns to the approved fresh-match selection.
  const toggleMagicMode = (next: boolean) => {
    setMagicMode(next);
    if (next) setMagicTools(DEFAULT_NEW_MATCH_MAGIC_TOOLS);
  };
  // This is the new-match configuration boundary. Runtime resolution remains
  // unchanged so resuming an older saved four-tool match preserves its tools.
  const magicConfig = magicMode
    ? {
        magicMode: true as const,
        magicTools: normalizeNewMatchMagicTools(magicTools),
      }
    : {};
  const themeColors = themePlayerColors(boardStyle);
  const needsColorPicker = mode.id === "computer" || (players < 4 && mode.id !== "teamup");
  const showHumanColor = mode.id === "computer";
  const resolvedExcludedColor = excludedColor ?? (humanColor === 0 && players < 4 ? players : 0);
  // Which character the picker's hero card previews. In the flows that only
  // ask who sits out (Tour par Tour with 2–3 players — the En Ligne and Amis
  // cards are still "coming soon", so they never reach this sheet) there is no
  // "your colour" to show, so the card follows the corner being left free
  // instead of staying pinned on red.
  const previewPlayer = showHumanColor ? humanColor : resolvedExcludedColor;

  const ruleLabel = (r: Rule) =>
    r === "classic" ? t.classic : r === "quick" ? t.quick : t.teamup;
  const ruleSub = (r: Rule) =>
    r === "classic" ? t.classicSub : r === "quick" ? t.quickSub : t.teamupSub;
  const ruleIcon = (r: Rule, neon: string) => {
    if (r === "classic") return <ClassicIcon  neon={neon}/>;
    if (r === "quick")   return <QuickIcon    neon={neon}/>;
    return                      <SettingsIcon neon={neon}/>;
  };

  return (
    <>
      {/* ── Backdrop ── */}
      <motion.div
        className="absolute inset-0 z-30"
        style={{ background: "rgba(4,6,20,0.72)", backdropFilter: "blur(8px)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.26 }}
        onClick={() => { playNavBack(); onClose(); }}
      />

      {/* ── Sheet ── */}
      <motion.div
        className="absolute bottom-0 left-0 right-0 z-40 flex flex-col"
        style={{
          background: "linear-gradient(180deg, #12082c 0%, #0c1c4c 52%, #081a0a 100%)",
          borderRadius: "28px 28px 0 0",
          boxShadow:
            "0 -16px 56px rgba(0,0,0,0.70), 0 0 0 1px rgba(255,255,255,0.07)",
          maxHeight: supportsDvh ? "83dvh" : "83vh",
        }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%", transition: { duration: 0.24 } }}
        transition={{ type: "spring", stiffness: 200, damping: 32 }}
        dir={dir}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-2 flex-shrink-0">
          <div className="w-10 h-1 rounded-full" style={{ background: "rgba(255,255,255,0.20)" }}/>
        </div>

        {/* Top accent stripe */}
        <div
          className="absolute top-0 left-0 right-0 h-[3px] rounded-t-[28px]"
          style={{ background: `linear-gradient(90deg, transparent, ${mode.neon}, transparent)` }}
        />

        {/* ── Header row ── */}
        <div className="flex items-center gap-3 px-5 pb-3 pt-1 flex-shrink-0">
          {/* Mode neon badge — Option B: animating `box-shadow` repaints the
              whole sheet layer every frame. Paint the loop's two endpoint shadows
              once on their own small layers and crossfade only their opacity on
              the compositor: trough and peak are exact, same colours, same 2s
              easeInOut rhythm, no mount fade and no layer churn after mount. */}
          <div className="relative w-9 h-9 flex-shrink-0">
            <motion.div
              aria-hidden="true"
              className="absolute inset-0 rounded-xl pointer-events-none"
              style={{
                boxShadow: `0 0 10px ${mode.neon}35`,
                willChange: "opacity",
              }}
              initial={{ opacity: 1 }}
              animate={{ opacity: [1, 0, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              aria-hidden="true"
              className="absolute inset-0 rounded-xl pointer-events-none"
              style={{
                boxShadow: `0 0 20px ${mode.neon}60`,
                willChange: "opacity",
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            />
            <div
              className="relative w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: `${mode.neon}18`,
                border: `1px solid ${mode.neon}45`,
              }}
            >
              <div className="w-4 h-4 rounded-full" style={{ background: mode.neon }}/>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <p
              className="font-heading uppercase"
              style={{ fontSize: "9px", letterSpacing: "0.20em", color: `${mode.neon}99` }}
            >
              {t.configTitle}
            </p>
            <h2
              className="font-heading font-bold text-white leading-none"
              style={{ fontSize: "16px", letterSpacing: "0.06em" }}
            >
              {mode.label}
            </h2>
          </div>

          {/* Close */}
          <motion.button
            onClick={() => { playIconTap(); onClose(); }}
            whileHover={{ scale: 1.10 }}
            whileTap={{ scale: 0.90 }}
            className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center"
            style={{
              background: "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.14)",
            }}
          >
            <X className="w-4 h-4 text-white/60"/>
          </motion.button>
        </div>

        {/* Divider */}
        <div
          className="mx-5 h-px flex-shrink-0"
          style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.10), transparent)" }}
        />

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-5 pb-6">

          {showColorPicker ? (
            <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col">
              <div className="relative overflow-hidden rounded-3xl px-5 pt-5 pb-4 mb-5" style={{ background: `linear-gradient(145deg, ${mode.neon}18 0%, rgba(7,10,34,0.72) 58%, rgba(4,7,22,0.88) 100%)`, border: `1px solid ${mode.neon}42`, boxShadow: `0 12px 32px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.09)` }}>
                <div className="absolute -right-10 -top-12 w-32 h-32 rounded-full" style={{ background: `radial-gradient(circle, ${mode.neon}40, transparent 68%)` }}/>
                <div className="relative flex items-center gap-4">
                  <motion.div className="relative flex items-center justify-center w-[78px] h-[78px] rounded-3xl" animate={{ boxShadow: [`0 0 18px ${themeColors[previewPlayer]}35`, `0 0 34px ${themeColors[previewPlayer]}70`, `0 0 18px ${themeColors[previewPlayer]}35`] }} transition={{ duration: 2.2, repeat: Infinity }} style={{ background: `radial-gradient(circle, ${themeColors[previewPlayer]}30, rgba(255,255,255,0.04) 58%, transparent 72%)`, border: `1px solid ${themeColors[previewPlayer]}60` }}>
                    {/* The chosen colour's own character — a presentation
                        moment: it lands with a settle, waves hello, and
                        keeps a gentle idle while you browse. greetKey makes
                        every pick replay the greeting. In the exclude-only
                        flows the card shows the benched character instead,
                        so it stays in step with the list below. */}
                    <MascotCharacter player={previewPlayer} size={58} isNeon mood={showHumanColor ? "alert" : "sad"} greetKey={showHumanColor ? previewPlayer : undefined} />
                  </motion.div>
                  <div className="min-w-0"><p className="font-heading uppercase" style={{ fontSize: "9px", letterSpacing: "0.18em", color: `${mode.neon}aa` }}>{showHumanColor ? t.colorSection : t.inPlay}</p><h3 className="font-heading font-bold text-white leading-tight" style={{ fontSize: "20px", letterSpacing: "0.04em" }}>{showHumanColor ? t.chooseColor : t.excludeTitle}</h3><p className="font-sans text-white/50 mt-1" style={{ fontSize: "10px", lineHeight: 1.35 }}>{showHumanColor ? t.chooseColorSub : t.excludeSub}</p></div>
                </div>
              </div>

              {showHumanColor && <>
                <SectionLabel label={t.colorSection} neon={mode.neon}/>
                <div className="grid grid-cols-2 gap-2.5 mb-5">
                  {themeColors.map((color, index) => { const active = humanColor === index; const unavailable = resolvedExcludedColor === index; return <motion.button key={color} disabled={unavailable} onClick={() => { playSelection(); setHumanColor(index); if (excludedColor === index) setExcludedColor(undefined); }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} className="relative flex items-center gap-3 rounded-2xl px-3.5 py-3" style={{ opacity: unavailable ? 0.28 : 1, background: active ? `linear-gradient(135deg, ${color}30, ${color}10)` : "rgba(255,255,255,0.04)", border: `1.5px solid ${active ? color : "rgba(255,255,255,0.10)"}`, boxShadow: active ? `0 0 22px ${color}40, inset 0 1px 0 rgba(255,255,255,0.10)` : "inset 0 1px 0 rgba(255,255,255,0.04)" }}>{/* Each option pairs its colour with its character, so players pick "their" character along with their colour. */}<MascotCharacter player={index} size={30} isNeon/><span className="font-heading font-bold" style={{ fontSize: "12px", color: active ? "white" : "rgba(255,255,255,0.58)", letterSpacing: "0.06em" }}>{["ROUGE", "BLEU", "JAUNE", "VERT"][index]}</span>{active && <span className="ml-auto w-2 h-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }}/>}</motion.button>; })}
                </div>
              </>}

              {players < 4 && <>
                <SectionLabel label={t.excludeTitle} neon={mode.neon}/>
                <p className="font-sans text-white/50 text-center -mt-1 mb-3" style={{ fontSize: "10px" }}>{t.excludeSub}</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {themeColors.map((color, index) => { const active = resolvedExcludedColor === index; const unavailable = showHumanColor && humanColor === index; return <motion.button key={`exclude-${color}`} disabled={unavailable} onClick={() => { playSelection(); setExcludedColor(index); }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} className="relative flex items-center gap-3 rounded-2xl px-3.5 py-3" style={{ opacity: unavailable ? 0.25 : 1, background: active ? `linear-gradient(135deg, ${color}28, ${color}0e)` : "rgba(255,255,255,0.035)", border: `1.5px solid ${active ? color : "rgba(255,255,255,0.10)"}`, boxShadow: active ? `0 0 20px ${color}38` : "none" }}>{/* The same illustrated characters as the colour-pick list above, at the same size and per-colour treatment — picking who sits this match out now reads as benching a character rather than switching off a generic pawn. */}<MascotCharacter player={index} size={30} isNeon mood={active ? "sad" : "alert"}/><span className="font-heading font-bold" style={{ fontSize: "12px", color: active ? "white" : "rgba(255,255,255,0.58)", letterSpacing: "0.06em" }}>{["ROUGE", "BLEU", "JAUNE", "VERT"][index]}</span>{active && <span className="ml-auto font-heading font-bold" style={{ fontSize: "9px", color }}>OUT</span>}</motion.button>; })}
                </div>
              </>}

              <motion.button whileHover={{ scale: 1.018, y: -2 }} whileTap={{ scale: 0.978 }} onClick={() => { playStartPress(); onStart({ rule: mode.id === "teamup" ? "teamup" : rule, players: mode.id === "teamup" ? 4 : players, modeId: mode.id, humanColor: showHumanColor ? humanColor : undefined, excludedColor: players < 4 ? resolvedExcludedColor : undefined, captureFx, ...magicConfig }); }} className="relative rounded-2xl overflow-hidden mt-6 w-full" style={{ background: `linear-gradient(135deg, ${mode.neon}38 0%, ${mode.neon}12 100%)`, border: `1.5px solid ${mode.neon}70`, boxShadow: `0 10px 30px rgba(0,0,0,0.52), 0 0 26px ${mode.neon}35`, padding: "16px 24px" }}><span className="font-heading font-bold text-white" style={{ fontSize: "15px", letterSpacing: "0.10em" }}>{t.start}</span></motion.button>
              <button onClick={() => { playNavBack(); setShowColorPicker(false); }} className="font-heading font-bold text-white/55 mt-2 py-2" style={{ fontSize: "12px", letterSpacing: "0.08em" }}>← {t.colorBack}</button>
            </motion.div>          ) : (
          <>
          {/* ── RULES SECTION — always shown ── */}
          <SectionLabel label={t.rules} neon={mode.neon}/>
          {/* Shadow-only equivalents of `drop-shadow(0 0 5px neon55)` and
              `drop-shadow(0 0 12px neon88)` (same σ = radius/2, sRGB): these
              output only the blurred neon halo so the icon body is never
              composited twice. One overlay instance is mounted at a time. */}
          <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}>
            <defs>
              {RULES.map((r) => (
                <g key={r.id}>
                  <filter id={`gco-${r.id}-glow-lo`} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="2.5" result="gco-blur"/>
                    <feFlood floodColor={r.neon} floodOpacity={0x55 / 0xff} result="gco-col"/>
                    <feComposite in="gco-col" in2="gco-blur" operator="in"/>
                  </filter>
                  <filter id={`gco-${r.id}-glow-hi`} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="gco-blur"/>
                    <feFlood floodColor={r.neon} floodOpacity={0x88 / 0xff} result="gco-col"/>
                    <feComposite in="gco-col" in2="gco-blur" operator="in"/>
                  </filter>
                </g>
              ))}
            </defs>
          </svg>
          <div className="flex gap-2.5 mb-6">
            {RULES.map((r) => {
              const active = rule === r.id;
              return (
                <motion.button
                  key={r.id}
                  onClick={() => { playSelection(); setRule(r.id); if (r.id === "teamup") setShowSettings(true); }}
                  whileHover={{ scale: 1.04, y: -3 }}
                  whileTap={{ scale: 0.96 }}
                  className="flex-1 relative rounded-2xl overflow-hidden flex flex-col items-center pt-4 pb-3 px-2 gap-0"
                  style={{
                    background: active
                      ? r.cardBg
                      : "linear-gradient(145deg,#0a0820 0%,#0f1030 100%)",
                    boxShadow: active
                      ? `0 6px 24px rgba(0,0,0,0.55), 0 0 0 1.5px ${r.neon}68`
                      : "0 3px 10px rgba(0,0,0,0.38), 0 0 0 1px rgba(255,255,255,0.07)",
                    transition: "box-shadow 0.22s ease, background 0.22s ease",
                  }}
                >
                  {/* Selection stripe — one persistent layer, opacity-only
                      0.22s crossfade. Retargets from the live value, so fast
                      switching can never stack or restart it. */}
                  <div
                    className="absolute top-0 left-0 right-0 h-[2.5px] pointer-events-none"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${r.neon}, transparent)`,
                      opacity: active ? 1 : 0,
                      transition: FADE,
                      willChange: "opacity",
                    }}
                  />
                  {/* Corner tint — same treatment: fades instead of hard mount/unmount. */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `radial-gradient(circle at top left, ${r.neon}18, transparent 65%)`,
                      opacity: active ? 1 : 0,
                      transition: FADE,
                    }}
                  />
                  {/* Option B (keeps Option D's no-layer-churn guarantee):
                      animating `filter: drop-shadow` re-rasters the icon layer
                      every frame even when WAAPI drives it. Paint the 5px and
                      12px halos once on small `will-change: opacity` layers that
                      exist from mount, over one active icon body, and animate
                      only opacity: same 2.2s easeOut pulse and neon values.
                      The pulse runs permanently from constant keyframes (it is
                      never restarted on reselect — that was the blink); the
                      selection envelope crossfades over 0.22s so the new
                      colour's glow fades in and the old one fades out. */}
                  <div className="w-12 h-12 mb-2.5 relative z-10">
                    {/* Selection envelope: fades the pulsing halos in/out; the
                        pulse itself is oblivious to selection. */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ opacity: active ? 1 : 0, transition: FADE, willChange: "opacity" }}
                    >
                      {/* Shadow-only endpoint layers (see glow <defs> above the grid):
                          CSS drop-shadow blurs SourceAlpha then floods neon. Keeping
                          the icon body out of these layers avoids compositing the
                          SVG's translucent fills/highlights twice. */}
                      <motion.div
                        className="absolute inset-0"
                        style={{ filter: `url(#gco-${r.id}-glow-lo)`, willChange: "opacity" }}
                        initial={{ opacity: 1 }}
                        animate={GLOW_PULSE_LO}
                        transition={GLOW_PULSE_T}
                      >
                        {ruleIcon(r.id, r.neon)}
                      </motion.div>
                      <motion.div
                        className="absolute inset-0"
                        style={{ filter: `url(#gco-${r.id}-glow-hi)`, willChange: "opacity" }}
                        initial={{ opacity: 0 }}
                        animate={GLOW_PULSE_HI}
                        transition={GLOW_PULSE_T}
                      >
                        {ruleIcon(r.id, r.neon)}
                      </motion.div>
                    </div>
                    {/* Exactly one body is visible at rest; the two bodies only
                        overlap during the 0.22s selection crossfade. */}
                    <motion.div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ willChange: "opacity" }}
                      initial={{ opacity: active ? 0 : 1 }}
                      animate={{ opacity: active ? 0 : 1 }}
                      transition={{ duration: 0.22, ease: "easeInOut" }}
                    >
                      {ruleIcon(r.id, "rgba(255,255,255,0.22)")}
                    </motion.div>
                    <motion.div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ willChange: "opacity" }}
                      initial={{ opacity: active ? 1 : 0 }}
                      animate={{ opacity: active ? 1 : 0 }}
                      transition={{ duration: 0.22, ease: "easeInOut" }}
                    >
                      {ruleIcon(r.id, r.neon)}
                    </motion.div>
                  </div>
                  <span
                    className="relative z-10 font-heading font-bold text-center leading-tight"
                    style={{ fontSize: "12px", letterSpacing: "0.06em", color: active ? "white" : "rgba(255,255,255,0.38)", transition: "color 0.20s" }}
                  >
                    {ruleLabel(r.id)}
                  </span>
                  <span
                    className="relative z-10 font-sans text-center leading-tight mt-0.5"
                    style={{ fontSize: "8.5px", color: active ? `${r.neon}cc` : "rgba(255,255,255,0.22)", transition: "color 0.20s" }}
                  >
                    {ruleSub(r.id)}
                  </span>
                  {/* Selection dot — exactly one persistent node per card. It
                      springs between scale 0 ⇄ 1 on the same element,
                      retargeting from the live spring state, so fast switching
                      can never stack dots, grow them, or blink: no layoutId
                      morph copies, no AnimatePresence exit copies. */}
                  <motion.div
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full mt-2 relative z-10 flex-shrink-0"
                    style={{ background: r.neon, boxShadow: `0 0 6px ${r.neon}`, pointerEvents: "none" }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: active ? 1 : 0, opacity: active ? 1 : 0 }}
                    transition={DOT_SPRING}
                  />
                </motion.button>
              );
            })}
          </div>

          {/* ── PLAYERS SECTION ── */}
          <SectionLabel label={t.players} neon={mode.neon}/>

          {mode.id === "teamup" ? (
            /* Locked to 4 — static indicator */
            <div
              className="relative overflow-hidden flex items-center gap-4 px-4 py-3.5 rounded-2xl mb-6"
              style={{
                background: `linear-gradient(145deg, ${mode.neon}12 0%, ${mode.neon}06 100%)`,
                border: `1.5px solid ${mode.neon}40`,
                boxShadow: `0 0 22px ${mode.neon}1a, inset 0 1px 0 rgba(255,255,255,0.06)`,
              }}
            >
              {/* Neon top accent */}
              <div
                className="absolute left-0 right-0 h-[2px] rounded-t-2xl pointer-events-none"
                style={{ top: 0, background: `linear-gradient(90deg, transparent, ${mode.neon}, transparent)` }}
              />

              {/* 4 coloured pawns */}
              <div className="flex gap-1.5 items-end flex-shrink-0">
                {PLAYER_COLORS.map((col, i) => (
                  <PawnSilhouette key={i} color={col} size={11}/>
                ))}
              </div>

              {/* Number + label */}
              <div className="flex-1 min-w-0">
                <p
                  className="font-heading font-bold leading-none"
                  style={{ fontSize: "26px", color: mode.neon, textShadow: `0 0 16px ${mode.neon}80` }}
                >
                  4
                </p>
                <p className="font-sans mt-0.5" style={{ fontSize: "10px", color: `${mode.neon}88` }}>
                  {t.playersFixed}
                </p>
              </div>

              {/* Lock badge */}
              <div
                className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full"
                style={{
                  background: `${mode.neon}18`,
                  border: `1px solid ${mode.neon}40`,
                }}
              >
                <svg viewBox="0 0 12 14" width="9" height="10" fill="none">
                  <rect x="1" y="6" width="10" height="7" rx="2" fill={mode.neon} opacity="0.85"/>
                  <path d="M3 6 V4 a3 3 0 0 1 6 0 V6" stroke={mode.neon} strokeWidth="1.4" fill="none" strokeLinecap="round"/>
                  <circle cx="6" cy="9.5" r="1.2" fill="white" opacity="0.70"/>
                </svg>
                <span
                  className="font-heading font-bold"
                  style={{ fontSize: "9px", letterSpacing: "0.10em", color: mode.neon }}
                >
                  FIXE
                </span>
              </div>
            </div>
          ) : (
            <div className="flex gap-3 justify-center mb-6">
              {[2, 3, 4].map((n) => {
                const active = players === n;
                return (
                  <motion.button
                    key={n}
                    onClick={() => { playSelection(); setPlayers(n); }}
                    whileHover={{ scale: 1.06, y: -3 }}
                    whileTap={{ scale: 0.93 }}
                    className="relative flex flex-col items-center justify-center gap-1.5 rounded-2xl flex-1"
                    style={{
                      height: "82px",
                      background: active ? `${mode.neon}18` : "rgba(255,255,255,0.04)",
                      border: `1.5px solid ${active ? mode.neon : "rgba(255,255,255,0.10)"}`,
                      boxShadow: active ? `0 0 22px ${mode.neon}40, inset 0 1px 0 rgba(255,255,255,0.08)` : "none",
                      transition: "all 0.22s ease",
                    }}
                  >
                    {/* Selection stripe — persistent layer, same 0.22s fade as
                        the rule cards, so fast tapping never blinks it. */}
                    <div
                      className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl pointer-events-none"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${mode.neon}, transparent)`,
                        opacity: active ? 1 : 0,
                        transition: FADE,
                      }}
                    />
                    <div className="flex gap-1 items-end">
                      {PLAYER_COLORS.slice(0, n).map((col, i) => (
                        <PawnSilhouette key={i} color={active ? col : "rgba(255,255,255,0.22)"} size={n === 4 ? 9 : 11}/>
                      ))}
                    </div>
                    <span
                      className="font-heading font-bold leading-none"
                      style={{
                        fontSize: "20px",
                        color: active ? mode.neon : "rgba(255,255,255,0.35)",
                        textShadow: active ? `0 0 14px ${mode.neon}80` : "none",
                        transition: "color 0.22s, text-shadow 0.22s",
                      }}
                    >
                      {n}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {/* ── BOARD THEME — quiet quick switcher (same preference as Settings) ── */}
          <BoardThemeSwitcher boardStyle={boardStyle} onChange={onBoardStyleChange} t={t}/>

          {/* ── START CTA (+ per-mode resume, only when this mode has a paused game) ── */}
          <div className="flex items-stretch gap-2.5">
          <motion.button
            whileHover={{ scale: 1.018, y: -2 }}
            whileTap={{ scale: 0.978 }}
            onClick={() => {
              playStartPress();
              if (needsColorPicker && !showColorPicker) {
                setShowColorPicker(true);
                return;
              }
              onStart({
                rule:    mode.id === "teamup" ? "teamup" : rule,
                players: mode.id === "teamup" ? 4       : players,
                modeId:  mode.id,
                humanColor: mode.id === "computer" ? humanColor : undefined,
                excludedColor: players < 4 ? resolvedExcludedColor : undefined,
                captureFx,
                ...magicConfig,
              });
            }}
            className={`${savedGame ? "flex-1 min-w-0" : "w-full"} relative rounded-2xl overflow-hidden`}
            style={{
              background: `linear-gradient(135deg, ${mode.neon}28 0%, ${mode.neon}12 100%)`,
              border: `1.5px solid ${mode.neon}60`,
              boxShadow: `0 8px 28px rgba(0,0,0,0.50), 0 0 24px ${mode.neon}30`,
              padding: "18px 24px",
            }}
          >
            {/* Shimmer sweep — Option B: `background-position: 200% -> -100%`
                with `background-size: 200% 100%` repainted the scroll body every
                JS frame. Its image shifts `-2w -> +w` and repeats every `2w`, so
                neighbouring tiles also feather the opposite button edge (at rest,
                a `.07 -> 0` wedge sits over the left 40%). This child starts at
                `-4w` with width `5w` and `40% 100%` tiles (= `2w × h`): the same
                `2w` tile lattice, covering `[0, w]` across the whole `0 -> +3w`
                (`0% -> 60%`) compositor move. One 3.7s WAAPI cycle replaces
                `repeatDelay` (which forces JS/rAF): 2.2s easeInOut, 1.5s rest. */}
            <motion.div
              aria-hidden="true"
              className="absolute inset-y-0 pointer-events-none"
              style={{
                left: "-400%",
                width: "500%",
                background:
                  "linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.07) 50%, transparent 70%)",
                backgroundSize: "40% 100%",
                willChange: "transform",
              }}
              initial={{ transform: "translateX(0%)" }}
              animate={{ transform: ["translateX(0%)", "translateX(60%)", "translateX(60%)"] }}
              transition={{
                duration: 3.7,
                times: [0, 2.2 / 3.7, 1],
                repeat: Infinity,
                ease: ["easeInOut", "linear"],
              }}
            />

            {/* Corner glow */}
            <div
              className="absolute top-0 left-0 w-32 h-full pointer-events-none"
              style={{ background: `radial-gradient(circle at left, ${mode.neon}18, transparent 70%)` }}
            />

            <div className="relative z-10 flex items-center justify-center gap-3">
              {/* Play chevron triangle */}
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  background: `${mode.neon}25`,
                  border: `1px solid ${mode.neon}50`,
                }}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                  <polygon points="3,1 15,8 3,15" fill="white" opacity="0.92"/>
                </svg>
              </div>
              <span
                className="font-heading font-bold text-white"
                style={{ fontSize: "16px", letterSpacing: "0.10em" }}
              >
                {t.start}
              </span>
            </div>
          </motion.button>

          {savedGame && (
            <motion.button
              whileHover={{ scale: 1.018, y: -2 }}
              whileTap={{ scale: 0.978 }}
              onClick={() => { playStartPress(); onResume(savedGame); }}
              className="relative rounded-2xl overflow-hidden flex-shrink-0 flex flex-col items-center justify-center gap-1"
              style={{
                background: "rgba(255,255,255,0.06)",
                border: `1.5px solid ${mode.neon}45`,
                boxShadow: "0 8px 28px rgba(0,0,0,0.50)",
                padding: "12px 16px",
              }}
              aria-label={t.resume}
              title={t.resumeHint}
            >
              <RotateCcw className="w-4 h-4" style={{ color: mode.neon }} />
              <span
                className="font-heading font-bold text-white/85 leading-none"
                style={{ fontSize: "11px", letterSpacing: "0.06em" }}
              >
                {t.resume}
              </span>
            </motion.button>
          )}
          </div>

          {savedGame && (
            <p
              className="font-sans text-white/45 text-center mt-2.5"
              style={{ fontSize: "10px" }}
            >
              {t.resumeHint}
            </p>
          )}
          </>
          )}

        </div>

        {/* ── Settings Modal (overlays the sheet) ── */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              className="absolute inset-0 z-50 flex items-center px-5"
              style={{ background: "rgba(4,6,20,0.72)", backdropFilter: "blur(6px)", borderRadius: "28px 28px 0 0" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.20 }}
              onClick={() => { playNavBack(); setShowSettings(false); }}
            >
              <motion.div
                className="w-full rounded-3xl overflow-hidden flex flex-col"
                style={{
                  background: "linear-gradient(145deg,#12082c 0%,#200010 100%)",
                  boxShadow: "0 24px 64px rgba(0,0,0,0.80), 0 0 0 1px rgba(255,255,255,0.09)",
                  maxHeight: "100%",
                }}
                initial={{ opacity: 0, scale: 0.93, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.93, y: 10 }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Top neon stripe */}
                <div className="h-[2.5px] flex-shrink-0" style={{ background: `linear-gradient(90deg, transparent, ${RULES[2].neon}, transparent)` }}/>

                {/* Header */}
                <div className="flex items-center justify-between px-5 pt-4 pb-3 flex-shrink-0">
                  <span className="font-heading font-bold text-white" style={{ fontSize: "14px", letterSpacing: "0.06em" }}>
                    {t.settingsTitle}
                  </span>
                  <motion.button
                    onClick={() => { playIconTap(); setShowSettings(false); }}
                    whileTap={{ scale: 0.90 }}
                    className="w-7 h-7 rounded-full flex items-center justify-center"
                    style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.14)" }}
                  >
                    <X className="w-3.5 h-3.5 text-white/60"/>
                  </motion.button>
                </div>

                {/* Divider */}
                <div className="mx-5 h-px flex-shrink-0" style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.10), transparent)" }}/>

                {/* Toggles — scrolls inside the modal only when the phone is too
                    short for all rows (small screens, Arabic wraps). */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-3 px-4 pt-3 pb-5">

                  {/* Team Attack */}
                  <motion.div
                    className="flex items-center gap-3.5 px-4 py-3.5 rounded-2xl"
                    style={{
                      background: "linear-gradient(145deg,#1c0008 0%,#2a0012 100%)",
                      border: `1px solid ${teamAttack ? `${RULES[2].neon}50` : "rgba(255,255,255,0.08)"}`,
                      boxShadow: teamAttack ? `0 0 20px ${RULES[2].neon}1a` : "none",
                      transition: "border-color 0.22s, box-shadow 0.22s",
                    }}
                    whileTap={{ scale: 0.987 }}
                    onClick={() => setTeamAttack(v => { const next = !v; playToggleClick(next); return next; })}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: `${RULES[2].neon}14`, border: `1px solid ${RULES[2].neon}30` }}
                    >
                      <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                        <path d="M4 10 L10 4 L16 10 L10 16 Z" stroke={RULES[2].neon} strokeWidth="1.5" strokeLinejoin="round" fill={`${RULES[2].neon}25`}/>
                        <circle cx="10" cy="10" r="2.2" fill={RULES[2].neon} opacity="0.80"/>
                        <path d="M7 7 L4 4 M13 7 L16 4 M7 13 L4 16 M13 13 L16 16" stroke={RULES[2].neon} strokeWidth="1.2" strokeLinecap="round" opacity="0.55"/>
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-heading font-bold text-white leading-tight" style={{ fontSize: "13px", letterSpacing: "0.04em" }}>{t.teamAttack}</p>
                      <p className="font-sans text-white/45 leading-snug mt-0.5" style={{ fontSize: "10px" }}>{t.teamAttackSub}</p>
                    </div>
                    <ConfigToggle value={teamAttack} onChange={setTeamAttack} neon={RULES[2].neon}/>
                  </motion.div>

                  {/* Turn Pass */}
                  <motion.div
                    className="flex items-center gap-3.5 px-4 py-3.5 rounded-2xl"
                    style={{
                      background: "linear-gradient(145deg,#1c0008 0%,#2a0012 100%)",
                      border: `1px solid ${turnPass ? `${RULES[2].neon}50` : "rgba(255,255,255,0.08)"}`,
                      boxShadow: turnPass ? `0 0 20px ${RULES[2].neon}1a` : "none",
                      transition: "border-color 0.22s, box-shadow 0.22s",
                    }}
                    whileTap={{ scale: 0.987 }}
                    onClick={() => setTurnPass(v => { const next = !v; playToggleClick(next); return next; })}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: `${RULES[2].neon}14`, border: `1px solid ${RULES[2].neon}30` }}
                    >
                      <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                        <path d="M3 10 Q3 5 8 5 L14 5" stroke={RULES[2].neon} strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.60"/>
                        <path d="M12 3 L15 5 L12 7" stroke={RULES[2].neon} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M17 10 Q17 15 12 15 L6 15" stroke={RULES[2].neon} strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.60"/>
                        <path d="M8 13 L5 15 L8 17" stroke={RULES[2].neon} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-heading font-bold text-white leading-tight" style={{ fontSize: "13px", letterSpacing: "0.04em" }}>{t.turnPass}</p>
                      <p className="font-sans text-white/45 leading-snug mt-0.5" style={{ fontSize: "10px" }}>{t.turnPassSub}</p>
                    </div>
                    <ConfigToggle value={turnPass} onChange={setTurnPass} neon={RULES[2].neon}/>
                  </motion.div>

                  {/* Magic Mode — when enabled, this row heads the single grouped tool card.
                      The wrapper is always the same flex box (same structure, same styles);
                      only its border-colour cross-fades between the standalone-row ring and
                      the grouped-card accent, so nothing mid-motion can change structure. */}
                  <div
                    className="gco-magic-tools-group"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      // The card never compresses when the modal hits its
                      // max-height on short screens: the list scrolls instead,
                      // so the last tool row stays reachable (a flex-shrunk card
                      // would clip it behind overflow: hidden with no way to
                      // scroll to it).
                      flexShrink: 0,
                      overflow: "hidden",
                      borderRadius: "16px",
                      background: "linear-gradient(145deg,#1c0008 0%,#2a0012 100%)",
                      border: `1px solid ${magicMode ? `${RULES[2].neon}45` : "rgba(255,255,255,0.08)"}`,
                      transition: reduceMotion
                        ? "none"
                        : `border-color ${MAGIC_CARD_MOTION.duration}s cubic-bezier(${MAGIC_CARD_MOTION.ease.join(",")})`,
                    }}
                  >
                    <motion.div
                      className={`flex items-center gap-3.5 px-4 py-3.5${magicMode ? " gco-magic-card-header" : ""}`}
                      style={{ background: "transparent", boxShadow: "none" }}
                      whileTap={{ scale: 0.987 }}
                      onClick={() => { const next = !magicMode; playToggleClick(next); toggleMagicMode(next); }}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: `${RULES[2].neon}14`, border: `1px solid ${RULES[2].neon}30` }}
                      >
                        <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                          <path d="M10 2 L12 7 L17 9 L12 11 L10 16 L8 11 L3 9 L8 7 Z" stroke={RULES[2].neon} strokeWidth="1.5" strokeLinejoin="round" fill={`${RULES[2].neon}25`}/>
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-heading font-bold text-white leading-tight" style={{ fontSize: "13px", letterSpacing: "0.04em" }}>{t.magicMode}</p>
                        <p className="font-sans text-white/45 leading-snug mt-0.5" style={{ fontSize: "10px" }}>{t.magicModeSub}</p>
                      </div>
                      <ConfigToggle value={magicMode} onChange={toggleMagicMode} neon={RULES[2].neon}/>
                    </motion.div>

                    {/* The list mounts/unmounts through AnimatePresence so it can
                        glide open (~280ms) instead of popping in one frame. The
                        wrapper keeps clipping it throughout both directions, so no
                        intermediate frame can paint outside the card. */}
                    <AnimatePresence initial={false}>
                      {magicMode && (
                        <motion.div
                          key="gco-magic-tool-list"
                          className="gco-magic-tool-list"
                          initial={{ height: 0 }}
                          animate={{ height: "auto" }}
                          exit={{ height: 0 }}
                          transition={reduceMotion ? { duration: 0 } : MAGIC_CARD_MOTION}
                          style={{ overflow: "hidden" }}
                        >
                          {([
                            { key: "dice",   label: t.magicDice,   icon: <MagicDiceIcon/> },
                            { key: "gate",   label: t.magicGate,   icon: <MagicGateIcon/> },
                            { key: "switch", label: t.magicSwitch, icon: <MagicSwitchIcon/> },
                            { key: "spider", label: t.magicSpider, icon: <MagicSpiderIcon/> },
                          ] as const).map(({ key, label, icon }) => {
                            const on = magicTools[key] !== false;
                            const locked = on
                              ? activeMagicTools <= 1
                              : activeMagicTools >= 3;
                            return (
                              <motion.div
                                key={key}
                                role="group"
                                aria-disabled={locked}
                                className="gco-magic-tool-row"
                                style={{ opacity: locked ? 0.62 : 1 }}
                                whileTap={locked ? undefined : { scale: 0.987 }}
                                onClick={() => {
                                  if (locked) return;
                                  playToggleClick(!on);
                                  toggleMagicTool(key);
                                }}
                              >
                                <div
                                  className="gco-magic-tool-icon flex items-center justify-center flex-shrink-0"
                                  style={{
                                    background: "rgba(0,0,0,0.20)",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    opacity: on ? 1 : 0.5,
                                  }}
                                >
                                  {icon}
                                </div>
                                <div className="min-w-0">
                                  <p
                                    className="font-heading font-bold leading-tight"
                                    style={{
                                      fontSize: "12.5px",
                                      letterSpacing: "0.03em",
                                      color: "white",
                                      opacity: on ? 1 : 0.52,
                                      overflowWrap: "anywhere",
                                    }}
                                  >{label}</p>
                                </div>
                                <ConfigToggle
                                  value={on}
                                  disabled={locked}
                                  onChange={() => toggleMagicTool(key)}
                                  neon={RULES[2].neon}
                                />
                              </motion.div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Capture Effects — its own grouped card, immediately
                      adjacent to the Magic Tools control and functionally
                      independent of it: visible with Magic Mode on or off,
                      outside the tool list and the three-tool limit. The header
                      row is the button (value badge + chevron, the sheet's
                      picker vocabulary); it opens a single-select panel with
                      the same calm height move as the tool list. The choice
                      persists for the whole setup session. */}
                  <div
                    className="gco-capture-card"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flexShrink: 0,
                      overflow: "hidden",
                      borderRadius: "16px",
                      background: "linear-gradient(145deg,#1c0008 0%,#2a0012 100%)",
                      border: `1px solid ${captureFxOpen ? `${RULES[2].neon}45` : "rgba(255,255,255,0.08)"}`,
                      transition: reduceMotion
                        ? "none"
                        : `border-color ${MAGIC_CARD_MOTION.duration}s cubic-bezier(${MAGIC_CARD_MOTION.ease.join(",")})`,
                    }}
                  >
                    <motion.button
                      type="button"
                      aria-expanded={captureFxOpen}
                      aria-controls="gco-capture-list"
                      className="flex items-center gap-3.5 px-4 py-3.5 w-full text-start"
                      style={{
                        background: "transparent",
                        borderBottom: captureFxOpen ? "1px solid rgba(255,40,85,0.24)" : "none",
                        borderRadius: captureFxOpen ? "15px 15px 0 0" : undefined,
                      }}
                      whileTap={{ scale: 0.987 }}
                      onClick={() => { playSelection(); setCaptureFxOpen(v => !v); }}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: `${RULES[2].neon}14`, border: `1px solid ${RULES[2].neon}30` }}
                      >
                        <CaptureFxIcon size={24}/>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-heading font-bold text-white leading-tight" style={{ fontSize: "13px", letterSpacing: "0.04em" }}>{t.captureFx}</p>
                        <p className="font-sans text-white/45 leading-snug mt-0.5" style={{ fontSize: "10px" }}>{t.captureFxSub}</p>
                      </div>
                      <span
                        className="flex-shrink-0 font-heading font-bold rounded-full whitespace-nowrap"
                        style={{
                          fontSize: "11px",
                          letterSpacing: "0.08em",
                          padding: "4px 10px",
                          background: `${RULES[2].neon}20`,
                          color: RULES[2].neon,
                          border: `1px solid ${RULES[2].neon}35`,
                        }}
                      >
                        {captureFx === "shotgun" ? t.captureFxShotgun : t.captureFxOriginal}
                      </span>
                      <span
                        className="flex-shrink-0 flex"
                        style={{ transform: dir === "rtl" ? "scaleX(-1)" : undefined }}
                      >
                        <motion.span
                          className="flex"
                          style={{ willChange: "transform" }}
                          animate={{ rotate: captureFxOpen ? 90 : 0 }}
                          initial={false}
                          transition={reduceMotion ? { duration: 0 } : { duration: 0.2 }}
                        >
                          <ChevronRight className="w-4 h-4 text-white/40"/>
                        </motion.span>
                      </span>
                    </motion.button>

                    {/* The panel mounts/unmounts through AnimatePresence so it
                        glides open on the exact motion constants the Magic
                        Tools list uses; the wrapper clips both directions. */}
                    <AnimatePresence initial={false}>
                      {captureFxOpen && (
                        <motion.div
                          id="gco-capture-list"
                          key="gco-capture-list"
                          role="radiogroup"
                          aria-label={t.captureFx}
                          initial={{ height: 0 }}
                          animate={{ height: "auto" }}
                          exit={{ height: 0 }}
                          transition={reduceMotion ? { duration: 0 } : MAGIC_CARD_MOTION}
                          style={{ overflow: "hidden" }}
                        >
                          {/* The effects are laid out as sibling tiles of the
                              same single-select group; future effects drop in
                              the same way. */}
                          <motion.button
                            type="button"
                            role="radio"
                            aria-checked={captureFx === "original"}
                            onClick={() => { playSelection(); setCaptureFx("original"); setCaptureFxOpen(false); }}
                            whileTap={{ scale: 0.97 }}
                            className="flex items-center gap-3.5 text-start rounded-2xl"
                            style={{
                              margin: "10px 12px 5px",
                              width: "calc(100% - 24px)",
                              padding: "11px 12px",
                              background: captureFx === "original"
                                ? `linear-gradient(135deg, ${RULES[2].neon}2e, ${RULES[2].neon}10)`
                                : "rgba(255,255,255,0.04)",
                              border: `1.5px solid ${captureFx === "original" ? RULES[2].neon : "rgba(255,255,255,0.10)"}`,
                              boxShadow: captureFx === "original"
                                ? `0 0 22px ${RULES[2].neon}38, inset 0 1px 0 rgba(255,255,255,0.10)`
                                : "none",
                            }}
                          >
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                              style={{ background: "rgba(0,0,0,0.20)", border: "1px solid rgba(255,255,255,0.08)" }}
                            >
                              <CaptureFxIcon size={30}/>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-heading font-bold text-white leading-tight" style={{ fontSize: "13px", letterSpacing: "0.04em" }}>{t.captureFxOriginal}</p>
                              <p className="font-sans text-white/45 leading-snug mt-0.5" style={{ fontSize: "10px" }}>{t.captureFxOriginalSub}</p>
                            </div>
                            {captureFx === "original" && (
                              <motion.span
                                aria-hidden="true"
                                className="w-[18px] h-[18px] rounded-full flex items-center justify-center flex-shrink-0"
                                style={{ background: RULES[2].neon, boxShadow: `0 0 8px ${RULES[2].neon}90` }}
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 22 }}
                              >
                                <Check className="text-white" style={{ width: 11, height: 11 }} strokeWidth={3}/>
                              </motion.span>
                            )}
                          </motion.button>
                          <motion.button
                            type="button"
                            role="radio"
                            aria-checked={captureFx === "shotgun"}
                            onClick={() => { playSelection(); setCaptureFx("shotgun"); setCaptureFxOpen(false); }}
                            whileTap={{ scale: 0.97 }}
                            className="flex items-center gap-3.5 text-start rounded-2xl"
                            style={{
                              margin: "5px 12px 12px",
                              width: "calc(100% - 24px)",
                              padding: "11px 12px",
                              background: captureFx === "shotgun"
                                ? `linear-gradient(135deg, ${RULES[2].neon}2e, ${RULES[2].neon}10)`
                                : "rgba(255,255,255,0.04)",
                              border: `1.5px solid ${captureFx === "shotgun" ? RULES[2].neon : "rgba(255,255,255,0.10)"}`,
                              boxShadow: captureFx === "shotgun"
                                ? `0 0 22px ${RULES[2].neon}38, inset 0 1px 0 rgba(255,255,255,0.10)`
                                : "none",
                            }}
                          >
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                              style={{ background: "rgba(0,0,0,0.20)", border: "1px solid rgba(255,255,255,0.08)" }}
                            >
                              <CaptureFxShotgunIcon size={30}/>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-heading font-bold text-white leading-tight" style={{ fontSize: "13px", letterSpacing: "0.04em" }}>{t.captureFxShotgun}</p>
                              <p className="font-sans text-white/45 leading-snug mt-0.5" style={{ fontSize: "10px" }}>{t.captureFxShotgunSub}</p>
                            </div>
                            {captureFx === "shotgun" && (
                              <motion.span
                                aria-hidden="true"
                                className="w-[18px] h-[18px] rounded-full flex items-center justify-center flex-shrink-0"
                                style={{ background: RULES[2].neon, boxShadow: `0 0 8px ${RULES[2].neon}90` }}
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 22 }}
                              >
                                <Check className="text-white" style={{ width: 11, height: 11 }} strokeWidth={3}/>
                              </motion.span>
                            )}
                          </motion.button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </motion.div>
    </>
  );
}
