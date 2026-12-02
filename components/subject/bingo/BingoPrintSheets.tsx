import React, { memo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { bingoPages } from "../../../utils/bingo";
import BingoSheet, {
  PAGE_HEIGHT_MM,
  PAGE_MARGIN_MM,
  sheetCss,
  SheetContent,
} from "./BingoSheet";

export type { CardOwner, CardsPerPage } from "./BingoSheet";

// A little under the printable height, so rounding never spills onto a blank page.
const SHEET_HEIGHT_MM = PAGE_HEIGHT_MM - 2 * PAGE_MARGIN_MM - 2;

/**
 * The printed pages. They sit straight under <body>, hidden on screen; when
 * the teacher prints, everything else on the page is hidden and only these
 * sheets remain.
 */
const PRINT_CSS = `
.bingo-print-root{display:none}
@media print{
  @page{size:A4 portrait;margin:${PAGE_MARGIN_MM}mm}
  html,body{height:auto!important;overflow:visible!important;background:#fff!important}
  body>*:not(.bingo-print-root){display:none!important}
  .bingo-print-root{display:block!important}
  .bingo-print-root .bingo-sheet{height:${SHEET_HEIGHT_MM}mm;break-after:page;page-break-after:always;break-inside:avoid}
  .bingo-print-root .bingo-sheet:last-child{break-after:auto;page-break-after:auto}
  ${sheetCss((mm) => `${mm}mm`, ".bingo-print-root")}
}
`;

function BingoPrintSheets(content: SheetContent) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div className="bingo-print-root">
      <style>{PRINT_CSS}</style>
      {bingoPages(content.cards.length, content.perPage).map((indexes) => (
        <BingoSheet key={indexes[0]} indexes={indexes} {...content} />
      ))}
    </div>,
    document.body,
  );
}

export default memo(BingoPrintSheets);
