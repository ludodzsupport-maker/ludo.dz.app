---
name: Ludo DZ setup-sheet selection effects
description: Why fast switching made the rule-card selection dot grow and the cards blink, and the persistent-layer pattern that replaced the layoutId/AnimatePresence construction.
---

# Setup-sheet selection effects (GameConfigOverlay)

**Rule:** selection visuals on the config-sheet cards (rule cards + player-count
cards) must be *persistent layers that fade/spring between two states*, never
conditional mounts with `AnimatePresence` + `layoutId`.

**Why (the bug):** three mechanisms piled up under fast tapping:
1. `layoutId="ruleIndicator"` + `AnimatePresence` exit copies + enter spring all
   drove the same dot: every fast switch left 2–4 live nodes claiming one
   shared-layout id, and framer's projection scale corrections made the visible
   dot grow (measured 3.7× during a 35-tap burst) — plus the underdamped spring
   (ζ=0.5) carries velocity between retargets and rings up on its own.
2. The glow pulse used inline keyframe literals (`animate={active ? {[1,0,1]} : …}`)
   — framer restarts an animation whenever its `animate` value changes, so every
   reselect snapped the 2.2s pulse back to its first keyframe: the blink.
3. The corner tint (`{active && <div/>}`) and stripes hard-mounted: instant on/off.

**How to apply:**
- One dot node per card, always mounted; `animate={{ scale: active ? 1 : 0 }}`
  with a spring retargeted on the same node. Spring damped to ζ≈0.8
  (stiffness 400, damping 32): ζ≥0.707 is provably free of retarget resonance,
  so no tap pattern can grow the dot (measured max 1.014× after the fix).
- Glow pulse keyframes are module constants (stable `animate` reference → the
  infinite loop never restarts); selection fades an envelope div around the
  pulsing layers (CSS `transition: opacity 0.22s`), so the pulse keeps phase.
- Tint/stripe: persistent divs fading via CSS opacity transition.
- Verified in-sandbox with a MutationObserver inside the cards: `childList`
  mutations during the burst = 0 (old code: 82). This oracle is independent of
  commit timing. Headless-shell quirk here: React commits stay pending until a
  paint is forced (`page.screenshot`); a screenshot "kick" before test bursts.
