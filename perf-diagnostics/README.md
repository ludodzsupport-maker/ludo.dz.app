# Experimental performance diagnostics

All files here are diagnostic-only. No game files were changed. These experiments use an isolated copy of the app and a Vite production build, not the checked-in Cordova APK or the exact pnpm build. See the package lock here and compare to the repository pnpm lock before treating a result as representative. Headless `@sparticuz/chromium` generally uses software rendering; numbers are not Galaxy S22 Ultra timings.

## Setup

From the repository root:

```sh
mkdir -p perf-diagnostics/app perf-diagnostics/tmp perf-diagnostics/libs perf-diagnostics/results
cp -a artifacts/ludo-dz/src artifacts/ludo-dz/public artifacts/ludo-dz/index.html perf-diagnostics/app/
npm ci --ignore-scripts --no-audit --no-fund --prefix perf-diagnostics
node -e "const f=require('fs'),z=require('zlib');f.writeFileSync('perf-diagnostics/tmp/al.tar',z.brotliDecompressSync(f.readFileSync('perf-diagnostics/node_modules/@sparticuz/chromium/bin/al2023.tar.br')))"
tar xf perf-diagnostics/tmp/al.tar -C perf-diagnostics/libs --strip-components=1
cd perf-diagnostics
./node_modules/.bin/vite build --config vite.config.mjs
```

Serve `build` on `http://127.0.0.1:4173/` (with the appropriate MIME types for JS, CSS, and audio), then from this directory run `node soak.mjs normal 4` (replace `normal` with `dz`, `classic`, or `neon`; the final number is the active-play duration in minutes). The harness starts with 60 seconds idle, controls the human red seat via DOM click events, and lets the other three seats use the existing AI. It records piece-position transitions, not turns; these are not equivalent. It gathers a separate five-second CPU profile. It records post-GC metrics in `postGc` only on runs made after that field was added; otherwise the metric is at the end of the sampling interval, not post-GC.

The harness uses React's internal Fiber data to observe board state, which is unsupported and version-specific. The initial filters-off experiment changes visuals temporarily for diagnosis and restores them. It is not a proposed fix. 3-second movement samples are not directly comparable to 60-second idle samples. Results are subject to browser scheduling, machine load and measurement overhead; no thermal, process-wide GPU or Android data is obtained. A timed run does not necessarily finish a match. There is no React Profiler, pause/resume test or equal-state elapsed-time test yet.

`repeat-context.txt`, `timing-context.txt`, `audio-lifecycle-context.txt`, and `react-inventory.txt` are search inventories, not a proof of exhaustive source review. `.cpuprofile` files can be opened in Chrome DevTools. The local source copy, dependencies, browser and build are gitignored to avoid storing large generated artifacts; recreate them using the steps above.

`node threat-probe.mjs dz` reloads the captured DZ late-game board from a diagnostic localStorage snapshot and measures the same idle state before and after selectively detaching the threat-target SVG group, then the attacker groups, and reinserting them. Passing `normal`, `classic`, or `neon` displays that same captured board state under that theme. This deliberately alters the DOM temporarily for isolation; it does not modify application files. The browser may continue work on detached nodes, and reinsertion is a diagnostic control, not normal gameplay. Compare layout counts as well as FPS and task duration, and repeat on real devices before inferring overall performance impact.
