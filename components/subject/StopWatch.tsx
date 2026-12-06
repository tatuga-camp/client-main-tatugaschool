import React, { useEffect, useReducer } from "react";
import InputNumber from "../common/InputNumber";
import { IoMdClose } from "react-icons/io";
import { FaPlayCircle, FaRedo, FaPauseCircle } from "react-icons/fa";
import { MdFullscreen, MdFullscreenExit } from "react-icons/md";
import {
  StopwatchState,
  addStopwatchTime,
  isStopwatchRunning,
  pauseStopwatch,
  resetStopwatch,
  setStopwatchDuration,
  startStopwatch,
  stopwatchDisplay,
  stopwatchRemaining,
} from "../../utils/stopwatch";

type Props = {
  /** The subject's timer, kept outside so it outlives this window. */
  state: StopwatchState;
  onChange: (next: StopwatchState) => void;
  onClose: () => void;
};

// Helper button component for adding time
const AddTimeButton = ({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) => (
  <button
    onClick={onClick}
    className="rounded-lg bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/30 active:scale-95 sm:text-sm"
  >
    {label}
  </button>
);

function Countdown({
  state,
  onChange,
}: Pick<Props, "state" | "onChange">) {
  const isRunning = isStopwatchRunning(state);

  // The time left is worked out from the clock on every render; this only
  // asks for those renders while the timer runs.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const display = stopwatchDisplay(stopwatchRemaining(state, Date.now()));
  const totalSeconds = display.minutes * 60 + display.seconds;
  const set = stopwatchDisplay(state.durationMs);

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-between gap-4 overflow-y-auto p-4 pt-10 transition-colors duration-500 ${
        totalSeconds <= 5
          ? "bg-gradient-to-br from-pink-600 to-rose-600"
          : "bg-gradient-to-br from-cyan-500 to-blue-600"
      }`}
    >
      {/* Timer Display */}
      <div className="flex flex-1 items-center justify-center">
        <div className="flex items-center justify-center rounded-3xl bg-white/90 px-6 py-4 text-6xl font-bold text-gray-800 shadow-2xl backdrop-blur-sm sm:text-7xl md:px-10 md:text-8xl lg:text-9xl">
          {display.label}
        </div>
      </div>

      {/* Controls Container */}
      <div className="flex w-full max-w-2xl flex-col gap-4 rounded-2xl bg-black/10 p-4 backdrop-blur-md">
        {/* Play/Pause/Reset Controls */}
        <div className="flex items-center justify-center gap-4 sm:gap-6">
          {!isRunning ? (
            <button
              onClick={() => onChange(startStopwatch(state, Date.now()))}
              title="Start"
              className="group flex items-center justify-center rounded-full bg-white p-3 text-green-500 shadow-lg transition hover:scale-110 hover:text-green-600 sm:p-4"
            >
              <FaPlayCircle size={32} className="sm:text-4xl" />
            </button>
          ) : (
            <button
              onClick={() => onChange(pauseStopwatch(state, Date.now()))}
              title="Pause"
              className="group flex items-center justify-center rounded-full bg-white p-3 text-yellow-500 shadow-lg transition hover:scale-110 hover:text-yellow-600 sm:p-4"
            >
              <FaPauseCircle size={32} className="sm:text-4xl" />
            </button>
          )}

          <button
            onClick={() => onChange(resetStopwatch(state))}
            title="Reset"
            className="group flex items-center justify-center rounded-full bg-white p-3 text-red-500 shadow-lg transition hover:scale-110 hover:text-red-600 sm:p-4"
          >
            <FaRedo size={24} className="sm:text-3xl" />
          </button>
        </div>

        {/* Add Time Buttons */}
        <div className="flex flex-col gap-2 border-t border-white/10 pt-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 text-xs font-medium uppercase tracking-wider text-white/80">
              Sec:
            </span>
            {[5, 10, 30].map((seconds) => (
              <AddTimeButton
                key={seconds}
                label={`+${seconds}s`}
                onClick={() =>
                  onChange(addStopwatchTime(state, seconds * 1000, Date.now()))
                }
              />
            ))}
          </div>
        </div>

        {/* Manual Input Setup */}
        <div className="flex flex-col items-center justify-center gap-2 border-t border-white/10 pt-2 sm:flex-row sm:gap-4">
          <div className="w-32 sm:w-40">
            <InputNumber
              min={0}
              max={120}
              value={set.minutes}
              onValueChange={(value) => {
                const minutes = value ?? 0;
                // Only a typed change stops the timer, not +5s moving the box.
                if (minutes === set.minutes) return;
                onChange(
                  setStopwatchDuration(minutes * 60000 + set.seconds * 1000),
                );
              }}
              prefix="Minutes: "
            />
          </div>
          <div className="w-32 sm:w-40">
            <InputNumber
              min={0}
              max={59}
              value={set.seconds}
              onValueChange={(value) => {
                const seconds = value ?? 0;
                if (seconds === set.seconds) return;
                onChange(
                  setStopwatchDuration(set.minutes * 60000 + seconds * 1000),
                );
              }}
              prefix="Seconds: "
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function StopWatch({ state, onChange, onClose }: Props) {
  const [triggerFull, setTriggerFull] = React.useState(false);

  return (
    <div
      data-guide="tool-stopwatch"
      className={`fixed z-50 flex flex-col overflow-hidden shadow-2xl transition-all duration-300 ease-in-out ${
        triggerFull
          ? "inset-0 m-0 h-full w-full rounded-none"
          : "bottom-5 right-5 h-[550px] rounded-xl"
      }`}
    >
      {/* Header Controls (Fullscreen / Close) */}
      <div className="absolute right-4 top-4 z-50 flex gap-2">
        <button
          title={triggerFull ? "Exit Fullscreen" : "Fullscreen"}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-sm transition hover:bg-black/40 active:scale-95"
          onClick={() => setTriggerFull((prev) => !prev)}
        >
          {triggerFull ? (
            <MdFullscreenExit size={20} />
          ) : (
            <MdFullscreen size={20} />
          )}
        </button>
        <button
          title="Close"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-sm transition hover:bg-red-500 hover:text-white active:scale-95"
          onClick={onClose}
        >
          <IoMdClose size={20} />
        </button>
      </div>

      <Countdown state={state} onChange={onChange} />
    </div>
  );
}

export default StopWatch;
