import { memo, useEffect, useRef, useState, type ChangeEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Globe, Volume2, Vibrate, Info, ChevronRight, ChevronDown, Check, Shuffle } from "lucide-react";
import { GamePiece } from "./GamePiece";
import { LoadingOverlay } from "./LoadingOverlay";

import type { BoardStyle } from '../App';
import { BoardThemeThumbnail } from './BoardThemeThumbnail';
import {
  isSoundEnabled,
  setSoundEnabled,
  isBgmEnabled,
  setBgmEnabled,
  getBgmVolume,
  setBgmVolume,
  getBgmTrack,
  getBgmTrackChoice,
  setBgmTrack,
  BGM_TRACKS,
  type BgmTrackChoice,
  type BgmTrackId,
  playLanguageChange,
  playNavBack,
  playSelection,
  playToggleClick,
} from '../lib/sound-manager';
import { isHapticsEnabled, setHapticsEnabled } from '../lib/haptics-manager';
import {
  getVoiceLineVolume,
  isVoiceLinesEnabled,
  setVoiceLineVolume,
  setVoiceLinesEnabled,
} from '../lib/voice-line-manager';
interface SettingsScreenProps {
  lang: 'fr' | 'ar';
  setLang: (lang: 'fr' | 'ar') => void;
  boardStyle: BoardStyle;
  setBoardStyle: (style: BoardStyle) => void;
  onBack: () => void;
  onAbout?: () => void;
  /** True for the welcome curtain pairs: mount at rest. */
  curtainPair?: boolean;
}

// ─── Translations ──────────────────────────────────────────────────────────────
const T = {
  fr: {
    title:       "Paramètres",
    subtitle:    "Personnalisez votre expérience",
    back:        "Retour",

    sectionDisplay: "Affichage & Langue",
    language:    "Langue",
    langFr:      "Français",
    langAr:      "العربية",
    langSub:     "Choisissez la langue de l'interface",

    sectionAudio: "Audio & Retour",
    sound:       "Effets Sonores",
    soundSub:    "Sons du dé, des pions et des victoires",
    voice:       "Commentaires Vocaux",
    voiceSub:    "Répliques aléatoires pendant les moments forts",
    voiceVolume: "Volume voix",
    music:       "Musique de Fond",
    musicSub:    "Ambiance sonore pendant le jeu",
    musicVolume: "Volume musique",
    musicTrack1: "Classique",
    musicTrack2: "Hoggar",
    musicTrack3: "Chaâbi DZ",
    musicTrack4: "Raï Oran",
    musicTrack5: "Kabylie",
    musicTrack6: "Noces Chaouies",
    musicTrack7: "Fierté DZ",
    musicTrack8: "Rap DZ Toon",
    musicTrack9: "Classique 2",
    musicTrack10: "Diwane Béchar",
    musicTrack11: "Old School DZ",
    musicTrackAuto: "Aléatoire",
    vibration:   "Vibrations",
    vibrationSub:"Retour haptique lors des actions",

    sectionBoard:    "Apparence du plateau",
    boardStyle:      "Style du plateau",
    boardStyleSub:   "Choisissez l'apparence visuelle du plateau",
    neonBoard:       "Neon Board",
    classicBoard:    "Classic Board",
    dzBoard:         "DZ Board",
    normalBoard:     "Normal Board",
    flagBoard:       "Flag Board",

    sectionAbout: "À propos",
    about:       "Ludo DZ",
    aboutSub:    "Version 1.0.0 — Jeu de société algérien",

    on:  "ON",
    off: "OFF",
  },
  ar: {
    title:       "الإعدادات",
    subtitle:    "خصّص تجربتك في اللعب",
    back:        "رجوع",

    sectionDisplay: "العرض واللغة",
    language:    "اللغة",
    langFr:      "Français",
    langAr:      "العربية",
    langSub:     "اختر لغة واجهة اللعبة",

    sectionAudio: "الصوت والتغذية الراجعة",
    sound:       "مؤثرات صوتية",
    soundSub:    "أصوات النرد والقطع والانتصارات",
    voice:       "تعليق صوتي",
    voiceSub:    "عبارات عشوائية في اللحظات الحماسية",
    voiceVolume: "مستوى الصوت",
    music:       "موسيقى الخلفية",
    musicSub:    "الأجواء الصوتية أثناء اللعب",
    musicVolume: "مستوى الموسيقى",
    musicTrack1: "كلاسيكية",
    musicTrack2: "الهقار",
    musicTrack3: "شعبي DZ",
    musicTrack4: "راي وهران",
    musicTrack5: "قبائلي",
    musicTrack6: "عرس شاوي",
    musicTrack7: "فخر DZ",
    musicTrack8: "راب DZ Toon",
    musicTrack9: "كلاسيكية 2",
    musicTrack10: "ديوان بشار",
    musicTrack11: "أولد سكول DZ",
    musicTrackAuto: "تلقائي",
    vibration:   "الاهتزاز",
    vibrationSub:"اهتزاز الجهاز عند كل حركة",

    sectionBoard:    "مظهر اللوحة",
    boardStyle:      "نمط اللوحة",
    boardStyleSub:   "اختر المظهر البصري للوحة",
    neonBoard:       "نيون بورد",
    classicBoard:    "بورد كلاسيكي",
    dzBoard:         "لوحة DZ",
    normalBoard:     "البورد العادي",
    flagBoard:       "بورد العلم",

    sectionAbout: "حول اللعبة",
    about:       "لودو DZ",
    aboutSub:    "الإصدار 1.0.0 — لعبة الجزائر",

    on:  "تشغيل",
    off: "إيقاف",
  },
} as const;

// ─── Board watermark ───────────────────────────────────────────────────────────
const BoardWatermark = memo(function BoardWatermark() {
  return (
    <div className="absolute inset-0 opacity-5 pointer-events-none flex flex-col">
      {Array.from({ length: 15 }).map((_, i) => (
        <div key={i} className="flex flex-1">
          {Array.from({ length: 15 }).map((_, j) => {
            const isCenter = i >= 6 && i <= 8 && j >= 6 && j <= 8;
            const isHome = (i < 6 && j < 6) || (i < 6 && j > 8) || (i > 8 && j < 6) || (i > 8 && j > 8);
            let bg = "border border-white/20";
            if (isCenter) bg = "bg-white/40 border border-white/20";
            else if (isHome) bg = "border-2 border-white/30";
            return <div key={j} className={`flex-1 ${bg}`}/>;
          })}
        </div>
      ))}
    </div>
  );
});

// ─── Toggle Switch ─────────────────────────────────────────────────────────────
function NeonToggle({ value, onChange, neon }: { value: boolean; onChange: (v: boolean) => void; neon: string }) {
  return (
    <motion.button
      onClick={() => onChange(!value)}
      className="relative flex-shrink-0 w-14 h-7 rounded-full overflow-hidden"
      style={{
        background: value ? `${neon}30` : "rgba(255,255,255,0.08)",
        border: `1px solid ${value ? neon : "rgba(255,255,255,0.15)"}`,
        boxShadow: value ? `0 0 12px ${neon}50` : "none",
        transition: "all 0.3s ease",
      }}
      whileTap={{ scale: 0.92 }}
    >
      <motion.div
        className="absolute top-0.5 w-6 h-6 rounded-full"
        animate={{ left: value ? "calc(100% - 26px)" : "2px" }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        style={{
          background: value ? neon : "rgba(255,255,255,0.30)",
          boxShadow: value ? `0 0 8px ${neon}` : "none",
        }}
      />
    </motion.button>
  );
}

function BgmTrackPicker({
  music,
  choice,
  playingTrack,
  translations,
  onSelect,
}: {
  music: boolean;
  /** Saved choice: a specific track, or "auto". */
  choice: BgmTrackChoice;
  /** The track actually playing this session (the launch pick under Auto). */
  playingTrack: BgmTrackId;
  translations: (typeof T)[keyof typeof T];
  onSelect: (choice: BgmTrackChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (collapseTimer.current !== null) clearTimeout(collapseTimer.current);
  }, []);

  // Under Auto the collapsed row names the launch pick (the track actually
  // playing), prefixed by the mode; otherwise it is the chosen track itself.
  const isAuto = choice === "auto";
  const autoName = translations.musicTrackAuto;
  const playing = BGM_TRACKS.find((track) => track.id === playingTrack) ?? BGM_TRACKS[0];
  const selected = choice === "auto"
    ? null
    : BGM_TRACKS.find((track) => track.id === choice) ?? BGM_TRACKS[0];
  const selectedLabel = selected
    ? String(translations[selected.nameKey])
    : `${autoName} · ${String(translations[playing.nameKey])}`;
  const scheduleCollapse = (next: BgmTrackChoice) => {
    onSelect(next);
    if (collapseTimer.current !== null) clearTimeout(collapseTimer.current);
    collapseTimer.current = setTimeout(() => {
      setOpen(false);
      collapseTimer.current = null;
    }, 250);
  };
  const equalizer = (
    <span aria-hidden="true" className="flex items-end gap-[2px] h-3 flex-shrink-0">
      {[0, 0.2, 0.4].map((delay, idx) => (
        <span
          key={idx}
          className="w-[2.5px] h-full rounded-full origin-bottom"
          style={{
            background: "#B44FFF",
            transform: music ? undefined : "scaleY(0.45)",
            animation: music ? `bgmEqBar 0.85s ease-in-out ${delay}s infinite` : "none",
          }}
        />
      ))}
    </span>
  );

  return (
    <div className="mt-3 rounded-xl p-1.5" style={{ background: "rgba(6, 2, 16, 0.65)", border: "1px solid rgba(180,79,255,0.18)" }}>
      <style>{`@keyframes bgmEqBar{0%,100%{transform:scaleY(0.35)}50%{transform:scaleY(1)}}`}</style>
      <button
        type="button"
        aria-expanded={open}
        aria-label={translations.music}
        disabled={!music}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-start transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ background: "rgba(180,79,255,0.22)", color: "#ffffff", border: "1px solid rgba(180,79,255,0.50)", boxShadow: "0 0 12px rgba(180,79,255,0.18)" }}
      >
        {selected ? (
          <span className="w-4 text-center text-[11px] font-heading font-bold flex-shrink-0" style={{ color: "#D58CFF" }}>{selected.id}</span>
        ) : (
          <Shuffle aria-hidden="true" className="h-4 w-4 flex-shrink-0" style={{ color: "#D58CFF" }} />
        )}
        <span className="flex-1 min-w-0 truncate text-[12px] font-heading font-bold">{selectedLabel}</span>
        {equalizer}
        <ChevronDown aria-hidden="true" className="h-4 w-4 flex-shrink-0" style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 250ms ease" }} />
      </button>
      <div
        aria-hidden={!open}
        className="grid"
        style={{ gridTemplateRows: open ? "1fr" : "0fr", transition: "grid-template-rows 250ms ease" }}
      >
        <div className="min-h-0 overflow-hidden">
          <div role="radiogroup" aria-label={translations.music} className="mt-1 flex flex-col gap-1">
            <button
              type="button"
              role="radio"
              aria-checked={isAuto}
              tabIndex={open ? 0 : -1}
              disabled={!music}
              onClick={() => scheduleCollapse("auto")}
              className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-start transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              style={isAuto ? {
                background: "rgba(180,79,255,0.22)", color: "#ffffff", border: "1px solid rgba(180,79,255,0.50)", boxShadow: "0 0 12px rgba(180,79,255,0.18)",
              } : {
                background: "transparent", color: "rgba(255,255,255,0.60)", border: "1px solid transparent",
              }}
            >
              <Shuffle aria-hidden="true" className="h-4 w-4 flex-shrink-0" style={{ color: isAuto ? "#D58CFF" : "rgba(255,255,255,0.45)" }} />
              <span className="flex-1 min-w-0 truncate text-[12px] font-heading font-bold">{autoName}</span>
              {/* Auto has no row-level indicator: the equalizer sits on the
                  track actually playing, further down the list. */}
            </button>
            {BGM_TRACKS.map((track) => {
              const isSelected = selected !== null && selected.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={open ? 0 : -1}
                  disabled={!music}
                  onClick={() => scheduleCollapse(track.id)}
                  className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-start transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  style={isSelected ? {
                    background: "rgba(180,79,255,0.22)", color: "#ffffff", border: "1px solid rgba(180,79,255,0.50)", boxShadow: "0 0 12px rgba(180,79,255,0.18)",
                  } : {
                    background: "transparent", color: "rgba(255,255,255,0.60)", border: "1px solid transparent",
                  }}
                >
                  <span className="w-4 text-center text-[11px] font-heading font-bold flex-shrink-0" style={{ color: isSelected ? "#D58CFF" : "rgba(255,255,255,0.35)" }}>{track.id}</span>
                  <span className="flex-1 min-w-0 truncate text-[12px] font-heading font-bold">{translations[track.nameKey]}</span>
                  {/* Under Auto the indicator sits on the launch pick instead. */}
                  {(isSelected || (isAuto && playingTrack === track.id)) && equalizer}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Section label ─────────────────────────────────────────────────────────────
function SectionLabel({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 px-1 mt-5 mb-2">
      <div className="h-px flex-1" style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.15), transparent)" }}/>
      <span className="text-[10px] font-heading font-bold uppercase text-white/40" style={{ letterSpacing: "0.20em" }}>{label}</span>
      <div className="h-px flex-1" style={{ background: "linear-gradient(270deg, rgba(255,255,255,0.15), transparent)" }}/>
    </div>
  );
}

// ─── Screen variants ───────────────────────────────────────────────────────────
const screenVariants = {
  hidden:  { opacity: 0, x: 60 },
  visible: { opacity: 1, x: 0,  transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] as [number,number,number,number] } },
  exit:    { opacity: 0, x: -60, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as [number,number,number,number] } },
};

const instantScreenExit = {
  opacity: 1, scale: 1, x: 0,
  transition: { duration: 0 },
};
const pairAwareScreenVariants = {
  ...screenVariants,
  exit: (curtainPair: boolean) => (curtainPair ? instantScreenExit : screenVariants.exit),
};

const itemVariants = {
  hidden:  { y: 16, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { type: "spring" as const, stiffness: 280, damping: 22 } },
};

const containerVariants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } },
};

// ─── Main Screen ───────────────────────────────────────────────────────────────
export function SettingsScreen({ lang, setLang, boardStyle, setBoardStyle, onBack, onAbout, curtainPair = false }: SettingsScreenProps) {
  const t   = T[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const [sound,      setSound]      = useState(isSoundEnabled());
  const [voice,      setVoice]      = useState(isVoiceLinesEnabled());
  const [voiceVolume, setVoiceVolume] = useState(getVoiceLineVolume());
  const [music,      setMusic]      = useState(isBgmEnabled());
  const [musicVolume, setMusicVolume] = useState(getBgmVolume());
  // `bgmChoice` is what the picker shows as selected (a track or "auto");
  // `bgmPlayingTrack` is the track actually playing, which under Auto is this
  // launch's pick and never changes here.
  const [bgmChoice,  setBgmChoiceState] = useState<BgmTrackChoice>(() => getBgmTrackChoice());
  const [bgmPlayingTrack, setBgmPlayingTrackState] = useState<BgmTrackId>(() => getBgmTrack());
  const [vibration,  setVibration]  = useState(isHapticsEnabled());
  const [langOpen,   setLangOpen]   = useState(false);
  const [boardOpen,  setBoardOpen]  = useState(false);
  const [pendingStyle, setPendingStyle] = useState<BoardStyle | null>(null);
  // Id of the 480 ms pendingStyle-clear timer (see handlePickBoardStyle).
  const pendingStyleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (pendingStyleTimer.current !== null) {
      clearTimeout(pendingStyleTimer.current);
      pendingStyleTimer.current = null;
    }
  }, []);

  // Toggle click sounds are gated on the *current* Sound Effects setting
  // (checked before it changes), so flipping Sound Effects off is the last
  // thing you hear, and everything stays silent while it's off.
  const handleSoundToggle = (next: boolean) => {
    playToggleClick(next);
    setSoundEnabled(next);
    setSound(next);
  };
  const handleVoiceToggle = (next: boolean) => {
    playToggleClick(next);
    setVoiceLinesEnabled(next);
    setVoice(next);
  };
  const handleVoiceVolumeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = Number(event.currentTarget.value);
    const next = Number.isFinite(raw) ? Math.min(1, Math.max(0, raw / 100)) : voiceVolume;
    setVoiceLineVolume(next);
    setVoiceVolume(next);
  };
  // Background Music is fully independent from Sound Effects: its own
  // storage key and playback lifecycle inside the audio manager. Flipping
  // this toggle is itself a user gesture, so it's exactly where BGM playback
  // is allowed to actually start under browser autoplay policy.
  const handleMusicToggle = (next: boolean) => {
    playToggleClick(next);
    setBgmEnabled(next);
    setMusic(next);
  };
  const handleMusicVolumeChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = Number(event.currentTarget.value);
    const next = Number.isFinite(raw) ? Math.min(1, Math.max(0, raw / 100)) : musicVolume;
    setBgmVolume(next);
    setMusicVolume(next);
  };
  const handleBgmTrackChange = (choice: BgmTrackChoice) => {
    if (!music || choice === bgmChoice) return;
    playSelection();
    setBgmChoiceState(choice);
    setBgmTrack(choice);
    // The effective track is unchanged when switching to Auto (the launch pick
    // keeps playing), so read it back rather than assuming either branch.
    setBgmPlayingTrackState(getBgmTrack());
  };
  // Vibrations is fully independent from Sound Effects / Music: its own
  // storage key and gate inside the haptics manager, same pattern as BGM.
  const handleVibrationToggle = (next: boolean) => {
    playToggleClick(next);
    setHapticsEnabled(next);
    setVibration(next);
  };

  // Brief themed "reskin" flourish over the board-style card: the picker
  // closes immediately, but the actual style swap is held behind the
  // flourish so the badge/thumbnails never visibly snap under the user's eye.
  const handlePickBoardStyle = (style: BoardStyle) => {
    setBoardOpen(false);
    if (style === boardStyle) return;
    setPendingStyle(style);
    // The 260 ms swap is deliberately NOT cancelled on unmount: it is the user's
    // own pick, and dropping it would silently lose the choice if they leave
    // Settings within that window (it lands before the 280 ms exit finishes).
    setTimeout(() => setBoardStyle(style), 260);
    // The 480 ms timer only clears local `pendingStyle` (the flourish skeleton),
    // which is meaningless once this screen is gone — so its id is kept and the
    // pending update is cancelled on unmount instead of firing into a dead tree.
    if (pendingStyleTimer.current !== null) clearTimeout(pendingStyleTimer.current);
    pendingStyleTimer.current = setTimeout(() => {
      pendingStyleTimer.current = null;
      setPendingStyle(null);
    }, 480);
  };

  const voiceVolumePercent = Math.round(voiceVolume * 100);
  const musicVolumePercent = Math.round(musicVolume * 100);

  return (
    <motion.div
      className="absolute inset-0 z-10 flex flex-col overflow-hidden"
      style={{ background: "linear-gradient(175deg, #1a1040 0%, #0d2a5e 42%, #003a1c 100%)" }}
      variants={pairAwareScreenVariants}
      initial={curtainPair ? "visible" : "hidden"}
      animate="visible"
      exit="exit"
      dir={dir}
    >
      <BoardWatermark />

      {/* ── Floating background pawns (same layer as Welcome / Game Mode) ── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Top-right — blue pawn, drifts down-left */}
        <motion.div
          className="absolute -top-10 -right-10 opacity-[0.14] w-28 h-28 blur-[3px]"
          animate={{ y: [0, 38, 0], x: [0, -18, 0], rotate: [0, 35, 0] }}
          transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}
        >
          <GamePiece color="#1E90FF" />
        </motion.div>

        {/* Top-left — red pawn, drifts down-right */}
        <motion.div
          className="absolute -top-6 -left-12 opacity-[0.12] w-32 h-32 blur-[4px]"
          animate={{ y: [0, 45, 0], x: [0, 22, 0], rotate: [0, -28, 0] }}
          transition={{ duration: 21, repeat: Infinity, ease: "easeInOut", delay: 4 }}
        >
          <GamePiece color="#DC143C" />
        </motion.div>

        {/* Mid-right — green pawn, floats vertically */}
        <motion.div
          className="absolute top-[42%] -right-14 opacity-[0.13] w-24 h-24 blur-[3px]"
          animate={{ y: [0, -40, 0], x: [0, -12, 0], rotate: [0, 50, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        >
          <GamePiece color="#00A550" />
        </motion.div>

        {/* Bottom-left — gold pawn, rises gently */}
        <motion.div
          className="absolute -bottom-8 -left-8 opacity-[0.15] w-26 h-26 blur-[3px]"
          animate={{ y: [0, -32, 0], x: [0, 18, 0], rotate: [0, -45, 0] }}
          transition={{ duration: 19, repeat: Infinity, ease: "easeInOut", delay: 7 }}
        >
          <GamePiece color="#FFD700" />
        </motion.div>
      </div>

      {/* ── Header ── */}
      <motion.div
        className="relative z-20 flex items-center gap-3 px-4 pt-10 pb-3 flex-shrink-0"
        initial={curtainPair ? { opacity: 1, y: 0 } : { opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={curtainPair ? { duration: 0 } : { duration: 0.32, delay: 0.05 }}
      >
        <motion.button
          onClick={() => { playNavBack(); onBack(); }}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          className="flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0"
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.18)",
            backdropFilter: "blur(8px)",
          }}
          aria-label={t.back}
        >
          <ArrowLeft
            className="w-5 h-5 text-white"
            style={{ transform: lang === 'ar' ? 'scaleX(-1)' : undefined }}
          />
        </motion.button>

        <div className="flex-1 min-w-0">
          <h1
            className="font-heading font-bold text-white leading-none"
            style={{ fontSize: "clamp(20px, 5.5vw, 24px)", letterSpacing: "0.08em" }}
          >
            {t.title}
          </h1>
          <p className="text-white/50 font-sans mt-0.5" style={{ fontSize: "11px" }}>
            {t.subtitle}
          </p>
        </div>

        <div className="flex-shrink-0 w-6 h-6 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center">
          <span className="text-[8px] font-heading font-bold text-white/80" style={{ letterSpacing: "0.05em" }}>DZ</span>
        </div>
      </motion.div>

      {/* Divider */}
      <div className="relative z-20 mx-5 h-px flex-shrink-0"
        style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent)" }}/>

      {/* ── Scrollable content ── */}
      <div className="relative z-20 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
        <motion.div
          className="flex flex-col gap-2"
          variants={containerVariants}
          initial={curtainPair ? "visible" : "hidden"}
          animate="visible"
        >
          {/* ── Language Section ── */}
          <SectionLabel label={t.sectionDisplay} />

          {/* Language picker card */}
          <motion.div
            variants={itemVariants}
            className="rounded-2xl overflow-hidden"
            style={{
              background: "linear-gradient(145deg, #0c0a30 0%, #0a1a40 100%)",
              border: "1px solid rgba(100, 180, 255, 0.25)",
              boxShadow: "0 6px 24px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0.06)",
            }}
          >
            {/* Top accent */}
            <div className="h-[3px]" style={{ background: "linear-gradient(90deg, transparent, #1E90FF, transparent)" }}/>

            {/* Header row */}
            <motion.button
              className="w-full flex items-center gap-4 px-4 py-4 text-start"
              onClick={() => { playSelection(); setLangOpen(o => !o); }}
              whileTap={{ scale: 0.98 }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(30,144,255,0.15)", boxShadow: "0 0 16px rgba(30,144,255,0.30)" }}
              >
                <Globe className="w-5 h-5" style={{ color: "#1E90FF" }} />
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-heading font-bold text-white" style={{ fontSize: "15px", letterSpacing: "0.05em" }}>{t.language}</p>
                <p className="text-white/45 font-sans" style={{ fontSize: "11px" }}>{t.langSub}</p>
              </div>

              {/* Current lang badge */}
              <span
                className="flex-shrink-0 text-[11px] font-heading font-bold px-2.5 py-1 rounded-full"
                style={{ background: "rgba(30,144,255,0.20)", color: "#1E90FF", border: "1px solid rgba(30,144,255,0.35)", letterSpacing: "0.08em" }}
              >
                {lang === 'fr' ? 'FR' : 'AR'}
              </span>

              <motion.div
                animate={{ rotate: langOpen ? 90 : 0 }}
                transition={{ duration: 0.2 }}
                className="flex-shrink-0"
              >
                <ChevronRight className="w-4 h-4 text-white/40" />
              </motion.div>
            </motion.button>

            {/* Expanded picker */}
            <AnimatePresence>
              {langOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  style={{ overflow: "hidden" }}
                >
                  <div className="px-4 pb-4 flex gap-3">
                    {(["fr", "ar"] as const).map((code) => {
                      const active = lang === code;
                      const label  = code === 'fr' ? t.langFr : t.langAr;
                      return (
                        <motion.button
                          key={code}
                          onClick={() => { playLanguageChange(); setLang(code); setLangOpen(false); }}
                          whileHover={{ scale: 1.04 }}
                          whileTap={{ scale: 0.96 }}
                          className="flex-1 flex items-center justify-between px-4 py-3 rounded-xl relative overflow-hidden"
                          style={{
                            background: active ? "rgba(30,144,255,0.20)" : "rgba(255,255,255,0.05)",
                            border: `1px solid ${active ? "rgba(30,144,255,0.55)" : "rgba(255,255,255,0.10)"}`,
                            boxShadow: active ? "0 0 18px rgba(30,144,255,0.25)" : "none",
                          }}
                        >
                          {active && (
                            <motion.div
                              className="absolute inset-0"
                              layoutId="activeLangBg"
                              style={{ background: "rgba(30,144,255,0.08)" }}
                            />
                          )}
                          <span
                            className="font-heading font-bold relative z-10"
                            style={{
                              fontSize: code === 'ar' ? "16px" : "14px",
                              color: active ? "#1E90FF" : "rgba(255,255,255,0.60)",
                              letterSpacing: code === 'fr' ? "0.08em" : undefined,
                            }}
                          >
                            {label}
                          </span>
                          {active && (
                            <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                              style={{ background: "#1E90FF" }}>
                              <Check className="w-3 h-3 text-white" strokeWidth={3} />
                            </div>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* ── Audio Section ── */}
          <SectionLabel label={t.sectionAudio} />

          {/* Sound Effects */}
          <motion.div
            variants={itemVariants}
            className="relative rounded-2xl flex items-center gap-4 px-4 py-4"
            style={{
              background: "linear-gradient(145deg, #0e0420 0%, #160830 100%)",
              border: "1px solid rgba(180,79,255,0.20)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",
            }}
          >
            <div className="h-[3px] absolute top-0 left-4 right-4" style={{ background: "linear-gradient(90deg, transparent, #B44FFF55, transparent)" }}/>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}
            >
              <Volume2 className="w-5 h-5" style={{ color: "#B44FFF" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading font-bold text-white" style={{ fontSize: "14px", letterSpacing: "0.05em" }}>{t.sound}</p>
              <p className="text-white/40 font-sans" style={{ fontSize: "10px" }}>{t.soundSub}</p>
            </div>
            <NeonToggle value={sound} onChange={handleSoundToggle} neon="#B44FFF" />
          </motion.div>

          {/* Voice Commentary */}
          <motion.div
            variants={itemVariants}
            className="rounded-2xl px-4 py-4"
            style={{
              background: "linear-gradient(145deg, #0e0420 0%, #160830 100%)",
              border: "1px solid rgba(180,79,255,0.20)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",
            }}
          >
            <div className="flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}
              >
                <Volume2 className="w-5 h-5" style={{ color: "#B44FFF" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-heading font-bold text-white" style={{ fontSize: "14px", letterSpacing: "0.05em" }}>{t.voice}</p>
                <p className="text-white/40 font-sans" style={{ fontSize: "10px" }}>{t.voiceSub}</p>
              </div>
              <NeonToggle value={voice} onChange={handleVoiceToggle} neon="#B44FFF" />
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="text-[10px] font-heading font-bold text-white/45 uppercase flex-shrink-0" style={{ letterSpacing: "0.08em" }}>{t.voiceVolume}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={voiceVolumePercent}
                onChange={handleVoiceVolumeChange}
                disabled={!voice}
                aria-label={t.voiceVolume}
                className="min-w-0 flex-1 accent-[#B44FFF] disabled:opacity-40"
              />
              <span className="w-10 text-end text-[10px] font-heading font-bold text-white/55 flex-shrink-0">{voiceVolumePercent}%</span>
            </div>
          </motion.div>

          {/* Music */}
          <motion.div
            variants={itemVariants}
            className="rounded-2xl px-4 py-4"
            style={{
              background: "linear-gradient(145deg, #0e0420 0%, #160830 100%)",
              border: "1px solid rgba(180,79,255,0.20)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",
            }}
          >
            <div className="flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}
              >
                {/* Music note SVG */}
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                  <path d="M9 18V5l12-2v13" stroke="#B44FFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="6"  cy="18" r="3" stroke="#B44FFF" strokeWidth="2"/>
                  <circle cx="18" cy="16" r="3" stroke="#B44FFF" strokeWidth="2"/>
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-heading font-bold text-white" style={{ fontSize: "14px", letterSpacing: "0.05em" }}>{t.music}</p>
                <p className="text-white/40 font-sans" style={{ fontSize: "10px" }}>{t.musicSub}</p>
              </div>
              <NeonToggle value={music} onChange={handleMusicToggle} neon="#B44FFF" />
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="text-[10px] font-heading font-bold text-white/45 uppercase flex-shrink-0" style={{ letterSpacing: "0.08em" }}>{t.musicVolume}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={musicVolumePercent}
                onChange={handleMusicVolumeChange}
                disabled={!music}
                aria-label={t.musicVolume}
                className="min-w-0 flex-1 accent-[#B44FFF] disabled:opacity-40"
              />
              <span className="w-10 text-end text-[10px] font-heading font-bold text-white/55 flex-shrink-0">{musicVolumePercent}%</span>
            </div>
            <BgmTrackPicker
              music={music}
              choice={bgmChoice}
              playingTrack={bgmPlayingTrack}
              translations={t}
              onSelect={handleBgmTrackChange}
            />
          </motion.div>

          {/* Vibration */}
          <motion.div
            variants={itemVariants}
            className="rounded-2xl flex items-center gap-4 px-4 py-4"
            style={{
              background: "linear-gradient(145deg, #0e0420 0%, #160830 100%)",
              border: "1px solid rgba(180,79,255,0.20)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "rgba(180,79,255,0.15)", boxShadow: "0 0 14px rgba(180,79,255,0.25)" }}
            >
              <Vibrate className="w-5 h-5" style={{ color: "#B44FFF" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading font-bold text-white" style={{ fontSize: "14px", letterSpacing: "0.05em" }}>{t.vibration}</p>
              <p className="text-white/40 font-sans" style={{ fontSize: "10px" }}>{t.vibrationSub}</p>
            </div>
            <NeonToggle value={vibration} onChange={handleVibrationToggle} neon="#B44FFF" />
          </motion.div>

          {/* ── Board Style Section ── */}
          <SectionLabel label={t.sectionBoard} />

          <motion.div
            variants={itemVariants}
            className="rounded-2xl overflow-hidden relative"
            style={{
              background: "linear-gradient(145deg, #001a1a 0%, #002a28 100%)",
              border: "1px solid rgba(0,255,238,0.22)",
              boxShadow: "0 6px 24px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0.06)",
            }}
          >
            {/* Top accent */}
            <div className="h-[3px]" style={{ background: "linear-gradient(90deg, transparent, #00FFEE, transparent)" }}/>

            {/* Header row */}
            <motion.button
              className="w-full flex items-center gap-4 px-4 py-4 text-start"
              onClick={() => { playSelection(); setBoardOpen(o => !o); }}
              whileTap={{ scale: 0.98 }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(0,255,238,0.12)", boxShadow: "0 0 16px rgba(0,255,238,0.25)" }}
              >
                {/* Mini Ludo board icon */}
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect x="0.5" y="0.5" width="23" height="23" rx="3" fill="#050d1a" stroke="#00FFEE" strokeWidth="0.7" opacity="0.9"/>
                  <rect x="1.5" y="1.5"  width="8.5" height="8.5" rx="1.5" fill="#DC143C" opacity="0.85"/>
                  <rect x="14"  y="1.5"  width="8.5" height="8.5" rx="1.5" fill="#1E90FF" opacity="0.85"/>
                  <rect x="1.5" y="14"   width="8.5" height="8.5" rx="1.5" fill="#00A550" opacity="0.85"/>
                  <rect x="14"  y="14"   width="8.5" height="8.5" rx="1.5" fill="#FFD700" opacity="0.85"/>
                  <rect x="10.5" y="1.5" width="3"   height="21"  fill="#071422"/>
                  <rect x="1.5" y="10.5" width="21"  height="3"   fill="#071422"/>
                  <line x1="10.5" y1="0" x2="10.5" y2="24" stroke="#00FFEE" strokeWidth="0.4" opacity="0.30"/>
                  <line x1="13.5" y1="0" x2="13.5" y2="24" stroke="#00FFEE" strokeWidth="0.4" opacity="0.30"/>
                  <line x1="0" y1="10.5" x2="24" y2="10.5" stroke="#00FFEE" strokeWidth="0.4" opacity="0.30"/>
                  <line x1="0" y1="13.5" x2="24" y2="13.5" stroke="#00FFEE" strokeWidth="0.4" opacity="0.30"/>
                  <polygon points="12,10.5 13.5,12 12,13.5 10.5,12" fill="#00FFEE" opacity="0.75"/>
                </svg>
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-heading font-bold text-white" style={{ fontSize: "15px", letterSpacing: "0.05em" }}>{t.boardStyle}</p>
                <p className="text-white/45 font-sans" style={{ fontSize: "11px" }}>{t.boardStyleSub}</p>
              </div>

              {/* Current style badge */}
              <span
                className="flex-shrink-0 text-[11px] font-heading font-bold px-2.5 py-1 rounded-full"
                style={boardStyle === 'neon'
                  ? { background: "rgba(0,255,238,0.15)", color: "#00FFEE", border: "1px solid rgba(0,255,238,0.32)", letterSpacing: "0.08em" }
                  : boardStyle === 'classic'
                  ? { background: "rgba(180,130,40,0.18)", color: "#C8960A", border: "1px solid rgba(180,130,40,0.40)", letterSpacing: "0.08em" }
                  : boardStyle === 'dz'
                  ? { background: "rgba(0,98,51,0.20)", color: "#C9A227", border: "1px solid rgba(0,98,51,0.45)", letterSpacing: "0.08em" }
                  : boardStyle === 'flag'
                  ? { background: "rgba(0,98,51,0.20)", color: "#4CAF7A", border: "1px solid rgba(210,16,52,0.35)", letterSpacing: "0.08em" }
                  : { background: "rgba(68,114,196,0.20)", color: "#4472C4", border: "1px solid rgba(68,114,196,0.45)", letterSpacing: "0.08em" }
                }
              >
                {boardStyle === 'neon' ? t.neonBoard : boardStyle === 'classic' ? t.classicBoard : boardStyle === 'dz' ? t.dzBoard : boardStyle === 'flag' ? t.flagBoard : t.normalBoard}
              </span>

              <motion.div
                animate={{ rotate: boardOpen ? 90 : 0 }}
                transition={{ duration: 0.2 }}
                className="flex-shrink-0"
              >
                <ChevronRight className="w-4 h-4 text-white/40" />
              </motion.div>
            </motion.button>

            {/* Expanded picker */}
            <AnimatePresence>
              {boardOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  style={{ overflow: "hidden" }}
                >
                  <div className="px-4 pb-4">
                    <motion.button
                      onClick={() => { playSelection(); handlePickBoardStyle("neon"); }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl relative overflow-hidden"
                      style={{
                        background: "rgba(0,255,238,0.14)",
                        border: "1px solid rgba(0,255,238,0.45)",
                        boxShadow: "0 0 18px rgba(0,255,238,0.18)",
                      }}
                    >
                      <motion.div
                        className="absolute inset-0"
                        layoutId="activeBoardBg"
                        style={{ background: "rgba(0,255,238,0.06)" }}
                      />
                      {/* Mini board thumbnail */}
                      <div className="relative z-10 flex-shrink-0 rounded-lg overflow-hidden"
                        style={{ boxShadow: "0 0 10px rgba(0,255,238,0.30)", border: "1px solid rgba(0,255,238,0.30)" }}>
                        <BoardThemeThumbnail boardStyle="neon" size={42}/>
                      </div>
                      <span
                        className="font-heading font-bold relative z-10 flex-1 px-3"
                        style={{ fontSize: "14px", color: "#00FFEE", letterSpacing: "0.08em" }}
                      >
                        {t.neonBoard}
                      </span>
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                        style={{ background: "#00FFEE" }}
                      >
                        {boardStyle === 'neon' ? <Check className="w-3 h-3 text-black" strokeWidth={3} /> : null}
                      </div>
                    </motion.button>

                    {/* ── Classic Board option ── */}
                    <motion.button
                      onClick={() => { playSelection(); handlePickBoardStyle("classic"); }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl relative overflow-hidden mt-2"
                      style={boardStyle === 'classic' ? {
                        background: "rgba(180,130,40,0.14)",
                        border: "1px solid rgba(180,130,40,0.50)",
                        boxShadow: "0 0 18px rgba(180,130,40,0.16)",
                      } : {
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.10)",
                      }}
                    >
                      {boardStyle === 'classic' && (
                        <motion.div
                          className="absolute inset-0"
                          layoutId="activeBoardBg"
                          style={{ background: "rgba(180,130,40,0.06)" }}
                        />
                      )}
                      {/* Mini Classic board thumbnail */}
                      <div className="relative z-10 flex-shrink-0 rounded-lg overflow-hidden"
                        style={boardStyle === 'classic'
                          ? { boxShadow: "0 0 10px rgba(180,130,40,0.35)", border: "1px solid rgba(180,130,40,0.35)" }
                          : { border: "1px solid rgba(255,255,255,0.14)" }}>
                        <BoardThemeThumbnail boardStyle="classic" size={42}/>
                      </div>
                      <span
                        className="font-heading font-bold relative z-10 flex-1 px-3"
                        style={{ fontSize: "14px", color: boardStyle === 'classic' ? "#C8960A" : "rgba(255,255,255,0.55)", letterSpacing: "0.08em" }}
                      >
                        {t.classicBoard}
                      </span>
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                        style={{ background: boardStyle === 'classic' ? "#C8960A" : "rgba(255,255,255,0.12)" }}
                      >
                        {boardStyle === 'classic' ? <Check className="w-3 h-3 text-black" strokeWidth={3} /> : null}
                      </div>
                    </motion.button>

                    {/* ── DZ Board option ── */}
                    <motion.button
                      onClick={() => { playSelection(); handlePickBoardStyle("dz"); }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl relative overflow-hidden mt-2"
                      style={boardStyle === 'dz' ? {
                        background: "rgba(0,98,51,0.18)",
                        border: "1px solid rgba(201,162,39,0.50)",
                        boxShadow: "0 0 18px rgba(0,98,51,0.20)",
                      } : {
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.10)",
                      }}
                    >
                      {boardStyle === 'dz' && (
                        <motion.div
                          className="absolute inset-0"
                          layoutId="activeBoardBg"
                          style={{ background: "rgba(0,98,51,0.08)" }}
                        />
                      )}
                      {/* Mini DZ board thumbnail */}
                      <div className="relative z-10 flex-shrink-0 rounded-lg overflow-hidden"
                        style={boardStyle === 'dz'
                          ? { boxShadow: "0 0 10px rgba(201,162,39,0.35)", border: "1px solid rgba(201,162,39,0.40)" }
                          : { border: "1px solid rgba(255,255,255,0.14)" }}>
                        <BoardThemeThumbnail boardStyle="dz" size={42}/>
                      </div>
                      <span
                        className="font-heading font-bold relative z-10 flex-1 px-3"
                        style={{ fontSize: "14px", color: boardStyle === 'dz' ? "#C9A227" : "rgba(255,255,255,0.55)", letterSpacing: "0.08em" }}
                      >
                        {t.dzBoard}
                      </span>
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                        style={{ background: boardStyle === 'dz' ? "#C9A227" : "rgba(255,255,255,0.12)" }}
                      >
                        {boardStyle === 'dz' ? <Check className="w-3 h-3 text-black" strokeWidth={3} /> : null}
                      </div>
                    </motion.button>

                    {/* ── Normal Board option ── */}
                    <motion.button
                      onClick={() => { playSelection(); handlePickBoardStyle("normal"); }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl relative overflow-hidden mt-2"
                      style={boardStyle === 'normal' ? {
                        background: "rgba(68,114,196,0.16)",
                        border: "1px solid rgba(68,114,196,0.55)",
                        boxShadow: "0 0 18px rgba(68,114,196,0.18)",
                      } : {
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.10)",
                      }}
                    >
                      {boardStyle === 'normal' && (
                        <motion.div
                          className="absolute inset-0"
                          layoutId="activeBoardBg"
                          style={{ background: "rgba(68,114,196,0.07)" }}
                        />
                      )}
                      {/* Mini Normal board thumbnail — flat, saturated, standard Ludo */}
                      <div className="relative z-10 flex-shrink-0 rounded-lg overflow-hidden"
                        style={boardStyle === 'normal'
                          ? { boxShadow: "0 0 10px rgba(68,114,196,0.35)", border: "1px solid rgba(68,114,196,0.40)" }
                          : { border: "1px solid rgba(255,255,255,0.14)" }}>
                        <BoardThemeThumbnail boardStyle="normal" size={42}/>
                      </div>
                      <span
                        className="font-heading font-bold relative z-10 flex-1 px-3"
                        style={{ fontSize: "14px", color: boardStyle === 'normal' ? "#4472C4" : "rgba(255,255,255,0.55)", letterSpacing: "0.08em" }}
                      >
                        {t.normalBoard}
                      </span>
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                        style={{ background: boardStyle === 'normal' ? "#4472C4" : "rgba(255,255,255,0.12)" }}
                      >
                        {boardStyle === 'normal' ? <Check className="w-3 h-3 text-white" strokeWidth={3} /> : null}
                      </div>
                    </motion.button>

                    {/* ── Flag Board option ── */}
                    <motion.button
                      onClick={() => { playSelection(); handlePickBoardStyle("flag"); }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl relative overflow-hidden mt-2"
                      style={boardStyle === 'flag' ? {
                        background: "rgba(0,98,51,0.18)",
                        border: "1px solid rgba(76,175,122,0.55)",
                        boxShadow: "0 0 18px rgba(0,98,51,0.20)",
                      } : {
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.10)",
                      }}
                    >
                      {boardStyle === 'flag' && (
                        <motion.div
                          className="absolute inset-0"
                          layoutId="activeBoardBg"
                          style={{ background: "rgba(0,98,51,0.08)" }}
                        />
                      )}
                      {/* Mini Flag board thumbnail */}
                      <div className="relative z-10 flex-shrink-0 rounded-lg overflow-hidden"
                        style={boardStyle === 'flag'
                          ? { boxShadow: "0 0 10px rgba(76,175,122,0.35)", border: "1px solid rgba(76,175,122,0.40)" }
                          : { border: "1px solid rgba(255,255,255,0.14)" }}>
                        <BoardThemeThumbnail boardStyle="flag" size={42}/>
                      </div>
                      <span
                        className="font-heading font-bold relative z-10 flex-1 px-3"
                        style={{ fontSize: "14px", color: boardStyle === 'flag' ? "#6FCF97" : "rgba(255,255,255,0.55)", letterSpacing: "0.08em" }}
                      >
                        {t.flagBoard}
                      </span>
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                        style={{ background: boardStyle === 'flag' ? "#2E9B5A" : "rgba(255,255,255,0.12)" }}
                      >
                        {boardStyle === 'flag' ? <Check className="w-3 h-3 text-white" strokeWidth={3} /> : null}
                      </div>
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {pendingStyle && (
                <LoadingOverlay key="reskin-flourish" boardStyle={pendingStyle} lang={lang} variant="flourish" />
              )}
            </AnimatePresence>
          </motion.div>

          {/* ── About Section ── */}
          <SectionLabel label={t.sectionAbout} />

          <motion.button
            type="button"
            variants={itemVariants}
            whileHover={{ scale: 1.015, y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => { playSelection(); onAbout?.(); }}
            className="w-full rounded-2xl flex items-center gap-4 px-4 py-4 mb-6 text-start"
            style={{
              background: "linear-gradient(145deg, #001408 0%, #002210 100%)",
              border: "1px solid rgba(0,165,80,0.25)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.04)",
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "rgba(0,165,80,0.18)", boxShadow: "0 0 14px rgba(0,165,80,0.28)" }}
            >
              <Info className="w-5 h-5" style={{ color: "#00A550" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading font-bold text-white" style={{ fontSize: "14px", letterSpacing: "0.05em" }}>{t.about}</p>
              <p className="text-white/40 font-sans" style={{ fontSize: "10px" }}>{t.aboutSub}</p>
            </div>
            {/* Algerian flag mini */}
            <svg
              viewBox="0 0 30 20"
              width="34"
              height="23"
              className="flex-shrink-0 rounded"
              style={{ border: "1px solid rgba(255,255,255,0.18)", display: "block" }}
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <mask id="dz-crescent-mask">
                  <circle cx="14" cy="10" r="5.3" fill="white"/>
                  <circle cx="15.9" cy="10" r="4.4" fill="black"/>
                </mask>
                <clipPath id="dz-flag-clip">
                  <rect width="30" height="20" rx="2"/>
                </clipPath>
              </defs>
              <g clipPath="url(#dz-flag-clip)">
                {/* Green left half */}
                <rect width="15" height="20" fill="#006233"/>
                {/* White right half */}
                <rect x="15" width="15" height="20" fill="#ffffff"/>
                {/* Red crescent */}
                <circle cx="14" cy="10" r="5.3" fill="#D21034" mask="url(#dz-crescent-mask)"/>
                {/* Red 5-pointed star */}
                <polygon
                  points="17.5,8.2 17.92,9.42 19.21,9.44 18.19,10.22 18.56,11.46 17.5,10.72 16.44,11.46 16.82,10.22 15.79,9.44 17.08,9.42"
                  fill="#D21034"
                />
              </g>
            </svg>
          </motion.button>

        </motion.div>
      </div>
    </motion.div>
  );
}
