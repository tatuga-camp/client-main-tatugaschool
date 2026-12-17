import React, { useEffect, useRef } from "react";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";

type Props = {
  lang: Language;
  name: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Asks before a player is removed (a removal bans them from the game and its
 * grade). Drawn over the stage rather than as a SweetAlert, so it is part of
 * the page in fullscreen. Cancel has the focus, so a stray space or Enter
 * does not remove anyone.
 */
export default function KickConfirm({ lang, name, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-icon-color/60 p-4 font-Anuphan"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={t.kick(lang)}
        className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-5 text-icon-color shadow-xl"
      >
        <p className="text-base font-semibold leading-snug">{t.kickConfirm(lang, name)}</p>
        <div className="flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-gray-200 px-4 py-2 font-semibold hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color"
          >
            {t.cancel(lang)}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-error-color px-4 py-2 font-semibold text-white hover:bg-error-color/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color"
          >
            {t.kick(lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
