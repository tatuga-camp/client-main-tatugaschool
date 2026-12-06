import type { NormalizedBox } from "./overlayMath";
import { iou } from "./faceGeometry";

export type TrackedFace = NormalizedBox & {
  /** Stable for as long as the same face stays in view. */
  id: number;
};

type Track = {
  id: number;
  box: NormalizedBox;
  hits: number;
  lastSeen: number;
};

/** A face must be seen this many times before it is shown at all. */
export const CONFIRM_HITS = 3;
/** A confirmed face survives this long unseen (a blink, a blurred frame). */
export const COAST_MS = 450;
/** An unconfirmed maybe-face is forgotten quickly so flukes never add up. */
export const TENTATIVE_MS = 400;
const SMOOTHING = 0.55;

function centreDistance(a: NormalizedBox, b: NormalizedBox): number {
  const dx = a.x + a.width / 2 - (b.x + b.width / 2);
  const dy = a.y + a.height / 2 - (b.y + b.height / 2);
  return Math.hypot(dx, dy);
}

function matches(track: NormalizedBox, det: NormalizedBox): boolean {
  if (iou(track, det) > 0.25) return true;
  // Small far-away faces barely overlap after a little movement; fall back to
  // "the centre moved less than half a box".
  return centreDistance(track, det) < Math.max(track.width, track.height) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Follows faces from frame to frame. It gives each face a stable id, smooths
 * the box so it doesn't jitter, hides one-frame flukes (a face must be seen
 * several times first) and bridges brief misses so boxes don't flicker.
 * Time-based, so it behaves the same on a fast laptop and a slow tablet.
 */
export function createFaceTracker() {
  let tracks: Track[] = [];
  let nextId = 1;

  return {
    update(detections: NormalizedBox[], now: number): TrackedFace[] {
      const free = new Set(detections.map((_, i) => i));

      for (const track of tracks) {
        let best = -1;
        let bestDist = Infinity;
        free.forEach((i) => {
          if (!matches(track.box, detections[i])) return;
          const d = centreDistance(track.box, detections[i]);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        });
        if (best === -1) continue;
        free.delete(best);
        const det = detections[best];
        track.box = {
          x: lerp(track.box.x, det.x, SMOOTHING),
          y: lerp(track.box.y, det.y, SMOOTHING),
          width: lerp(track.box.width, det.width, SMOOTHING),
          height: lerp(track.box.height, det.height, SMOOTHING),
        };
        track.hits += 1;
        track.lastSeen = now;
      }

      free.forEach((i) => {
        tracks.push({
          id: nextId++,
          box: detections[i],
          hits: 1,
          lastSeen: now,
        });
      });

      tracks = tracks.filter(
        (t) =>
          now - t.lastSeen <=
          (t.hits >= CONFIRM_HITS ? COAST_MS : TENTATIVE_MS),
      );

      return tracks
        .filter((t) => t.hits >= CONFIRM_HITS)
        .map((t) => ({ id: t.id, ...t.box }));
    },
    /** Every face being followed, including ones not yet confirmed — the
     *  detector re-checks all of them each frame. */
    all(): NormalizedBox[] {
      return tracks.map((t) => t.box);
    },
    reset() {
      tracks = [];
    },
  };
}

export type FaceTracker = ReturnType<typeof createFaceTracker>;
