import { Suspense, lazy, useState, useEffect, useCallback, useTransition } from 'react';
import { tryUnlockBgm } from '@/lib/sound-manager';
import { SplashScreen } from '@/components/SplashScreen';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { GameModeScreen } from '@/components/GameModeScreen';
import { SettingsScreen } from '@/components/SettingsScreen';
import { AboutScreen } from '@/components/AboutScreen';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { GameConfig } from '@/components/GameConfigOverlay';
import { clearSavedGame, type SavedGameSnapshot } from '@/lib/saved-game';
import { DEFAULT_BOARD_STYLE, readStoredBoardStyle, writeStoredBoardStyle } from '@/lib/board-style-pref';

type Screen = 'welcome' | 'mode-select' | 'settings' | 'about' | 'preparing-match' | 'game';
export type BoardStyle = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

// Splash stays on screen at least this long so its tumble-and-impact
// choreography always finishes before it's dismissed, but never longer than
// MAX_SPLASH_MS even if fonts/assets are unusually slow to settle.
const MIN_SPLASH_MS = 2700;
const MAX_SPLASH_MS = 4200;
const PREPARING_MATCH_MS = 800;

// The board (6544 lines + four board skins + the victory screen) is the single
// biggest module in the app and nothing before the "preparing match" curtain
// can render it. Split it out of the boot chunk and warm it during the splash /
// menu, so the actual switch at 800 ms is already operating on a loaded module.
// Timing is untouched: the curtain still owns the transition, and a cold chunk
// would simply show it a little longer instead of blocking the splash.
const GameBoardScreen = lazy(() =>
  import('@/components/GameBoardScreen').then((m) => ({ default: m.GameBoardScreen }))
);
// Fire-and-forget warm-up; identical specifier to the import above, so Vite
// resolves it to the same chunk. Never awaited, never retried.
void import('@/components/GameBoardScreen').catch(() => {});

const SCREEN_LAYER_STYLE = {
  transform: 'translateZ(0)',
  backfaceVisibility: 'hidden',
  willChange: 'transform, opacity',
} as const;

function AppContent() {
  const [showSplash, setShowSplash]   = useState(true);
  const [screen, setScreen]           = useState<Screen>('welcome');
  const [isHomeModeTransition, setIsHomeModeTransition] = useState(false);
  const [isTransitionHazeActive, setIsTransitionHazeActive] = useState(false);
  const reduceMotion = useReducedMotion() ?? false;
  const [lang, setLang]               = useState<'fr' | 'ar'>('fr');
  const [gameConfig, setGameConfig]   = useState<GameConfig | null>(null);
  // Board style is a persisted preference (lib/board-style-pref): seeded from
  // localStorage at boot, falling back to the app default ('normal') for fresh
  // installs. Every explicit pick — Settings sheet or pre-match switcher —
  // goes through handleSetBoardStyle, the single mutator that updates state
  // and writes the preference back in one step.
  const [boardStyle, setBoardStyle]   = useState<BoardStyle>(() => readStoredBoardStyle() ?? DEFAULT_BOARD_STYLE);
  const [resumingSnapshot, setResumingSnapshot] = useState<SavedGameSnapshot | null>(null);
  const [, startScreenTransition]      = useTransition();

  const navigate = useCallback((nextScreen: Screen) => {
    const isPairTransition =
      (screen === 'welcome' && nextScreen === 'mode-select') ||
      (screen === 'mode-select' && nextScreen === 'welcome');
    setIsHomeModeTransition(isPairTransition);
    setIsTransitionHazeActive(isPairTransition && !reduceMotion);
    startScreenTransition(() => {
      setScreen(nextScreen);
    });
  }, [screen, reduceMotion, startScreenTransition]);

  // Single mutator for user-driven board-style changes (Settings picker and
  // the pre-match switcher): updates runtime state and persists the choice so
  // it is restored on the next launch, wherever it was changed from.
  const handleSetBoardStyle = useCallback((style: BoardStyle) => {
    setBoardStyle(style);
    writeStoredBoardStyle(style);
  }, []);

  // Tap-to-skip on the splash screen: dismisses splash early and unlocks
  // the AudioContext in the same gesture event, so BGM starts fading in
  // the instant the welcome screen appears.
  const handleSplashDismiss = useCallback(() => {
    setShowSplash(false);
    tryUnlockBgm();
  }, []);

  // Gate the dice splash on real readiness (fonts + hero logo decoded) instead of
  // a blind timer, so the main menu never flashes in with un-swapped
  // fonts or a popping-in logo — while keeping a min/max floor so it neither
  // flickers on a fast load nor hangs on a slow one.
  useEffect(() => {
    let cancelled = false;
    const start = Date.now();

    const logoReady = new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = import.meta.env.BASE_URL + 'ludo-logo.png';
    });
    const fontsReady = typeof document !== 'undefined' && document.fonts
      ? document.fonts.ready
      : Promise.resolve();

    const readiness = Promise.all([logoReady, fontsReady]);
    const maxWait = new Promise<void>((resolve) => setTimeout(resolve, MAX_SPLASH_MS));

    Promise.race([readiness, maxWait]).then(() => {
      if (cancelled) return;
      const remaining = Math.max(0, MIN_SPLASH_MS - (Date.now() - start));
      setTimeout(() => {
        if (!cancelled) {
          setShowSplash(false);
          // Splash auto-dismissed without a tap — still try to unlock BGM.
          // Succeeds only if a gesture happened during splash (captured by
          // the document-level first-gesture listener); silently no-ops
          // otherwise, and the existing listener catches the next tap.
          tryUnlockBgm();
        }
      }, remaining);
    });

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (screen !== 'preparing-match') return;
    const timer = setTimeout(() => navigate('game'), PREPARING_MATCH_MS);
    return () => clearTimeout(timer);
  }, [navigate, screen]);

  const handleStartGame = useCallback((config: GameConfig) => {
    clearSavedGame();
    setResumingSnapshot(null);
    setGameConfig(config);
    navigate('preparing-match');
  }, [navigate]);

  // Resuming is offered per game mode, from that mode's configuration sheet,
  // so the snapshot always arrives already matched to the selected mode.
  // The snapshot's own boardStyle wins for the resumed session (the save was
  // started under that skin); it intentionally bypasses the persisting setter
  // so restoring an old save never overwrites the player's current theme
  // preference. Saves from before themes existed fall back to 'classic', the
  // default those builds were played with.
  const handleResumeSavedGame = useCallback((snapshot: SavedGameSnapshot) => {
    setResumingSnapshot(snapshot);
    setGameConfig(snapshot.config);
    setBoardStyle(snapshot.boardStyle ?? 'classic');
    clearSavedGame();
    navigate('preparing-match');
  }, [navigate]);

  return (
    <div
      className={`min-h-viewport-full w-full flex items-center justify-center bg-black overflow-hidden select-none ${lang === 'ar' ? 'rtl' : 'ltr'}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-[430px] h-viewport-full h-viewport-capped-sm relative bg-deep-blue shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden text-white sm:rounded-[2rem] sm:border-[8px] sm:border-gray-900 mx-auto" style={SCREEN_LAYER_STYLE}>
        {isHomeModeTransition && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 pointer-events-none"
            style={{ background: "linear-gradient(175deg, #1a1040 0%, #0d2a5e 42%, #003a1c 100%)" }}
          />
        )}
        <AnimatePresence mode="wait" presenceAffectsLayout={false} custom={isHomeModeTransition}>
          {showSplash ? (
            <SplashScreen key="splash" lang={lang} onDismiss={handleSplashDismiss} />
          ) : screen === 'welcome' ? (
            <WelcomeScreen
              key="welcome"
              lang={lang}
              onPlay={() => navigate('mode-select')}
              onSettings={() => navigate('settings')}
              onAbout={() => navigate('about')}
            />
          ) : screen === 'mode-select' ? (
            <GameModeScreen
              key="mode-select"
              lang={lang}
              onBack={() => navigate('welcome')}
              onStart={handleStartGame}
              onResume={handleResumeSavedGame}
              boardStyle={boardStyle}
              onBoardStyleChange={handleSetBoardStyle}
            />
          ) : screen === 'settings' ? (
            <SettingsScreen
              key="settings"
              lang={lang}
              setLang={setLang}
              boardStyle={boardStyle}
              setBoardStyle={handleSetBoardStyle}
              onBack={() => navigate('welcome')}
              onAbout={() => navigate('about')}
            />
          ) : screen === 'about' ? (
            <AboutScreen
              key="about"
              lang={lang}
              onBack={() => navigate('welcome')}
            />
          ) : screen === 'preparing-match' ? (
            <LoadingOverlay
              key="preparing-match"
              boardStyle={boardStyle}
              lang={lang}
              variant="curtain"
              label={lang === 'ar' ? 'جارٍ تحضير اللعبة' : 'Préparation de la partie'}
            />
          ) : screen === 'game' && gameConfig ? (
            <Suspense fallback={<LoadingOverlay key="board-loading" boardStyle={boardStyle} lang={lang} variant="curtain" label={lang === 'ar' ? 'جارٍ تحضير اللعبة' : 'Préparation de la partie'} />}>
            <GameBoardScreen
              key="game"
              config={gameConfig}
              lang={lang}
              boardStyle={boardStyle}
              initialSnapshot={resumingSnapshot}
              onBack={() => {
                setResumingSnapshot(null);
                navigate('mode-select');
              }}
            />
            </Suspense>
          ) : null}
        </AnimatePresence>
        {isTransitionHazeActive && (
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 z-20 pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.22, 0] }}
            transition={{ duration: 0.32, times: [0, 0.4375, 1], ease: "easeInOut" }}
            onAnimationComplete={() => setIsTransitionHazeActive(false)}
            style={{
              background: "radial-gradient(ellipse at center, #c5cfff 0%, #8898e8 42%, rgba(136,152,232,0) 100%)",
              willChange: "opacity",
            }}
          />
        )}
      </div>
    </div>
  );
}

function App() {
  return (
    <>
      {/*
        The game is a single-screen state machine. Previously AppContent was
        behind a wouter <Route path="/"> with a catch-all NotFound route. Any
        deployment that served the app at another path (for example
        /index.html in an Android WebView or a Vercel preview/deep link) missed
        that route before SplashScreen mounted, leaving #root empty. Render the
        app shell directly so boot is not gated by the browser pathname.
      */}
      <AppContent />
    </>
  );
}

export default App;
