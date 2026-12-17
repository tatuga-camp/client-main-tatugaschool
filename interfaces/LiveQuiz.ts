export type LivePhase = 'lobby' | 'intro' | 'watch' | 'open' | 'closed' | 'reveal' | 'board' | 'final' | 'ended';
export type LiveAccess = 'SUBJECT' | 'PUBLIC';
export type LiveSeconds = 10 | 20 | 30 | 60 | 90;
export type LiveSettings = {
  access: LiveAccess; questionOnPhones: boolean; speedBonus: boolean;
  sound: boolean; secondsPerQuestion: LiveSeconds; style: 'CLASSIC';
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
};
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
