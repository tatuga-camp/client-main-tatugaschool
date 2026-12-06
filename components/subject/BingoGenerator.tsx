import { AnimatePresence, motion } from "framer-motion";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  MdCampaign,
  MdChevronLeft,
  MdChevronRight,
  MdClose,
  MdGridOn,
  MdInfoOutline,
  MdPrint,
  MdRefresh,
  MdShuffle,
} from "react-icons/md";
import Swal from "sweetalert2";
import { BingoLanguage as t } from "../../data/languages/bingo";
import { StudentOnSubject } from "../../interfaces";
import { useGetLanguage } from "../../react-query";
import {
  BINGO_SIZES,
  bingoPages,
  BingoSize,
  cellsNeeded,
  clampPage,
  hasBingo,
  hasFreeCell,
  makeBingoCards,
  MAX_BINGO_CARDS,
  numberItemsText,
  parseBingoItems,
} from "../../utils/bingo";
import { seededRandom, shuffleIds } from "../../utils/card-deck";
import { byStudentNumber } from "../../utils/studentRoster";
import { BINGO_CARD_CSS } from "./bingo/BingoCardView";
import BingoPagePreview, { PAGE_PREVIEW_CSS } from "./bingo/BingoPagePreview";
import BingoPrintSheets, {
  CardOwner,
  CardsPerPage,
} from "./bingo/BingoPrintSheets";

type Props = {
  subjectId: string;
  students: StudentOnSubject[];
  onClose: () => void;
};

type Tab = "cards" | "caller";

/**
 * Everything the tool remembers for one subject, kept in localStorage. The two
 * seeds are saved on purpose: cards printed today must be the same cards the
 * caller checks for a bingo tomorrow, and a game survives closing the popup.
 */
type BingoState = {
  title: string;
  text: string;
  size: BingoSize;
  freeCenter: boolean;
  mode: "students" | "custom";
  count: number;
  perPage: CardsPerPage;
  /** Shuffles the cards. */
  seed: number;
  /** Shuffles the order items are called in. */
  callSeed: number;
  /** How many items of that order have been called. */
  called: number;
};

const PER_PAGE: CardsPerPage[] = [1, 2, 4];
const NUMBER_FILLS = [25, 50, 75];
// The theme's primary-color, for the SweetAlert confirm button.
const PRIMARY_COLOR = "#2C7CD1";

const newSeed = () => Math.floor(Math.random() * 0xffffffff);
const storageKey = (subjectId: string) => `bingo:${subjectId}`;

function defaultState(): BingoState {
  return {
    title: "BINGO",
    text: "",
    size: 5,
    freeCenter: true,
    mode: "students",
    count: 30,
    perPage: 2,
    seed: newSeed(),
    callSeed: newSeed(),
    called: 0,
  };
}

function loadState(subjectId: string): BingoState {
  const base = defaultState();
  try {
    const saved = JSON.parse(
      localStorage.getItem(storageKey(subjectId)) ?? "null",
    );
    if (typeof saved !== "object" || saved === null) return base;
    const number = (value: unknown, fallback: number) =>
      typeof value === "number" && Number.isFinite(value) ? value : fallback;
    return {
      title: typeof saved.title === "string" ? saved.title : base.title,
      text: typeof saved.text === "string" ? saved.text : base.text,
      size: BINGO_SIZES.includes(saved.size) ? saved.size : base.size,
      freeCenter:
        typeof saved.freeCenter === "boolean"
          ? saved.freeCenter
          : base.freeCenter,
      mode: saved.mode === "custom" ? "custom" : "students",
      count: clampCount(number(saved.count, base.count)),
      perPage: PER_PAGE.includes(saved.perPage) ? saved.perPage : base.perPage,
      seed: number(saved.seed, base.seed),
      callSeed: number(saved.callSeed, base.callSeed),
      called: Math.max(0, Math.floor(number(saved.called, 0))),
    };
  } catch {
    return base;
  }
}

function clampCount(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(MAX_BINGO_CARDS, Math.floor(value)));
}

async function confirm(text: string): Promise<boolean> {
  const result = await Swal.fire({
    text,
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: PRIMARY_COLOR,
  });
  return result.isConfirmed;
}

const fieldLabel = "text-sm font-semibold text-gray-800";
const previewButton =
  "flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40";
const segment = (active: boolean) =>
  `rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
    active
      ? "bg-primary-color text-white"
      : "bg-background-color text-icon-color hover:bg-gray-200"
  }`;

function BingoGenerator({ subjectId, students, onClose }: Props) {
  const language = useGetLanguage().data ?? "en";
  const [tab, setTab] = useState<Tab>("cards");
  const [state, setState] = useState<BingoState>(() => loadState(subjectId));
  // What is typed in the "number of cards" box; it may be empty while typing.
  const [page, setPage] = useState(0);
  const [countText, setCountText] = useState(() => String(state.count));

  useEffect(() => {
    try {
      localStorage.setItem(storageKey(subjectId), JSON.stringify(state));
    } catch {
      // Private mode or a full disk: the tool still works, it just forgets.
    }
  }, [state, subjectId]);

  const update = useCallback(
    (patch: Partial<BingoState>) => setState((prev) => ({ ...prev, ...patch })),
    [],
  );

  const roster = useMemo(
    () => students.filter((s) => s.isActive).sort(byStudentNumber),
    [students],
  );
  const perStudent = state.mode === "students" && roster.length > 0;

  const items = useMemo(() => parseBingoItems(state.text), [state.text]);
  const needed = cellsNeeded(state.size, state.freeCenter);
  const cardCount = perStudent ? roster.length : clampCount(state.count);

  const cards = useMemo(
    () =>
      makeBingoCards(
        items,
        state.size,
        state.freeCenter,
        cardCount,
        seededRandom(state.seed),
      ),
    [items, state.size, state.freeCenter, cardCount, state.seed],
  );

  const owners = useMemo<CardOwner[]>(
    () =>
      cards.map((_, index) =>
        perStudent
          ? {
              name: `${roster[index].firstName} ${roster[index].lastName ?? ""}`.trim(),
              tag: roster[index].number,
            }
          : { tag: `#${index + 1}` },
      ),
    [cards, perStudent, roster],
  );

  // A new list of items is a new game: the old call order no longer exists.
  const setText = (text: string) =>
    setState((prev) => {
      const same =
        parseBingoItems(text).join("\n") ===
        parseBingoItems(prev.text).join("\n");
      return { ...prev, text, called: same ? prev.called : 0 };
    });

  const fillNumbers = async (to: number) => {
    if (items.length > 0 && !(await confirm(t.replace_items_confirm(language))))
      return;
    setText(numberItemsText(1, to));
  };

  const callOrder = useMemo(
    () => shuffleIds(items, seededRandom(state.callSeed)),
    [items, state.callSeed],
  );
  const calledCount = Math.min(state.called, callOrder.length);
  const calledItems = useMemo(
    () => callOrder.slice(0, calledCount),
    [callOrder, calledCount],
  );
  const calledSet = useMemo(() => new Set(calledItems), [calledItems]);
  const current = calledCount > 0 ? calledItems[calledCount - 1] : null;
  const allCalled = callOrder.length > 0 && calledCount >= callOrder.length;

  const winners = useMemo(
    () =>
      calledCount === 0
        ? []
        : cards
            .map((_, index) => index)
            .filter((index) => hasBingo(cards[index], state.size, calledSet)),
    [calledCount, cards, state.size, calledSet],
  );

  const callNext = useCallback(
    () =>
      setState((prev) => ({
        ...prev,
        called: Math.min(prev.called + 1, parseBingoItems(prev.text).length),
      })),
    [],
  );

  const restart = async () => {
    if (calledCount > 0 && !(await confirm(t.restart_confirm(language))))
      return;
    update({ callSeed: newSeed(), called: 0 });
  };

  // Space calls the next item, unless the teacher is typing or a button has focus
  // (a focused button already answers Space by itself).
  useEffect(() => {
    if (tab !== "caller") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button, .swal2-container"))
        return;
      event.preventDefault();
      callNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, callNext]);

  // One object for both the on-screen page and the printed pages, so they
  // are always drawn from the same cards and settings.
  const cardTitle = state.title.trim();
  const sheet = useMemo(
    () => ({
      cards,
      owners,
      size: state.size,
      title: cardTitle,
      freeText: t.free_cell(language),
      nameLabel: t.name_line(language),
      perPage: state.perPage,
    }),
    [cards, owners, state.size, cardTitle, language, state.perPage],
  );
  const pages = useMemo(
    () => bingoPages(cards.length, state.perPage),
    [cards.length, state.perPage],
  );
  // The teacher may be on page 16 when the class shrinks to 10 pages.
  const currentPage = clampPage(page, pages.length);

  const freeAllowed = state.size % 2 === 1;
  const missing = Math.max(0, needed - items.length);

  return (
    <div
      data-guide="tool-bingo"
      // One height for both tabs, so the popup does not jump when the teacher
      // switches tab or the called word changes size.
      className="flex h-[calc(100dvh-2rem)] max-h-[72rem] w-[calc(100vw-2rem)] max-w-5xl flex-col rounded-2xl border-2 border-black bg-white font-Anuphan"
    >
      <style>{BINGO_CARD_CSS + PAGE_PREVIEW_CSS}</style>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
        <div className="flex min-w-0 flex-col">
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
            <MdGridOn className="shrink-0 text-primary-color" />
            {t.title(language)}
          </h2>
          <p className="text-sm text-gray-500">{t.subtitle(language)}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-2xl bg-background-color p-1">
            <button
              onClick={() => setTab("cards")}
              className={`flex items-center gap-1.5 ${segment(tab === "cards")}`}
            >
              <MdGridOn />
              {t.tab_cards(language)}
            </button>
            <button
              onClick={() => setTab("caller")}
              className={`flex items-center gap-1.5 ${segment(tab === "caller")}`}
            >
              <MdCampaign />
              {t.tab_caller(language)}
            </button>
          </div>
          <button
            onClick={onClose}
            data-guide="footer-group-tools"
            aria-label={t.close(language)}
            className="rounded-full bg-gray-200 p-2 text-gray-600 transition-colors hover:bg-error-color hover:text-white"
          >
            <MdClose size={20} />
          </button>
        </div>
      </header>

      {tab === "cards" ? (
        <>
          <div className="grid min-h-0 grow grid-cols-1 overflow-y-auto lg:grid-cols-[22rem_minmax(0,1fr)] lg:overflow-hidden">
            <section className="flex flex-col gap-4 border-gray-200 px-5 py-4 lg:overflow-y-auto lg:border-r">
              <label className="flex flex-col gap-1.5">
                <span className={fieldLabel}>{t.card_title(language)}</span>
                <input
                  value={state.title}
                  maxLength={30}
                  onChange={(e) => update({ title: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 px-4 py-2 text-base outline-none transition-colors focus:border-primary-color"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="bingo-items" className={fieldLabel}>
                  {t.items(language)}
                </label>
                <textarea
                  id="bingo-items"
                  value={state.text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t.items_placeholder(language)}
                  rows={7}
                  className="w-full resize-y rounded-xl border border-gray-300 px-4 py-2 text-base outline-none transition-colors focus:border-primary-color"
                />
                <p
                  className={`text-xs font-medium ${
                    missing > 0 ? "text-error-color" : "text-success-color"
                  }`}
                >
                  {t.items_count(language, items.length, needed)}
                </p>
                <p className="text-xs text-gray-500">
                  {t.items_hint(language)}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs text-gray-500">
                    {t.fill_numbers(language)}
                  </span>
                  {NUMBER_FILLS.map((to) => (
                    <button
                      key={to}
                      onClick={() => fillNumbers(to)}
                      className="rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold text-icon-color transition-colors hover:bg-background-color"
                    >
                      1–{to}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className={fieldLabel}>{t.grid_size(language)}</span>
                <div className="flex gap-1.5">
                  {BINGO_SIZES.map((size) => (
                    <button
                      key={size}
                      onClick={() => update({ size })}
                      className={segment(state.size === size)}
                    >
                      {size}×{size}
                    </button>
                  ))}
                </div>
                <label
                  className={`flex items-center gap-2 pt-1 text-sm ${
                    freeAllowed ? "text-gray-700" : "text-gray-400"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={!freeAllowed}
                    checked={hasFreeCell(state.size, state.freeCenter)}
                    onChange={(e) => update({ freeCenter: e.target.checked })}
                    className="h-4 w-4 accent-primary-color"
                  />
                  {freeAllowed
                    ? t.free_center(language)
                    : t.free_center_even(language)}
                </label>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className={fieldLabel}>{t.cards_for(language)}</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => update({ mode: "students" })}
                    disabled={roster.length === 0}
                    className={`${segment(perStudent)} disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {t.per_student(language, roster.length)}
                  </button>
                  <button
                    onClick={() => update({ mode: "custom" })}
                    className={segment(!perStudent)}
                  >
                    {t.custom_count(language)}
                  </button>
                </div>
                {roster.length === 0 && (
                  <p className="text-xs text-gray-500">
                    {t.no_students(language)}
                  </p>
                )}
                {!perStudent && (
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_BINGO_CARDS}
                    aria-label={t.custom_count_label(language)}
                    value={countText}
                    onChange={(e) => {
                      setCountText(e.target.value);
                      if (e.target.value.trim() !== "")
                        update({ count: clampCount(Number(e.target.value)) });
                    }}
                    onBlur={() => setCountText(String(state.count))}
                    className="w-28 rounded-xl border border-gray-300 px-4 py-2 text-base outline-none transition-colors focus:border-primary-color"
                  />
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className={fieldLabel}>{t.per_page(language)}</span>
                <div className="flex gap-1.5">
                  {PER_PAGE.map((perPage) => (
                    <button
                      key={perPage}
                      onClick={() => update({ perPage })}
                      className={segment(state.perPage === perPage)}
                    >
                      {perPage}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="flex min-w-0 flex-col bg-icon-color lg:overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
                <span className="text-sm font-semibold text-white">
                  {pages.length > 0 &&
                    t.page_of(language, currentPage + 1, pages.length)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage(currentPage - 1)}
                    disabled={currentPage <= 0}
                    aria-label={t.previous_page(language)}
                    className={previewButton}
                  >
                    <MdChevronLeft className="text-lg" />
                  </button>
                  <button
                    onClick={() => setPage(currentPage + 1)}
                    disabled={currentPage >= pages.length - 1}
                    aria-label={t.next_page(language)}
                    className={previewButton}
                  >
                    <MdChevronRight className="text-lg" />
                  </button>
                  <button
                    onClick={() => update({ seed: newSeed() })}
                    disabled={cards.length === 0}
                    className={previewButton}
                  >
                    <MdShuffle />
                    {t.shuffle(language)}
                  </button>
                </div>
              </div>
              {pages.length === 0 ? (
                <div className="flex grow flex-col items-center justify-center gap-2 px-5 py-12 text-center text-white/70">
                  <MdGridOn className="text-6xl" />
                  <p className="text-sm font-medium text-white">
                    {t.empty_title(language)}
                  </p>
                  <p className="text-xs">
                    {t.items_missing(language, missing)}
                  </p>
                </div>
              ) : (
                <div className="flex justify-center px-5 py-4">
                  {/* As wide as fits, but never so wide that a whole page is taller than the popup. */}
                  <div
                    style={{
                      width:
                        "min(100%, max(14rem, calc((100dvh - 17rem) * 210 / 297)))",
                    }}
                  >
                    <BingoPagePreview indexes={pages[currentPage]} {...sheet} />
                  </div>
                </div>
              )}
            </section>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-5 py-4">
            <p
              role="note"
              className="flex min-w-0 items-start gap-2 rounded-xl border border-warning-color bg-warning-color/15 px-3 py-2 text-xs text-icon-color sm:max-w-md"
            >
              <MdInfoOutline className="mt-0.5 shrink-0 text-base" />
              <span>{t.temporary_note(language)}</span>
            </p>
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => setTab("caller")}
                disabled={items.length === 0}
                className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MdCampaign />
                {t.start_calling(language)}
              </button>
              <button
                onClick={() => window.print()}
                disabled={cards.length === 0}
                className="flex items-center gap-2 rounded-xl bg-primary-color px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-color-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MdPrint />
                {t.print_pages(language, pages.length)}
              </button>
            </div>
          </footer>
        </>
      ) : items.length === 0 ? (
        <div className="flex min-h-0 grow flex-col items-center justify-center gap-2 px-5 py-16 text-center text-gray-400">
          <MdCampaign className="text-6xl" />
          <p className="text-sm font-medium text-gray-600">
            {t.caller_needs_items(language)}
          </p>
        </div>
      ) : (
        <div className="grid min-h-0 grow grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_22rem] lg:overflow-hidden">
          <section className="flex flex-col items-center gap-4 px-5 py-6 lg:min-h-0 lg:overflow-y-auto">
            <p className="text-sm font-semibold text-gray-500">
              {t.called_count(language, calledCount, callOrder.length)}
            </p>
            <div
              aria-live="polite"
              className="flex min-h-[11rem] w-full grow items-center justify-center rounded-2xl bg-primary-color/10 px-4 py-6"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={current ?? "ready"}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`break-words text-center font-bold text-primary-color ${
                    current === null
                      ? "text-3xl opacity-60"
                      : Array.from(current).length <= 3
                        ? "text-8xl"
                        : Array.from(current).length <= 10
                          ? "text-6xl"
                          : Array.from(current).length <= 24
                            ? "text-4xl"
                            : "text-2xl"
                  }`}
                >
                  {current ?? t.ready(language)}
                </motion.span>
              </AnimatePresence>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={callNext}
                disabled={allCalled}
                className="flex items-center gap-2 rounded-2xl bg-primary-color px-8 py-3 text-lg font-bold text-white transition-colors hover:bg-primary-color-hover active:bg-primary-color-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MdCampaign />
                {allCalled
                  ? t.all_called(language)
                  : calledCount === 0
                    ? t.call_first(language)
                    : t.call_next(language)}
              </button>
              <button
                onClick={restart}
                className="flex items-center gap-2 rounded-2xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
              >
                <MdRefresh />
                {t.restart(language)}
              </button>
            </div>
            {!allCalled && (
              <p className="hidden text-xs text-gray-400 md:block">
                {t.call_hint(language)}
              </p>
            )}
          </section>

          <aside className="flex flex-col gap-4 border-gray-200 bg-background-color px-5 py-4 lg:overflow-y-auto lg:border-l">
            {cards.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className={fieldLabel}>
                  {t.winners(language)}
                  {winners.length > 0 && ` (${winners.length})`}
                </span>
                {winners.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    {t.winners_none(language)}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {winners.map((index) => (
                      <span
                        key={index}
                        className="rounded-lg bg-success-color px-2 py-1 text-xs font-semibold text-white"
                      >
                        {owners[index].name
                          ? `${owners[index].tag} ${owners[index].name}`
                          : t.card_number(language, index + 1)}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-400">
                  {t.winners_hint(language)}
                </p>
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <span className={fieldLabel}>{t.board(language)}</span>
              <div className="flex flex-wrap gap-1.5">
                {items.map((item) => (
                  <span
                    key={item}
                    className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                      item === current
                        ? "bg-primary-color text-white ring-2 ring-warning-color"
                        : calledSet.has(item)
                          ? "bg-primary-color text-white"
                          : "border border-gray-200 bg-white text-gray-400"
                    }`}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      <BingoPrintSheets {...sheet} />
    </div>
  );
}

export default BingoGenerator;
