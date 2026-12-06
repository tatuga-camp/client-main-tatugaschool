import { test } from "node:test";
import assert from "node:assert/strict";
import { toPixelBox } from "./overlayMath.ts";

test("scales a normalized box to pixels (not mirrored)", () => {
  const px = toPixelBox(
    { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
    1000,
    500,
    false,
  );
  assert.deepEqual(px, { left: 100, top: 100, width: 300, height: 200 });
});

test("mirrors horizontally for selfie view", () => {
  const px = toPixelBox(
    { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
    1000,
    500,
    true,
  );
  assert.deepEqual(px, { left: 600, top: 100, width: 300, height: 200 });
});

test("a centered box is unchanged horizontally by mirroring", () => {
  const box = { x: 0.4, y: 0, width: 0.2, height: 1 };
  const plain = toPixelBox(box, 1000, 500, false);
  const mirrored = toPixelBox(box, 1000, 500, true);
  // Symmetric about the centre line; allow for floating-point drift.
  assert.ok(Math.abs(plain.left - mirrored.left) < 1e-9);
});
