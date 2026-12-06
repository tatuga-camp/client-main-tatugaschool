import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createFaceTracker,
  CONFIRM_HITS,
  COAST_MS,
  TENTATIVE_MS,
} from "./faceTracker.ts";

const A = { x: 0.2, y: 0.2, width: 0.1, height: 0.1 };
const B = { x: 0.7, y: 0.5, width: 0.1, height: 0.1 };

test("a face is hidden until it has been seen several times", () => {
  const tracker = createFaceTracker();
  for (let i = 1; i < CONFIRM_HITS; i++) {
    assert.equal(tracker.update([A], i * 30).length, 0);
  }
  assert.equal(tracker.update([A], CONFIRM_HITS * 30).length, 1);
});

test("a one-frame fluke never shows and is forgotten", () => {
  const tracker = createFaceTracker();
  tracker.update([A], 0);
  assert.equal(tracker.update([], 30).length, 0);
  assert.equal(tracker.update([], TENTATIVE_MS + 31).length, 0);
  assert.equal(tracker.all().length, 0);
});

test("a confirmed face keeps its id as it moves", () => {
  const tracker = createFaceTracker();
  let out = [] as ReturnType<typeof tracker.update>;
  for (let i = 0; i < CONFIRM_HITS; i++) out = tracker.update([A], i * 30);
  const id = out[0].id;
  const moved = { ...A, x: A.x + 0.02 };
  out = tracker.update([moved], 200);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, id);
  // Smoothed: between the old and new position.
  assert.ok(out[0].x > A.x && out[0].x < moved.x);
});

test("a confirmed face survives a brief miss, then expires", () => {
  const tracker = createFaceTracker();
  for (let i = 0; i < CONFIRM_HITS; i++) tracker.update([A], i * 30);
  const last = (CONFIRM_HITS - 1) * 30;
  assert.equal(tracker.update([], last + COAST_MS - 1).length, 1);
  assert.equal(tracker.update([], last + COAST_MS + 1).length, 0);
});

test("two faces get different ids and stay apart", () => {
  const tracker = createFaceTracker();
  let out = [] as ReturnType<typeof tracker.update>;
  for (let i = 0; i < CONFIRM_HITS; i++) out = tracker.update([A, B], i * 30);
  assert.equal(out.length, 2);
  assert.notEqual(out[0].id, out[1].id);
  // Order of detections flipping must not swap identities.
  const again = tracker.update([B, A], 200);
  const byId = new Map(again.map((f) => [f.id, f]));
  assert.ok(Math.abs(byId.get(out[0].id)!.x - A.x) < 0.01);
  assert.ok(Math.abs(byId.get(out[1].id)!.x - B.x) < 0.01);
});
