/**
 * Generated articulated leg bones — DO NOT HAND-EDIT.
 *
 * Each rigid leg path from SPIDER_LEG_RIG is split at the knee line
 * perpendicular to the leg's medial centerline through the point of maximum
 * interior clearance (30–55% along from the stub junction). Both bones are
 * clipped at the knee line and completed with a **rotation-invariant joint
 * disc** of radius R (the silhouette clearance at the knee minus 0.001)
 * centred exactly on the hinge (kx, ky): a disc centred on the pivot is
 * unchanged by any tibia rotation, so the union stays ONE continuous limb —
 * the convex outline flows edge → tangent → arc → tangent → edge (C1)
 * across the whole 0–70° flexion range, the concave side forms the natural
 * joint crease, and no seam, gap or hole can appear. At rest the union is
 * exactly the original silhouette (pixel-identical, sample-verified).
 *
 * The hip sits at (0,0) in path space (the original stub apex), so the femur
 * rotates about the fill-box origin percentage below; the tibia hinges on the
 * knee with its own fill-box origin. Links: femurLength = |knee|,
 * tibiaLength = |tip − knee| — unchanged, so gait/IK plans and the rest
 * pose are untouched.
 *
 * Provenance: knee scan f ∈ [0.30, 0.55] along the centerline from the stub
 * junction (max interior clearance); origins resolved against the emitted
 * path bounding boxes — exactly how CSS transform-box: fill-box resolves
 * them at runtime.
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

export type SpiderBoneName = 'L1' | 'L2' | 'L3' | 'L4' | 'R1' | 'R2' | 'R3' | 'R4';

export const SPIDER_LEG_BONES = {
  L1: {
    pivot: [-4, -8],
    femurD: 'M-4 -5 -5 -7 -5 -11 -5 -12 -6 -17 -6 -21.5347 -9.918 -21.5079 -9 -16 -9 -11 -9 -10 -8 -7 -8 -3 -4 2Z M-4 -5 -4 2 0 0Z M-6.001 -21.5215A1.9414 1.9414 0 1 0 -9.8838 -21.5215A1.9414 1.9414 0 1 0 -6.001 -21.5215Z',
    tibiaD: 'M-6 -21.5347 -6 -22 -7 -31 -6 -36 -7 -37 -8 -36 -9 -28 -9 -24 -10 -22 -9.918 -21.5079Z M-6.001 -21.5215A1.9414 1.9414 0 1 0 -9.8838 -21.5215A1.9414 1.9414 0 1 0 -6.001 -21.5215Z',
    knee: [-7.942424320080952, -21.521453101903255],
    tip: [-7, -37],
    femurOrigin: '100% 92.1454%',
    tibiaOrigin: '51.4394% 88.8553%',
    femurLength: 22.9402,
    tibiaLength: 15.5072,
  },
  L2: {
    pivot: [-4, -2],
    femurD: 'M-4 -4 -6 -4 -14 -7 -16 -10 -18 -10 -22.4226 -14.4226 -24.4715 -11.0829 -21 -9 -19 -6 -16 -5 -15 -3 -10 -1 -4 1Z M-4 -4 -4 1 0 0Z M-21.5427 -12.7525A1.9044 1.9044 0 1 0 -25.3515 -12.7525A1.9044 1.9044 0 1 0 -21.5427 -12.7525Z',
    tibiaD: 'M-22.4226 -14.4226 -23 -15 -25 -15 -33 -22 -35 -22 -36 -21 -28 -14 -26 -12 -24.4715 -11.0829Z M-21.5427 -12.7525A1.9044 1.9044 0 1 0 -25.3515 -12.7525A1.9044 1.9044 0 1 0 -21.5427 -12.7525Z',
    knee: [-23.447142675096266, -12.752533499219126],
    tip: [-36, -21],
    femurOrigin: '100% 93.6131%',
    tibiaOrigin: '86.8274% 82.923%',
    femurLength: 26.6907,
    tibiaLength: 15.0198,
  },
  L3: {
    pivot: [-5, 4],
    femurD: 'M-3 -5 -8 -1 -12 3 -15 5 -17 6 -20.3405 7.6702 -18.8053 11.2035 -14 8 -12 8 -3 0Z M-3 -5 -3 0 0 0Z M-17.7088 9.4849A1.8432 1.8432 0 1 0 -21.3952 9.4849A1.8432 1.8432 0 1 0 -17.7088 9.4849Z',
    tibiaD: 'M-20.3405 7.6702 -21 8 -23 10 -32 15 -31 16 -28 14 -27 14 -21 12 -20 12 -18.8053 11.2035Z M-17.7088 9.4849A1.8432 1.8432 0 1 0 -21.3952 9.4849A1.8432 1.8432 0 1 0 -17.7088 9.4849Z',
    knee: [-19.552018307203788, 9.484883141476923],
    tip: [-32, 15],
    femurOrigin: '100% 30.6221%',
    tibiaOrigin: '87.1025% 22.0523%',
    femurLength: 21.7312,
    tibiaLength: 13.615,
  },
  L4: {
    pivot: [-5, 11],
    femurD: 'M-3 -7 -3 -6 -5 -3 -8 0 -12 10 -12 13 -14 19 -14 19.0178 -10 19.7105 -10 17 -9 12 -7 11 -7 7 -6 5Z M-3 -7 -6 5 0 0Z M-10.1443 19.3568A1.8978 1.8978 0 1 0 -13.9399 19.3568A1.8978 1.8978 0 1 0 -10.1443 19.3568Z',
    tibiaD: 'M-14 19.0178 -14 20 -16 29 -16 36 -15 36 -14 31 -11 21 -10 20 -10 19.7105Z M-10.1443 19.3568A1.8978 1.8978 0 1 0 -13.9399 19.3568A1.8978 1.8978 0 1 0 -10.1443 19.3568Z',
    knee: [-12.042114842776089, 19.35684597430476],
    tip: [-16, 36],
    femurOrigin: '100% 24.7747%',
    tibiaOrigin: '65.9648% 10.2357%',
    femurLength: 22.7969,
    tibiaLength: 17.1073,
  },
  R1: {
    pivot: [4, -8],
    femurD: 'M5 2 8 -3 8 -7 10 -10 9 -16 9.649 -19.8943 6 -20.6164 6 -17 6 -13 5 -11 5 -7 4 -6Z M5 2 4 -6 0 0Z M9.6202 -20.2581A1.8096 1.8096 0 1 0 6.001 -20.2581A1.8096 1.8096 0 1 0 9.6202 -20.2581Z',
    tibiaD: 'M9.649 -19.8943 10 -22 10 -24 9 -31 8 -36 8 -37 7 -36 7 -22 6 -22 6 -20.6164Z M9.6202 -20.2581A1.8096 1.8096 0 1 0 6.001 -20.2581A1.8096 1.8096 0 1 0 9.6202 -20.2581Z',
    knee: [7.810638959441749, -20.258064927006075],
    tip: [8, -37],
    femurOrigin: '0% 91.6901%',
    tibiaOrigin: '45.266% 90.2456%',
    femurLength: 21.7116,
    tibiaLength: 16.743,
  },
  R2: {
    pivot: [4, -2],
    femurD: 'M5 2 4 1 7 -1 10 -1 19 -6 20 -8 25.2856 -11.5238 22.9814 -14.1851 19 -11 16 -10 14 -7 5 -4Z M5 2 5 -4 0 0Z M25.871 -12.8369A1.7223 1.7223 0 1 0 22.4264 -12.8369A1.7223 1.7223 0 1 0 25.871 -12.8369Z',
    tibiaD: 'M25.2856 -11.5238 26 -12 27 -14 31 -17 36 -21 36 -22 34 -22 25 -15 24 -15 22.9814 -14.1851Z M25.871 -12.8369A1.7223 1.7223 0 1 0 22.4264 -12.8369A1.7223 1.7223 0 1 0 25.871 -12.8369Z',
    knee: [24.148665567697783, -12.83693327335623],
    tip: [36, -22],
    femurOrigin: '0% 87.9221%',
    tibiaOrigin: '12.6886% 84.1778%',
    femurLength: 27.3486,
    tibiaLength: 14.9805,
  },
  R3: {
    pivot: [5, 4],
    femurD: 'M4 1 13 8 17 9 20 12 20.075 12 21.0314 7.7578 18 7 15 4 13 3 8 -1 4 -4Z M4 1 4 -4 0 0Z M22.6013 9.7341A2.0155 2.0155 0 1 0 18.5703 9.7341A2.0155 2.0155 0 1 0 22.6013 9.7341Z',
    tibiaD: 'M20.075 12 22 12 31 16 32 16 33 15 28 12 23 9 22 8 21.0314 7.7578Z M22.6013 9.7341A2.0155 2.0155 0 1 0 18.5703 9.7341A2.0155 2.0155 0 1 0 22.6013 9.7341Z',
    knee: [20.585830426903826, 9.734077111342785],
    tip: [33, 15],
    femurOrigin: '0% 25%',
    tibiaOrigin: '13.9677% 24.3376%',
    femurLength: 22.7712,
    tibiaLength: 13.4849,
  },
  R4: {
    pivot: [5, 11],
    femurD: 'M6 5 7 7 8 11 9 13 10.5067 18.2734 14.7273 17.3182 13 13 12 10 8 0 6 -3 4 -6Z M6 5 4 -6 0 0Z M14.7154 17.8026A2.1285 2.1285 0 1 0 10.4584 17.8026A2.1285 2.1285 0 1 0 14.7154 17.8026Z',
    tibiaD: 'M10.5067 18.2734 11 20 12 21 14 30 14 31 15 36 16 36 16 28 15 20 15 18 14.7273 17.3182Z M14.7154 17.8026A2.1285 2.1285 0 1 0 10.4584 17.8026A2.1285 2.1285 0 1 0 14.7154 17.8026Z',
    knee: [12.586885793018325, 17.802604627141747],
    tip: [16, 36],
    femurOrigin: '0% 23.1382%',
    tibiaOrigin: '38.4094% 10.4719%',
    femurLength: 21.8028,
    tibiaLength: 18.5147,
  },
} as const satisfies Record<SpiderBoneName, SpiderLegBone>;
