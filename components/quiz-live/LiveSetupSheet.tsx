import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";
import Swal from "sweetalert2";
import { quizLiveLanguage as t } from "../../data/languages";
import { Assignment } from "../../interfaces";
import type { LiveAccess, LiveSettings } from "../../interfaces/LiveQuiz";
import {
  CreateLiveQuizService,
  GetActiveLiveQuizService,
} from "../../services/live-quiz";
import LoadingSpinner from "../common/LoadingSpinner";
import {
  createLiveError,
  CreateLiveError,
  DEFAULT_LIVE_SETTINGS,
  hiddenByLive,
  LIVE_END_MINUTES,
  LIVE_END_POINTS,
  LIVE_SECONDS,
  playLiveBlock,
  PlayLiveBlock,
  selfStudyNotePercent,
  setupNote,
  withEnd,
  withStyle,
} from "./liveSetup";
import type { Language } from "../../interfaces";
import { gameStillOpen } from "./endGame";
import { useEndLiveGame } from "./useEndLiveGame";

type Props = {
  assignment: Assignment;
  subjectId: string;
  questionCount: number;
  archived: boolean;
  generating: boolean;
  lang: Language;
  onClose: () => void;
};

export function blockText(block: PlayLiveBlock, lang: Language): string {
  switch (block) {
    case "empty":
      return t.blockEmpty(lang);
    case "needs-published":
      return t.blockNeedsPublished(lang);
    case "archived":
      return t.blockArchived(lang);
    case "generating":
      return t.blockGenerating(lang);
  }
}

export function createErrorText(kind: CreateLiveError, lang: Language): string {
  switch (kind) {
    case "empty":
      return t.blockEmpty(lang);
    case "needs-published":
      return t.blockNeedsPublished(lang);
    case "already-running":
      return t.alreadyStarting(lang);
    case "locked":
      return t.createLocked(lang);
    case "archived":
      return t.blockArchived(lang);
  }
}

function Switch({
  label,
  hint,
  on,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-gray-100 py-3 first:border-t-0">
      <span className="min-w-0 text-sm text-icon-color">
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-xs text-icon-color/60">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${
          on ? "bg-success-color" : "bg-gray-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            on ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1 text-sm font-semibold"
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-50 ${
            value === o.value
              ? "bg-white text-primary-color shadow-sm"
              : "text-icon-color/70 hover:text-icon-color"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function LiveSetupSheet({
  assignment,
  subjectId,
  questionCount,
  archived,
  generating,
  lang,
  onClose,
}: Props) {
  const router = useRouter();
  const [settings, setSettings] = useState<LiveSettings>(
    DEFAULT_LIVE_SETTINGS,
  );
  // The teacher's own Classic speed-bonus choice: Play forces the switch on,
  // and going back to Classic restores this.
  const [classicSpeedBonus, setClassicSpeedBonus] = useState(
    DEFAULT_LIVE_SETTINGS.speedBonus,
  );
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<LiveSettings>) =>
    setSettings((s) => ({ ...s, ...patch }));

  const play = settings.style === "PLAY";
  const note = setupNote(settings);
  const selfStudyPercent = selfStudyNotePercent(
    settings,
    assignment.quizSettings,
  );
  const block = playLiveBlock({
    questionCount,
    published: assignment.status === "Published",
    access: settings.access,
    archived,
    generating,
  });
  const hidden =
    assignment.quizSettings != null &&
    hiddenByLive(
      assignment.quizSettings,
      assignment.allowStudentViewScore ?? true,
    );

  const ender = useEndLiveGame(lang);
  const liveUrl = `/subject/${subjectId}/quiz/${assignment.id}/live`;

  // Closing is ignored while a request or a dialog is running: the sheet
  // would otherwise vanish and still navigate afterwards.
  const close = () => {
    if (!busy) onClose();
  };
  useEffect(() => {
    if (busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  /**
   * Design 6.5: a new game ends an open one "the same way" first, with
   * Continue or End and the save question. True when a new game may start;
   * false when the teacher continued the old one or backed out.
   */
  const clearOldGame = async (): Promise<boolean> => {
    const old = await GetActiveLiveQuizService(assignment.id);
    // A game on its final screen is over: creating leaves it alone and the
    // new game becomes the active one.
    if (!old || !gameStillOpen(old.state)) return true;
    const answer = await Swal.fire({
      title: t.liveStillOpen(lang),
      text: t.oldGameOpenText(lang),
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: t.continueGame(lang),
      denyButtonText: t.endOldGame(lang),
      cancelButtonText: t.cancel(lang),
      // SweetAlert needs hex: primary-color and error-color from tailwind.config.ts.
      confirmButtonColor: "#2C7CD1",
      denyButtonColor: "#F04438",
    });
    if (answer.isConfirmed) {
      await router.push(liveUrl);
      return false;
    }
    if (!answer.isDenied) return false;
    const result = await ender.end(old);
    if (result === "ended") return true;
    if (result === "gone") {
      const still = await GetActiveLiveQuizService(assignment.id);
      if (!still || !gameStillOpen(still.state)) return true;
    }
    if (result !== "cancelled") Swal.fire({ icon: "error", title: t.endFailed(lang) });
    return false;
  };

  const open = async () => {
    if (block || busy) return;
    setBusy(true);
    try {
      if (!(await clearOldGame())) {
        setBusy(false);
        return;
      }
      await CreateLiveQuizService({ assignmentId: assignment.id, settings });
      await router.push(liveUrl);
    } catch (error: unknown) {
      setBusy(false);
      const kind = createLiveError(error);
      Swal.fire({
        icon: "error",
        title: t.createFailed(lang),
        text: kind ? createErrorText(kind, lang) : undefined,
      });
    }
  };

  const accessOptions: { value: LiveAccess; label: string }[] = [
    { value: "SUBJECT", label: t.accessSubject(lang) },
    { value: "PUBLIC", label: t.accessPublic(lang) },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 font-Anuphan sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.sheetTitle(lang)}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold text-icon-color">
              {t.sheetTitle(lang)} · {assignment.title}
            </h2>
            <p className="text-xs text-icon-color/60">
              {t.questionCount(lang, questionCount)}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label={t.sheetClose(lang)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-icon-color/60 hover:bg-gray-100 disabled:opacity-40"
          >
            <FiX />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          <div className="border-b border-gray-100 py-3">
            <p className="mb-2 text-sm font-semibold text-icon-color">
              {t.whoCanJoin(lang)}
            </p>
            <Segmented
              label={t.whoCanJoin(lang)}
              value={settings.access}
              options={accessOptions}
              onChange={(access) => set({ access })}
            />
            {settings.access === "PUBLIC" && (
              <p className="mt-2 rounded-xl border border-warning-color/60 bg-warning-color/20 px-3 py-2 text-xs leading-snug text-icon-color">
                {t.publicNote(lang)}
              </p>
            )}
          </div>

          <Switch
            label={t.questionOnPhones(lang)}
            hint={t.questionOnPhonesHint(lang)}
            on={settings.questionOnPhones}
            onChange={(questionOnPhones) => set({ questionOnPhones })}
          />
          <Switch
            label={t.speedBonus(lang)}
            hint={
              play ? t.playSpeedBonusHint(lang) : t.speedBonusHint(lang)
            }
            on={settings.speedBonus}
            disabled={play}
            onChange={(speedBonus) => {
              set({ speedBonus });
              setClassicSpeedBonus(speedBonus);
            }}
          />
          <Switch
            label={t.sound(lang)}
            hint={t.soundHint(lang)}
            on={settings.sound}
            onChange={(sound) => set({ sound })}
          />

          <div className="border-t border-gray-100 py-3">
            <p className="mb-2 text-sm font-semibold text-icon-color">
              {t.timePerQuestion(lang)}
            </p>
            <Segmented
              label={t.timePerQuestion(lang)}
              value={settings.secondsPerQuestion}
              options={LIVE_SECONDS.map((s) => ({
                value: s,
                label: t.seconds(lang, s),
              }))}
              onChange={(secondsPerQuestion) => set({ secondsPerQuestion })}
            />
          </div>

          <div className="border-t border-gray-100 py-3">
            <p className="mb-2 text-sm font-semibold text-icon-color">
              {t.gameStyle(lang)}
            </p>
            <Segmented
              label={t.gameStyle(lang)}
              value={settings.style}
              options={[
                { value: "CLASSIC", label: t.styleClassic(lang) },
                { value: "PLAY", label: t.stylePlay(lang) },
              ]}
              onChange={(style) =>
                setSettings((s) => withStyle(s, style, classicSpeedBonus))
              }
            />
            <p className="mt-2 text-xs text-icon-color/60">
              {play ? t.stylePlayHint(lang) : t.styleClassicHint(lang)}
            </p>
            {play && (
              <div className="mt-3">
                <p className="mb-2 text-sm font-semibold text-icon-color">
                  {t.howItEnds(lang)}
                </p>
                <Segmented
                  label={t.howItEnds(lang)}
                  value={settings.end ?? "ONCE"}
                  options={[
                    { value: "ONCE", label: t.endOnce(lang) },
                    { value: "TIME", label: t.endTime(lang) },
                    { value: "POINTS", label: t.endPoints(lang) },
                  ]}
                  onChange={(end) => setSettings((s) => withEnd(s, end))}
                />
                {settings.end === "TIME" && (
                  <div className="mt-2">
                    <Segmented
                      label={t.endTime(lang)}
                      value={settings.endMinutes ?? 10}
                      options={LIVE_END_MINUTES.map((m) => ({
                        value: m,
                        label: t.minutes(lang, m),
                      }))}
                      onChange={(endMinutes) => set({ endMinutes })}
                    />
                  </div>
                )}
                {settings.end === "POINTS" && (
                  <div className="mt-2">
                    <Segmented
                      label={t.endPoints(lang)}
                      value={settings.endPoints ?? 5000}
                      options={LIVE_END_POINTS.map((p) => ({
                        value: p,
                        label: t.pointsChoice(lang, p),
                      }))}
                      onChange={(endPoints) => set({ endPoints })}
                    />
                  </div>
                )}
              </div>
            )}
            {note && (
              <p
                className={`mt-2 rounded-xl border px-3 py-2 text-xs leading-snug text-icon-color ${
                  note === "not-saved"
                    ? "border-warning-color/60 bg-warning-color/20"
                    : "border-primary-color/20 bg-primary-color/5"
                }`}
              >
                {note === "not-saved"
                  ? t.notSavedNote(lang)
                  : t.playGradesNote(lang)}
              </p>
            )}
          </div>

          {selfStudyPercent !== null && (
            <p className="mb-2 rounded-xl border border-primary-color/20 bg-primary-color/5 px-3 py-2 text-xs leading-snug text-icon-color">
              {t.selfStudyNote(lang, selfStudyPercent)}
            </p>
          )}
          {hidden && (
            <p className="rounded-xl bg-gray-100 px-3 py-2 text-xs leading-snug text-icon-color/80">
              {t.hiddenByLive(lang)}
            </p>
          )}
          {block && (
            <p role="alert" className="mt-2 text-sm text-error-color">
              {blockText(block, lang)}
            </p>
          )}
        </div>

        <div className="border-t border-gray-100 px-5 py-4">
          {ender.element}
          <button
            type="button"
            onClick={open}
            disabled={block !== null || busy}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-color text-base font-semibold text-white transition hover:bg-primary-color-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && (
              // The spinner has auto side margins: in a box of its own size they
              // cannot push the label to the edge.
              <span className="flex h-5 w-5 shrink-0">
                <LoadingSpinner />
              </span>
            )}
            {busy ? t.opening(lang) : t.openLobby(lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
