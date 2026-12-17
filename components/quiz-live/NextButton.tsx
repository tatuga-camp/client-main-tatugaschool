import React from "react";
import { quizLiveLanguage as t } from "../../data/languages";
import type { Language } from "../../interfaces";

/** The teacher's Next button (the space bar does the same). */
export default function NextButton({
  lang,
  onClick,
  disabled,
}: {
  lang: Language;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-auto flex flex-col items-end gap-1 pt-2">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="rounded-2xl border-b-4 border-icon-color/25 bg-warning-color px-10 py-3 text-xl font-bold text-icon-color active:translate-y-0.5 active:border-b-2 disabled:opacity-50"
      >
        {t.next(lang)}
      </button>
      <span className="text-xs opacity-75">{t.pressSpace(lang)}</span>
    </div>
  );
}
