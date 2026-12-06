import React from "react";
import type { FaceBox } from "../../../hook/useFaceDetector";
import { toPixelBox } from "./overlayMath";

type FaceOverlayProps = {
  faces: FaceBox[];
  renderWidth: number;
  renderHeight: number;
  mirrored: boolean;
  /** Id of the face the roulette is on right now, if any. */
  highlightId: number | null;
  /** Faces already picked in this draw: they stay framed in green. */
  pickedIds: number[];
  /** A draw is running: fade every face that is neither picked nor current. */
  focusing: boolean;
};

const CORNERS = [
  "left-0 top-0 rounded-tl-[28%] border-l-[3px] border-t-[3px]",
  "right-0 top-0 rounded-tr-[28%] border-r-[3px] border-t-[3px]",
  "bottom-0 left-0 rounded-bl-[28%] border-b-[3px] border-l-[3px]",
  "bottom-0 right-0 rounded-br-[28%] border-b-[3px] border-r-[3px]",
];

/**
 * One square viewfinder frame per confirmed face. Each box is the detector's
 * head square — a true square holding the whole head — so what is framed here
 * is exactly what the winner snapshot will contain.
 */
export default function FaceOverlay({
  faces,
  renderWidth,
  renderHeight,
  mirrored,
  highlightId,
  pickedIds,
  focusing,
}: FaceOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {faces.map((face) => {
        const px = toPixelBox(face, renderWidth, renderHeight, mirrored);
        const isWinner = pickedIds.includes(face.id);
        const highlighted = isWinner || face.id === highlightId;
        const tone = highlighted
          ? isWinner
            ? "border-success-color"
            : "border-warning-color"
          : "border-white";
        return (
          <div
            key={face.id}
            className={`absolute transition-[opacity,transform] duration-150 ${
              highlighted
                ? "scale-110 opacity-100"
                : focusing
                  ? "opacity-30"
                  : "opacity-90"
            }`}
            style={{
              left: px.left,
              top: px.top,
              width: px.width,
              height: px.height,
            }}
          >
            {highlighted && (
              <div
                className={`absolute inset-0 rounded-[18%] border-[3px] ${tone} ${
                  isWinner ? "bg-success-color/15" : "bg-warning-color/15"
                } shadow-[0_0_28px_rgba(0,0,0,0.55)]`}
              />
            )}
            {!highlighted &&
              CORNERS.map((corner) => (
                <span
                  key={corner}
                  className={`absolute h-[30%] w-[30%] ${tone} ${corner} drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]`}
                />
              ))}
          </div>
        );
      })}
    </div>
  );
}
