/**
 * Generated articulated leg bones — DO NOT HAND-EDIT.
 *
 * Each rigid leg path from SPIDER_LEG_RIG is split across a knee line
 * perpendicular to the leg's medial centerline (two side chains resampled from
 * tip to stub junction, paired midpoints) through the point of maximum
 * interior clearance 30–55% along from the junction. Femur =
 * silhouette ∩ {before cut + 2.2}, tibia = silhouette ∩ {after cut − 2.2}:
 * the joint band overlaps by 4.4 units so the union is EXACTLY the
 * original silhouette at rest (pixel-identical, zero gaps) and stays gap-free
 * while the knee bends (verified to ~70°).
 *
 * The hip sits at (0,0) in path space (the original stub apex), so the femur
 * rotates about the fill-box origin percentage below; the tibia hinges on the
 * knee with its own fill-box origin. Links: femurLength = |knee|,
 * tibiaLength = |tip − knee|. Every leg keeps positive reach slack
 * (femurLength + tibiaLength > |tip|), so the straight rest pose is a valid
 * IK solution with room to bend.
 *
 * Provenance: cut band ±2.2 units, knee scan f ∈ [0.30, 0.55] along the
 * centerline from the stub junction (max interior clearance), origins resolved
 * against the emitted path bounding boxes — exactly how CSS transform-box:
 * fill-box resolves them at runtime.
 */

export interface SpiderLegBone {
  /** Hip placement in rig space (unchanged from SPIDER_LEG_RIG). */
  pivot: readonly [number, number];
  /** Femur contour + the original hip stub subpath (verbatim), path space. */
  femurD: string;
  /** Tibia contour, path space. */
  tibiaD: string;
  /** Knee hinge in path space (femur rotation pivot; tibia origin). */
  knee: readonly [number, number];
  /** Foot contact tip in path space. */
  tip: readonly [number, number];
  /** CSS transform-origin resolving to the hip (0,0) on the femur fill-box. */
  femurOrigin: string;
  /** CSS transform-origin resolving to the knee on the tibia fill-box. */
  tibiaOrigin: string;
  /** |knee − hip| — the femur link length. */
  femurLength: number;
  /** |tip − knee| — the tibia link length. */
  tibiaLength: number;
}

export const SPIDER_LEG_BONES = {
  L1: {
    pivot: [-4, -8],
    femurD: 'M-4 -5 -5 -7 -5 -11 -5 -12 -6 -17 -6 -22 -6.1926 -23.7335 -9.1434 -23.7133 -10 -22 -9 -16 -9 -11 -9 -10 -8 -7 -8 -3 -4 2Z M-4 -5 -4 2 0 0Z',
    tibiaD: 'M-6 -19.3347 -6 -22 -7 -31 -6 -36 -7 -37 -8 -36 -9 -28 -9 -24 -10 -22 -9.5517 -19.3104Z',
    knee: [-7.942424320080952, -21.521453101903255],
    tip: [-7, -37],
    femurOrigin: '100% 92.228%',
    tibiaOrigin: '51.4394% 87.5008%',
    femurLength: 22.9402,
    tibiaLength: 15.5072,
  },
  L2: {
    pivot: [-4, -2],
    femurD: 'M-4 -4 -6 -4 -14 -7 -16 -10 -18 -10 -23 -15 -24.6493 -15 -26.3036 -12.3036 -26 -12 -21 -9 -19 -6 -16 -5 -15 -3 -10 -1 -4 1Z M-4 -4 -4 1 0 0Z',
    tibiaD: 'M-20.8229 -12.8229 -23 -15 -25 -15 -33 -22 -35 -22 -36 -21 -28 -14 -26 -12 -22.5849 -9.9509Z',
    knee: [-23.447142675096266, -12.752533499219126],
    tip: [-36, -21],
    femurOrigin: '100% 93.75%',
    tibiaOrigin: '82.7092% 76.7482%',
    femurLength: 26.6907,
    tibiaLength: 15.0198,
  },
  L3: {
    pivot: [-5, 4],
    femurD: 'M-3 -5 -8 -1 -12 3 -15 5 -17 6 -21 8 -22.1125 9.1125 -20.8579 12 -20 12 -14 8 -12 8 -3 0Z M-3 -5 -3 0 0 0Z',
    tibiaD: 'M-18.3699 6.6849 -21 8 -23 10 -32 15 -31 16 -28 14 -27 14 -21 12 -20 12 -16.9453 9.9636Z',
    knee: [-19.552018307203788, 9.484883141476923],
    tip: [-32, 15],
    femurOrigin: '100% 29.4118%',
    tibiaOrigin: '82.685% 30.0585%',
    femurLength: 21.7312,
    tibiaLength: 13.6150,
  },
  L4: {
    pivot: [-5, 11],
    femurD: 'M-3 -7 -3 -6 -5 -3 -8 0 -12 10 -12 13 -14 19 -14 20 -14.2676 21.2042 -11.2196 21.732 -11 21 -10 20 -10 17 -9 12 -7 11 -7 7 -6 5Z M-3 -7 -6 5 0 0Z',
    tibiaD: 'M-13.302 16.9059 -14 19 -14 20 -16 29 -16 36 -15 36 -14 31 -11 21 -10 20 -10 17.4777Z',
    knee: [-12.042114842776089, 19.35684597430476],
    tip: [-16, 36],
    femurOrigin: '100% 24.3631%',
    tibiaOrigin: '65.9648% 12.8361%',
    femurLength: 22.7969,
    tibiaLength: 17.1073,
  },
  R1: {
    pivot: [4, -8],
    femurD: 'M5 2 8 -3 8 -7 10 -10 9 -16 10 -22 10 -22.0675 7 -22.6611 7 -22 6 -22 6 -17 6 -13 5 -11 5 -7 4 -6Z M5 2 4 -6 0 0Z',
    tibiaD: 'M9.2872 -17.7232 10 -22 10 -24 9 -31 8 -36 8 -37 7 -36 7 -22 6 -22 6 -18.3737Z',
    knee: [7.810638959441749, -20.258064927006075],
    tip: [8, -37],
    femurOrigin: '0% 91.8901%',
    tibiaOrigin: '45.266% 86.8502%',
    femurLength: 21.7116,
    tibiaLength: 16.7430,
  },
  R2: {
    pivot: [4, -2],
    femurD: 'M5 2 4 1 7 -1 10 -1 19 -6 20 -8 26 -12 26.6528 -13.3057 25.1111 -15.0864 25 -15 24 -15 19 -11 16 -10 14 -7 5 -4Z M5 2 5 -4 0 0Z',
    tibiaD: 'M23.4406 -10.2937 26 -12 27 -14 31 -17 36 -21 36 -22 34 -22 25 -15 24 -15 21.2622 -12.8097Z',
    knee: [24.148665567697783, -12.83693327335623],
    tip: [36, -22],
    femurOrigin: '0% 88.2948%',
    tibiaOrigin: '19.5855% 78.2747%',
    femurLength: 27.3486,
    tibiaLength: 14.9805,
  },
  R3: {
    pivot: [5, 4],
    femurD: 'M4 1 13 8 17 9 20 12 22 12 22.3001 12.1334 23.0058 9.0035 23 9 22 8 18 7 15 4 13 3 8 -1 4 -4Z M4 1 4 -4 0 0Z',
    tibiaD: 'M18.2209 10.2209 20 12 22 12 31 16 32 16 33 15 28 12 23 9 22 8 18.8965 7.2241Z',
    knee: [20.585830426903826, 9.734077111342785],
    tip: [33, 15],
    femurOrigin: '0% 24.7933%',
    tibiaOrigin: '16.0019% 28.6008%',
    femurLength: 22.7712,
    tibiaLength: 13.4849,
  },
  R4: {
    pivot: [5, 11],
    femurD: 'M6 5 7 7 8 11 9 13 11 20 11.3404 20.3404 15 19.5121 15 18 13 13 12 10 8 0 6 -3 4 -6Z M6 5 4 -6 0 0Z',
    tibiaD: 'M9.9014 16.1548 11 20 12 21 14 30 14 31 15 36 16 36 16 28 15 20 15 18 13.8999 15.2498Z',
    knee: [12.586885793018325, 17.802604627141747],
    tip: [16, 36],
    femurOrigin: '0% 22.7787%',
    tibiaOrigin: '44.0345% 12.3026%',
    femurLength: 21.8028,
    tibiaLength: 18.5147,
  },
} as const satisfies Record<string, SpiderLegBone>;

export type SpiderBoneName = keyof typeof SPIDER_LEG_BONES;
