import { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { IoArrowBack, IoChevronDownSharp } from "react-icons/io5";
import { MdQuiz } from "react-icons/md";
import Swal from "sweetalert2";
import QuestionList from "../../../../components/quiz/QuestionList";
import QuizMonitor from "../../../../components/quiz/QuizMonitor";
import QuizSettingsPanel, {
  SaveSettings,
  UnsavedSettings,
} from "../../../../components/quiz/QuizSettingsPanel";
import { showQuizError } from "../../../../components/quiz/quizErrorAlert";
import ArchivedSubjectBanner from "../../../../components/subject/ArchivedSubjectBanner";
import ClassStudentAssignWork from "../../../../components/subject/ClassStudentAssignWork";
import ClassworkExport from "../../../../components/subject/ClassworkExport";
import useClickOutside from "../../../../hook/useClickOutside";
import useUnsavedQuizGuard from "../../../../hook/useUnsavedQuizGuard";
import { menuClassworkList } from "../../../../components/subject/ClassworkCreate";
import LoadingSpinner from "../../../../components/common/LoadingSpinner";
import { isSubjectArchived } from "../../../../utils/subjectArchive";
import { MenuSubject } from "../../../../data";
import LiveSetupSheet, {
  blockText,
} from "../../../../components/quiz-live/LiveSetupSheet";
import LiveGameStrip from "../../../../components/quiz-live/LiveGameStrip";
import { playLiveBlock } from "../../../../components/quiz-live/liveSetup";
import { isDemoMode } from "../../../../demo/mode";
import {
  classworkHeadMenuBarDataLanguage,
  demoLanguageData,
  quizLanguage,
  quizLiveLanguage,
} from "../../../../data/languages";
import { ErrorMessages } from "../../../../interfaces";
import {
  keyQuiz,
  useDeleteAssignment,
  useGetAssignment,
  useGetLanguage,
  useGetQuizGeneration,
  useGetQuizMonitor,
  useGetQuizQuestions,
  useGetSubject,
  useQuizGenerationEffects,
  useUpdateAssignment,
  forgetDeletedAssignment,
} from "../../../../react-query";
import { useQueryClient } from "@tanstack/react-query";
import {
  deleteConfirmOptions,
  runIfConfirmed,
} from "../../../../utils/confirmDelete";
import { withDirtyId } from "../../../../utils/quizDraft";
import {
  isGenerationActive,
  isQuizGeneratingError,
} from "../../../../utils/quizGeneration";
import {
  editorLockState,
  quizEditorLoadState,
} from "../../../../utils/quizMonitor";

type Tab =
  | "questions"
  | "settings"
  | "monitor"
  | "manageassigning"
  | "exportclasswork";
const TABS: Tab[] = [
  "questions",
  "settings",
  "monitor",
  "manageassigning",
  "exportclasswork",
];

export default function QuizEditorPage({
  subjectId,
  assignmentId,
}: {
  subjectId: string;
  assignmentId: string;
}) {
  const router = useRouter();
  const language = useGetLanguage();
  const lang = language.data ?? "en";
  const assignment = useGetAssignment({ id: assignmentId });
  const questions = useGetQuizQuestions({ assignmentId });
  const update = useUpdateAssignment();
  const remove = useDeleteAssignment();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("questions");
  const [title, setTitle] = useState("");
  // Lock state comes from the monitor (any started attempt locks questions).
  const monitor = useGetQuizMonitor({
    assignmentId,
    enabled: tab === "questions",
    poll: false,
  });
  // AI generation is watched on every tab: the header must lock everywhere while a
  // job runs. The query polls itself every 5 s only while the job is active.
  const generation = useGetQuizGeneration({ assignmentId });
  useQuizGenerationEffects({
    assignmentId,
    job: generation.data?.job,
    onDone: (createdCount) =>
      Swal.fire({
        icon: "success",
        title: quizLanguage.generatedCount(lang, createdCount),
        timer: 2000,
        showConfirmButton: false,
      }),
  });
  // Read-only until both lock sources (student attempts, AI generation) have
  // answered, so a locked quiz never flashes editable.
  const archived = isSubjectArchived(useGetSubject({ subjectId }).data);
  const {
    locked,
    readOnly: lockedReadOnly,
    generating,
  } = editorLockState(
    monitor.data?.locked,
    monitor.isLoading || generation.isLoading,
    isGenerationActive(generation.data?.job),
  );
  const readOnly = lockedReadOnly || archived;
  // Question cards with unsaved edits; leaving the tab or publishing asks first.
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(() => new Set());
  const onDirtyChange = useCallback(
    (questionId: string, dirty: boolean) =>
      setDirtyIds((ids) => withDirtyId(ids, questionId, dirty)),
    [],
  );

  useEffect(() => {
    if (!router.isReady) return;
    const q = router.query.tab as Tab | undefined;
    if (q && TABS.includes(q)) setTab(q);
  }, [router.isReady]);

  useEffect(() => {
    if (assignment.data) setTitle(assignment.data.title);
  }, [assignment.data?.title]);

  // Every question card registers "save now"; leaving saves first and only
  // asks when something still can't be saved.
  const saveAllRef = useRef<(() => Promise<number>) | null>(null);
  const saveQuestions = async () =>
    saveAllRef.current ? saveAllRef.current() : 0;
  // The settings form stays mounted on every tab, so its edits survive a tab
  // switch and the header's button can always save them.
  const saveSettingsRef = useRef<SaveSettings | null>(null);
  const [unsavedSettings, setUnsavedSettings] = useState<UnsavedSettings>({
    dirty: false,
    timeLimitTyped: false,
  });
  const saveSettings = async () =>
    saveSettingsRef.current ? saveSettingsRef.current() : "clean";
  /** Saves questions and settings; resolves with how many could not be saved. */
  const saveAll = async () => {
    const questionsLeft = await saveQuestions();
    return questionsLeft + ((await saveSettings()) === "failed" ? 1 : 0);
  };
  const hasUnsaved = dirtyIds.size > 0 || unsavedSettings.dirty;
  const { allowNextNavigation, requestLeave } = useUnsavedQuizGuard({
    enabled: hasUnsaved,
    saveAll,
    language: lang,
  });

  /** True when everything saved, or the teacher chose to go on anyway. */
  const confirmUnsaved = async (
    save: () => Promise<number>,
    text: string,
    confirmButtonText: string,
  ) => {
    const remaining = await save();
    if (remaining === 0) return true;
    const answer = await Swal.fire({
      title: quizLanguage.unsavedCount(lang, remaining),
      text,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText,
      cancelButtonText: quizLanguage.keepEditing(lang),
    });
    return answer.isConfirmed;
  };

  const selectTab = async (next: Tab) => {
    if (next === tab) return;
    if (tab === "questions" && dirtyIds.size > 0) {
      const ok = await confirmUnsaved(
        saveQuestions,
        quizLanguage.unsavedText(lang),
        quizLanguage.leaveAnyway(lang),
      );
      if (!ok) return;
    }
    setTab(next);
    router.replace({ query: { ...router.query, tab: next } }, undefined, {
      shallow: true,
    });
  };

  const fail = (error: unknown) => {
    showQuizError(error, lang);
    // A job started elsewhere (another tab): refetch so the header locks right away
    // instead of waiting for the next poll.
    if (isQuizGeneratingError(error)) {
      void queryClient.invalidateQueries({
        queryKey: keyQuiz.generation(assignmentId),
      });
    }
  };

  const saveTitle = async () => {
    if (!assignment.data || generating) return;
    const next = title.trim();
    if (!next || next === assignment.data.title) {
      setTitle(assignment.data.title);
      return;
    }
    try {
      await update.mutateAsync({
        query: { assignmentId },
        data: { title: next },
      });
      setTitle(next);
    } catch (error) {
      fail(error);
    }
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const menuRef = useRef<HTMLElement | null>(null);
  const [savingChanges, setSavingChanges] = useState(false);
  useClickOutside(menuRef, () => setMenuOpen(false));

  // Questions autosave, so "Save change" flushes the title, the settings and any
  // card still dirty.
  const saveChanges = async () => {
    setSavingChanges(true);
    try {
      await saveTitle();
      const remaining = await saveQuestions();
      const settings = await saveSettings();
      if (settings === "failed") {
        // The form has said why; show the teacher where.
        await selectTab("settings");
        return;
      }
      if (remaining > 0) {
        Swal.fire({
          icon: "warning",
          title: quizLanguage.unsavedCount(lang, remaining),
          text: quizLanguage.unsavedText(lang),
        });
      } else if (settings === "saved") {
        Swal.fire({
          icon: "success",
          title: quizLanguage.saved(lang),
          timer: 1200,
          showConfirmButton: false,
        });
      }
    } finally {
      setSavingChanges(false);
    }
  };

  const setStatus = async (next: "Draft" | "Published") => {
    if (!assignment.data || assignment.data.status === next || generating)
      return;
    if (next === "Published" && hasUnsaved) {
      const ok = await confirmUnsaved(
        saveAll,
        quizLanguage.unsavedPublishText(lang),
        quizLanguage.publishAnyway(lang),
      );
      if (!ok) return;
    }
    try {
      await update.mutateAsync({
        query: { assignmentId },
        data: { status: next },
      });
    } catch (error) {
      fail(error);
    }
  };

  const deleteQuiz = async () => {
    try {
      return await runIfConfirmed(
        () => Swal.fire(deleteConfirmOptions("quiz", lang)),
        async () => {
          await remove.mutateAsync({ assignmentId });
          allowNextNavigation();
          await router.push(backHref);
          forgetDeletedAssignment(queryClient, assignmentId);
          Swal.fire({
            icon: "success",
            title: quizLanguage.deleted(lang),
            timer: 1500,
            showConfirmButton: false,
          });
        },
      );
    } catch (error) {
      fail(error);
    }
  };

  const loadState = quizEditorLoadState({
    data: assignment.data,
    isError: assignment.isError,
  });
  const backHref = {
    pathname: `/subject/${subjectId}`,
    query: { menu: "Classwork" as MenuSubject },
  };

  if (loadState === "error" || loadState === "notQuiz") {
    // The server's own message (e.g. "Assignment not found"), shown under the localized heading.
    const detail =
      loadState === "error"
        ? (assignment.error as ErrorMessages | null)?.message?.toString()
        : undefined;
    return (
      <div className="flex h-dvh items-center justify-center bg-background-color p-4 font-Anuphan">
        <div
          role="alert"
          className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white p-8 text-center"
        >
          <MdQuiz className="text-4xl text-error-color/70" />
          <p className="font-semibold text-icon-color">
            {loadState === "error"
              ? quizLanguage.loadQuizFailed(lang)
              : quizLanguage.notAQuiz(lang)}
          </p>
          {detail && <p className="text-sm text-icon-color/60">{detail}</p>}
          <Link
            href={backHref}
            className="mt-2 flex items-center gap-2 rounded-2xl bg-primary-color px-4 py-2 text-sm font-medium text-white hover:bg-primary-color-hover"
          >
            <IoArrowBack /> {quizLanguage.backToClasswork(lang)}
          </Link>
        </div>
      </div>
    );
  }

  if (!assignment.data) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background-color">
        <LoadingSpinner />
      </div>
    );
  }

  const isPublished = assignment.data.status === "Published";
  const questionCount = questions.data?.length ?? 0;
  const cannotPublish = !isPublished && questionCount === 0;
  const busy = update.isPending || savingChanges;
  // A Draft with unsaved settings saves first; the button is Publish again after.
  const headerSaves = isPublished || unsavedSettings.dirty;
  // A Draft can still be played with the public QR code, so the button only
  // blocks what no choice in the sheet can fix.
  const liveBlock = playLiveBlock({
    questionCount,
    published: isPublished,
    access: "PUBLIC",
    archived,
    generating,
  });
  const playLive = () => {
    if (isDemoMode()) {
      // A socket does not go through the demo's fake server.
      Swal.fire({
        icon: "info",
        title: demoLanguageData.unavailable(lang),
        text: demoLanguageData.unavailableBody(lang),
      });
      return;
    }
    setLiveOpen(true);
  };
  const tabText: Record<Tab, { title: string; description: string }> = {
    questions: {
      title: quizLanguage.tabQuestions(lang),
      description: quizLanguage.tabQuestionsDescription(lang),
    },
    settings: {
      title: quizLanguage.tabSettings(lang),
      description: quizLanguage.tabSettingsDescription(lang),
    },
    monitor: {
      title: quizLanguage.tabMonitor(lang),
      description: quizLanguage.tabMonitorDescription(lang),
    },
    manageassigning: {
      title: classworkHeadMenuBarDataLanguage.title.manageassigning(lang),
      description:
        classworkHeadMenuBarDataLanguage.description.manageassigning(lang),
    },
    exportclasswork: {
      title: classworkHeadMenuBarDataLanguage.title.exportclasswork(lang),
      description:
        classworkHeadMenuBarDataLanguage.description.exportclasswork(lang),
    },
  };

  return (
    <>
      <Head>
        <title>{assignment.data.title}</title>
      </Head>
      <div className="flex h-dvh flex-col bg-background-color font-Anuphan">
        <header className="shrink-0 bg-white">
          <nav className="relative flex min-h-16 flex-wrap items-center gap-3 border-b border-gray-100 px-4 py-2 md:px-6">
            <Link
              href={backHref}
              onClick={(e) => {
                if (!hasUnsaved) return;
                // Save first (and warn only if needed) instead of letting the
                // router start a navigation the guard would have to cancel.
                e.preventDefault();
                requestLeave(`/subject/${subjectId}?menu=Classwork`);
              }}
              aria-label={quizLanguage.backToClasswork(lang)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-gray-500 hover:bg-gray-100 hover:text-icon-color"
            >
              <IoArrowBack />
            </Link>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-color/10 text-2xl text-warning-color">
              <MdQuiz />
            </div>
            <input
              aria-label="Quiz title"
              value={title}
              placeholder={quizLanguage.untitled(lang)}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={saveTitle}
              disabled={generating || archived}
              title={
                generating ? quizLanguage.generationLocked(lang) : undefined
              }
              className="min-w-0 flex-1 border-b-2 border-transparent bg-transparent py-1 text-lg font-semibold text-icon-color outline-none focus:border-primary-color disabled:cursor-not-allowed disabled:opacity-60 md:text-xl"
            />
            <span className="hidden text-sm text-icon-color/60 sm:inline">
              {quizLanguage.totalPoints(lang, assignment.data.maxScore ?? 0)}
            </span>
            <span
              className={`hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium md:inline ${
                isPublished
                  ? "bg-success-color/10 text-success-color"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {isPublished
                ? quizLanguage.published(lang)
                : quizLanguage.draft(lang)}
            </span>
            <button
              type="button"
              data-guide="quiz-play-live"
              onClick={playLive}
              disabled={liveBlock !== null}
              title={liveBlock ? blockText(liveBlock, lang) : undefined}
              className="flex h-10 shrink-0 items-center justify-center rounded-xl border border-primary-color px-4 text-sm font-semibold text-primary-color transition hover:bg-primary-color/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {quizLiveLanguage.playLive(lang)}
            </button>
            {!archived && (
              <section
                ref={menuRef}
                className="flex shrink-0 items-center md:relative"
              >
                <button
                  type="button"
                  data-guide={
                    unsavedSettings.timeLimitTyped
                      ? "quiz-save-settings"
                      : "quiz-publish"
                  }
                  onClick={() =>
                    headerSaves ? saveChanges() : setStatus("Published")
                  }
                  disabled={
                    busy || generating || (!headerSaves && cannotPublish)
                  }
                  title={
                    generating
                      ? quizLanguage.generationLocked(lang)
                      : !headerSaves && cannotPublish
                        ? quizLanguage.needQuestionsToPublish(lang)
                        : undefined
                  }
                  className="flex h-10 items-center justify-center gap-2 rounded-l-xl bg-primary-color px-5 text-sm font-semibold text-white transition hover:bg-primary-color-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy && <LoadingSpinner />}
                  {headerSaves
                    ? classworkHeadMenuBarDataLanguage.button.saveChange(lang)
                    : classworkHeadMenuBarDataLanguage.button.publish(lang)}
                </button>
                <button
                  onClick={() => setMenuOpen((prev) => !prev)}
                  type="button"
                  aria-label="More actions"
                  aria-expanded={menuOpen}
                  className="flex h-10 items-center justify-center rounded-r-xl border-l border-white/20 bg-primary-color px-2.5 text-white transition hover:bg-primary-color-hover"
                >
                  <IoChevronDownSharp />
                </button>

                {menuOpen && (
                  <div className="absolute right-4 top-full z-40 mt-1 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-100 bg-white p-1.5 shadow-lg md:right-0 md:mt-2">
                    {menuClassworkList.map((menu) => {
                      const isDelete = menu.title === "Delete";
                      const disabled =
                        busy ||
                        generating ||
                        (menu.title === "Mark as Draft" && !isPublished) ||
                        (menu.title === "Publish" &&
                          (isPublished || cannotPublish));
                      const run = () => {
                        setMenuOpen(false);
                        if (isDelete) return deleteQuiz();
                        if (menu.title === "Publish")
                          return setStatus("Published");
                        if (menu.title === "Mark as Draft")
                          return setStatus("Draft");
                        return saveChanges();
                      };
                      return (
                        <React.Fragment key={menu.value}>
                          {isDelete && (
                            <div className="my-1 border-t border-gray-100" />
                          )}
                          <button
                            type="button"
                            onClick={run}
                            disabled={
                              isDelete
                                ? remove.isPending || generating
                                : disabled
                            }
                            title={
                              generating
                                ? quizLanguage.generationLocked(lang)
                                : menu.title === "Publish" && cannotPublish
                                  ? quizLanguage.needQuestionsToPublish(lang)
                                  : undefined
                            }
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                              isDelete
                                ? generating
                                  ? "cursor-not-allowed text-error-color/40"
                                  : "text-error-color hover:bg-error-color/10"
                                : disabled
                                  ? "cursor-not-allowed text-gray-300"
                                  : "text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            <span className="text-lg">{menu.icon}</span>
                            {isDelete
                              ? quizLanguage.deleteQuiz(lang)
                              : classworkHeadMenuBarDataLanguage.button[
                                  menu.value as keyof typeof classworkHeadMenuBarDataLanguage.button
                                ](lang)}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </nav>
          <div className="flex h-12 w-full items-center justify-start gap-1 overflow-x-auto border-b border-gray-100 bg-white px-4 md:h-14 md:px-6">
            {TABS.map((t) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  type="button"
                  data-guide={`quiz-tab-${t}`}
                  onClick={() => selectTab(t)}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-full shrink-0 flex-col justify-center border-b-2 px-3 text-left transition md:px-4 ${
                    active
                      ? "border-primary-color text-primary-color"
                      : "border-transparent text-gray-500 hover:text-icon-color"
                  }`}
                >
                  <span className="whitespace-nowrap text-sm font-semibold">
                    {tabText[t].title}
                  </span>
                  <span className="hidden whitespace-nowrap text-xs text-gray-400 md:block">
                    {tabText[t].description}
                  </span>
                </button>
              );
            })}
          </div>
        </header>
        {!isDemoMode() && (
          <LiveGameStrip
            lang={lang}
            assignmentId={assignmentId}
            subjectId={subjectId}
          />
        )}
        <ArchivedSubjectBanner subjectId={subjectId} />
        <main className="flex-1 overflow-auto">
          {tab === "questions" && (
            <QuestionList
              assignmentId={assignmentId}
              subjectId={subjectId}
              schoolId={assignment.data.schoolId}
              locked={locked}
              readOnly={readOnly}
              isPublished={isPublished}
              generation={generation.data}
              onDirtyChange={onDirtyChange}
              saveAllRef={saveAllRef}
            />
          )}
          <div className={tab === "settings" ? undefined : "hidden"}>
            <QuizSettingsPanel
              assignment={assignment.data}
              disabled={generating || archived}
              saveRef={saveSettingsRef}
              onUnsavedChange={setUnsavedSettings}
            />
          </div>
          {tab === "monitor" && <QuizMonitor assignmentId={assignmentId} />}
          {tab === "manageassigning" && (
            <ClassStudentAssignWork
              assignmentId={assignmentId}
              subjectId={subjectId}
              readOnly={archived}
            />
          )}
          {tab === "exportclasswork" && (
            <ClassworkExport
              assignment={assignment.data}
              files={assignment.data.files ?? []}
              schoolId={assignment.data.schoolId}
              currentSubjectId={subjectId}
            />
          )}
        </main>
      </div>
      {liveOpen && (
        <LiveSetupSheet
          assignment={assignment.data}
          subjectId={subjectId}
          questionCount={questionCount}
          archived={archived}
          generating={generating}
          lang={lang}
          onClose={() => setLiveOpen(false)}
        />
      )}
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const params = ctx.params;
  if (!params?.subjectId || !params?.assignmentId) return { notFound: true };
  return {
    props: { subjectId: params.subjectId, assignmentId: params.assignmentId },
  };
};
