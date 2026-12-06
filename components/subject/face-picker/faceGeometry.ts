import type { NormalizedBox } from "./overlayMath";

/** A point normalized (0..1) to whatever image it was detected in. */
export type Point = { x: number; y: number };

/** One raw face-model detection, in the coordinates of the image it ran on. */
export type RawFace = {
  /** Normalized to the searched image (the crop, not the camera frame). */
  box: NormalizedBox;
  /** BlazeFace order: right eye, left eye, nose tip, mouth, right ear, left ear. */
  keypoints: Point[];
  score: number;
};

/** A face accepted as "definitely a whole face", in camera-frame coordinates. */
export type FaceCandidate = { box: NormalizedBox; score: number };

/** Below this the model is guessing; an unsure face is ignored, not shown. */
export const MIN_FACE_SCORE = 0.75;
/** Faces smaller than this many source pixels are too coarse to trust. */
export const MIN_FACE_PX = 24;
/**
 * Eye distance as a fraction of the face-box width. A face looking at the
 * camera sits near 0.4; a profile collapses toward 0, so this rejects heads
 * turned too far for the whole face to be visible.
 */
export const MIN_EYE_SPAN = 0.2;
/** How much bigger than the face box the square is, so it holds hair + chin. */
export const HEAD_SCALE = 1.9;
/** The head's centre sits above the face box's centre by this much of the box. */
export const HEAD_LIFT = 0.1;

const EDGE = 0.01;

function inside(p: Point, lo: number, hi: number): boolean {
  return p.x >= lo && p.x <= hi && p.y >= lo && p.y <= hi;
}

/**
 * The face model only recognises a face that fills roughly 17%–70% of the
 * image it is shown, so one look at the whole frame only finds people sitting
 * right at the camera. To see the back row we show it the frame again in
 * zoomed-in square tiles. Each size covers a band of face sizes; neighbours
 * overlap by enough that any face lies whole inside at least one tile.
 */
export const TILE_SIZES = [192, 448];
const TILE_STEP = 0.55;

function tileOrigins(length: number, size: number): number[] {
  if (length <= size) return [0];
  const step = size * TILE_STEP;
  const count = Math.ceil((length - size) / step) + 1;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    out.push(Math.round(((length - size) * i) / (count - 1)));
  }
  return out;
}

/**
 * Every zoomed-in tile for a frame, as normalized boxes that are square in
 * pixels. The list is ordered so consecutive tiles are far apart: scanning a
 * few per frame then covers the whole picture evenly instead of crawling
 * across it row by row.
 */
export function scanTiles(
  frameWidth: number,
  frameHeight: number,
): NormalizedBox[] {
  const tiles: NormalizedBox[] = [];
  for (const wanted of TILE_SIZES) {
    const size = Math.min(wanted, frameWidth, frameHeight);
    for (const top of tileOrigins(frameHeight, size)) {
      for (const left of tileOrigins(frameWidth, size)) {
        tiles.push({
          x: left / frameWidth,
          y: top / frameHeight,
          width: size / frameWidth,
          height: size / frameHeight,
        });
      }
    }
  }
  // Visit in strides of ~61.8% of the list (coprime with its length), which
  // spreads successive tiles across both the picture and the tile sizes.
  const n = tiles.length;
  let stride = Math.max(1, Math.round(n * 0.618));
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  while (gcd(stride, n) !== 1) stride++;
  return tiles.map((_, i) => tiles[(i * stride) % n]);
}

/**
 * Where to re-check a face we are already following: a pixel-square window
 * around its head square, sized so the face fills about a third of it — the
 * model's sweet spot — with room for the student to move between frames.
 */
export function followRegion(
  headSquare: NormalizedBox,
  frameWidth: number,
  frameHeight: number,
): NormalizedBox {
  const side = Math.min(
    Math.max(headSquare.width * frameWidth * 1.6, 96),
    frameWidth,
    frameHeight,
  );
  const cx = (headSquare.x + headSquare.width / 2) * frameWidth;
  const cy = (headSquare.y + headSquare.height / 2) * frameHeight;
  const left = Math.max(0, Math.min(frameWidth - side, cx - side / 2));
  const top = Math.max(0, Math.min(frameHeight - side, cy - side / 2));
  return {
    x: left / frameWidth,
    y: top / frameHeight,
    width: side / frameWidth,
    height: side / frameHeight,
  };
}

/**
 * Decide whether a raw detection is a whole, clearly visible face and, if so,
 * map it from its search region into camera-frame coordinates. Returns null
 * for anything doubtful — the picker would rather miss a face than box a
 * poster, a hand or half a head.
 */
export function acceptFace(
  face: RawFace,
  region: NormalizedBox,
  frameWidth: number,
  frameHeight: number,
): FaceCandidate | null {
  if (face.score < MIN_FACE_SCORE) return null;
  if (face.keypoints.length < 6) return null;

  // Every landmark (eyes, nose, mouth, both ears) must be inside the searched
  // image: a landmark on or past the border means the face is cut off there.
  if (!face.keypoints.every((p) => inside(p, EDGE, 1 - EDGE))) return null;

  const box: NormalizedBox = {
    x: region.x + face.box.x * region.width,
    y: region.y + face.box.y * region.height,
    width: face.box.width * region.width,
    height: face.box.height * region.height,
  };
  // The face itself must be fully in the camera frame.
  if (
    box.x < -EDGE ||
    box.y < -EDGE ||
    box.x + box.width > 1 + EDGE ||
    box.y + box.height > 1 + EDGE
  ) {
    return null;
  }

  const wPx = box.width * frameWidth;
  const hPx = box.height * frameHeight;
  if (Math.min(wPx, hPx) < MIN_FACE_PX) return null;
  // Faces are roughly square; a stretched box is a mis-detection.
  const ratio = wPx / hPx;
  if (ratio < 0.6 || ratio > 1.6) return null;

  const [rightEye, leftEye, nose, mouth] = face.keypoints;
  const eyeSpan = Math.abs(leftEye.x - rightEye.x) / face.box.width;
  if (eyeSpan < MIN_EYE_SPAN) return null;
  // Upright and facing us: the nose sits between the eyes horizontally, and
  // eyes → nose → mouth run top to bottom.
  const eyeLo = Math.min(leftEye.x, rightEye.x);
  const eyeHi = Math.max(leftEye.x, rightEye.x);
  const slack = (eyeHi - eyeLo) * 0.25;
  if (nose.x < eyeLo - slack || nose.x > eyeHi + slack) return null;
  const eyeY = (leftEye.y + rightEye.y) / 2;
  if (!(eyeY < nose.y && nose.y < mouth.y)) return null;

  return { box, score: face.score };
}

export function iou(a: NormalizedBox, b: NormalizedBox): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  if (inter <= 0) return 0;
  return inter / (a.width * a.height + b.width * b.height - inter);
}

function centreInside(a: NormalizedBox, b: NormalizedBox): boolean {
  const cx = a.x + a.width / 2;
  const cy = a.y + a.height / 2;
  return cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height;
}

/**
 * The same face is often found twice (whole-frame pass + a person's region, or
 * two overlapping people). Keep the most confident copy of each.
 */
export function dedupeFaces(faces: FaceCandidate[]): FaceCandidate[] {
  const kept: FaceCandidate[] = [];
  for (const f of [...faces].sort((a, b) => b.score - a.score)) {
    const dup = kept.some(
      (k) =>
        iou(k.box, f.box) > 0.3 ||
        centreInside(f.box, k.box) ||
        centreInside(k.box, f.box),
    );
    if (!dup) kept.push(f);
  }
  return kept;
}

/**
 * Grow a face box into a square (in real pixels, so it is square on screen and
 * in the snapshot) that holds the whole head — hair, ears and chin. Near a
 * frame edge the square slides inward instead of shrinking, so it stays square
 * and never crops outside the picture.
 */
export function faceSquare(
  face: NormalizedBox,
  frameWidth: number,
  frameHeight: number,
): NormalizedBox {
  const wPx = face.width * frameWidth;
  const hPx = face.height * frameHeight;
  const base = Math.max(wPx, hPx);
  const side = Math.min(base * HEAD_SCALE, frameWidth, frameHeight);
  const cx = (face.x + face.width / 2) * frameWidth;
  const cy = (face.y + face.height / 2) * frameHeight - base * HEAD_LIFT;
  const left = Math.max(0, Math.min(frameWidth - side, cx - side / 2));
  const top = Math.max(0, Math.min(frameHeight - side, cy - side / 2));
  return {
    x: left / frameWidth,
    y: top / frameHeight,
    width: side / frameWidth,
    height: side / frameHeight,
  };
}
