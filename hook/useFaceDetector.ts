import { useCallback, useEffect, useRef, useState } from "react";
import {
  createFacePipeline,
  detectFaces,
  type FacePipeline,
} from "../components/subject/face-picker/detectFaces";
import { faceSquare } from "../components/subject/face-picker/faceGeometry";
import {
  createFaceTracker,
  type TrackedFace,
} from "../components/subject/face-picker/faceTracker";

/**
 * A confirmed face: a normalized (0..1) box that is a true square in pixels
 * and holds the whole head, plus an id that stays the same while that face
 * remains in view.
 */
export type FaceBox = TrackedFace;
export type FaceDetectorStatus =
  | "loading"
  | "ready"
  | "denied"
  | "no-camera"
  | "error";
export type CameraDevice = { deviceId: string; label: string };
export type UseFaceDetector = {
  videoRef: React.RefObject<HTMLVideoElement>;
  status: FaceDetectorStatus;
  faces: FaceBox[];
  videoSize: { width: number; height: number } | null;
  /** True for a selfie/webcam view (shown mirrored); false for a rear camera. */
  mirrored: boolean;
  devices: CameraDevice[];
  selectedDeviceId: string | null;
  /** The deviceId actually in use (from the live track) — set even before the
   *  user manually picks one, so the UI can mark the active camera. */
  activeDeviceId: string | null;
  selectDevice: (deviceId: string) => void;
  retry: () => void;
};

const WASM_PATH = "/assets/mediapipe/wasm";
// BlazeFace: a real face model, so a box only ever appears on a face — never
// on a body, a bag or a poster. On its own it only sees faces within ~2m;
// detectFaces() gets its range across a classroom by showing it the frame in
// zoomed-in tiles.
const FACE_MODEL = "/assets/mediapipe/models/blaze_face_short_range.tflite";

/** Longest side of the frame we analyse; enough for back-row faces at 1080p. */
const MAX_FRAME_SIDE = 1920;

export async function createPipeline(): Promise<FacePipeline> {
  const { FilesetResolver, FaceDetector } = await import(
    "@mediapipe/tasks-vision"
  );
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  const build = (delegate: "GPU" | "CPU") =>
    FaceDetector.createFromOptions(vision, {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate },
      runningMode: "IMAGE",
      // The strict cut-off lives in acceptFace(); this only trims noise.
      minDetectionConfidence: 0.5,
      minSuppressionThreshold: 0.3,
    });
  let faces;
  try {
    faces = await build("GPU");
  } catch {
    // Older iPads / browsers without a usable WebGL2 context.
    faces = await build("CPU");
  }
  return createFacePipeline(faces);
}

function closePipeline(pipeline: FacePipeline | null) {
  pipeline?.faces.close();
}

export function useFaceDetector(
  opts: { enabled?: boolean } = {},
): UseFaceDetector {
  const enabled = opts.enabled ?? true;

  const videoRef = useRef<HTMLVideoElement>(null);
  const pipelineRef = useRef<FacePipeline | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [status, setStatus] = useState<FaceDetectorStatus>("loading");
  const [faces, setFaces] = useState<FaceBox[]>([]);
  const [videoSize, setVideoSize] =
    useState<{ width: number; height: number } | null>(null);
  const [mirrored, setMirrored] = useState(true);
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [restartKey, setRestartKey] = useState(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const selectDevice = useCallback((deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setRestartKey((k) => k + 1);
  }, []);

  const retry = useCallback(() => {
    setStatus("loading");
    setRestartKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let removeResizeListener: (() => void) | null = null;

    const run = async () => {
      try {
        setStatus("loading");
        setFaces([]);

        const pipeline = await createPipeline();
        if (cancelled) {
          closePipeline(pipeline);
          return;
        }
        pipelineRef.current = pipeline;

        // Ask for a sharp picture: back-row faces are only a few dozen pixels
        // wide, and every extra pixel helps the face model be sure.
        const quality = { width: { ideal: 1920 }, height: { ideal: 1080 } };
        const constraints: MediaStreamConstraints = {
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId }, ...quality }
            : { facingMode: "user", ...quality },
          audio: false,
        };
        const stream =
          await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;

        // The picture's shape changes when an iPad is rotated; keep the stage
        // (and so the overlay) matched to it.
        const syncSize = () => {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            setVideoSize({
              width: video.videoWidth,
              height: video.videoHeight,
            });
          }
        };
        syncSize();
        video.addEventListener("resize", syncSize);
        removeResizeListener = () =>
          video.removeEventListener("resize", syncSize);

        // Record which camera the browser actually opened so the settings UI
        // can mark the active one even when the user hasn't picked manually.
        const settings = stream.getVideoTracks()[0]?.getSettings();
        if (settings?.deviceId) setActiveDeviceId(settings.deviceId);
        // A rear camera shows the room as it is; only selfie views (and
        // webcams, which report no facing mode) are mirrored.
        setMirrored(settings?.facingMode !== "environment");

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;
        setDevices(
          allDevices
            .filter((d) => d.kind === "videoinput")
            .map((d) => ({
              deviceId: d.deviceId,
              label: d.label || "Camera",
            })),
        );

        setStatus("ready");

        const frame = document.createElement("canvas");
        const frameCtx = frame.getContext("2d");
        const tracker = createFaceTracker();
        let lastVideoTime = -1;

        const loop = () => {
          rafRef.current = requestAnimationFrame(loop);
          const v = videoRef.current;
          const active = pipelineRef.current;
          if (!v || !active || !frameCtx || v.readyState < 2) return;
          // The screen refreshes faster than the camera delivers frames.
          if (v.currentTime === lastVideoTime) return;
          lastVideoTime = v.currentTime;

          const vw = v.videoWidth;
          const vh = v.videoHeight;
          if (vw === 0 || vh === 0) return;
          const scale = Math.min(1, MAX_FRAME_SIDE / Math.max(vw, vh));
          const fw = Math.round(vw * scale);
          const fh = Math.round(vh * scale);
          if (frame.width !== fw || frame.height !== fh) {
            frame.width = fw;
            frame.height = fh;
            tracker.reset();
          }
          // One snapshot per frame, so every zoomed region looks at exactly
          // the same instant.
          frameCtx.drawImage(v, 0, 0, fw, fh);

          const squares = detectFaces(active, frame, tracker.all()).map((f) =>
            faceSquare(f.box, fw, fh),
          );
          setFaces(tracker.update(squares, performance.now()));
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        if (cancelled) return;
        // Release the camera if we failed after the stream was opened (e.g.
        // video.play() rejected) so the camera light doesn't stay on behind
        // the error screen.
        stopCamera();
        const name = (err as DOMException)?.name;
        if (name === "NotAllowedError" || name === "SecurityError") {
          setStatus("denied");
        } else if (
          name === "NotFoundError" ||
          name === "OverconstrainedError"
        ) {
          setStatus("no-camera");
        } else {
          setStatus("error");
        }
      }
    };

    run();

    return () => {
      cancelled = true;
      removeResizeListener?.();
      stopCamera();
      closePipeline(pipelineRef.current);
      pipelineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, selectedDeviceId, restartKey, stopCamera]);

  return {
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
  };
}
