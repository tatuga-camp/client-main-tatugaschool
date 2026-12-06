import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { IoMdClose } from "react-icons/io";
import {
  IoAdd,
  IoCameraReverseOutline,
  IoCheckmark,
  IoRemove,
} from "react-icons/io5";
import { useMeasure } from "react-use";
import { FacePickerLanguage } from "../../data/languages";
import { useFaceDetector, type FaceBox } from "../../hook/useFaceDetector";
import { useGetLanguage } from "../../react-query";
import FaceOverlay from "./face-picker/FaceOverlay";
import { iou } from "./face-picker/faceGeometry";
import { buildRouletteSequence } from "./face-picker/roulette";
import SoundMenu from "./picker-sound/SoundMenu";
import { usePickerSound } from "./picker-sound/usePickerSound";

type FacePickerProps = { onClose: () => void };
type Phase = "live" | "spinning" | "winner";

/** Round dark-glass control that sits on the camera backdrop. 48px: a
 *  comfortable touch target on an iPad. */
const GLASS_BUTTON =
  "flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10 text-xl text-white backdrop-blur transition hover:bg-white/20 active:scale-95";

/** The winner snapshot is drawn at least this large so a far-away face still
 *  fills the reveal card smoothly instead of as a few blocky pixels. */
const MIN_SNAPSHOT_PX = 512;

/** Most students one draw can pick — as many as still read well side by side. */
const MAX_PICKS = 6;
const WINNER_GAP = 12;

type Picked = { face: FaceBox; crop: string | null };

/**
 * Has this face already been picked in the current draw? Matching on the
 * tracker id alone isn't enough: a student who looks away for a moment comes
 * back with a new id, so also treat a face sitting where a picked one was as
 * the same person.
 */
function alreadyPicked(face: FaceBox, picked: Picked[]): boolean {
  return picked.some((p) => p.face.id === face.id || iou(p.face, face) > 0.3);
}

export default function FacePicker({ onClose }: FacePickerProps) {
  const language = useGetLanguage();
  const lang = language.data ?? "en";
  const {
    videoRef,
    status,
    faces,
    videoSize,
    mirrored,
    devices,
    selectedDeviceId,
    activeDeviceId,
    selectDevice,
    retry,
  } = useFaceDetector();

  const [stageRef, stageSize] = useMeasure<HTMLDivElement>();
  const [phase, setPhase] = useState<Phase>("live");
  const [pickCount, setPickCount] = useState(1);
  const [winners, setWinners] = useState<Picked[]>([]);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [showCameras, setShowCameras] = useState(false);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Always-current mirror of `faces` so the roulette's setTimeout callbacks can
  // read the LIVE detections (the closure's `faces` is stale). The overlay and
  // the winner crop both read from this, so the highlight tracks people as
  // they move and the crop lands on whoever is actually under the frame.
  const facesRef = useRef<FaceBox[]>(faces);
  facesRef.current = faces;
  // The face the roulette last landed on — the fallback winner if everyone
  // happens to drop out of view on the very last hop.
  const lastHopRef = useRef<FaceBox | null>(null);

  const sound = usePickerSound();

  const isError =
    status === "denied" || status === "no-camera" || status === "error";

  // Lock body scroll while open; on unmount, clear any pending spin timers so a
  // confetti/sound burst can't fire after an ESC/backdrop close (which unmounts
  // this component without going through handleClose), and restore scrolling.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      // Read the ref at unmount time: pickAgain/handleClose reassign the array,
      // so capturing it at mount would clear a stale list.
      timeouts.current.forEach(clearTimeout);
      timeouts.current = [];
      document.body.style.overflow = "auto";
    };
  }, []);

  const handleClose = useCallback(() => {
    timeouts.current.forEach(clearTimeout);
    timeouts.current = [];
    document.body.style.overflow = "auto";
    onClose();
  }, [onClose]);

  // Snapshot the winner's head square out of the LIVE video at the instant of
  // the pick — the only time we copy pixels from the camera. The box is
  // already a true square holding the whole head, so the crop is exactly what
  // the overlay framed.
  const captureFace = useCallback(
    (box: FaceBox): string | null => {
      const video = videoRef.current;
      if (!video || video.videoWidth === 0) return null;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const side = Math.min(box.width * vw, vw, vh);
      if (side <= 0) return null;
      const sx = Math.max(0, Math.min(vw - side, box.x * vw));
      const sy = Math.max(0, Math.min(vh - side, box.y * vh));
      const out = Math.round(Math.max(side, MIN_SNAPSHOT_PX));
      const canvas = document.createElement("canvas");
      canvas.width = out;
      canvas.height = out;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.imageSmoothingQuality = "high";
      if (mirrored) {
        // Match the selfie-view preview.
        ctx.translate(out, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, sx, sy, side, side, 0, 0, out, out);
      return canvas.toDataURL("image/jpeg", 0.92);
    },
    [videoRef, mirrored],
  );

  const pickAgain = useCallback(() => {
    timeouts.current.forEach(clearTimeout);
    timeouts.current = [];
    lastHopRef.current = null;
    setWinners([]);
    setPickedIds([]);
    setHighlightId(null);
    setPhase("live");
  }, []);

  const startPick = useCallback(() => {
    if (facesRef.current.length === 0) return;

    // Keep the camera AND the overlay live through the whole draw. A sequence
    // only defines the hop count + deceleration; each hop lands on a face that
    // is in view at the moment it fires, so it stays valid as people move.
    setPhase("spinning");
    setShowCameras(false);
    sound.unlock(); // inside the click, so the browser lets audio start

    const total = Math.min(pickCount, facesRef.current.length);
    const picked: Picked[] = [];

    const finish = () => {
      if (picked.length === 0) {
        // Everyone left the frame before anyone was picked.
        pickAgain();
        return;
      }
      setWinners([...picked]);
      setPhase("winner");
      sound.reveal();
      confetti({ particleCount: 160, spread: 80, origin: { y: 0.5 } });
    };

    // One roulette round per student to pick. Students already picked stay
    // framed in green and are left out of the following rounds.
    const runRound = () => {
      const pool = () =>
        facesRef.current.filter((f) => !alreadyPicked(f, picked));
      const candidates = pool();
      if (candidates.length === 0) {
        finish();
        return;
      }
      lastHopRef.current = null;
      // A single pick gets the full dramatic spin; with several, every round
      // after the first is shorter so the whole draw doesn't drag.
      const sequence = buildRouletteSequence(
        candidates.length,
        picked.length === 0
          ? undefined
          : { minHops: 8, extraHopsRange: 5, endDelayMs: 320 },
      );
      let elapsed = 0;
      sequence.forEach((step, i) => {
        elapsed += step.delayMs;
        const t = setTimeout(() => {
          const live = pool();
          const isLast = i === sequence.length - 1;
          const face =
            live.length > 0
              ? live[step.index % live.length]
              : isLast
                ? lastHopRef.current
                : null;
          if (!face) {
            // Nobody left in view. Mid-spin just skip the hop; if the round
            // ends with no one to land on, show whoever was picked so far.
            if (isLast) finish();
            return;
          }
          lastHopRef.current = face;
          setHighlightId(face.id);
          if (!isLast) {
            // Rising pitch as the roulette slows toward the pick.
            sound.tick(i / Math.max(1, sequence.length - 2));
            return;
          }
          // The pick has landed: snapshot whoever is under the frame right
          // now, straight from the live video.
          picked.push({ face, crop: captureFace(face) });
          setPickedIds(picked.map((p) => p.face.id));
          if (picked.length >= total) {
            finish();
            return;
          }
          sound.tick(1);
          timeouts.current.push(setTimeout(runRound, 600));
        }, elapsed);
        timeouts.current.push(t);
      });
    };
    runRound();
  }, [sound, captureFace, pickAgain, pickCount]);

  const currentDeviceId = selectedDeviceId ?? activeDeviceId;
  const onCameraButton = useCallback(() => {
    // Two cameras (a phone or tablet's front + back): just flip. More than
    // that: let the teacher choose from the list.
    if (devices.length === 2) {
      const other = devices.find((d) => d.deviceId !== currentDeviceId);
      if (other) selectDevice(other.deviceId);
      return;
    }
    setShowCameras((v) => !v);
  }, [devices, currentDeviceId, selectDevice]);

  if (isError) {
    const title =
      status === "denied"
        ? FacePickerLanguage.permissionDenied(lang)
        : status === "no-camera"
          ? FacePickerLanguage.noCamera(lang)
          : FacePickerLanguage.loadError(lang);
    return (
      <Shell onClose={handleClose} closeLabel={FacePickerLanguage.close(lang)}>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <h2 className="text-2xl font-semibold text-white">{title}</h2>
          <p className="max-w-md text-white/70">
            {FacePickerLanguage.enableCameraHint(lang)}
          </p>
          <button
            type="button"
            onClick={retry}
            className="h-12 rounded-full bg-primary-color px-8 font-semibold text-white transition hover:bg-primary-color-hover active:scale-95"
          >
            {FacePickerLanguage.retry(lang)}
          </button>
        </div>
      </Shell>
    );
  }

  // Fit the video inside the stage at exactly the camera's aspect ratio
  // ("contain"), in real pixels: the picture is never cropped, so the overlay
  // squares line up with the faces and stay square on screen.
  const aspect = videoSize ? videoSize.width / videoSize.height : 16 / 9;
  const boxWidth = Math.floor(
    Math.min(stageSize.width, stageSize.height * aspect),
  );
  const boxHeight = Math.floor(boxWidth / aspect);

  // Winner photos: one big square, or a tidy grid when several were picked.
  const winnerPhotos = winners.flatMap((w) => (w.crop ? [w.crop] : []));
  // 1–3 in a row, 4 as a 2×2, 5–6 as rows of three.
  const winnerCols =
    winnerPhotos.length === 4
      ? 2
      : Math.min(3, Math.max(1, winnerPhotos.length));
  const winnerRows = Math.ceil(winnerPhotos.length / winnerCols);
  const winnerSize = Math.max(
    0,
    Math.floor(
      Math.min(
        (stageSize.width * 0.92 - WINNER_GAP * (winnerCols - 1)) / winnerCols,
        (stageSize.height * 0.7 - WINNER_GAP * (winnerRows - 1)) / winnerRows,
        stageSize.width * 0.7,
      ),
    ),
  );

  const ready = status === "ready";
  const scanning = ready && phase === "live" && faces.length === 0;
  const pillText = !ready
    ? FacePickerLanguage.starting(lang)
    : phase === "spinning"
      ? FacePickerLanguage.picking(lang)
      : faces.length === 0
        ? FacePickerLanguage.scanning(lang)
        : FacePickerLanguage.facesFound(lang, faces.length);
  const pillDot =
    ready && faces.length > 0
      ? "bg-success-color"
      : "animate-pulse bg-warning-color";

  return (
    <Shell
      onClose={handleClose}
      closeLabel={FacePickerLanguage.close(lang)}
      header={
        phase !== "winner" && (
          <div
            role="status"
            className="flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur"
          >
            <span className={`h-2.5 w-2.5 rounded-full ${pillDot}`} />
            {pillText}
          </div>
        )
      }
    >
      <div
        ref={stageRef}
        className="relative flex min-h-0 w-full flex-1 items-center justify-center"
      >
        <div
          className="relative overflow-hidden rounded-3xl bg-black shadow-2xl"
          style={{ width: boxWidth, height: boxHeight }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${
              mirrored ? "-scale-x-100" : ""
            }`}
          />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
            </div>
          )}
          {boxWidth > 0 && (
            <FaceOverlay
              faces={faces}
              renderWidth={boxWidth}
              renderHeight={boxHeight}
              mirrored={mirrored}
              highlightId={highlightId}
              pickedIds={pickedIds}
              focusing={phase !== "live"}
            />
          )}
        </div>

        {/* Winner reveal: the square snapshots grow into the middle of the
            stage, over the dimmed live view. It uses the whole stage rather
            than the video box so it stays large on a portrait iPad, where a
            landscape camera picture is only a short strip. */}
        {phase === "winner" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 rounded-3xl bg-icon-color/80 backdrop-blur-sm">
            {winnerPhotos.length > 0 && (
              <div
                className="grid justify-center"
                style={{
                  gridTemplateColumns: `repeat(${winnerCols}, ${winnerSize}px)`,
                  gap: WINNER_GAP,
                }}
              >
                {winnerPhotos.map((crop, i) => (
                  <motion.img
                    key={crop}
                    src={crop}
                    alt=""
                    initial={{ scale: 0.12, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      delay: i * 0.12,
                      duration: 1.1,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="aspect-square w-full rounded-[14%] border-4 border-success-color object-cover shadow-2xl"
                  />
                ))}
              </div>
            )}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: winnerPhotos.length > 0 ? 0.7 : 0,
                duration: 0.5,
              }}
              className="rounded-full bg-success-color px-6 py-2 text-2xl font-bold text-white shadow-lg sm:text-3xl"
            >
              {FacePickerLanguage.winner(lang)}
            </motion.div>
          </div>
        )}
      </div>

      {phase === "live" ? (
        <div className="flex items-center justify-center gap-3">
          <span className="text-sm font-semibold text-white/80">
            {FacePickerLanguage.howMany(lang)}
          </span>
          <div className="flex items-center gap-1 rounded-full border border-white/20 bg-white/10 p-1 backdrop-blur">
            <button
              type="button"
              onClick={() => setPickCount((n) => Math.max(1, n - 1))}
              disabled={pickCount <= 1}
              aria-label={FacePickerLanguage.fewer(lang)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-xl text-white transition hover:bg-white/15 active:scale-95 disabled:opacity-30"
            >
              <IoRemove />
            </button>
            <span
              aria-live="polite"
              className="w-8 text-center text-lg font-bold tabular-nums text-white"
            >
              {pickCount}
            </span>
            <button
              type="button"
              onClick={() => setPickCount((n) => Math.min(MAX_PICKS, n + 1))}
              disabled={pickCount >= MAX_PICKS}
              aria-label={FacePickerLanguage.more(lang)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-xl text-white transition hover:bg-white/15 active:scale-95 disabled:opacity-30"
            >
              <IoAdd />
            </button>
          </div>
        </div>
      ) : (
        // Holds the row's height so the stage doesn't jump during a draw.
        <div className="h-12" aria-hidden />
      )}

      <p className="px-4 text-center text-xs text-white/60 sm:text-sm">
        {scanning
          ? FacePickerLanguage.noFaces(lang)
          : FacePickerLanguage.privacy(lang)}
      </p>

      <div className="relative z-40 flex items-center justify-center gap-3">
        {devices.length > 1 ? (
          <div className="relative">
            <button
              type="button"
              onClick={onCameraButton}
              disabled={phase !== "live"}
              aria-label={FacePickerLanguage.switchCamera(lang)}
              title={FacePickerLanguage.switchCamera(lang)}
              className={`${GLASS_BUTTON} disabled:opacity-50`}
            >
              <IoCameraReverseOutline />
            </button>

            {showCameras && (
              <>
                {/* Click-away backdrop. */}
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowCameras(false)}
                />
                <div className="absolute bottom-full left-0 z-50 mb-3 w-72 max-w-[80vw] rounded-2xl border border-gray-200 bg-white p-2 shadow-xl">
                  <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-icon-color/60">
                    {FacePickerLanguage.chooseCamera(lang)}
                  </p>
                  <div className="flex flex-col gap-1">
                    {devices.map((d) => {
                      const isActive = currentDeviceId === d.deviceId;
                      return (
                        <button
                          key={d.deviceId}
                          type="button"
                          onClick={() => {
                            if (!isActive) selectDevice(d.deviceId);
                            setShowCameras(false);
                          }}
                          className={`flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                            isActive
                              ? "bg-primary-color/10 font-semibold text-primary-color"
                              : "text-icon-color hover:bg-gray-100"
                          }`}
                        >
                          <span className="flex w-4 shrink-0 justify-center">
                            {isActive && <IoCheckmark />}
                          </span>
                          <span className="truncate">{d.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          // Keeps the Pick button centred when there is only one camera.
          <span className="h-12 w-12" aria-hidden />
        )}

        {phase === "winner" ? (
          <button
            type="button"
            onClick={pickAgain}
            className="h-14 w-52 rounded-full bg-primary-color px-4 text-lg font-semibold text-white shadow-lg transition hover:bg-primary-color-hover active:scale-95"
          >
            {FacePickerLanguage.pickAgain(lang)}
          </button>
        ) : (
          <button
            type="button"
            onClick={startPick}
            disabled={phase === "spinning" || faces.length === 0 || !ready}
            className="h-14 w-52 rounded-full bg-primary-color px-4 text-lg font-semibold text-white shadow-lg transition hover:bg-primary-color-hover active:scale-95 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none"
          >
            {FacePickerLanguage.pick(lang)}
          </button>
        )}

        <SoundMenu
          sound={sound.sound}
          onChange={sound.setSound}
          lang={lang}
          placement="up"
          disabled={phase === "spinning"}
          buttonClassName="h-12 w-12 border-white/20 bg-white/10 text-xl text-white backdrop-blur hover:bg-white/20"
        />
      </div>
    </Shell>
  );
}

/**
 * Full-screen camera backdrop: a slim top bar (status in the middle, close on
 * the right), then whatever the picker puts below it. Sized with dynamic
 * viewport units and safe-area padding so nothing hides behind Safari's
 * toolbar or an iPad's home indicator.
 */
function Shell({
  children,
  header,
  onClose,
  closeLabel,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  onClose: () => void;
  closeLabel: string;
}) {
  return (
    <div className="flex h-screen w-screen touch-manipulation select-none flex-col gap-3 bg-icon-color px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] font-Anuphan supports-[height:100dvh]:h-[100dvh] sm:px-5">
      <div className="grid h-12 shrink-0 grid-cols-[3rem_1fr_3rem] items-center">
        <span aria-hidden />
        <div className="flex justify-center">{header}</div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          title={closeLabel}
          data-guide="footer-group-tools"
          className={GLASS_BUTTON}
        >
          <IoMdClose />
        </button>
      </div>
      {children}
    </div>
  );
}
