import { AnimatePresence, motion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";
import { FiChevronUp } from "react-icons/fi";
import { IoMdClose } from "react-icons/io";
import { demoLanguageData as t } from "../../data/languages/demo";
import { GuideContent, GuideProgressBar, GuideViewProps } from "./DemoPanel";

type Props = GuideViewProps & {
  /** Reports the bar's own height so the page can be padded clear of it. */
  onHeight: (height: number) => void;
};

/** Phones and narrow screens: a bar at the bottom; tapping it opens the steps as a sheet. */
function DemoBar({ onHeight, ...props }: Props) {
  const { language: lang, progress } = props;
  const [open, setOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const report = () => onHeight(bar.getBoundingClientRect().height);
    report();
    const observer = new ResizeObserver(report);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [onHeight]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const title = progress.currentStep
    ? progress.currentStep.title(lang)
    : t.allDone(lang);

  return (
    <>
      <div
        ref={barRef}
        data-demo-guide="bar"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        // Under everything on the page's bottom edge: the subject footer moves
        // up onto it (LAYOUT_CSS in DemoGuide). Above page content (z-30),
        // under the phone sidebar (z-40) and popups (z-50).
        className="z-[35] border-t-2 border-black bg-white font-Anuphan shadow-[0_-8px_24px_rgba(56,55,103,0.12)]"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-label={`${title} — ${t.showSteps(lang)}`}
          className="flex w-full items-center gap-3 px-4 py-2.5 text-left"
        >
          <span className="shrink-0 rounded-full bg-warning-color px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-icon-color">
            {t.demoBadge(lang)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-icon-color">
              {title}
            </span>
            <span className="mt-1 block">
              <GuideProgressBar progress={progress} language={lang} />
            </span>
          </span>
          <FiChevronUp aria-hidden className="shrink-0 text-xl text-icon-color/70" />
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[60] font-Anuphan" data-demo-guide="sheet">
            <motion.button
              type="button"
              aria-label={t.close(lang)}
              onClick={() => setOpen(false)}
              className="absolute inset-0 h-full w-full bg-black/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={props.topic.title(lang)}
              className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white px-5 pt-3"
              style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <div className="mb-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t.close(lang)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-xl text-icon-color/70 transition-colors hover:bg-background-color"
                >
                  <IoMdClose aria-hidden />
                </button>
              </div>
              <GuideContent
                {...props}
                onAddSamples={() => {
                  props.onAddSamples();
                  setOpen(false);
                }}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export default DemoBar;
