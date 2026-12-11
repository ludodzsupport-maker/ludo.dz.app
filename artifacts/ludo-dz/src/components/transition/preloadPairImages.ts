// Raster artwork shown on the Home / Mode pair. Mode's artwork is entirely
// inline SVG (five 64x64 mode icons + GamePiece SVGs), so there is nothing to
// decode for it: those SVGs are in the DOM the instant the screen mounts.
// Home uses <picture> (webp source + png fallback) for its two mascots and a
// plain <img> for the logo, so both variants are warmed. Decoded once, after
// the first paint; failures are deliberately ignored (the 300 ms safety in
// App.tsx is the backstop).
const PAIR_IMAGE_FILES = [
  "ludo-logo.png",
  "pawn-character.webp",
  "pawn-character.png",
  "pawn-character-female.webp",
  "pawn-character-female.png",
] as const;

let decodePromise: Promise<void> | null = null;

export function preloadPairImages(): Promise<void> {
  if (decodePromise) return decodePromise;

  const base = import.meta.env.BASE_URL;
  decodePromise = Promise.all(
    PAIR_IMAGE_FILES.map((file) => {
      const img = new Image();
      img.src = base + file;
      return typeof img.decode === "function"
        ? img.decode().catch(() => {})
        : Promise.resolve();
    })
  ).then(() => undefined);

  return decodePromise;
}
