# Phase 9 — Implementation log (Tier 0 + Tier 1 only)

Branch `arena/e6858c44-ludo-dz-app`, base `64c0bec`. Source of truth for scope:
`perf-diagnostics/results/phase8-catalog.md` (items T0-01…T0-08, T1-01…T1-10).

## Environment / verification setup (before any change)

- `pnpm` was **not** installed in this sandbox; activated via
  `corepack prepare pnpm@10.26.1 --activate` and used as `corepack pnpm …`
  (`corepack pnpm` resolves to 10.26.1, the version pinned in the root `package.json`).
- `corepack pnpm install --frozen-lockfile` → 377 packages, lockfile unchanged
  (`git status` still clean apart from `perf-diagnostics/`).
- **Baseline before any edit:**
  - `corepack pnpm --filter @workspace/ludo-dz run typecheck` → **pass** (tsc, no output).
  - `corepack pnpm --filter @workspace/ludo-dz run build` → **pass**,
    `dist/public/assets/index-*.js` 803.48 kB (gzip 231.51 kB),
    `index-*.css` 105.04 kB (gzip 17.21 kB), built in 3.81 s.
  - **Tests: the repository contains no test files at all.**
    `find . -name "*.test.*" -not -path "*/node_modules/*"` → empty; `tsconfig.json`
    even excludes `**/*.test.ts`. There is no test runner in any `package.json`.
    So "run existing tests" is satisfied vacuously and recorded as such for every commit.
- No GPU/phone/browser is available in this environment. **No performance gain is claimed
  anywhere in this log.** Every entry states only what was *verified structurally*.

## Per-item gate (applied to all items)

1. Re-read the function + every usage of the symbol before editing.
2. Re-state the zero-risk proof in the commit message.
3. Skip (and record here) if the proof is not airtight, if the change adds a cap, drops
   something visible, or alters timing.
4. After the commit: typecheck + build (+ tests, which do not exist).

## Status table (kept up to date after each commit)

| ID | Status | Commit | Note |
|---|---|---|---|
| T0-01 | implemented | 0181e07 | dead `PlayerChip` deleted (93 lines); unreferenced, no hooks |
| T0-02 | implemented | 0181e07 | dead `ClassicScoreStrip` deleted (111 lines, its `layoutId` never registered) |
| T0-03 | implemented | 54d51f6 | retired DZ sparkle component + dead state/props deleted; `onDzSparkleStep` chain kept (live prop); chunk 135.61 -> 134.42 kB |
| T0-04 | implemented | cfe1a91 + e812f9a | `<Toaster/>` unmounted, `ui/toast.tsx` / `ui/toaster.tsx` / `hooks/use-toast.ts` deleted; Radix viewport is `pointerEvents:"none"` when empty (checked in dist source) |
| T0-05 | implemented (scope reduced) | 8118f74 | root `TooltipProvider` unmounted; **`ui/tooltip.tsx` kept** — `ui/sidebar.tsx:21` imports it and `tsconfig` typechecks all of `src/**/*`, so deleting it = TS2307 (reproduced) |
| T0-06 | implemented | c0cc1ab | `GamePiece` renders plain `<svg>`; markup proven byte-identical (react-dom/server comparison of both variants) |
| T0-07 | implemented | fa3d287 | 9 DevTools-only logs removed from `lib/saved-game.ts` + `lib/board-style-pref.ts`; real `console.error` + board's `[dice]` failsafe warnings kept |
| T0-08 | **skipped** | — | **Catalog evidence is wrong.** `SplashScreen.tsx:413` sets `animationName: "ludoSplashGoldShimmer"` on the two gold letters when `!reduced`; the keyframe is live. Deleting it kills the gold title shimmer = a visible change. |
| T1-01 | implemented (last, alone) | b626e57 | `appHidden` + one `visibilitychange`/`pagehide` effect; `stopVoiceLines()` on hide; five turn-driving effects gate + re-arm. jsdom harness: hidden 3 s -> 0 rolls / 0 passes (pre-change build: 1 / 1); after return 1 / 1 per 3 s |
| T1-02 | implemented | c9aece4 | `boardStatic` deps narrowed to `game.pieces/playerSlots/activePlayer/phase`; TS-compiler capture analysis + react-dom/server invariance (3 themes x 9 non-read mutations identical, each read-field mutation differs) + jsdom render count (old 1x/1x -> new 0x/0x on dice-only/message-only `setGame`) |
| T1-03 | implemented (half) | 245691c | 801 KB BGM warm-load moved off module import to `requestIdleCallback`/`setTimeout(1500)`; **196 KB dice sample left eager on purpose** (audible on the first roll; a cold buffer substitutes the cue) |
| T1-04 | implemented (scope reduced) | 6c56fe8 | 480 ms `setPendingStyle(null)` timer cancelled on unmount; **260 ms style commit deliberately not cancelled** — it applies the user's pick and fires before the 280 ms exit completes |
| T1-05 | implemented | 9a546dd | `releaseAudio()` (`removeAttribute('src')` + `load()`, guarded) from `finish()`, `stopActiveLineImmediate`, `clearPendingReply`, `stopVoiceLines`; jsdom harness confirmed src released on `ended` and on stop, idempotent on a bare element |
| T1-06 | **skipped** | — | `CornerDice`'s `animate`/`transition` literals depend on theme + `isActive` + `paused` + player colour; a cache key covering all of those misses exactly where it matters, and identical keyframe strings do not prove an identical Framer animation. Visual-risk, not behaviour-neutral. |
| T1-07 | implemented | 69c95a0 | `GameBoardScreen` lazy + warm `void import()` (Suspense fallback = existing curtain), `GameConfigOverlay` lazy with `fallback={null}`; **boot chunk 701.82 -> 533.86 kB (gzip 197.37 -> 153.48)**; jsdom App smoke test passes |
| T1-08 | **skipped** | — | The catalog's own remedy is a cap on live `hopBursts`, which the brief forbids; clearing stale bursts at move start would cut a burst that is still visibly animating (1.8-3.6 s easings vs a 135 ms hop). |
| T1-09 | **skipped** | — | After T1-05 the element is already fresh per line, so "reuse one element" is a no-op; dropping one of the two `loadedmetadata` listeners changes which watchdog re-arm wins. Timing-sensitive, not zero-risk. |
| T1-10 | **skipped** | — | Interval is already gated on `shouldReduceMotion` and cleared on unmount, and `App` unmounts About on navigate. The catalog's "skip when `document.hidden`" would freeze the rotating card on return = a visible change. |


## Final state

- Tier 0: **7 implemented, 1 skipped** (T0-08 — the catalog misread the keyframe as dead).
- Tier 1: **6 implemented, 4 skipped** (T1-06, T1-08, T1-09, T1-10, each with its reason above).
- Every commit passed typecheck + production build. There are no tests in this repo, so
  "tests passed" is vacuously true everywhere and is recorded as such in each message.
- Tier 2 / Tier 3: **not touched at all**.
- No visual, animation-duration/easing/phase (incl. the TEMP-DEBUG-VERIFY Neon values),
  audio-output or gameplay-rule change; no cap added; nothing visible dropped.
- Measured end state: boot chunk 803.48 -> **533.86 kB** (gzip 231.51 -> **153.53 kB**), with
  `GameBoardScreen` 134.79 kB, `GameConfigOverlay` 29.31 kB and `MascotCharacter` 5.67 kB
  now in their own chunks; CSS 105.04 -> 101.33 kB.
- No runtime/thermal/battery number is claimed anywhere: this sandbox has no browser, no GPU
  and no phone. Every runtime claim above is a structural proof or a jsdom counter.
- Throwaway harnesses were never committed and have been deleted.

## Note on history

The sandbox re-cloned this repository mid-session, which dropped the first pass of nine
commits while leaving their file contents in the working tree. The whole series was then
re-applied as one commit per item (T0-01+T0-02 combined, T0-04 split for the file deletions)
and **every commit was re-verified with typecheck + production build**. The resulting source
tree is byte-identical to the tree those harnesses were run against
(`diff -rq` against the saved copy: no differences).
