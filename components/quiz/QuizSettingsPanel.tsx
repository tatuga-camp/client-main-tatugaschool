import React, { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import Switch from "../common/Switch";
import { quizLanguage } from "../../data/languages";
import {
  Assignment,
  ErrorMessages,
  QuizScoringMode,
  QuizSettings,
} from "../../interfaces";
import { useGetLanguage, useUpdateAssignment } from "../../react-query";
import { convertToDateTimeLocalString } from "../../utils";
import { rebaseDraft } from "../../utils/quizDraft";

const DEFAULTS: QuizSettings = {
  scoringMode: "ALL_OR_NOTHING",
  timeLimitMinutes: null,
  shuffleQuestions: false,
  shuffleOptions: false,
  testMode: false,
  showAnswersAfterSubmit: false,
  passPercent: null,
};

const DEFAULT_PASS_PERCENT = 80;

/** Keeps what is being typed; an empty or out-of-range number is put right on leaving. */
function PassMarkInput({
  value,
  onChange,
  disabled,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled: boolean;
  label: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const parsed = Math.round(Number(draft));
  const valid = draft.trim() !== "" && parsed >= 1 && parsed <= 100;
  return (
    <span className="flex shrink-0 items-center gap-2 text-icon-color">
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={100}
        aria-label={label}
        aria-invalid={!valid}
        disabled={disabled}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Math.round(Number(e.target.value));
          if (e.target.value.trim() !== "" && n >= 1 && n <= 100) onChange(n);
        }}
        onBlur={() => setDraft(String(value))}
        className="main-input w-20 text-center"
      />
      %
    </span>
  );
}

type Form = {
  description: string;
  beginDate: string;
  dueDate: string;
  allowStudentViewScore: boolean;
  settings: QuizSettings;
};

const toForm = (a: Assignment): Form => ({
  description: a.description ?? "",
  beginDate: convertToDateTimeLocalString(new Date(a.beginDate)),
  dueDate: a.dueDate ? convertToDateTimeLocalString(new Date(a.dueDate)) : "",
  allowStudentViewScore: a.allowStudentViewScore ?? true,
  settings: { ...DEFAULTS, ...(a.quizSettings ?? {}) },
});

/** "clean": nothing to save. "failed": the teacher has been told why. */
export type SaveSettings = () => Promise<"clean" | "saved" | "failed">;

/** What the page header needs to know about edits that are not saved yet. */
export type UnsavedSettings = { dirty: boolean; timeLimitTyped: boolean };

export default function QuizSettingsPanel({
  assignment,
  disabled = false,
  saveRef,
  onUnsavedChange,
}: {
  assignment: Assignment;
  /** Every input and switch is off (e.g. while AI generation runs). */
  disabled?: boolean;
  /** Filled with "save the settings now": the page header has the only save button. */
  saveRef?: React.MutableRefObject<SaveSettings | null>;
  onUnsavedChange?: (unsaved: UnsavedSettings) => void;
}) {
  const language = useGetLanguage();
  const lang = language.data ?? "en";
  const update = useUpdateAssignment();
  const [form, setForm] = useState<Form>(() => toForm(assignment));
  const serverForm = useMemo(() => toForm(assignment), [assignment]);
  const serverKey = JSON.stringify(serverForm);
  const baseRef = useRef({ id: assignment.id, form: serverForm });

  // The header's title save and Publish button also update the assignment. Follow those
  // changes only while the form has no unsaved edits; a different quiz always resets.
  useEffect(() => {
    const prev = baseRef.current;
    baseRef.current = { id: assignment.id, form: serverForm };
    setForm((f) =>
      prev.id !== assignment.id
        ? serverForm
        : rebaseDraft(f, prev.form, serverForm),
    );
  }, [assignment.id, serverKey]);

  const beginDateMissing = !form.beginDate;
  const dirty = JSON.stringify(form) !== serverKey;
  const timeLimitTyped =
    !!form.settings.timeLimitMinutes &&
    form.settings.timeLimitMinutes !== serverForm.settings.timeLimitMinutes;
  useEffect(() => {
    onUnsavedChange?.({ dirty, timeLimitTyped });
  }, [dirty, timeLimitTyped, onUnsavedChange]);

  const setSetting = <K extends keyof QuizSettings>(
    key: K,
    value: QuizSettings[K],
  ) => setForm((f) => ({ ...f, settings: { ...f.settings, [key]: value } }));

  const selfStudy = form.settings.passPercent !== null;
  // A new order on every try is the point of repeating, so both shuffles come
  // on with it (the teacher can switch them off). No clock and no Test mode:
  // the server switches those off too.
  const setSelfStudy = (on: boolean) =>
    setForm((f) => ({
      ...f,
      settings: on
        ? {
            ...f.settings,
            passPercent: DEFAULT_PASS_PERCENT,
            timeLimitMinutes: null,
            testMode: false,
            shuffleQuestions: true,
            shuffleOptions: true,
          }
        : { ...f.settings, passPercent: null },
    }));

  const save: SaveSettings = async () => {
    if (!dirty) return "clean";
    if (beginDateMissing || disabled) {
      Swal.fire({
        icon: "warning",
        title: beginDateMissing
          ? quizLanguage.beginDateRequired(lang)
          : quizLanguage.generationLocked(lang),
      });
      return "failed";
    }
    try {
      const saved = await update.mutateAsync({
        query: { assignmentId: assignment.id },
        data: {
          description: form.description,
          beginDate: new Date(form.beginDate).toISOString(),
          dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
          allowStudentViewScore: form.allowStudentViewScore,
          quizSettings: form.settings,
        },
      });
      const savedForm = toForm({ ...assignment, ...saved });
      // Keeps anything typed while the request was on its way.
      setForm((f) => rebaseDraft(f, form, savedForm));
      return "saved";
    } catch (error) {
      const result = error as ErrorMessages;
      Swal.fire({
        title: result?.error ?? "Error",
        text: result?.message?.toString(),
        icon: "error",
      });
      return "failed";
    }
  };
  if (saveRef) saveRef.current = save;

  const toggle = (
    label: string,
    checked: boolean,
    onChange: (v: boolean) => void,
    hint?: string,
    off = false,
  ) => (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <div className="font-medium text-icon-color">{label}</div>
        {hint && (
          <p className="mt-1 max-w-prose text-sm text-icon-color/60">{hint}</p>
        )}
      </div>
      <Switch
        checked={checked}
        setChecked={onChange}
        disabled={disabled || off}
      />
    </div>
  );

  const scoringCard = (mode: QuizScoringMode, title: string, hint: string) => (
    <button
      type="button"
      onClick={() => setSetting("scoringMode", mode)}
      disabled={disabled}
      aria-pressed={form.settings.scoringMode === mode}
      className={`flex-1 rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
        form.settings.scoringMode === mode
          ? "border-primary-color bg-primary-color/5 ring-2 ring-primary-color/20"
          : "border-gray-200 hover:border-primary-color/40"
      }`}
    >
      <div className="font-medium text-icon-color">{title}</div>
      <p className="mt-1 text-sm text-icon-color/60">{hint}</p>
    </button>
  );

  return (
    <div
      aria-disabled={disabled || undefined}
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 font-Anuphan md:p-6"
    >
      {disabled && (
        <p
          role="status"
          className="rounded-2xl border border-primary-color/20 bg-primary-color/5 px-4 py-3 text-sm text-icon-color"
        >
          {quizLanguage.generationLocked(lang)}
        </p>
      )}
      <section className="rounded-2xl border border-gray-100 bg-white p-4">
        <label className="flex flex-col gap-1 text-sm font-medium text-icon-color">
          {quizLanguage.description(lang)}
          <textarea
            rows={3}
            disabled={disabled}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            className="main-input w-full resize-y font-normal"
          />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-icon-color">
            {quizLanguage.beginDate(lang)}
            <input
              type="datetime-local"
              disabled={disabled}
              value={form.beginDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, beginDate: e.target.value }))
              }
              aria-invalid={beginDateMissing}
              className={`main-input ${beginDateMissing ? "border-error-color" : ""}`}
            />
            {beginDateMissing && (
              <span className="text-xs font-normal text-error-color">
                {quizLanguage.beginDateRequired(lang)}
              </span>
            )}
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-icon-color">
            {quizLanguage.dueDate(lang)}
            <input
              type="datetime-local"
              disabled={disabled}
              value={form.dueDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, dueDate: e.target.value }))
              }
              className="main-input"
            />
            {!form.dueDate && (
              <span className="text-xs font-normal text-icon-color/50">
                {quizLanguage.noDueDate(lang)}
              </span>
            )}
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white px-4 py-1">
        {toggle(
          quizLanguage.selfStudy(lang),
          selfStudy,
          setSelfStudy,
          quizLanguage.selfStudyHint(lang),
        )}
        {form.settings.passPercent !== null && (
          <div className="border-t border-gray-100 py-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-icon-color">
                  {quizLanguage.passMark(lang)}
                </div>
                <p className="mt-1 text-sm text-icon-color/60">
                  {quizLanguage.passMarkHint(lang)}
                </p>
              </div>
              <PassMarkInput
                label={quizLanguage.passMark(lang)}
                value={form.settings.passPercent}
                onChange={(v) => setSetting("passPercent", v)}
                disabled={disabled}
              />
            </div>
            <p className="mt-3 rounded-xl bg-primary-color/5 px-3 py-2 text-sm text-icon-color/80">
              {quizLanguage.selfStudyNotes(lang)}
            </p>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white p-4">
        <h3 className="mb-3 font-semibold text-icon-color">
          {quizLanguage.scoring(lang)}
        </h3>
        <div className="flex flex-col gap-3 sm:flex-row">
          {scoringCard(
            "ALL_OR_NOTHING",
            quizLanguage.allOrNothing(lang),
            quizLanguage.allOrNothingHint(lang),
          )}
          {scoringCard(
            "PARTIAL",
            quizLanguage.partial(lang),
            quizLanguage.partialHint(lang),
          )}
        </div>
        <label className="mt-4 flex flex-col gap-1 text-sm font-medium text-icon-color">
          {quizLanguage.timeLimit(lang)}
          <input
            type="number"
            data-guide="quiz-time-limit"
            min={1}
            max={600}
            disabled={disabled || selfStudy}
            value={form.settings.timeLimitMinutes ?? ""}
            onChange={(e) =>
              setSetting(
                "timeLimitMinutes",
                e.target.value === ""
                  ? null
                  : Math.max(1, Math.min(600, Number(e.target.value))),
              )
            }
            className="main-input w-40"
          />
          <span className="text-xs font-normal text-icon-color/50">
            {selfStudy
              ? quizLanguage.selfStudyTurnsOff(lang)
              : quizLanguage.timeLimitHint(lang)}
          </span>
        </label>
      </section>

      <section className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white px-4">
        {toggle(
          quizLanguage.testMode(lang),
          form.settings.testMode,
          (v) => setSetting("testMode", v),
          selfStudy
            ? quizLanguage.selfStudyTurnsOff(lang)
            : quizLanguage.testModeHint(lang),
          selfStudy,
        )}
        {toggle(
          quizLanguage.shuffleQuestions(lang),
          form.settings.shuffleQuestions,
          (v) => setSetting("shuffleQuestions", v),
        )}
        {toggle(
          quizLanguage.shuffleOptions(lang),
          form.settings.shuffleOptions,
          (v) => setSetting("shuffleOptions", v),
        )}
        {toggle(
          quizLanguage.showAnswers(lang),
          form.settings.showAnswersAfterSubmit,
          (v) => setSetting("showAnswersAfterSubmit", v),
        )}
        {toggle(
          quizLanguage.allowViewScore(lang),
          form.allowStudentViewScore,
          (v) => setForm((f) => ({ ...f, allowStudentViewScore: v })),
        )}
      </section>
    </div>
  );
}
