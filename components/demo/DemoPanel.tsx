import { motion, useReducedMotion } from "framer-motion";
import React from "react";
import { FiPlus, FiRotateCcw } from "react-icons/fi";
import { demoLanguageData as t } from "../../data/languages/demo";
import type { Language } from "../../interfaces";
import type { DemoTopic, GuideProgress } from "../../demo/guide";

/** Width of the desktop panel; DemoGuide pads the app by the same amount. */
export const DEMO_PANEL_WIDTH = 320;

export type GuideViewProps = {
  language: Language;
  topic: DemoTopic;
  progress: GuideProgress;
  /** Steps that became done since the guide mounted: their tick draws in. */
  freshDoneIds: string[];
  persistent: boolean;
  showSampleButton: boolean;
  /** The sample button's text; "Add 10 sample students" when not given. */
  sampleLabel?: string;
  addingSamples: boolean;
  onAddSamples: () => void;
  onStartOver: () => void;
  onExit: () => void;
  onSignUp: () => void;
};

export function GuideProgressBar({
  progress,
  language,
}: Pick<GuideViewProps, "progress" | "language">) {
  const reduceMotion = useReducedMotion();
  const percent =
    progress.total === 0 ? 0 : (progress.doneCount / progress.total) * 100;
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.doneCount}
        aria-label={t.progress(language, progress.doneCount, progress.total)}
        className="h-2 flex-1 overflow-hidden rounded-full bg-primary-color/15"
      >
        <motion.div
          className="h-full rounded-full bg-success-color"
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={
            reduceMotion ? { duration: 0 } : { duration: 0.5, ease: "easeOut" }
          }
        />
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums text-icon-color/80">
        {t.progress(language, progress.doneCount, progress.total)}
      </span>
    </div>
  );
}

function Tick({ fresh }: { fresh: boolean }) {
  const reduceMotion = useReducedMotion();
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-color text-white">
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={fresh && !reduceMotion ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={
            reduceMotion ? { duration: 0 } : { duration: 0.4, ease: "easeOut" }
          }
        />
      </svg>
    </span>
  );
}

/** Everything the panel shows; the phone sheet shows the same. */
export function GuideContent(props: GuideViewProps) {
  const { language, topic, progress, freshDoneIds, persistent } = props;
  const lang = language;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <span className="w-max rounded-full bg-warning-color px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-icon-color">
          {t.demoBadge(lang)}
        </span>
        <h2 className="text-xl font-bold leading-snug text-icon-color">
          {topic.title(lang)}
        </h2>
        <GuideProgressBar progress={progress} language={lang} />
      </div>

      <ol aria-label={t.stepsHeading(lang)} className="flex flex-col gap-1">
        {topic.steps.map((step, index) => {
          const done = progress.doneIds.includes(step.id);
          const current = progress.currentStep?.id === step.id;
          return (
            <li
              key={step.id}
              aria-current={current ? "step" : undefined}
              className={`flex gap-3 rounded-2xl px-3 py-2.5 ${
                current ? "bg-primary-color/10" : ""
              }`}
            >
              {done ? (
                <Tick fresh={freshDoneIds.includes(step.id)} />
              ) : (
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                    current
                      ? "border-primary-color bg-primary-color text-white"
                      : "border-icon-color/20 text-icon-color/50"
                  }`}
                >
                  {index + 1}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm leading-6 ${
                    current
                      ? "font-bold text-icon-color"
                      : done
                        ? "text-icon-color/60"
                        : "text-icon-color/70"
                  }`}
                >
                  {step.title(lang)}
                  {done && <span className="sr-only"> ({t.stepDone(lang)})</span>}
                </p>
                {current && (
                  <p className="mt-1 text-sm leading-relaxed text-icon-color/80">
                    {step.body(lang)}
                  </p>
                )}
                {current && props.showSampleButton && (
                  <button
                    type="button"
                    onClick={props.onAddSamples}
                    disabled={props.addingSamples}
                    className="mt-3 flex h-10 items-center gap-2 rounded-xl border border-primary-color/30 bg-white px-3 text-sm font-semibold text-primary-color transition-colors hover:bg-primary-color/10 disabled:opacity-60"
                  >
                    <FiPlus aria-hidden />
                    {props.sampleLabel ?? t.addSampleStudents(lang)}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {progress.finished && (
        <p className="rounded-2xl bg-success-color/10 px-3 py-2 text-sm font-semibold text-success-color">
          {t.allDone(lang)}
        </p>
      )}

      <p className="rounded-2xl bg-background-color px-3 py-2.5 text-xs leading-relaxed text-icon-color/70">
        {t.notice(lang)}
        {!persistent && (
          <>
            {" "}
            <span className="font-semibold text-error-color">
              {t.noticeNotKept(lang)}
            </span>
          </>
        )}
      </p>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={props.onSignUp}
          className="flex h-11 items-center justify-center rounded-xl bg-primary-color px-4 font-semibold text-white transition-colors hover:bg-primary-color-hover active:bg-primary-color-focus"
        >
          {t.signUp(lang)}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={props.onStartOver}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-icon-color/15 bg-white px-3 text-sm font-semibold text-icon-color transition-colors hover:bg-background-color"
          >
            <FiRotateCcw aria-hidden />
            {t.startOver(lang)}
          </button>
          <button
            type="button"
            onClick={props.onExit}
            className="flex h-10 items-center justify-center rounded-xl border border-icon-color/15 bg-white px-3 text-sm font-semibold text-icon-color transition-colors hover:bg-background-color"
          >
            {t.exit(lang)}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Desktop (lg and up): a fixed column on the right; the app is padded clear of it. */
function DemoPanel(props: GuideViewProps) {
  return (
    <aside
      data-demo-guide="panel"
      aria-label={props.topic.title(props.language)}
      style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: DEMO_PANEL_WIDTH }}
      className="z-[60] overflow-y-auto border-l-2 border-black bg-white px-5 py-6 font-Anuphan"
    >
      <GuideContent {...props} />
    </aside>
  );
}

export default DemoPanel;
