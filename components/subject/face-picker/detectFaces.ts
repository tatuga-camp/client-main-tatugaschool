import type { Detection, FaceDetector } from "@mediapipe/tasks-vision";
import type { NormalizedBox } from "./overlayMath";
import {
  acceptFace,
  dedupeFaces,
  followRegion,
  scanTiles,
  type FaceCandidate,
  type RawFace,
} from "./faceGeometry";

/** Side of the square every zoomed region is resampled to for the model. */
const REGION_SIZE = 192;
/** Time spent each frame sweeping new tiles, on top of following known faces… */
const SCAN_BUDGET_MS = 14;
/** …but always scan at least this many, so slow devices still make progress. */
const MIN_TILES_PER_FRAME = 6;
const MAX_FOLLOWED = 48;

const FULL_FRAME: NormalizedBox = { x: 0, y: 0, width: 1, height: 1 };

export type FacePipeline = {
  faces: FaceDetector;
  /** Scratch canvas the zoomed regions are drawn into. */
  region: HTMLCanvasElement;
  /** Scan tiles for the current frame size, and where the sweep has got to. */
  tiles: NormalizedBox[];
  tilesFor: string;
  cursor: number;
};

export function createFacePipeline(faces: FaceDetector): FacePipeline {
  const region = document.createElement("canvas");
  region.width = REGION_SIZE;
  region.height = REGION_SIZE;
  return { faces, region, tiles: [], tilesFor: "", cursor: 0 };
}

function toRawFaces(
  detections: Detection[],
  width: number,
  height: number,
): RawFace[] {
  const out: RawFace[] = [];
  for (const d of detections) {
    const b = d.boundingBox;
    if (!b) continue;
    out.push({
      box: {
        x: b.originX / width,
        y: b.originY / height,
        width: b.width / width,
        height: b.height / height,
      },
      keypoints: (d.keypoints ?? []).map((k) => ({ x: k.x, y: k.y })),
      score: d.categories[0]?.score ?? 0,
    });
  }
  return out;
}

/**
 * Find whole, clearly visible faces in one camera frame.
 *
 * Each frame does three things with the same face model:
 *  1. looks at the whole frame (catches people close to the camera);
 *  2. re-checks, zoomed in, every face it is already following, so known
 *     faces are confirmed and tracked every single frame;
 *  3. spends what time is left sweeping zoomed-in tiles across the picture to
 *     discover new faces — a full sweep takes around a second.
 *
 * `following` is the head squares of the faces currently being tracked.
 */
export function detectFaces(
  pipeline: FacePipeline,
  frame: HTMLCanvasElement,
  following: NormalizedBox[],
): FaceCandidate[] {
  const fw = frame.width;
  const fh = frame.height;
  if (fw === 0 || fh === 0) return [];
  const ctx = pipeline.region.getContext("2d");
  if (!ctx) return [];
  const found: FaceCandidate[] = [];

  const lookAt = (region: NormalizedBox) => {
    ctx.drawImage(
      frame,
      region.x * fw,
      region.y * fh,
      region.width * fw,
      region.height * fh,
      0,
      0,
      REGION_SIZE,
      REGION_SIZE,
    );
    const raws = toRawFaces(
      pipeline.faces.detect(pipeline.region).detections,
      REGION_SIZE,
      REGION_SIZE,
    );
    for (const raw of raws) {
      const face = acceptFace(raw, region, fw, fh);
      if (face) found.push(face);
    }
  };

  for (const raw of toRawFaces(pipeline.faces.detect(frame).detections, fw, fh)) {
    const face = acceptFace(raw, FULL_FRAME, fw, fh);
    if (face) found.push(face);
  }

  for (const box of following.slice(0, MAX_FOLLOWED)) {
    lookAt(followRegion(box, fw, fh));
  }

  const key = `${fw}x${fh}`;
  if (pipeline.tilesFor !== key) {
    pipeline.tiles = scanTiles(fw, fh);
    pipeline.tilesFor = key;
    pipeline.cursor = 0;
  }
  const { tiles } = pipeline;
  const scanStarted = performance.now();
  for (let scanned = 0; scanned < tiles.length; scanned++) {
    if (
      scanned >= MIN_TILES_PER_FRAME &&
      performance.now() - scanStarted > SCAN_BUDGET_MS
    ) {
      break;
    }
    lookAt(tiles[pipeline.cursor]);
    pipeline.cursor = (pipeline.cursor + 1) % tiles.length;
  }

  return dedupeFaces(found);
}
