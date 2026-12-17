import React from "react";
import { createPortal } from "react-dom";
import * as qrcode from "qrcode";
import Image from "next/image";
import { IoMdClose } from "react-icons/io";
import { MdFullscreen, MdFullscreenExit } from "react-icons/md";
import Countdown from "react-countdown";

type Props = {
  url: string;
  code?: string | undefined;
  setTriggerQRCode: (visible: boolean) => void;
  expireAt?: Date | undefined;
  /**
   * "modal" (default) keeps the original popup-sized layout.
   * "embed" renders a compact version that fills its container (e.g. a
   * sidebar/aside) and provides its own full-screen toggle.
   */
  variant?: "modal" | "embed";
};

function QRCode({
  url,
  code,
  setTriggerQRCode,
  expireAt,
  variant = "modal",
}: Props) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [triggerFullScreen, setTriggerFullScreen] = React.useState(false);
  const [qrCode, setQRCode] = React.useState<string>();
  const isEmbed = variant === "embed";
  const generateQRCode = async () => {
    try {
      setIsLoading(true);
      const qrCode = await qrcode.toDataURL(url, {
        errorCorrectionLevel: "M",
        rendererOpts: {
          quality: 1,
        },
        type: "image/webp",
      });
      setQRCode(qrCode);
      setIsLoading(false);
    } catch (error) {
      console.error(error);
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    generateQRCode();
  }, []);

  // Esc shrinks the expanded code. Captured, so a pop-up around it that also
  // closes on Esc stays open.
  const expanded = isEmbed && triggerFullScreen;
  React.useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setTriggerFullScreen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [expanded]);

  const qrImage = (sizeClass: string) => (
    <div className={sizeClass}>
      {qrCode ? (
        <Image src={qrCode} alt="QR Code" layout="fill" objectFit="contain" />
      ) : (
        <div className="h-full w-full animate-pulse bg-gray-400"></div>
      )}
    </div>
  );

  const expireBlock = expireAt ? (
    <div className="flex w-full flex-col items-center justify-center">
      <h1 className="text-center text-xl font-semibold sm:text-2xl md:text-2xl">
        Expire In
      </h1>
      <Countdown
        date={expireAt}
        renderer={(props) => {
          return (
            <div className="rounded-2xl bg-gradient-to-r from-rose-400 to-red-500 px-2 text-2xl text-white">
              {props.days}:{props.hours}:{props.minutes}:{props.seconds}
            </div>
          );
        }}
      />
    </div>
  ) : null;

  const codeBlock = code ? (
    <div className="flex flex-col items-center justify-center gap-1">
      <h1 className="text-center text-xl font-semibold sm:text-2xl md:text-3xl">
        {code}
      </h1>
      <p className="text-center text-xs text-gray-500 sm:text-sm md:text-base">
        Subject code for student to join
      </p>
    </div>
  ) : null;

  // Compact, container-filling layout for reuse inside panels/sidebars.
  if (isEmbed) {
    if (triggerFullScreen) {
      // On the body: inside its panel it would sit in that panel's stacking
      // context, where the live quiz's top bar covered the shrink button.
      return createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="QR code"
          className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-4 bg-white p-6 font-Anuphan text-icon-color"
        >
          <button
            type="button"
            autoFocus
            onClick={() => setTriggerFullScreen(false)}
            aria-label="Shrink QR code"
            title="Shrink QR code"
            className="absolute right-4 top-4 z-10 flex h-14 w-14 items-center justify-center rounded-full bg-icon-color/10 text-4xl text-icon-color transition-colors hover:bg-icon-color/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color"
          >
            <MdFullscreenExit aria-hidden />
          </button>
          {qrImage("relative aspect-square h-[70vh] max-h-[80vw] w-auto")}
          {expireBlock}
          {codeBlock}
        </div>,
        document.body,
      );
    }
    return (
      <div className="relative flex w-full flex-col items-center gap-2 bg-white">
        <button
          type="button"
          onClick={() => setTriggerFullScreen(true)}
          aria-label="Expand QR code"
          className="absolute right-1 top-1 z-20 flex h-7 w-7 items-center justify-center rounded-md bg-black/5 text-lg text-icon-color transition-colors hover:bg-black/10"
        >
          <MdFullscreen />
        </button>
        {qrImage("relative aspect-square w-full max-w-[11rem]")}
        {expireBlock}
        {codeBlock}
      </div>
    );
  }

  // Original modal layout — unchanged.
  return (
    <div
      className={`${
        triggerFullScreen
          ? "flex h-screen w-screen items-center justify-center"
          : "w-7/12 md:h-4/6"
      } relative flex flex-col gap-2 bg-white p-4 sm:p-6 md:p-8`}
    >
      <header className="absolute right-10 top-10 z-20 flex w-full items-center justify-end gap-2">
        <button
          onClick={() => setTriggerFullScreen((prev) => !prev)}
          className="second-button flex h-6 w-6 items-center justify-center gap-1 text-2xl"
        >
          {triggerFullScreen ? (
            <div className="flex items-center justify-center gap-1">
              <MdFullscreenExit />
            </div>
          ) : (
            <div className="flex items-center justify-center gap-1">
              <MdFullscreen />
            </div>
          )}
        </button>
        <button
          className="text-2xl text-red-500"
          onClick={() => {
            document.body.style.overflow = "auto";
            setTriggerQRCode(false);
          }}
        >
          <IoMdClose />
        </button>
      </header>
      {qrImage("relative h-64 w-full sm:h-80 md:h-96")}
      {expireBlock}
      {codeBlock}
    </div>
  );
}

export default QRCode;
