export type NormalizedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};
export type PixelBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/**
 * Convert a normalized (0..1) detector box into pixel coordinates for an
 * element of `renderWidth × renderHeight`. When `mirrored`, flip horizontally
 * so boxes line up with a selfie-view (CSS-mirrored) <video>.
 */
export function toPixelBox(
  box: NormalizedBox,
  renderWidth: number,
  renderHeight: number,
  mirrored: boolean,
): PixelBox {
  const width = box.width * renderWidth;
  const height = box.height * renderHeight;
  const top = box.y * renderHeight;
  const left = mirrored
    ? renderWidth - (box.x + box.width) * renderWidth
    : box.x * renderWidth;
  return { left, top, width, height };
}
