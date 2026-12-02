import React, { memo } from "react";
import BingoSheet, {
  PAGE_HEIGHT_MM,
  PAGE_MARGIN_MM,
  PAGE_WIDTH_MM,
  sheetCss,
  SheetContent,
} from "./BingoSheet";

// Inside the preview, 1 mm of paper is this share of the preview's own width.
const mm = (value: number) => `${(value * 100) / PAGE_WIDTH_MM}cqw`;

/**
 * One A4 page on screen, drawn from the same sheet and the same millimetre
 * numbers as the printed page, only measured against the preview's width.
 */
export const PAGE_PREVIEW_CSS = `
.bingo-page-preview{container-type:inline-size;width:100%;aspect-ratio:${PAGE_WIDTH_MM}/${PAGE_HEIGHT_MM};background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.35)}
.bingo-page-preview .bingo-sheet{width:100%;height:100%;padding:${mm(PAGE_MARGIN_MM)}}
${sheetCss(mm, ".bingo-page-preview")}
`;

type Props = SheetContent & { indexes: number[] };

function BingoPagePreview(props: Props) {
  return (
    <div className="bingo-page-preview">
      <BingoSheet {...props} />
    </div>
  );
}

export default memo(BingoPagePreview);
