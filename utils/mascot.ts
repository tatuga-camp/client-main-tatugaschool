// Animated mascot avatars: which avatar photos have a mascot, how many cards
// may idle-animate at once, and a tiny bus so a score anywhere in the app can
// make that student's mascot react.

/**
 * One animation in both transparent formats: VP9 WebM for Chrome, Edge and
 * Firefox, HEVC-with-alpha MOV for Safari and every iOS browser.
 */
export type MascotClip = { webm: string; hevc: string };

export type MascotClips = {
  /** Still image shown until a clip is loaded, and between plays. */
  poster: string;
  /**
   * Celebration clips, also used for hover and idle plays. Every clip's first
   * and last frames match the poster.
   */
  happy: MascotClip[];
  /** Played for a negative score only; never on hover or idle. */
  sad: MascotClip[];
};

export type MascotMood = "happy" | "sad";

export type MascotVideoFormat = keyof MascotClip;

// Served from R2 (zero egress) rather than the Netlify deploy. Clips are
// fetched cross-origin, so the bucket's CORS must allow the app origin.
// `next dev` loads mascots from the development bucket, so new art can be
// tried there first. Builds and tests use production.
const STORAGE_HOST =
  process.env.NODE_ENV === "development"
    ? "development-storage.tatugaschool.com"
    : "storage.tatugaschool.com";
const MASCOT_BASE = `https://${STORAGE_HOST}/AVATAR/animation`;
const clip = (folder: string, name: string): MascotClip => {
  const base = `${MASCOT_BASE}/${folder}/${encodeURIComponent(name)}`;
  return { webm: `${base}.webm`, hevc: `${base}.mov` };
};

const poster = (folder: string) => `${MASCOT_BASE}/${folder}/original.png`;

/** The picture a `photo` field stores for built-in mascot `n` (1-based). */
export const mascotAvatarUrl = (n: number) => poster(`mascot_${n}`);

// Before the photo migration a mascot's picture was a second copy of the same
// drawing at AVATAR/<n>.png. Rows and cached responses may still carry it, so
// it is read as the mascot's poster. Remove once no row holds the old path.
const LEGACY_AVATAR =
  /^https:\/\/storage\.tatugaschool\.com\/AVATAR\/(\d+)\.png$/;
// Only the first 20 mascots ever had a legacy copy; later ones never did.
const LEGACY_AVATAR_COUNT = 20;

// A mascot's poster on either bucket. A row saved from a local dev session
// holds the development host and a production row holds the production one;
// both are the same mascot whichever bucket this build loads from.
const MASCOT_POSTER =
  /^https:\/\/(?:development-)?storage\.tatugaschool\.com\/AVATAR\/animation\/mascot_(\d+)\/original\.png$/;

/**
 * A photo URL with a mascot path, legacy or from the other bucket, rewritten
 * to the one this build uses.
 */
export function canonicalPhoto(photo: string): string {
  const match = LEGACY_AVATAR.exec(photo);
  const n = match ? Number(match[1]) : 0;
  if (n >= 1 && n <= LEGACY_AVATAR_COUNT) return mascotAvatarUrl(n);
  const found = MASCOT_POSTER.exec(photo);
  return found ? mascotAvatarUrl(Number(found[1])) : photo;
}

// Keyed on the mascot's poster, which is also the student's `photo`.
const MASCOTS: Record<string, MascotClips> = {
  [mascotAvatarUrl(16)]: {
    poster: poster("mascot_16"),
    happy: [
      clip("mascot_16", "Jumps for joy"),
      clip("mascot_16", "Laughs out loud"),
      clip("mascot_16", "Be quiet gesture"),
      clip("mascot_16", "Doing The 6-7"),
    ],
    sad: [clip("mascot_16", "Thumbs down gesture")],
  },
  [mascotAvatarUrl(1)]: {
    poster: poster("mascot_1"),
    happy: [
      clip("mascot_1", "Does a happy dance"),
      clip("mascot_1", "Waves hello"),
      clip("mascot_1", "Doing The 6-7"),
    ],
    sad: [clip("mascot_1", "Shakes its head no")],
  },
  [mascotAvatarUrl(2)]: {
    poster: poster("mascot_2"),
    happy: [
      clip("mascot_2", "Be quiet gesture"),
      clip("mascot_2", "Laughs out loud"),
      clip("mascot_2", "Doing The 6-7"),
    ],
    sad: [clip("mascot_2", "Thumbs down")],
  },
  [mascotAvatarUrl(3)]: {
    poster: poster("mascot_3"),
    happy: [
      clip("mascot_3", "Does a happy dance"),
      clip("mascot_3", "Laughs out loud"),
      clip("mascot_3", "Doing The 6-7"),
    ],
    sad: [clip("mascot_3", "Thumbs down")],
  },
  [mascotAvatarUrl(4)]: {
    poster: poster("mascot_4"),
    happy: [
      clip("mascot_4", "Does a happy dance"),
      clip("mascot_4", "Waves hello"),
      clip("mascot_4", "Doing The 6-7"),
    ],
    sad: [clip("mascot_4", "Thumbs down")],
  },
  [mascotAvatarUrl(5)]: {
    poster: poster("mascot_5"),
    happy: [
      clip("mascot_5", "Does a happy dance"),
      clip("mascot_5", "Waves hello"),
      clip("mascot_5", "Doing The 6-7"),
    ],
    sad: [clip("mascot_5", "Thumbs down")],
  },
  [mascotAvatarUrl(6)]: {
    poster: poster("mascot_6"),
    happy: [
      clip("mascot_6", "Does a happy dance"),
      clip("mascot_6", "Waves hello"),
      clip("mascot_6", "Doing The 6-7"),
    ],
    sad: [clip("mascot_6", "Thumbs down")],
  },
  [mascotAvatarUrl(7)]: {
    poster: poster("mascot_7"),
    happy: [
      clip("mascot_7", "Does a happy dance"),
      clip("mascot_7", "Does a The 67"),
      clip("mascot_7", "Waves hello"),
    ],
    sad: [clip("mascot_7", "Thumbs down")],
  },
  [mascotAvatarUrl(8)]: {
    poster: poster("mascot_8"),
    happy: [
      clip("mascot_8", "Does a happy dance"),
      clip("mascot_8", "Laughs out loud"),
      clip("mascot_8", "Doing The 6-7"),
    ],
    sad: [clip("mascot_8", "Shakes its head no")],
  },
  [mascotAvatarUrl(9)]: {
    poster: poster("mascot_9"),
    happy: [
      clip("mascot_9", "Does a happy dance"),
      clip("mascot_9", "Laughs out loud"),
      clip("mascot_9", "Doing The 6-7"),
    ],
    sad: [clip("mascot_9", "Thumbs down")],
  },
  [mascotAvatarUrl(10)]: {
    poster: poster("mascot_10"),
    happy: [
      clip("mascot_10", "Does a happy dance"),
      clip("mascot_10", "Waves hello"),
      clip("mascot_10", "Doing The 6-7"),
    ],
    sad: [clip("mascot_10", "Thumbs down")],
  },
  [mascotAvatarUrl(11)]: {
    poster: poster("mascot_11"),
    happy: [
      clip("mascot_11", "Does a funny dance"),
      clip("mascot_11", "Does smart show-off pose"),
      clip("mascot_11", "Doing The 6-7"),
    ],
    sad: [clip("mascot_11", "Thumbs down")],
  },
  [mascotAvatarUrl(12)]: {
    poster: poster("mascot_12"),
    happy: [
      clip("mascot_12", "Does a happy dance"),
      clip("mascot_12", "Does cute pose"),
      clip("mascot_12", "Doing The 6-7"),
    ],
    sad: [clip("mascot_12", "Thumbs down")],
  },
  [mascotAvatarUrl(13)]: {
    poster: poster("mascot_13"),
    happy: [
      clip("mascot_13", "Does a smart cool"),
      clip("mascot_13", "Jumps for joy"),
      clip("mascot_13", "Doing The 6-7"),
    ],
    sad: [clip("mascot_13", "Thumbs down")],
  },
  [mascotAvatarUrl(14)]: {
    poster: poster("mascot_14"),
    happy: [
      clip("mascot_14", "Spin and say hello"),
      clip("mascot_14", "Does a happy dance"),
      clip("mascot_14", "Does a B-boy dance"),
      clip("mascot_14", "Doing The 6-7"),
    ],
    sad: [clip("mascot_14", "Thumbs down")],
  },
  [mascotAvatarUrl(15)]: {
    poster: poster("mascot_15"),
    happy: [
      clip("mascot_15", "Jumps for joy"),
      clip("mascot_15", "Laughs out loud"),
      clip("mascot_15", "Doing The 6-7"),
    ],
    sad: [clip("mascot_15", "Thumbs down")],
  },
  [mascotAvatarUrl(17)]: {
    poster: poster("mascot_17"),
    happy: [
      clip("mascot_17", "Does a cute funny"),
      clip("mascot_17", "Nods yes with happy"),
      clip("mascot_17", "Doing The 6-7"),
    ],
    sad: [clip("mascot_17", "Thumbs down")],
  },
  [mascotAvatarUrl(18)]: {
    poster: poster("mascot_18"),
    happy: [
      clip("mascot_18", "Waves hello"),
      clip("mascot_18", "Does a cute dance"),
      clip("mascot_18", "Doing The 6-7"),
    ],
    sad: [clip("mascot_18", "Thumbs down")],
  },
  [mascotAvatarUrl(19)]: {
    poster: poster("mascot_19"),
    happy: [
      clip("mascot_19", "Do muslim greet gesture"),
      clip("mascot_19", "Jumps for joy"),
      clip("mascot_19", "Doing The 6-7"),
    ],
    sad: [clip("mascot_19", "Thumbs down")],
  },
  [mascotAvatarUrl(20)]: {
    poster: poster("mascot_20"),
    happy: [
      clip("mascot_20", "Do muslim greet gesture"),
      clip("mascot_20", "Does a happy Thai"),
      clip("mascot_20", "Doing The 6-7"),
    ],
    sad: [clip("mascot_20", "Say no with strong")],
  },
  [mascotAvatarUrl(21)]: {
    poster: poster("mascot_21"),
    happy: [clip("mascot_21", "Does a happy dance")],
    sad: [clip("mascot_21", "Say no with hands")],
  },
  [mascotAvatarUrl(22)]: {
    poster: poster("mascot_22"),
    happy: [
      clip("mascot_22", "Do Thai dance with"),
      clip("mascot_22", "Does a crazy dance"),
    ],
    sad: [clip("mascot_22", "Say no with thump")],
  },
  [mascotAvatarUrl(23)]: {
    poster: poster("mascot_23"),
    happy: [
      clip("mascot_23", "Act like a cute"),
      clip("mascot_23", "Does a B-boy dance"),
    ],
    sad: [clip("mascot_23", "Does a sad face")],
  },
  [mascotAvatarUrl(24)]: {
    poster: poster("mascot_24"),
    happy: [
      clip("mascot_24", "Act cool and smart"),
      clip("mascot_24", "Does a B-boy dance"),
    ],
    sad: [clip("mascot_24", "Cry like a baby")],
  },
  [mascotAvatarUrl(25)]: {
    poster: poster("mascot_25"),
    happy: [
      clip("mascot_25", "Do K-pop dance"),
      clip("mascot_25", "Jumping like a frog"),
    ],
    sad: [clip("mascot_25", "Cry like a baby")],
  },
  [mascotAvatarUrl(26)]: {
    poster: poster("mascot_26"),
    happy: [
      clip("mascot_26", "Do moon walk"),
      clip("mascot_26", "Laugh out loud"),
    ],
    sad: [clip("mascot_26", "Cry like a baby")],
  },
  [mascotAvatarUrl(27)]: {
    poster: poster("mascot_27"),
    happy: [
      clip("mascot_27", "Act smart and cute"),
      clip("mascot_27", "Do K-pop dance"),
    ],
    sad: [clip("mascot_27", "Cry like a baby")],
  },
};

export function mascotForPhoto(photo: string | undefined): MascotClips | null {
  if (!photo) return null;
  const key = canonicalPhoto(photo);
  // Own keys only: "constructor" or "toString" is not a mascot.
  if (!Object.prototype.hasOwnProperty.call(MASCOTS, key)) return null;
  return MASCOTS[key];
}

/** Share of mascot cards allowed to idle-animate at the same time. */
export const IDLE_PLAY_RATIO = 0.2;

/**
 * Most mascot videos playing at once, page-wide. Transparent video is decoded
 * in software on Chrome and Firefox and Safari has few hardware decoders, so
 * a class of 40 must never decode 40 clips together.
 */
export const MAX_PLAYING = 6;

/** Ambient (idle) plays only start while fewer than this many videos play. */
export const MAX_IDLE_PLAYING = 2;

/** A queued tap or score reaction is dropped if no slot frees up in time. */
export const PLAY_WAIT_MS = 6000;

/**
 * Which idle cards to start this tick so no more than `ratio` of all mascot
 * cards (and never more than `max`) play at once, always at least one when
 * any exist.
 */
export function pickIdleToPlay(
  idleIds: string[],
  playingCount: number,
  totalCount: number,
  random: () => number = Math.random,
  ratio: number = IDLE_PLAY_RATIO,
  max: number = MAX_IDLE_PLAYING,
): string[] {
  if (totalCount === 0) return [];
  const cap = Math.min(max, Math.max(1, Math.floor(totalCount * ratio)));
  const room = Math.min(cap - playingCount, idleIds.length);
  if (room <= 0) return [];
  const pool = [...idleIds];
  const picked: string[] = [];
  for (let i = 0; i < room; i++) {
    const index = Math.floor(random() * pool.length);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

export type PlaySlots = {
  readonly playing: number;
  /** Take a slot now if fewer than `limit` are in use. */
  tryAcquire: (limit?: number) => boolean;
  /**
   * Take a slot now, or queue for the next free one; `drop` runs instead of
   * `start` if none frees up within PLAY_WAIT_MS. Returns a cancel.
   */
  acquire: (start: () => void, drop: () => void) => () => void;
  release: () => void;
};

/** Page-wide budget of concurrently playing mascot videos. */
export function createPlaySlots(
  max: number = MAX_PLAYING,
  now: () => number = Date.now,
): PlaySlots {
  let playing = 0;
  const queue: { start: () => void; drop: () => void; expires: number }[] = [];

  const tryAcquire = (limit = max) => {
    if (playing >= Math.min(limit, max)) return false;
    playing += 1;
    return true;
  };

  return {
    get playing() {
      return playing;
    },
    tryAcquire,
    acquire(start, drop) {
      if (tryAcquire()) {
        start();
        return () => {};
      }
      const entry = { start, drop, expires: now() + PLAY_WAIT_MS };
      queue.push(entry);
      return () => {
        const index = queue.indexOf(entry);
        if (index >= 0) queue.splice(index, 1);
      };
    },
    release() {
      playing = Math.max(0, playing - 1);
      while (playing < max && queue.length > 0) {
        const next = queue.shift()!;
        if (next.expires < now()) {
          next.drop();
          continue;
        }
        playing += 1;
        next.start();
      }
    },
  };
}

/**
 * Which transparent format this browser can draw, or null to keep the still
 * picture. WebKit (Safari, and every browser on iOS/iPadOS) draws WebM alpha
 * as a black box but plays HEVC alpha; Chromium plays HEVC on some machines
 * yet ignores its alpha layer, so everything else gets WebM.
 *
 * @param canPlayHevc `video.canPlayType('video/mp4; codecs="hvc1"') !== ""`
 */
export function mascotVideoFormat(
  userAgent: string,
  canPlayHevc: boolean,
): MascotVideoFormat | null {
  const webKitOnly =
    /AppleWebKit/.test(userAgent) &&
    !/Chrome\/|Chromium\/|Edg\//.test(userAgent);
  if (!webKitOnly) return "webm";
  return canPlayHevc ? "hevc" : null;
}

type ReactListener = (studentOnSubjectId: string, mood: MascotMood) => void;
const reactListeners = new Set<ReactListener>();

export function onMascotReact(listener: ReactListener): () => void {
  reactListeners.add(listener);
  return () => {
    reactListeners.delete(listener);
  };
}

export function reactMascot(studentOnSubjectId: string, mood: MascotMood) {
  reactListeners.forEach((listener) => listener(studentOnSubjectId, mood));
}

type PlayListener = (studentOnSubjectId: string) => void;
const playListeners = new Set<PlayListener>();

export function onMascotPlay(listener: PlayListener): () => void {
  playListeners.add(listener);
  return () => {
    playListeners.delete(listener);
  };
}

/** Ask a student's mascot for one happy play that is not a score reaction. */
export function playMascot(studentOnSubjectId: string) {
  playListeners.forEach((listener) => listener(studentOnSubjectId));
}

/** The reaction a score earns: happy for points, sad for a deduction. */
export function moodForPoints(points: number): MascotMood | null {
  if (points > 0) return "happy";
  if (points < 0) return "sad";
  return null;
}
