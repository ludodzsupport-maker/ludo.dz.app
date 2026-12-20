import { Suspense, lazy, useState, useEffect, useCallback, useRef, useTransition, type ComponentType } from 'react';
import { tryUnlockBgm } from '@/lib/sound-manager';
import { SplashScreen } from '@/components/SplashScreen';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { GameModeScreen } from '@/components/GameModeScreen';
import { SettingsScreen } from '@/components/SettingsScreen';
import { AboutScreen } from '@/components/AboutScreen';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ScreenCurtain, CURTAIN_PAIR_TIMINGS, HOLD_MS, type CurtainPhase } from '@/components/transition/ScreenCurtain';
import { preloadPairImages } from '@/components/transition/preloadPairImages';
import { AnimatePresence, useReducedMotion } from 'framer-motion';
import type { GameConfig } from '@/components/GameConfigOverlay';
import { clearSavedGame, type SavedGameSnapshot } from '@/lib/saved-game';
import { DEFAULT_BOARD_STYLE, readStoredBoardStyle, writeStoredBoardStyle } from '@/lib/board-style-pref';

type Screen = 'splash' | 'welcome' | 'mode-select' | 'settings' | 'about' | 'preparing-match' | 'game';
const CURTAIN_WELCOME_PARTNERS = new Set<Screen>(['mode-select', 'settings', 'about']);
const isCurtainPair = (from: Screen, to: Screen) =>
  (from === 'splash' && to === 'welcome') ||
  (from === 'welcome' && CURTAIN_WELCOME_PARTNERS.has(to)) ||
  (to === 'welcome' && CURTAIN_WELCOME_PARTNERS.has(from)) ||
  // Leaving the match back to the menu (Save-and-Exit, Exit, Victory -> Menu)
  // rides the same lightweight curtain as every other screen-to-screen pair.
  (from === 'game' && to === 'mode-select');

export type BoardStyle = 'neon' | 'classic' | 'dz' | 'normal' | 'flag';

// Splash stays on screen at least this long so its tumble-and-impact
// choreography always finishes before it's dismissed, but never longer than
// MAX_SPLASH_MS even if fonts/assets are unusually slow to settle.
const MIN_SPLASH_MS = 2700;
const MAX_SPLASH_MS = 4200;
const PREPARING_MATCH_MS = 800;

// Pair-only curtain: idle -> covering -> (swap) -> revealing -> idle.
// `curtainPair` is the AnimatePresence custom value: the outgoing screen's
// dynamic exit variant reads it, so the swap is instant under the opaque
// curtain while every non-pair destination keeps its original exit.
type CurtainState =
  | { phase: 'idle' }
  | { phase: CurtainPhase; from: Screen; target: Screen };

const DECODE_SAFETY_MS = 300;
// Global backstop for the whole pair (cover 220 + hold 40 + decode ≤300 +
// reveal 340 ≈ 600-860 ms worst case, plus frame slack). It must sit well
// above the full sequence so it never fires during a normal transition.
const CURTAIN_SAFETY_MS = 1400;

// The board (6544 lines + four board skins + the victory screen) is the single
// biggest module in the app and nothing before the "preparing match" curtain
// can render it. Split it out of the boot chunk and warm it during the splash /
// menu, so the actual switch at 800 ms is already operating on a loaded module.
// Timing is untouched: the curtain still owns the transition, and a cold chunk
// would simply show it a little longer instead of blocking the splash.
const GameBoardScreen = lazy(() =>
  import('@/components/GameBoardScreen').then((m) => ({ default: m.GameBoardScreen }))
);
// This Preview-only Vite flag selects the one-file, in-memory QA fixture.
// The glob is deliberate: deleting that file before launch still builds cleanly.
const MAGIC_SWITCH_TEST_ENABLED = import.meta.env.VITE_MAGIC_SWITCH_TEST === '1';
const MagicSwitchTestFixture = MAGIC_SWITCH_TEST_ENABLED
  ? lazy(async () => {
      const loadFixture = import.meta.glob<{
        MagicSwitchTestFixture: ComponentType;
      }>('./components/magic/MagicSwitchTestFixture.tsx')[
        './components/magic/MagicSwitchTestFixture.tsx'
      ];
      if (!loadFixture) throw new Error('Magic Switch test fixture file is missing.');
      const module = await loadFixture();
      return { default: module.MagicSwitchTestFixture };
    })
  : null;
// The temporary Spider cinematic is available only in an explicit QA build
// AND with a deliberate query string. Normal production builds contain neither
// the fixture route nor its controls; dropping `?qa=spider-web` returns to the
// regular app even in a QA deployment.
const SPIDER_WEB_PREVIEW_ENABLED = import.meta.env.VITE_SPIDER_WEB_PREVIEW === '1';
const SpiderWebPreviewFixture = SPIDER_WEB_PREVIEW_ENABLED
  ? lazy(async () => {
      const loadFixture = import.meta.glob<{
        SpiderWebPreviewFixture: ComponentType;
      }>('./components/magic/SpiderWebPreviewFixture.tsx')[
        './components/magic/SpiderWebPreviewFixture.tsx'
      ];
      if (!loadFixture) throw new Error('Spider web preview fixture file is missing.');
      const module = await loadFixture();
      return { default: module.SpiderWebPreviewFixture };
    })
  : null;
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
  const [screen, setScreen]           = useState<Screen>('splash');
  const [lang, setLang]               = useState<'fr' | 'ar'>('fr');
  const [gameConfig, setGameConfig]   = useState<GameConfig | null>(null);
  // Board style is a persisted preference (lib/board-style-pref): seeded from
  // localStorage at boot, falling back to the app default ('normal') for fresh
  // installs. Every explicit pick — Settings sheet or pre-match switcher —
  // goes through handleSetBoardStyle, the single mutator that updates state
  // and writes the preference back in one step.
  const [boardStyle, setBoardStyle]   = useState<BoardStyle>(() => readStoredBoardStyle() ?? DEFAULT_BOARD_STYLE);
  const [resumingSnapshot, setResumingSnapshot] = useState<SavedGameSnapshot | null>(null);
  const [curtain, setCurtain] = useState<CurtainState>({ phase: 'idle' });
  const [curtainPair, setCurtainPair] = useState(false);
  const [, startScreenTransition]      = useTransition();
  // Only used to skip the pair's opaque HOLD_MS beat under reduced motion.
  const reduceMotion = useReducedMotion() ?? false;
  const splashWelcomePair = curtain.phase !== 'idle' && curtain.from === 'splash' && curtain.target === 'welcome';

  // Synchronous guards: a second tap cannot slip in before React commits the
  // covering phase, and a stale render cannot read an old curtain phase.
  const curtainRef = useRef(curtain);
  curtainRef.current = curtain;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const busyRef = useRef(false);
  const safetyRef = useRef<number | null>(null);
  const splashWelcomeReadinessCancelRef = useRef<(() => void) | null>(null);

  const forceIdle = useCallback(() => {
    splashWelcomeReadinessCancelRef.current?.();
    splashWelcomeReadinessCancelRef.current = null;
    if (safetyRef.current !== null) {
      clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }
    busyRef.current = false;
    setCurtain({ phase: 'idle' });
    // Reset the pair flag too, so any later non-pair exit (board entry,
    // resume flow, Settings -> About) resolves the original exit variant even
    // after an aborted or completed pair transition.
    setCurtainPair(false);
  }, []);

  const navigate = useCallback((nextScreen: Screen) => {
    const from = screenRef.current;
    const isPair = isCurtainPair(from, nextScreen);

    if (isPair) {
      // Cover first; the screen is swapped only when the curtain is opaque.
      if (busyRef.current || curtainRef.current.phase !== 'idle') return;
      busyRef.current = true;
      // Pair flag flips in the same commit as the covering phase (no extra
      // render): already-mounted screens resolve their motion variants with the
      // pair values from the first covered frame, so nothing replays an entrance
      // underneath the curtain.
      setCurtainPair(true);
      curtainRef.current = { phase: 'covering', from, target: nextScreen };
      setCurtain({ phase: 'covering', from, target: nextScreen });
      safetyRef.current = window.setTimeout(forceIdle, CURTAIN_SAFETY_MS);
      return;
    }

    // Non-pair navigation (Settings -> About, board entry, resume flow):
    // no curtain, original AnimatePresence choreography. Any
    // leftover curtain state is cleared inside the same transition callback,
    // so there is still exactly one render.
    startScreenTransition(() => {
      if (safetyRef.current !== null) {
        clearTimeout(safetyRef.current);
        safetyRef.current = null;
      }
      busyRef.current = false;
      setCurtain((prev) => (prev.phase === 'idle' ? prev : { phase: 'idle' }));
      setCurtainPair(false);
      setScreen(nextScreen);
    });
  }, [startScreenTransition]);

  // Cover finished: swap the screen AND the pair flag in ONE startScreenTransition
  // render. The outgoing screen never re-renders; AnimatePresence hands the
  // fresh `custom` value to its dynamic exit variant, so it leaves instantly.
  const handleCurtainCovered = useCallback(() => {
    const current = curtainRef.current;
    if (current.phase !== 'covering') return;
    const { from, target } = current;
    startScreenTransition(() => {
      setCurtainPair(true);
      if (target === 'welcome') setShowSplash(false);
      setScreen(target);
      setCurtain({ phase: 'swapped', from, target });
    });
  }, [startScreenTransition]);

  const handleCurtainRevealed = useCallback(() => {
    if (curtainRef.current.phase !== 'revealing') return;
    forceIdle();
  }, [forceIdle]);

  const handleSplashHomeMounted = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const current = curtainRef.current;
    if (current.phase !== 'swapped' || current.from !== 'splash' || current.target !== 'welcome') return;
    if (splashWelcomeReadinessCancelRef.current) return;

    let cancelled = false;
    let safetyTimer = 0;
    const cancel = () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
    const reveal = () => {
      if (cancelled) return;
      cancelled = true;
      window.clearTimeout(safetyTimer);
      if (splashWelcomeReadinessCancelRef.current === cancel) {
        splashWelcomeReadinessCancelRef.current = null;
      }
      const latest = curtainRef.current;
      if (latest.phase !== 'swapped' || latest.from !== 'splash' || latest.target !== 'welcome') return;
      const next = { ...latest, phase: 'revealing' } as CurtainState;
      curtainRef.current = next;
      setCurtain((prev) => prev.phase === 'swapped' && prev.from === 'splash' && prev.target === 'welcome'
        ? { ...prev, phase: 'revealing' }
        : prev);
    };

    safetyTimer = window.setTimeout(reveal, CURTAIN_PAIR_TIMINGS.splashToWelcome.readinessSafetyMs);
    splashWelcomeReadinessCancelRef.current = cancel;

    const homePainted = new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    const ready = Promise.all([preloadPairImages(), homePainted]).then(() => document.fonts?.ready ?? Promise.resolve());
    void ready.then(reveal, reveal);
  }, []);

  // Warm the welcome-pair raster artwork once, after the first paint. Mode
  // and Settings use inline SVG/DOM artwork and need no additional decoding.
  useEffect(() => {
    const raf = requestAnimationFrame(() => { void preloadPairImages(); });
    return () => cancelAnimationFrame(raf);
  }, []);

  // After the new screen has committed (and one paint frame), its images are
  // decoded (or 300 ms have elapsed) AND HOLD_MS has passed, lift the curtain.
  // The hold is the opaque beat where the swap settles; skipped entirely under
  // reduced motion. No loops: one rAF, two timers, one state change to
  // `revealing`.
  useEffect(() => {
    if (curtain.phase !== 'swapped' || splashWelcomePair) return;
    let cancelled = false;
    let raf = 0;
    let timeout = 0;
    let hold = 0;

    const painted = new Promise<void>((resolve) => {
      raf = requestAnimationFrame(() => resolve());
    });
    const decodedOrTimedOut = Promise.race([
      preloadPairImages(),
      new Promise<void>((resolve) => { timeout = window.setTimeout(resolve, DECODE_SAFETY_MS); }),
    ]);
    const held = new Promise<void>((resolve) => {
      if (reduceMotion) { resolve(); return; }
      hold = window.setTimeout(resolve, HOLD_MS);
    });

    void Promise.all([painted, decodedOrTimedOut, held]).then(() => {
      if (cancelled) return;
      setCurtain((prev) => prev.phase === 'swapped' ? { ...prev, phase: 'revealing' } : prev);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(timeout);
      clearTimeout(hold);
    };
  }, [curtain.phase, screen, reduceMotion, splashWelcomePair]);

  // Hardware/back button while covering or revealing: drop the curtain at
  // once instead of leaving it up over a screen that has been dismissed.
  useEffect(() => {
    if (curtain.phase === 'idle') return;
    const cancel = () => forceIdle();
    window.addEventListener('popstate', cancel);
    document.addEventListener('backbutton', cancel);
    return () => {
      window.removeEventListener('popstate', cancel);
      document.removeEventListener('backbutton', cancel);
    };
  }, [curtain.phase, forceIdle]);

  useEffect(() => () => {
    splashWelcomeReadinessCancelRef.current?.();
    if (safetyRef.current !== null) clearTimeout(safetyRef.current);
  }, []);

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
    navigate('welcome');
    tryUnlockBgm();
  }, [navigate]);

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
          navigate('welcome');
          // Splash auto-dismissed without a tap — still try to unlock BGM.
          // Succeeds only if a gesture happened during splash (captured by
          // the document-level first-gesture listener); silently no-ops
          // otherwise, and the existing listener catches the next tap.
          tryUnlockBgm();
        }
      }, remaining);
    });

    return () => { cancelled = true; };
  }, [navigate]);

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
      <div
        className="w-full max-w-[430px] h-viewport-full h-viewport-capped-sm relative bg-deep-blue shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden text-white sm:rounded-[2rem] sm:border-[8px] sm:border-gray-900 mx-auto"
        style={SCREEN_LAYER_STYLE}
        data-curtain-covering={curtain.phase === 'covering' ? 'true' : undefined}
      >
        <AnimatePresence mode="wait" presenceAffectsLayout={false} custom={curtainPair}>
          {showSplash ? (
            <SplashScreen key="splash" lang={lang} onDismiss={handleSplashDismiss} curtainPair={curtainPair} />
          ) : screen === 'welcome' ? (
            <WelcomeScreen
              key="welcome"
              lang={lang}
              onPlay={() => navigate('mode-select')}
              onSettings={() => navigate('settings')}
              onAbout={() => navigate('about')}
              curtainPair={curtainPair}
              onCurtainMount={splashWelcomePair && curtain.phase === 'swapped' ? handleSplashHomeMounted : undefined}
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
              curtainPair={curtainPair}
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
              curtainPair={curtainPair}
            />
          ) : screen === 'about' ? (
            <AboutScreen
              key="about"
              lang={lang}
              onBack={() => navigate('welcome')}
              curtainPair={curtainPair}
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
              curtainPair={curtainPair}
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
        {curtain.phase !== 'idle' && (
          <ScreenCurtain
            phase={curtain.phase}
            onCovered={handleCurtainCovered}
            onRevealed={handleCurtainRevealed}
            pair={splashWelcomePair ? 'splashToWelcome' : undefined}
          />
        )}
      </div>
    </div>
  );
}

function App() {
  const spiderWebPreviewRequested = SPIDER_WEB_PREVIEW_ENABLED
    && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('qa') === 'spider-web';
  if (spiderWebPreviewRequested && SpiderWebPreviewFixture) {
    return (
      <Suspense fallback={null}>
        <SpiderWebPreviewFixture />
      </Suspense>
    );
  }

  if (MAGIC_SWITCH_TEST_ENABLED && MagicSwitchTestFixture) {
    return (
      <Suspense fallback={null}>
        <MagicSwitchTestFixture />
      </Suspense>
    );
  }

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
