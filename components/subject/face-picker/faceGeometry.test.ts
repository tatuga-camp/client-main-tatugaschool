import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acceptFace,
  dedupeFaces,
  faceSquare,
  followRegion,
  scanTiles,
  MIN_FACE_SCORE,
  type RawFace,
} from "./faceGeometry.ts";

const FULL = { x: 0, y: 0, width: 1, height: 1 };
const W = 1920;
const H = 1080;

/** A clear, frontal face in the middle of a square region. */
function frontal(overrides: Partial<RawFace> = {}): RawFace {
  return {
    box: { x: 0.35, y: 0.35, width: 0.3, height: 0.3 },
    keypoints: [
      { x: 0.44, y: 0.45 }, // right eye
      { x: 0.56, y: 0.45 }, // left eye
      { x: 0.5, y: 0.52 }, // nose
      { x: 0.5, y: 0.59 }, // mouth
      { x: 0.37, y: 0.47 }, // right ear
      { x: 0.63, y: 0.47 }, // left ear
    ],
    score: 0.92,
    ...overrides,
  };
}

// A square (in pixels) region of the 1920x1080 frame.
const REGION = { x: 0.25, y: 0.25, width: 384 / W, height: 384 / H };

test("accepts a clear frontal face and maps it into frame coordinates", () => {
  const face = acceptFace(frontal(), REGION, W, H);
  assert.ok(face);
  assert.ok(Math.abs(face.box.x - (0.25 + 0.35 * (384 / W))) < 1e-9);
  assert.ok(Math.abs(face.box.y - (0.25 + 0.35 * (384 / H))) < 1e-9);
  // Square in the region → square in frame pixels.
  assert.ok(Math.abs(face.box.width * W - face.box.height * H) < 1e-6);
});

test("ignores a face the model is not sure about", () => {
  assert.equal(
    acceptFace(frontal({ score: MIN_FACE_SCORE - 0.01 }), REGION, W, H),
    null,
  );
});

test("ignores a face cut off by the edge of the searched region", () => {
  const raw = frontal();
  raw.keypoints[5] = { x: 1.02, y: 0.47 }; // left ear outside the image
  assert.equal(acceptFace(raw, REGION, W, H), null);
});

test("ignores a face cut off by the edge of the camera frame", () => {
  const raw = frontal({ box: { x: -0.1, y: 0.35, width: 0.3, height: 0.3 } });
  assert.equal(acceptFace(raw, FULL, W, W), null);
});

test("ignores a profile (eyes almost on top of each other)", () => {
  const raw = frontal();
  raw.keypoints[0] = { x: 0.49, y: 0.45 };
  raw.keypoints[1] = { x: 0.52, y: 0.45 };
  assert.equal(acceptFace(raw, REGION, W, H), null);
});

test("ignores a face too small to be trusted", () => {
  const tiny = { x: 0.5, y: 0.5, width: 60 / W, height: 60 / H };
  // 0.3 of a 60px region = an 18px face.
  assert.equal(acceptFace(frontal(), tiny, W, H), null);
});

test("ignores an upside-down or scrambled landmark layout", () => {
  const raw = frontal();
  raw.keypoints[3] = { x: 0.5, y: 0.4 }; // mouth above the eyes
  assert.equal(acceptFace(raw, REGION, W, H), null);
});

test("dedupeFaces keeps the most confident copy of the same face", () => {
  const a = { box: { x: 0.4, y: 0.4, width: 0.05, height: 0.09 }, score: 0.8 };
  const b = { box: { x: 0.405, y: 0.41, width: 0.05, height: 0.09 }, score: 0.9 };
  const far = { box: { x: 0.1, y: 0.1, width: 0.05, height: 0.09 }, score: 0.85 };
  const out = dedupeFaces([a, b, far]);
  assert.equal(out.length, 2);
  assert.equal(out[0].score, 0.9);
  assert.equal(out[1].score, 0.85);
});

test("faceSquare is a true pixel square containing the whole face box", () => {
  const face = { x: 0.5, y: 0.4, width: 100 / W, height: 100 / H };
  const sq = faceSquare(face, W, H);
  assert.ok(Math.abs(sq.width * W - sq.height * H) < 1e-6);
  assert.ok(sq.width * W > 100 * 1.5);
  assert.ok(sq.x <= face.x && sq.y <= face.y);
  assert.ok(sq.x + sq.width >= face.x + face.width);
  assert.ok(sq.y + sq.height >= face.y + face.height);
});

test("faceSquare slides inside the frame at an edge instead of shrinking", () => {
  const face = { x: 0, y: 0, width: 100 / W, height: 100 / H };
  const sq = faceSquare(face, W, H);
  assert.equal(sq.x, 0);
  assert.equal(sq.y, 0);
  assert.ok(Math.abs(sq.width * W - sq.height * H) < 1e-6);
  assert.ok(sq.width * W > 100 * 1.5);
});

test("scanTiles: every tile is a pixel square inside the frame", () => {
  const tiles = scanTiles(W, H);
  assert.ok(tiles.length > 50);
  for (const t of tiles) {
    assert.ok(Math.abs(t.width * W - t.height * H) < 1e-6);
    assert.ok(t.x >= 0 && t.y >= 0);
    assert.ok(t.x + t.width <= 1 + 1e-9 && t.y + t.height <= 1 + 1e-9);
  }
  // The shuffled order is a permutation — no tile dropped or repeated.
  assert.equal(new Set(tiles.map((t) => `${t.x},${t.y},${t.width}`)).size, tiles.length);
});

test("scanTiles: any small face lies whole inside at least one small tile", () => {
  const small = scanTiles(W, H).filter((t) => Math.round(t.width * W) === 192);
  const face = 80; // px, the largest face the small tiles are responsible for
  for (let y = 0; y <= H - face; y += 37) {
    for (let x = 0; x <= W - face; x += 41) {
      const covered = small.some(
        (t) =>
          t.x * W <= x &&
          t.y * H <= y &&
          (t.x + t.width) * W >= x + face &&
          (t.y + t.height) * H >= y + face,
      );
      assert.ok(covered, `face at ${x},${y} not covered`);
    }
  }
});

test("scanTiles copes with a frame smaller than a tile", () => {
  const tiles = scanTiles(160, 120);
  for (const t of tiles) {
    assert.ok(t.x + t.width <= 1 + 1e-9 && t.y + t.height <= 1 + 1e-9);
  }
});

test("followRegion is a pixel square around the head, kept inside the frame", () => {
  const head = { x: 0.95, y: 0.02, width: 120 / W, height: 120 / H };
  const r = followRegion(head, W, H);
  assert.ok(Math.abs(r.width * W - r.height * H) < 1e-6);
  assert.ok(r.width * W >= 120 * 1.5);
  assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 1 + 1e-9);
});
