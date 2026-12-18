export type LivePhase = 'lobby' | 'intro' | 'watch' | 'open' | 'closed' | 'reveal' | 'board' | 'play' | 'final' | 'ended';
export type LiveAccess = 'SUBJECT' | 'PUBLIC';
export type LiveSeconds = 10 | 20 | 30 | 60 | 90;
export type LiveStyle = 'CLASSIC' | 'PLAY';
export type LiveEnd = 'TIME' | 'POINTS';
export type LiveEndMinutes = 5 | 10 | 15 | 20;
export type LiveEndPoints = 3000 | 5000 | 10000;
export type LiveSettings = {
  access: LiveAccess; questionOnPhones: boolean; speedBonus: boolean;
  sound: boolean; secondsPerQuestion: LiveSeconds; style: LiveStyle;
  end?: LiveEnd | null;                // PLAY only; null or missing in CLASSIC
  endMinutes?: LiveEndMinutes | null;  // set only when end = 'TIME'
  endPoints?: LiveEndPoints | null;    // set only when end = 'POINTS'
};
export type LivePlayerKind = 'phone' | 'buddy';
export type LivePlayer = { id: string; name: string; photo: string; kind: LivePlayerKind; connected: boolean };
export type LiveAttachment = { url: string; name: string; kind: 'IMAGE' | 'PDF' | 'VIDEO' | 'AUDIO'; mimeType: string };
export type LiveChoice = { text: string; imageUrl: string | null };
export type LiveQuestion = {
  index: number; type: 'SINGLE' | 'MULTIPLE' | 'FILL_BLANK'; prompt: string;
  attachment: LiveAttachment | null; choices: LiveChoice[]; blankCount: number; buttonsOk: boolean;
};
export type LiveState = {
  gameId: string; title: string; phase: LivePhase; settings: LiveSettings;
  questionIndex: number;            // -1 in lobby
  questionCount: number;
  question: LiveQuestion | null;    // null in lobby, final, ended
  openedAt: number | null; deadlineAt: number | null; serverNow: number;   // epoch ms
  playerCount: number; answeredCount: number; paused: boolean; hostConnected: boolean;
  waitingCount: number;             // connected players (not removed) with no answer to the current question yet
  seq: number;                      // grows with every phase move or meta change; drop a state whose seq is lower than the last one shown
  endsAt?: number | null;           // Play only: the time target (epoch ms) once a TIME game has started, else null; absent in Classic
};
export type LiveStanding = { playerId: string; name: string; photo: string; gameScore: number; place: number; placeChange: number };
export type LiveReveal = {
  questionIndex: number; correctChoices: number[]; acceptedAnswers: string[][];
  choiceCounts: number[]; top: LiveStanding[];        // top 5
};
export type LiveLast = { questionIndex: number; correct: boolean; fraction: number; gamePoints: number; basePoints: number; speedPoints: number };
/**
 * nextName/gapToNext: for place 2 and below, the player just above and how far
 * behind them; for the leader, the player just below and how far ahead of them.
 * The gap is never negative; both are null only when nobody else is playing.
 */
export type LiveYou = {
  playerId: string; name: string; photo: string; gameScore: number; place: number;
  gapToNext: number | null; nextName: string | null; last: LiveLast | null; answeredCurrent: boolean;
  /** item: holds an item. round: questions finished so far (Play). Both absent in Classic. */
  item?: boolean; round?: number;
};
export type LiveItemKind = 'meme' | 'swap' | 'steal';
export type LivePlayTurn = {
  round: number; question: LiveQuestion;      // texts always included
  openedAt: number; deadlineAt: number; serverNow: number;   // epoch ms
  meme: { byName: string } | null;
};
export type LivePlayNextAck = { ok: true; turn: LivePlayTurn; you: LiveYou } | { ok: false; reason: 'phase' | 'kicked' | 'busy' };
export type LivePlayAnswer = { round: number; choices?: number[]; blanks?: string[]; timeout?: boolean };
export type LivePlayResult = {
  round: number; correct: boolean; fraction: number;
  gamePoints: number; basePoints: number; speedPoints: number;
  correctChoices: number[]; acceptedAnswers: string[][]; itemWon: boolean;
};
export type LivePlayAnswerAck = { ok: true; result: LivePlayResult; you: LiveYou } | { ok: false; reason: 'phase' | 'round' | 'shape' | 'kicked' | 'busy' };
/** The teacher's live score list: best 30, at most once a second. */
export type LiveScores = { top: LiveStanding[]; playerCount: number; serverNow: number };
export type LiveTarget = { playerId: string; name: string; photo: string; place: number; gameScore: number; shielded: boolean };
export type LiveTargetsAck = { ok: true; targets: LiveTarget[] } | { ok: false };
export type LiveItemUse = { kind: LiveItemKind; targetId: string };
export type LiveItemParty = { playerId: string; name: string; photo: string; before: number; after: number };
export type LiveItemEvent = { id: string; kind: LiveItemKind; by: LiveItemParty; to: LiveItemParty; amount: number; at: number };
/** Sent to a teacher's screen that connects while a Play game is at play: the latest item events (at most 20), oldest first, for its "latest pranks" list only (no banners, no sounds). */
export type LiveItems = { events: LiveItemEvent[] };
export type LiveItemAck = { ok: true; event: LiveItemEvent; you: LiveYou } | { ok: false; reason: 'none' | 'phase' | 'target' | 'shielded' | 'kind' | 'busy' };
/** A class game's grade write: written = scores saved, kept = a better score was already there, notGraded = no grade (no work record, not assigned, or a teacher override). */
export type LiveGradeCounts = { written: number; kept: number; notGraded: number };
/** grades is present once a class game's grades were written (or tried); gradesSaved says whether every student was handled. */
export type LiveFinal = { standings: LiveStanding[]; playedAll: boolean; gradesSaved: boolean; grades?: LiveGradeCounts };
export type LiveAnswer = { question: number; choices?: number[]; blanks?: string[] };
/** busy: the server could not take the answer just now (rate limit or a hiccup), not a time-up; send it again once. */
export type LiveAnswerAck = { ok: true } | { ok: false; reason: 'late' | 'duplicate' | 'phase' | 'shape' | 'kicked' | 'busy' };
export type HostAction = 'next' | 'pause' | 'resume' | 'skip' | 'end';
/** The step a host action was sent from: the server refuses it ('phase') once the game has left that step. */
export type LiveStep = { phase: LivePhase; questionIndex: number };
export type HostActionMsg = { action: HostAction; save?: boolean; from?: LiveStep };   // save is read only for 'end'; from is sent with 'next' and 'skip'
export type HostAck = { ok: true } | { ok: false; reason: 'phase' | 'not-host' | 'gone' };
export type LiveGameInfo = { title: string; access: LiveAccess; open: boolean; roster?: { id: string; firstName: string; lastName: string; number: string; photo: string }[] };
