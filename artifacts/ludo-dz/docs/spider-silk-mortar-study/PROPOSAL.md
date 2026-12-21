# Spider Silk-Weaving + Vertical Mortar Launch — Artistic & Technical Design Study

**Status:** design study only. No application code has been changed.
**Branch:** `arena/9aff38da-ludo-dz-app` (base `833a820`).
**Scope of this document:** the Spider's silk-weaving phase, the anticipation + vertical launch,
and the curved flight to a target cell. Impact, net, wrap, immobilisation, audio and the
"auto-activates every 3 completed player cycles" rule are **out of scope** and only referenced
where the design depends on them.

**How the claims below were checked.** Every number that describes the existing app or the
proposed poses was produced in this session with a real Chromium (Playwright) driving the real
dev server on 390×844 / DPR 3, and on the real board screenshots of the five themes. Every
frame shown in `assets/` is the real board screenshot with the proposed spider poses rendered on
top of it using the app's own geometry (same path coordinates, same stroke widths, same colours).
Nothing here was measured on a physical phone, and **no benchmark number is claimed**.

---

## 1. What the existing artwork allows

The approved Spider (`src/components/magic/MagicSpider.tsx`) is a flat **top-view** spider drawn
in a 100×100 viewBox and placed on the board as a **1×1-cell SVG marker** (`MagicSpiderMarker`,
`x={col} y={row}`, `overflow="visible"`):

| Element | Geometry (art units) | Consequence for this feature |
|---|---|---|
| Facing | head at low x (~30–48), abdomen at x≈64 | The spider always faces **screen-left**. It never aims or turns — required by the brief. |
| Abdomen | `cx 64 cy 50 rx 17.6 ry 13.4`, charcoal fill with a grey rim/highlight | Can squash/stretch and lag behind the body for weight. |
| Cephalothorax + head shell | `cx 39.5 cy 50 rx 10.2 ry 9.3`, palps to x≈26.8 | **Mouth is at ≈ (26.5–32, 47–53)** — the silk must come from there. |
| Eyes | two pale glints at (31.8, 47.4) / (31.8, 52.6) | Stay visible through the weave if the head doesn't tilt too far. |
| Legs (per side, mirrored by `translate(0 100) scale(1 -1)`) | front `37,44 → 28,33 → 18,31 → 5,11`; mid `41,43 → 34,30 → 28,15 → 38,4`; rear `44,44 → 50,31 → 66,24 → 95,14` | Only the **front pair** can reach the mouth in place. Mid and rear legs cannot fold to the mouth without redrawing them, so they are **braces/props**, not weavers. Exactly six legs are preserved. |
| Leg rendering | 3-segment path, silver `#d1d9d9` 4.8 over charcoal `#29343b` 3.2, joints r 2.65 / 1.65, round caps | An articulated actor can reproduce the legs exactly by nesting the same three path segments in nested `<g>` rotations at the hip, knee and ankle. |

**Limits the artwork imposes, honestly stated:**

* The artwork has **no vertical axis**. It is a top view, so "up in the air" cannot be drawn as a
  side view. Height has to be suggested by the two cues a top view does have: **projection**
  (a high object is drawn further up the screen, towards the viewer/top edge) and **scale**
  (closer to the camera = larger).
* At its resting size the spider is only **22 px wide** on a 390 px phone (1 cell = 24.67 px;
  measured marker box 22.2 × 22.69 px). The rest pose is deliberately small and quiet.
* Grey art over white cells (`normal`, `flag` white cells) is low-contrast, already true for the
  resting spider; on `neon` navy and on the coloured track cells it reads strongly.
* The front-leg chain is short. In a pose solve, a ball smaller than **r ≈ 4** art units cannot be
  touched by the claws at all, and a ball around **r 11.5** already occupies most of the space in
  front of the head (it partially covers the head silhouette). Practical ball range: **r 4 → 11.5**.

The acting spider in this design is therefore a **temporary articulated actor** — the same
technique the shipped eating animation already uses (`MagicSpiderPounceActor` in
`MagicSpiderPounce.tsx`): the resting marker fades out while the actor plays, the actor is built
from the identical geometry and colours, and the marker fades back in at the end. The approved
resting artwork on the board, in the setup sheet and in the mode list is **unchanged**.

---

## 2. Best credible quality at phone size

Three measured facts drive the grade:

1. **The resting spider cannot act at its resting size.** At 1× it is a 22 px silhouette; its eyes
   are under 1 px, a leg's outer stroke ≈ 1.1 px. A silk ball at 1× would be a 2–5 px speck.
2. **Scale ≈ 2.6–2.8× about the marker cell centre is the minimum that reads.** In the
   real-board renders (`assets/keyposes-normal.png`, `assets/keyposes-neon.png`, 1:1 strip at the
   top of each sheet) the full spider with head, eyes, palps and leg joints reads at **S = 2.8**
   (drawing ≈ 62 × 64 CSS px, ≈ 2.5 cells tall; its 100-unit box = 69 px = 2.8 cells).
   `assets/scale-check-3x.png` shows the same check at 3× injected into the real UI. At **S = 1**
   the same poses are illegible.
3. **The woven ball needs r ≥ ~9 art units to read at 1:1.** r ≤ 5 is unreadable; r 10.8–11.5
   reads clearly as a white silk bundle: r = 11.5 art units at S = 2.8 is **r 0.322 cell
   (7.9 px), i.e. 15.9 CSS px diameter (0.64 cell)**. r = 9 is 12.4 px (0.50 cell).

**Recommended quality bar (what the frames in `assets/` demonstrate):**

* Acting spider at **S = 2.8** about the marker cell centre, growing in from 1× during a 140 ms
  "wake" pose (legs unfolding outward, body swelling) so the change of size reads as the spider
  rousing itself rather than as a pop.
* **Six legs, all approved geometry**: front pair solvers articulate the silk; mid + rear pairs
  stay planted and widen slightly to brace the body against the recoil.
* **Head, body and abdomen articulated**: head rotates about the neck (≈ 40, 50), abdomen lags
  about the waist (≈ 50, 50), body squashes/stretches about the centre. All rotations are
  transforms on nested groups — no path is redrawn, no artwork is edited.
* **Woven silk ball** (r 2 → 11.5) with radial white silk fill, 7 chord-like overlap arcs that
  rotate with the spin, one specular highlight and a cool-grey rim that keeps it visible on white
  cells.
* **Ball launch and flight live in an overlay above the board** (same slot as the magic die
  reveal), so nothing inside the board SVG has to re-rasterise.
* **Reduced motion** falls back to a plain fade-in at the target (see §9).

### 2.1 Approximate dimensions on a 390 × 844 phone (board 370 px, cell 24.67 CSS px)

| Object | Art units | CSS px (390 phone) | In cells |
|---|---|---|---|
| Resting marker spider (S = 1) | 90 × 92 (drawing) | **22.2 × 22.7 px** (measured 22.2 × 22.69) | 0.90 × 0.92 |
| Resting leg outer stroke / eye radius | 4.8 / 1.55 | 1.18 px / 0.38 px | — |
| Acting spider drawing (S = 2.8) | 90 × 92 | **62.2 × 63.5 px** | 2.52 × 2.57 |
| Acting spider 100-unit box (S = 2.8) | 100 | **69.1 px** | 2.80 |
| Cephalothorax (acting) | 20.4 ×18.6 | 14.1 × 12.8 px | 0.57 × 0.52 |
| Abdomen (acting) | 35.2 × 26.8 | 24.3 × 18.5 px | 0.99 × 0.75 |
| Leg outer stroke / inner stroke (acting) | 4.8 / 3.2 | 3.32 px / 2.21 px | — |
| Joint radius outer / inner (acting) | 2.65 / 1.65 | 1.83 px / 1.14 px | — |
| Eye radius / diameter (acting) | 1.55 / 3.1 | 1.07 px / 2.14 px | — |
| **Silk ball at release r = 11.5 (S = 2.8)** | 23 diameter | **15.9 px diameter (r 7.9 px)** | **0.64 diameter** |
| Silk ball at r = 9 | 18 diameter | 12.4 px diameter | 0.50 |
| Silk ball at r = 4.2 (first wrap stroke) | 8.4 diameter | 5.8 px diameter | 0.23 |
| Ball at apex (max flight scale 1.25) | — | up to **19.9 px diameter** | 0.81 |
| Ball shadow at launch / apex | — | 7.5 px radius / 11.7 px radius (opacity 0.34 / 0.12) | — |

On a 360 × 640 phone (board 338 px, cell 22.5 px) every value scales by 0.914: acting spider
≈ 57 × 58 px, ball ≈ 14.5 px diameter.

### 2.2 Why the 2.8× Spider fits naturally on the board

* **It stays centred on its own cell.** The resting marker is a 1×1-cell SVG at the spider cell;
  the actor grows about that same cell centre, so the spider never translates to a new place —
  it only fills the space its own legs already point into.
* **Solid mass stays inside roughly one cell.** The abdomen (24 × 18.5 px) sits just right of
  centre and reaches ≈ 0.61 cell from the centre — it overhangs the cell edge by only ~0.11 cell.
  The cephalothorax is 14 × 13 px and near the centre. The ball sits left of the head at release
  (centre ≈ 0.70 cell left, radius 0.32 cell) so it reaches just past the left edge of the
  neighbouring cell.
* **What spreads over neighbours is thin legs**, not a blob: 3.3 px strokes with round caps
  radiating from the centre, plus small joints. A neighbouring Normal/Flag pin pawn (≈ 11 px wide, 18 px tall)
  remains visible between the legs; the legs read as a spider standing over them, not as a
  curtain.
* **It is a known, already-shipped idiom in this app.** The eating animation
  (`MagicSpiderPounceActor`) already draws an enlarged articulated spider in a 5 × 5-cell actor
  box on the board for 1.8 s. This design is smaller (2.8 cells) and shorter-lived (≤ 2.9 s of
  the actor).
* **It never blocks input**: the whole overlay is `pointer-events: none` and `aria-hidden`.
* **It is temporary and reversible**: at 2.8× the spider lasts only from the wake until the
  recoil (≈ 2.9 s); when the ball is in flight the spider is already settling.

### 2.3 Size transition in and out (resting 1× ↔ acting 2.8×)

* **In (wake, 140 ms):** the resting marker fades out over 90 ms while the actor mounts at
  **exactly S = 1** on the same cell centre and fades in over 90 ms — at that instant the two
  drawings are pixel-aligned (same paths, same colours). The actor then scales **1 → 2.8** over
  140 ms (`cubic-bezier(0.2, 0.8, 0.3, 1)`) **while the legs unfold and the front tips plant**
  (K0 → K1: body rises 0.8 unit, abdomen swells `1.03 × 0.97`, palps part). The growth is
  therefore hidden inside a motivated move — the spider draws itself up — not a zoom.
* **Out (settle, ≈ 300 ms):** after the recoil (K10) the actor eases its legs back to rest angles
  (K11) and scales **2.8 → 1** over 160 ms (ease-in), arriving exactly on the resting shape and
  position; the last 80 ms cross-fade the actor out while the resting marker fades in at S = 1.
  Because the two endpoints coincide at S = 1, the swap has no seam and no ghosting.
* Both directions use only `transform` and `opacity` on two nodes; the resting marker itself is
  never edited, only faded by a class during the hand-off.

---

## 3. How the silk ball is woven

The ball is **built by the front legs, not scaled up from a white circle** (the brief explicitly
rejects white-circle scaling). The build is a set of **wrap strokes**:

| Step | Time (of weave) | Radius r (art units) | Spin (deg) | What happens |
|---|---|---|---|---|
| Silk seed | 0–180 ms | 0 → 2.2 | 0 → 8 | A small opaque silk nub appears at the mouth between the parted palps. |
| Stroke 1 | 180–400 ms | 2.2 → 4.2 | 8 → 95 | Top and bottom front claws meet the seed, sweep around it in opposite arcs; the first two overlapping chords appear. |
| Stroke 2 | 400–620 ms | 4.2 → 6.6 | 95 → 180 | Claws flank a wider ball; new chords lag the old ones by ~50° so the surface reads as wound, not striped. |
| Stroke 3 | 620–840 ms | 6.6 → 8.4 | 180 → 270 | The ball crosses the readable threshold; body starts to lean back slightly under the growing mass. |
| Stroke 4 | 840–1060 ms | 8.4 → 9.8 | 270 → 358 | Front legs roll further back around the ball; the specular highlight appears (r > 6). |
| Stroke 5 | 1060–1280 ms | 9.8 → 10.8 | 358 → 460 | Last tighten; the claws come in and hold. |
| Pat / check | 1280–1500 ms | 10.8 → 11.5 | 460 → 540 | Two small pats from the front claws seat the ball at the mouth; body settles. |

Each stroke rotates the ball's chord pattern (the `spin` value) while the front legs' tips orbit
around it: the tips stay in contact with the ball surface (solved IK, see §4), so the chords
appear to be laid down by the claws. Because the chords are drawn per frame as a fixed set that
rotates *with* the ball, the motion reads as winding; the radius change plus the alternating tip
contact is what sells "more silk is being added".

**Ball look (tested on the real board, both light and dark themes):**

* fill: near-white radial silk `#f1f6f7 → #b7c7cc` (light source top-left);
* 7 overlap arcs, alternating `#a9bcc3` (thicker) and `#c6d6da` (thinner), round caps, raised
  from the sphere so they look like wrapped ribands;
* one bright specular ellipse at upper-left (`#ffffff`, ~27 % of r wide);
* darker lower-right rim arc `#8ea3aa` and an outer rim stroke `#7f969e` — this rim is what
  keeps the white ball readable on `normal` / `flag` white cells;
* the highlight and the rim get slightly more contrast on white cells; on `neon` the same values
  read well without change (see the two key-pose sheets).

---

## 4. Leg / jaw / head / body cooperation

The body works as a single soft machine: the **abdomen is the counterweight**, the **head aims
the mouth**, the **front legs are the hands**, the **palps are the lips**, mid/rear legs are the
ground anchors.

* **Mouthline.** The silk ball's centre is always computed from the head transform:
  `ballCentre = mouth(headRot, headOffset) + forward(headRot) · (0.92·r + pull)`.
  So whatever the head does, the ball stays at the mouth — it cannot detach during the weave.
* **Front legs = weavers.** Both front legs are solved to contact points on the ball at opposing
  angles (`topDeg`, `botDeg` in the table below), so they visibly cradle the ball from both
  sides. The bottom (mirrored) leg is solved in the mirrored frame and its angles negated, which
  keeps the knee on the correct outside arc. The other four legs never move to the mouth; the
  mid pair plants wider and the rear pair pushes back as the body compresses.
* **Palps = lips.** The two palps part by 8–30° while silk is being pulled and close to ~4° when
  the ball is seated — a small cue that reads at S = 2.8.
* **Head = the mount.** Neck pivot at (≈ 40, 50). During weaving the head tips back only 1–3°
  (staying near the mouth axis); during anticipation it pitches nose-up to +34°, during release
  to +44°.
* **Body = squash and stretch.** Coil: `scale 1.055 × 0.93` (compress down, bulge sideways —
  in top view the spider gathers itself). Release: `0.975 × 1.07` (stretch forward, pulled by the
  launch). The abdomen lags by rotating about the waist a few degrees opposite the body motion
  (only extracted to a first-order term in the study: `abdRot ≈ −(sx−1)·60 + explicit`).
* **Bracing.** When the ball leaves, the body shifts `by −2.0` (up-screen) and the four planted
  legs stay put — the body briefly appears to lift on its planted legs, which is the closest a
  top view gets to "rearing".

---

## 5. Key poses and timing

Every pose below was solved with forward/inverse kinematics against the real leg geometry (hip →
knee → ankle nested rotations) and rendered on the real board (`assets/keyposes-normal.png`,
`assets/keyposes-neon.png`; 1:1 row at the top, 4× zooms below). Angles are **rotations about
each joint in degrees, top view, top-side leg**; the bottom leg is the mirror. Rest is `0,0,0`.

| # | Pose | Front leg top (hip, knee, ankle) | Front leg bottom | Body (bx,by, sx,sy) | Head (rot°, x,y) | Ball r / spin | Palps | Notes |
|---|---|---|---|---|---|---|---|---|
| K0 | Rest (hand-off frame) | 0, 0, 0 | 0, 0, 0 | 0,0 / 1,1 | 0 / 0,0 | — | 6° | identical to resting marker; handoff frame |
| K1 | Wake / "spotlight pop" | 51, −144, 46 | −51, 144, −46 | 0, +0.8 / 1.03,0.97 | −5 / 0,+0.4 | — | 9° | 140 ms; actor grows 1× → 2.8×; legs unfold, tips plant at (15,36)/(15,64) |
| K2 | Loom, silk seed | −114, −24, 130 | 114, 23, −130 | 0, +0.2 / 1.01,0.99 | −1 / 0,0 | r 2.2 / 8° | 12° | claws converge to the mouth |
| K3 | Stroke 2 | 60, −150, 28 | 93, 23, −124 | 0,0 / 1,1 | 0 / 0,0 | r 6.2 / 95° | 2° | ball reaches 1/4 cell |
| K4 | Stroke 4 | −13, −126, 82 | −30, 132, −42 | 0,0 / 1,1 | +1 / 0,0 | r 9.4 / 250° | 8° | readable ball |
| K5 | Ball complete | −9, −120, 84 | −7, 125, −66 | 0,0 / 1,1 | +1 / 0,0 | r 11.5 / 520° | 4° | full size, 15.9 px diameter (0.64 cell) |
| K6 | Squeeze check | 36, −100, 6 | −7, 114, −50 | 0,0 / 1,1 | +3 / 0,0 | r 11.6 / 540°, squash 1.05×0.95 | 0° | "ready" beat before coiling |
| K7 | Coil (anticipation) | 21, −129, 46 | −13, 134, −74 | 0, +1.2 / 1.055,0.93 | −4 / +2.0,+0.6 | r 11.5 / 540°, pull −0.8 | 4° | body gathers, head and chin pull the ball back toward the chest |
| K8 | Lift nose (hold) | 42, −99, 38 | 20, 102, −18 | 0, −0.6 / 0.99,1.035 | +34 / +1.2,−2.2 | r 11.5 / 540°, pull −0.5 | 14° | the ball rides up with the nose (ball centre y ≈ 29 → 0.7 cell above cell centre) — brief hold |
| K9 | **Release** (fling open) | 11, −7, −24 → tips (1,15) | −10, 8, 24 → tips (1,85) | 0, −2.0 / 0.975,1.07 | +44 / −0.6,−3.0 | ball leaves | 30° | front legs snap wide and up, body lunges up-screen, palps spread |
| K10 | Recoil / follow-through | 15, −145, 88 | −15, 146, −88 | 0, +0.9 / 1.03,0.955 | −9 / +0.6,+0.8 | — | 8° | body drops back into its legs, abdomen overshoots |
| K11 | Settle → rest | 0, 0, 0 | 0, 0, 0 | 0,0 / 1,1 | 0 / 0,0 | — | 6° | hand back to resting marker at 1× |

*(Pose K1–K10 use S = 2.8; K0 and K11 are the resting 1× marker. The numerical solve is a
design study: in the production implementation the angles would be keyframe values, not a runtime
solver. Two tips in K2/K3 land ~1–3 units short of full contact because of the leg's joint range;
this is invisible at 1:1 and is listed in §11.)*

### Full timeline (production, timeScale 1)

| Phase | Window | Duration | Content |
|---|---|---|---|
| **Wake** | 0–140 ms | 140 | K0 → K1; marker fades out, actor fades in at S 1× → 2.8×; legs unfold outward |
| **Phase 1 — Weaving** | 140–1500 ms | 1360 | Seed + 5 wrap strokes + pat/check (K2 → K3 → K4 → K5 → K6). Ball r 2.2 → 11.5, spin 0 → 540°; front legs orbit the ball; body leans back ~1.2° under the mass |
| **Phase 2 — Anticipation** | 1500–2200 ms | 700 | **Coil** 1500–1810 (K7, ease-in), **lift nose** 1810–2090 (K8, ease-out, slight overshoot), **hold** 2090–2200 (~110 ms still pause, ball glints) |
| **Phase 3 — Launch** | 2200–2380 ms | 180 | K8 → K9 (front legs fling open, body stretches, palps spread). Ball detaches at the mouth and starts its flight at the vertical launch. Optional silk snap line (see §6) |
| **Phase 4 — Flight** | 2200 → 2200 + flightMs | 760–1050 (distance-dependent, §7) | 3D arc projected to the board; ball spins on its own axis; shadow separates from the ball and widens/softens |
| **Recoil & settle** | 2380–2900 ms | 520 | K9 → K10 → K11 while the ball is still in the air. Actor ease-back 2.8 → 1 over the last 160 ms, cross-fade to the resting marker over the last 80 ms; marker fully back at ≈ 2900 ms |
| **Arrival** | end of flight = 2200 + flightMs (2960–3250 ms) | — | Ball meets the target pawn's head. **Later-stage placeholder** (see §11 decision D1): 180 ms squash-and-fade puff |
| **Total** | | **≈ 3.1–3.4 s** (760 ms flight → 3.14 s; 1050 ms flight → 3.43 s) | Spider is visibly busy from 0 to ≈ 2.9 s; the ball lands after it |

*Timing recommendation.* The owner asked for quality over speed: the weave is deliberately
**slow and legible** (five clear wrapping strokes, one every 220 ms, not a blur), the hold
before the launch is what makes the launch feel violent, and the flight is slower than a
pawn hop (135 ms at the default pawn-speed setting) because a heavier object should cross the
board more slowly and be trackable by the eye.

**Easing per phase**

* Weave: each stroke `ease-in-out`; r interpolation linear per stroke so the growth looks steady.
* Coil: `cubic-bezier(0.4, 0, 0.2, 1)` (slow gathering). Lift nose: `cubic-bezier(0.2, 0.8, 0.3, 1)`
  with a 6–8 % overshoot. Hold: linear still.
* Release: `cubic-bezier(0.08, 0.9, 0.14, 1)` — fast out, long settle; the ball inherits the
  instantaneous velocity direction of the nose.
* Recoil: spring-like `cubic-bezier(0.35, 0, 0.25, 1)`; settle: `ease-out`.
* Flight: rise decelerating (§7), fall accelerating.

---

## 6. Weave → launch continuity

Continuity is preserved by **one shared source of truth for the ball**:

1. **Same element.** The ball that is woven never unmounts at the launch. During Phases 1–3 it is
   positioned relative to the acting spider group (its centre from the mouth formula). At the
   launch instant (2200 ms) the ball is re-parented logically into its own flight transform:
   its CSS/WAAPI transform is handed the launch position as frame 0 and the overlay's flight
   keyframes start from exactly that point. In implementation: the ball's flight keyframes are
   generated with `t = 0` at the release frame's computed ball centre, so there is no jump.
2. **Same size, same spin.** r = 11.5 art units at release → the flight group starts at the same
   on-screen radius. Spin continues monotonically (540° → +180–360° during flight) so the chords
   keep rotating; the spin direction never reverses.
3. **Same colour and rim.** The ball's appearance is defined once and used in both positions.
4. **Mouth opens.** In the 40 ms before release the palps spread (K8 → K9) and the front-leg
   claws open away from the ball's equator — the gap between claws is what lets the ball go.
5. **Optional elastic silk snap** (owner decision D6): a short, slightly curved thread from the
   mouth to the departing ball, thinning and fading over 120 ms (a single stroked path, animated
   by its own opacity/scale, not by rebuilding its geometry). It is the strongest single cue
   tying the launch to the spider, but it is one more animated node and one more painted stroke
   per frame. Recommended: **yes, as a 100–140 ms one-shot**, because the mouth is the only
   "barrel" the art offers.

---

## 7. Vertical rise, then a smooth curve to any target

### The model

World coordinates: `x, z` = the board plane (the felt), `h` = height above the felt in board
units. Projection to the top-view board (weak perspective, camera above):

```
screen x  = x
screen y  = z − LIFT · h          (LIFT = 1.0: one unit of height lifts one unit up-screen)
scale     = 1 + KZ · h            (KZ = 0.055: the ball grows 5.5 % per unit of height)
shadow    = on the felt at (x, z) — it is never lifted
```

Motion: the ground track `(x, z)` is a straight line from the launch point to the target, with a
monotone **smootherstep** that starts after a short **vertical-only delay** (14 % of the flight),
so the first thing the eye sees is the ball going **straight up**; the height `h(t)` follows a
decelerating rise to an apex at **42 %** of the flight and an accelerating fall. The screen path
is therefore a near-vertical launch that bends over into a smooth arc and drops onto the target.

Parameters (design-study values, all in one config object):

| Param | Value | Meaning |
|---|---|---|
| `LIFT` | 1.0 | board units of up-screen travel per unit of height |
| `KZ` | 0.055 | weak-perspective growth per unit of height |
| `DELAY` | 0.14 | fraction of flight before horizontal travel begins (vertical launch) |
| `APEX_T` | 0.42 | apex time fraction |
| `RISE_POW` / `FALL_POW` | 1.55 / 1.35 | deceleration of rise / acceleration of fall |
| `H_BASE`, `H_PER_DIST` | 1.6 + 0.32·dist | arc height grows with throw distance |
| `H_MIN`, `H_MAX` | 1.6, 4.5 | clamp of arc height |
| `CEIL` | 0.30 | apex must stay this far inside the top of the board (see below) |
| `flightMs` | 760–1050 | `clamp(620 + 42·dist, 760, 1050)` → a longer throw hangs longer (dist 0.5 → 760 ms; 7.3 → 927 ms; 10.4+ → 1050 ms) |

Launch point = the ball's centre at the release frame (≈ 0.65 cell left of the cell centre,
0.69 cell above it at S = 2.6; at S = 2.8 it is ≈ −0.70, −0.74). Target point = the target
pawn's head top (Normal/Flag pin head at `y = −0.12 − 0.28 = −0.40` cell above the cell centre;
Classic/DZ/Neon dome top ≈ 0.36–0.40 above centre — use each theme's own pawn height offset).

### Cases checked on the real board

`assets/flight-normal.png` shows nine ghost positions per case on the real 390×844 board;
`assets/flight-strip.png` shows zoomed frames of the same arcs at 8 time steps.

| Case | Spider → target (row,col) | Distance (cells) | H (cells) | Apex y (board units) | Max scale | Horizontal travel at 12 % / 25 % / 42 % of flight |
|---|---|---|---|---|---|---|
| A far target | (6,11) → (2,4) | 7.3 | 3.95 | 0.37 | 1.22 | 0.00 / −0.11 / −1.26 cells |
| B target straight above | (8,9) → (3,9) | 4.7 | 3.11 | 2.19 | 1.17 | 0.00 / 0.01 / 0.13 cells |
| C very close | (6,11) → (7,9) | 1.9 | 2.21 | 3.82 | 1.12 | 0.00 / −0.02 / −0.27 cells |
| D spider near top edge | (0,6) → (10,4) | 10.4 | 1.56 (ceiling-clamped) | −1.13 | 1.09 | 0.00 / −0.02 / −0.27 cells |
| E same row, sideways | (8,4) → (8,9) | 5.7 | 3.41 | 4.47 | 1.19 | 0.00 / 0.10 / 1.12 cells |
| F adjacent cell | (6,11) → (6,10) | 0.5 | 1.75 | 4.12 | 1.10 | 0.00 / −0.01 / −0.07 cells |
| G across the board | (0,0) → (14,14) | 20.5 | 2.36 (clamped) | −1.63 | 1.13 | 0.00 / 0.25 / 2.91 cells |
| H spider bottom row | (14,5) → (2,5) | 11.7 | 4.50 | 1.29 | 1.25 | 0.00 / 0.01 / 0.13 cells |

**How to read the table:** at 12 % of flight the ball is leaving almost vertically (≤ 0.01 cell
of horizontal travel in every straight-ahead case, and only 0.10–0.29 cells in sideways cases);
by 25 % it has begun to bend; at 42 % it is at the apex. It ends exactly on the target
(`endY = targetY` at t = 0.999).

**Ceiling consequence (the one hard geometry limit).** Cases D and G show what happens when the
spider sits in the top third of the board or the target is very far: with the apex kept inside
the board (`CEIL = 0.30`), the arc height is crushed to ~1.5–2.4 cells and the ball's apex
screen position still reaches y ≈ −1.1 / −1.6 board units, i.e. **above the top edge of the
board**. Allowing the ball to leave the board (ceiling −1.0) restores a proper arc height
(2.9 / 3.7 cells) at the cost of the ball crossing the header area for ~150 ms. This is a
look decision for the owner (D2). Recommendation: **allow the ball to leave the board** — the
ball is 15.9 px across (0.64 cell) and travels in its own overlay layer that is not clipped by the felt, and
a mortar that never leaves the board looks flat. Note the overlay must be a sibling of the
clipped felt (the same slot as the magic die reveal), not a child of the felt.

**Backward targets.** Because the spider never aims or turns, a target *behind* it (to screen
right) still launches from the mouth facing screen-left. The 14 % vertical-only delay and the
initial upward rise make the first 100–150 ms read as "straight up", after which the arc bends
over the spider to the right. It is physically a lob, not a forward throw — acceptable, and the
honest answer for an artwork that must not rotate.

**Distance independence.** The same action plays for every target: weave, coil, lift, release,
flight; only the flight's arc height and duration are derived from the launch → target vector.
The spider ignores where the target is.

---

## 8. Making height, depth, momentum and weight read in a top view

The top view offers exactly two 2D depth cues — **shadow** and **scale** — plus position on
screen. The design leans on all of them deliberately:

| Cue | At the ground / in the hand | At the apex | Rationale |
|---|---|---|---|
| **Shadow position** | Tight under the ball (offset 0) | Stays at the felt position `(x, z)`, far from the ball | The vertical gap between ball and its shadow is the height read. Once the ball leaves the mouth, a visible gap opens immediately. |
| **Shadow size** | ≈ ball radius × 0.95 | ≈ ball radius × 1.55 (+55 %) | A higher occluder casts a larger, softer penumbra. |
| **Shadow opacity** | ≈ 0.34 | ≈ 0.12 | Higher = softer. The two-layer ellipse (core + halo) reads softer without any blur filter. |
| **Ball scale** | 1.0 (r 11.5) | ×1.10–1.25 | Weak perspective: higher = closer to the camera = bigger. |
| **Screen position** | At the mouth | Up-screen by `LIFT·h` | The camera is directly above the board, so height is straight up the screen. |
| **Silhouette** | seated on the mouth | isolated against the board, rim lit | Separation from the board background is what makes it look "above" rather than "painted on". |

**Momentum:** the ball keeps spinning in the same direction through release and flight; the
shadow lags the ball by a frame or two's worth of distance growing during the rise (it is placed
at the ground track, which is behind the ball's screen position during the rise); the ball
shrinks slightly on the first 100 ms of the fall (scale follows height, not time).

**Weight:**

* of the **silk ball** — the weave's slow growth and the front-leg sag; the ball is visibly
  round and full before it is thrown; its flight is slow enough to track.
* of the **spider** — the coil compresses the body *into* the ground (`sy 0.93`), the lift nose
  pulls the whole body up-screen and the four planted legs do not move (the body moves between
  them), the release stretches the body forward (`sx 0.975, sy 1.07`), and the recoil drops it
  back (`by +0.9, sy 0.955`) with the abdomen overshooting and settling last.
* of the **launch** — the 110 ms still hold before release is the single most important weight
  cue; the release happens in 180 ms and the recoil takes 520 ms — a 3:1 ratio of settle to
  strike, the classic heavy-action rhythm.

---

## 9. Rendering technique and why

**Layer choice.** A dedicated overlay **above the board, sibling of the clipped felt**:

* On every theme the inner felt `<div>` has `overflow: hidden` and holds `BoardSVG`. Anything
  drawn inside that SVG is clipped to the rounded board and, on Neon, lives in a stack of
  promoted `<svg>` layers that were explicitly split to stop animation from re-rasterising the
  board art. Putting the ball and the actor **outside** the felt means:
  * the board's static art is never repainted;
  * the ball can leave the board top (§7);
  * the Neon optimisations stay exactly as they are.
* Precedent already in the app: `MagicDieRevealOverlay` (`.magic-reveal`, HTML overlay,
  `position: absolute; inset: 0; z-index: 5; pointer-events: none; overflow: visible;
  contain: layout style; perspective: 620px`) and the `<svg data-testid=
  "magic-switch-overlay-layer">` (board-unit SVG overlay with `overflow: visible`).
* Recommended DOM:

```
board frame (position: relative, overflow: visible)
├─ inner felt (overflow: hidden)
│   └─ BoardSVG (untouched)
└─ <MagicSpiderSilkOverlay>  ← ONLY while a shot is alive
    (position:absolute; inset:0; z-index:5; pointer-events:none; contain:layout style)
```

The overlay is one HTML div holding **one SVG with two groups**:

1. **`actor` group** — the articulated spider, laid out in its own 100-unit art space, placed
   with a single CSS transform at the marker cell centre × 2.8. Nested `<g>` elements for the
   body, abdomen, head, each leg's hip/knee/ankle, and the palps, using the **same paths,
   strokes and joint circles as `MagicSpider`** and CSS keyframes on each `<g>` with
   `transform-box: view-box; transform-origin: Xpx Ypx` — the exact technique the shipped
   `MAGIC_SPIDER_POUNCE_CSS` uses, which this app's browsers already run.
2. **`ball` group** — ball wrapper (moves), spin group (rotates), silk ball (static art:
   radial fill + 7 chord arcs + specular + rim). The ball's shadow is a separate small group in
   the overlay's board-unit coordinate space (15 × 15 viewBox), below the ball.

**Why CSS keyframes for the actor.** The articulated part is a fixed, known timeline of joint
angles (K0…K11 above). CSS keyframes on `transform` for `<g>` elements are GPU-friendly,
require no JavaScript per frame, run identically offline, and are exactly the pattern already
used by the eating animation in this codebase. There is no physics solver at runtime — the
joint angles are constants.

**Why WAAPI for the ball.** The flight path depends on the launch and target cells, so its
keyframes are generated once at start: ~24–32 `{ transform: translate(x,y) scale(s) }` stops
computed from the closed-form model in §7, passed to a single `Element.animate()` on the ball
wrapper. The shadow gets its own `Element.animate()` (translate + scale + opacity). After
`animate()` is called there is **zero JavaScript per frame**; the browser runs both animations
on the compositor. This is the same mechanism `MagicDieRevealOverlay` already uses.

**Spin.** A separate long-duration `rotate` animation on the inner spin group (linear, ~2000 ms
for 540° + flight rotation, or two chained animations). Rotating a group is a compositor
transform; the silk ball is rasterised once per scale.

**Reduced motion.** Under `prefers-reduced-motion: reduce`: no scale-up, no leg articulation, no
flight — the resting spider stays (or a small ball glyph fades in at the spider's mouth for
~300 ms), and a ball glyph fades in on the target cell for ~300 ms; total ≤ 700 ms. The app's
existing reduced-motion conventions (soft fades, no travel) apply.

**Pause / exit-confirm / app hidden.** Same as the pounce and die reveal: the run listens for
`appHidden`/`showExitConfirm` and **cancels** (tears down the overlay, restores the resting
marker), because a mid-air ball frozen behind a modal is worse than an aborted shot.

**Why not canvas / WebGL / Lottie / a physics engine.** All of them would add a dependency,
a context and a full-layer redraw per frame, and none of them improves on transforms of ~30 SVG
nodes for a 3.5 s one-shot. The brief also forbids new dependencies.

---

## 10. Performance cost and optimisation

**Cost when idle: zero.** The overlay component is not mounted at all outside a shot; there is
no loop, no timer, no `requestAnimationFrame`, no `will-change` left behind. The resting marker
is the same component it is today.

**Cost when Magic Mode is off: zero.** The spider feature already gates on
`magicSpiderOn = magicTools.spider === true` (`GameBoardScreen.tsx:7182`), and `resolveMagicTools`
returns `NO_MAGIC_TOOLS` when Magic Mode is off. The effect can only be started from the
spider's own shot controller, which is itself gated; nothing is rendered, imported-at-runtime or
scheduled otherwise. The overlay is a lazily mounted sibling of the felt, like the magic die
reveal.

**Cost during a shot (~3.2–3.9 s, once every 3 player cycles later):**

| Item | Count | Where it runs |
|---|---|---|
| Compositing layer | 1 (the overlay div, only while mounted) | GPU |
| Animated SVG groups (actor) | ~14 `<g>` nodes: body, abdomen, head, 2 palps, 6 leg roots (2 front ankles extra), each one `transform` keyframe animation | GPU (transform) |
| Ball wrapper + shadow | 2 WAAPI transform/opacity animations | GPU |
| Spin group | 1 rotation animation | GPU |
| **React re-renders during the run** | **0** — the overlay is started imperatively (handle `start(run)` / `cancel()`, the `MagicSwitchSwapFX` / `MagicSpiderPounce` pattern) and does not subscribe to game state | main thread |
| Per-frame JavaScript | none | — |
| Filters / blurs / masks | none (two-layer ellipse shadow instead of blur) | — |
| Board SVG repaint | none — board art is untouched and the overlay is a separate layer | — |
| New dependencies / assets | none — inline SVG, no images, no fonts | — |
| Byte size | estimated a few KB of component + CSS (same order as `MagicSpiderPounce.tsx`, which is ~580 lines including 1800 ms of keyframes) | bundle |

**Honest comparison.** This is the same *class* of workload as the shipped eating animation
(`MagicSpiderPounce`: 1.8 s, ~14 animated groups, CSS keyframes) plus two WAAPI elements. **No
frame-rate, paint-time or battery measurement was taken in this study**, on this sandbox or on a
phone, so none is quoted. The owner will be able to judge it on a real phone through the normal
Vercel PR deployment; a dedicated on-device trace is recommended before the activation rule is
wired.

**Optimisation rules baked into the design:**

* Only `transform` and `opacity` are animated. Never `r`, `cx`, `d` attributes, never
  `stroke-dashoffset` (the optional silk snap, if approved, is a short opacity/scale fade of a
  pre-drawn path, not a redraw).
* No gradient is animated; the ball's radial gradient is a static fill inside a group that only
  transforms, so its raster is cached once per scale step.
* `transform-box: view-box` + pixel `transform-origin` on SVG groups (the pounce's proven
  approach), avoiding layout.
* The `<style>` block with the actor keyframes is injected **only while a shot is active** and
  removed with the overlay (same as `spiderPounceStyle` / `data-spider-pounce-style`), so no
  fill-mode animation or layer survives the shot.
* Timers live in one ref array and are cleared in cleanup; WAAPI animations are cancelled in
  cleanup (both on natural end and on cancel/pause).
* No change to the Neon layer stack, the board `useMemo` tree, the pawn components, or any
  shared animation preset.

**Preserved behaviour.** The resting spider, its awareness/eating animations, its CSS
(`magic-spider-alert.css`), its sounds, the five themes, the pawns, all magic tools, game logic,
AI, i18n, voice and saves are not touched by this design. In the shipped code the actor simply
**copies the approved geometry** into its own file, exactly as `MagicSpiderPounceActor` does
today (it carries its own paths at 5× scale and does not modify `MagicSpider.tsx`), so
`MagicSpider.tsx` itself needs no edit. If the owner prefers a single source of truth, Stage 0
offers an optional extraction of the geometry constants (paths, stroke widths, joint radii) into
a shared module; that refactor must leave the rendered resting markup byte-identical (to be
verified by pixel diff on all five themes).

---

## 11. Artistic limitations and decisions the owner should make

**Limitations (cannot be engineered away without changing the brief or the art):**

1. **Top view has no vertical axis.** The actor cannot rear up as a side view would; height is
   sold only by up-screen projection, scale and shadow. It works, but it is an illusion.
2. **The spider does not aim.** Throws toward the right side of the board necessarily start
   leftwards and bend over. It reads as a lob; it will never look like a targeted throw.
3. **Scale-up is a compromise.** At 1× the animation is unreadable; at 2.8× the acting spider is
   ≈ 62 × 64 px (2.5 cells) and its thin legs cross neighbouring cells. It is temporary
   (≤ 2.9 s) and pointer-transparent.
4. **The ball is at the edge of readability.** r 11.5 is 15.9 px (0.64 cell) — slightly wider
   than the cephalothorax (14.1 px) now, but smaller than the abdomen (24.3 px), and it partly
   covers the head during the last wrap strokes. A 9.5-unit ball (13.1 px) is subtler but still
   legible; below ~9 (12.4 px) it is not.
5. **Small-radius strokes.** The front leg's joint limits mean the claws cannot quite touch a
   ball below r ≈ 4 and miss contact by up to ~1–3 art units at r 2–6. Invisible at 1:1; visible
   at 4×.
6. **White on white.** On the `normal` and `flag` themes the white silk relies on its grey rim;
   it reads, but with less contrast than on `neon`.
7. **No sound yet.** The existing spider sounds (alert, bite, pounce) must not be reused; this
   animation is silent until an audio stage is approved.
8. **Activation rule not in this study.** Nothing triggers the shot at runtime in the design
   stage; the actor is an imperative visual component with `start({ fromCell, toCell, onDone })`
   and `cancel()`.

**Decisions requested (D1–D9).** Each decision lists the question, the alternatives, the
recommendation, and why. All recommendations are reversible config values (one timing/size
object), not architectural choices.

### D1 — What happens when the ball meets the target pawn's head (impact is deferred)

* **Alternatives:** (a) the ball stays on the pawn's head as a small silk cap until the later
  net/wrap stage exists; (b) the ball compresses into a small silk puff and fades in 180 ms;
  (c) the ball holds at contact for ~0.5 s, then fades.
* **Recommendation: (b).**
* **Reasoning:** the brief defers impact, net and wrap, so the animation must end in a way that
  reads as *finished* without pretending to be a net that does not exist yet. (a) leaves a
  permanent decal on a pawn that has no rule attached to it and would have to be taken back
  later; (c) makes the orb linger long enough that the player expects a capture effect to
  follow and then nothing happens. (b) is a 180 ms squash-and-fade on the head: it gives a
  clear contact beat, uses the same shadow/scale language as the flight, and disappears cleanly
  — it is also the smallest change to replace when the real impact stage is built.

### D2 — May the ball leave the board at the top when the spider is high or the target far?

* **Alternatives:** (a) the apex is always kept inside the board (ceiling 0.30 board units);
  (b) the ball may cross the top edge (ceiling ≈ −1 board unit); (c) the arc height is fixed
  and short everywhere so it never leaves.
* **Recommendation: (b) — yes, allow it.**
* **Reasoning:** the measured cases show the limit: with the ball kept inside the board, a
  spider in the top third (case D) or a cross-board throw (case G) gets its arc crushed to
  1.5–2.4 cells and still peaks above the board edge (apex screen y −1.1 to −1.6) — the worst of
  both worlds. Allowing the ball to leave the board restores proper arc heights (2.9 / 3.7
  cells) for a mere ~150 ms as a 16–20 px silk ball crosses the header area. Mechanically this
  just means the overlay lives as a sibling of the clipped felt (the slot the magic die reveal
  already uses), not inside the felt. (c) would make every throw look like a hop.

### D3 — Actor scale: 2.8× vs 2.4× vs 2.0×

* **Alternatives:** 2.8× (drawing 62 × 64 px, 2.5 cells); 2.4× (≈ 53 × 55 px, 2.2 cells);
  2.0× (≈ 44 × 46 px, 1.8 cells).
* **Recommendation: 2.8×.**
* **Reasoning:** on the real 390 px board a 2.8× spider is the smallest size at which the head,
  eyes, palps, leg joints and the woven ball are all still legible at 1:1 (see the 1:1 strip at
  the top of `keyposes-normal.png`). At 2.0× the eyes are sub-pixel and the silk weave becomes
  unreadable, which defeats the whole feature. The cost of 2.8× is bounded: solid body mass
  stays within about one cell, only thin 3.3 px leg strokes reach further, the whole overlay is
  pointer-transparent and it lasts ≤ 2.9 s. The already-shipped eating animation uses a larger
  5 × 5-cell actor box, so this stays inside the app's existing visual vocabulary.

### D4 — Resting 1× → acting 2.8× hand-off: wake growth or plain fade-in?

* **Alternatives:** (a) 140 ms wake: the actor mounts at S = 1 exactly over the marker, then
  grows 1 → 2.8 while the legs unfold and the front tips plant; (b) the actor simply fades in
  at full 2.8× over the marker; (c) no acting actor at all (rejected — unreadable, §2).
* **Recommendation: (a), with a mirrored ease-back on exit.**
* **Reasoning:** (b) makes the spider visibly "pop" to 2.8× with no physical reason, which reads
  as a zoom glitch next to the carefully hand-keyed poses. (a) hides the size change inside a
  motivated motion — the spider draws itself up to work — and it starts and ends on the exact
  resting geometry (S = 1, same paths), so the hand-off from the resting marker is pixel-aligned
  and seamless in both directions.

### D5 — Ball size at release: r 11.5 or r 9.5 art units?

* **Alternatives:** r 11.5 → 15.9 px diameter (0.64 cell, bold); r 9.5 → 13.1 px (0.53 cell,
  leaves the head clearer).
* **Recommendation: r 11.5.**
* **Reasoning:** the ball is the subject the player must see being woven; at 15.9 px it reads as
  a round white silk bundle on every theme, at 13.1 px it is still readable but the chord
  pattern starts to merge. r 11.5 does partly cover the front of the head during the final
  strokes, but the eyes sit further back (x ≈ 31.8 vs ball centre x ≈ 16) and stay visible
  through the weave. If the owner prefers the head completely readable over the ball's weight,
  r 9.5 is a one-constant change.

### D6 — Include the optional elastic silk snap line at launch?

* **Alternatives:** (a) include a 100–140 ms stretched thread from the mouth to the departing
  ball, thinning and fading; (b) no thread.
* **Recommendation: (a) — yes.**
* **Reasoning:** a top view offers no muzzle flash or recoil smoke; the only thing that can
  visually tie the departing ball to the spider is a strand between them. It is the strongest
  single continuity cue for the weave → launch hand-off, costs one pre-drawn stroked path whose
  opacity/scale is keyframed (no per-frame redraw), and it lasts under 0.15 s, so it never
  competes with the flight arc. It can be dropped later without touching anything else.

### D7 — Total duration: keep the 5-stroke weave or trim to 4 strokes?

* **Alternatives:** (a) proposed: wake 140 ms + weave 1360 ms + anticipation 700 ms (incl.
  ~110 ms hold) + launch 180 ms, then flight 760–1050 ms in parallel with a 520 ms recoil —
  total **≈ 3.1–3.4 s**, spider busy to ≈ 2.9 s; (b) trim the weave to 4 strokes (~1.1 s) —
  total ≈ 2.9–3.1 s.
* **Recommendation: (a) — keep 5 strokes plus the pat, keep the hold.**
* **Reasoning:** the owner asked for animation quality over an arbitrary time limit. Five
  strokes at one every 220 ms is the slowest rate at which the ball still visibly grows from
  stroke to stroke without the player waiting; the ~110 ms still hold before the release is the
  main source of the launch's weight; and the flight (760–1050 ms) is deliberately slower than
  a pawn hop (135 ms at default) so a heavy object can be followed with the eye. The spider is
  only "busy" for roughly the first 2.9 s, and the whole effect is a once-per-three-cycles
  ability, so the duration is not felt as dead time elsewhere.

### D8 — Should the animation length react to the pawn-speed slider?

* **Alternatives:** (a) fixed duration, independent of the slider (current slider default: hop
  135 ms, range 90–240 ms); (b) scale the whole animation by the slider; (c) small ±10 % trim
  only at the fastest slider end.
* **Recommendation: (a) fixed**, with (c) as an optional refinement only if the owner wants it.
* **Reasoning:** the sliders govern dice and pawn-move pace; this is a cinematic ability with
  its own internal rhythm (slow weave, still hold, fast release, long recoil). Scaling it by the
  slider would either blur the weave at fast settings or drag it at slow ones. Keeping it fixed
  also keeps the flight model's distances/time in one place (it is the flight, not the slider,
  that varies with distance). If the fastest slider setting feels inconsistent next to it, a
  ±10 % trim is a single multiplier on the timeline.

### D9 — Silk palette on white-cell themes: neutral everywhere or light-board contrast boost?

* **Alternatives:** (a) the neutral silk palette (`#f1f6f7 → #b7c7cc` fill, `#a9bcc3` /
  `#c6d6da` chords, `#8ea3aa` lower rim, `#7f969e` outer rim stroke) on all five themes;
  (b) extra rim contrast only on `normal` and `flag` white cells.
* **Recommendation: (a) — neutral palette everywhere.**
* **Reasoning:** on the real renders the tested rim stroke is enough to read the ball on white
  cells, and on `neon`, `classic` and `dz` the same values read slightly *better* without
  change. One palette means one look, one set of keyframed colours, and no theme-conditional
  branches in the animation code (consistent with the project's theme-timing-isolation rule).
  If the owner wants more pop on white cells, (b) is a token-level change, not structural.

---

## 12. Implementation stages (once approved)

Each stage is additive, leaves the resting game untouched, and can be reviewed on the normal
Vercel PR deployment. There are no preview URLs, feature flags or temporary buttons in the
shipped change; within a stage the developer can verify the animation on the real board locally
by mounting the overlay and calling `start()` from the browser console during development, and
that harness is not committed.

| Stage | What is built | What must be verified before the next stage |
|---|---|---|
| **0. Actor geometry (optional refactor)** | Either copy the approved geometry into the actor file (default, mirrors `MagicSpiderPounce.tsx`; `MagicSpider.tsx` untouched) or — owner's choice — extract it into a shared module imported by both. | If extracted: pixel diff of the resting marker and the setup-list icon across all five themes is empty, and the awareness + eating animations are unaffected. Typecheck + build. |
| **1. Overlay + actor at rest** | New `MagicSpiderSilkOverlay` component (imperative handle `start`/`cancel`, cleanup, pause/cancel hooks, reduced-motion branch) that mounts the overlay layer above the felt and draws the acting spider at its marker cell at S = 2.8 in the rest pose K0, with the marker handed off. Not wired to any trigger. | Overlay sits exactly on the marker cell at every placement; no layout shift; nothing mounted when idle; all five themes. |
| **2. Weave (Phase 1)** | CSS keyframe timeline K1 → K6 with the ball (`seed → 5 strokes → pat`), front-leg articulation, body lean, palp motion, r and spin progression. | Frame-by-frame inspection at 390×844 DPR 3 in normal + neon: the ball reads from r ≈ 9; legs stay on the claws' side of the head; no per-frame React render. |
| **3. Anticipation + launch (Phases 2–3)** | Coil → lift nose → hold → release, recoil/settle K7 → K11, ball hand-off to flight group at release frame, optional silk snap. | The ball's position at the release frame equals flight frame 0 (no jump); the hold reads as a pause; the marker returns at the end; the snapshot after the run is identical to before. |
| **4. Flight + shadow (Phase 4)** | Closed-form flight model (§7), WAAPI keyframe generation for ball + shadow, spin continuation, landing on the target head using per-theme pawn height, arrival placeholder per D1. | 8 geometry cases (A–H) on all five themes; apex behaviour per D2; no clipping by the felt in any direction. |
| **5. Hardening** | Reduced-motion path; cancel on exit-confirm/back/app-hidden; fallback end timer; unmount cleanup; remove keyframe `<style>`; confirm zero animations left (`document.getAnimations()` empty after the run); confirm Magic-off build renders/schedules nothing. | All of the above green on a real phone via the PR deployment; on-device trace for frame cost, recorded honestly. |
| **6. Activation (separate task, not this feature)** | Hook the shot into the "every 3 completed player cycles" rule and the spider's shot controller. Impact/net/wrap/immobilise/audio are later tasks. | Rule tests, save/restore behaviour, AI turns. |

---

## Study assets (rendered on the real board; design study, not shipped)

| File | Shows |
|---|---|
| `assets/keyposes-normal.png` | All 12 key poses K0–K11 on the real `normal` board: top row at 1:1 (24.67 px cells), below each at 4× in a 3-cell window. |
| `assets/keyposes-neon.png` | Same sheet on the real `neon` board. |
| `assets/flight-normal.png` | Five flight cases (far, directly above, very close, spider near top edge, same row) with 9 ghost positions, shadow and height labels on the real board. |
| `assets/flight-strip.png` | 8 zoomed time steps per flight case (A–E). |
| `assets/scale-check-3x.png` | Earlier check: the resting marker magnified 3× inside the live UI next to a mock ball, confirming leg joints and ball read at gameplay size. |

*All frame images are real UI screenshots at 390×844, DPR 3, driven with real Chromium; the
poses and silk ball were rendered onto them with the app's own geometry and colours.*
