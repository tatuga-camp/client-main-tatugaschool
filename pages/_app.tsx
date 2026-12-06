import "@/styles/globals.css";
import "@/styles/input-phone.css";

import type { AppProps } from "next/app";
import Head from "next/head";
import { Prompt } from "next/font/google";
import { PrimeReactProvider } from "primereact/api";
import { PagesProgressBar } from "next-nprogress-bar";
import { useEffect, useLayoutEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { ErrorMessages } from "../interfaces";
import { classNames } from "primereact/utils";
import { useGetUser } from "../react-query";
import { useRouter } from "next/router";
import ErrorBoundary from "../components/common/ErrorBoundary";
import { installDomTranslationGuard } from "../utils/domTranslationGuard";
import Swal from "sweetalert2";
import RateLimitNotice from "../components/common/RateLimitNotice";
import { installSwalRateLimitGuard, isRateLimitError } from "../utils/rateLimit";
import {
  enterDemo,
  exitDemo,
  getDemoTopic,
  isDemoFlagStored,
  isDemoMode,
} from "../demo/mode";
import {
  demoLoadCheck,
  demoTopicForPath,
  isStaleRestoredPage,
  markFirstLoadChecked,
} from "../demo/reentry";
import { installDemoStorageShim } from "../demo/storageShim";
import { peekDemoStore } from "../demo/store";
import { installSwalDemoGuard } from "../demo/swalGuard";
import DemoGuide from "../components/demo/DemoGuide";
import StopWatchHost from "../components/subject/StopWatchHost";

// Before React commits anything: keep browser translation from crashing
// the app with NotFoundError on removeChild / insertBefore.
if (typeof window !== "undefined") {
  installDomTranslationGuard();
  // Pages' own error alerts would stack on the rate-limit popup.
  installSwalRateLimitGuard(Swal);
  // In the demo, "Not available in the demo" errors show as a localized notice.
  installSwalDemoGuard(Swal);
  // A demo tab loaded again (reload, Back) in a browser that blocks site
  // data: the real screens read storage directly and would crash, so they get
  // the same in-memory stand-in the demo's entry page gives them. Nothing is
  // swapped outside the demo or when storage works.
  if (getDemoTopic()) installDemoStorageShim();
}

// Runs before paint (and before any page's data hooks start fetching) in the
// browser; plain useEffect on the server, where it never runs anyway.
const useBrowserLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function readLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

const prompt = Prompt({
  subsets: ["latin", "thai"],
  weight: ["300", "400", "500", "600", "700"],
});

function MyApp({ Component, pageProps }: AppProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 2 * 60 * 1000, // 2 minutes
            refetchInterval: 2 * 60 * 1000, // 2 minutes
            refetchOnWindowFocus: false, // Disables automatic refetching when browser window is focused.
            retry: (failureCount, error) => {
              let errorResponse = error as unknown as ErrorMessages;
              const errorObj = error as any;
              // Don't retry for certain error responses
              if (
                errorResponse?.statusCode === 401 ||
                (errorResponse?.statusCode === 403 &&
                  errorResponse?.message === "Email not verified") ||
                errorObj?.message === "Session expired" ||
                errorObj?.message === "Token not found" ||
                // Retrying a 429 right away only fails again.
                isRateLimitError(error)
              ) {
                return false;
              }
              // Retry others just once
              return failureCount <= 1;
            },
          },
        },
      }),
  );
  const router = useRouter();

  // A demo page opened without the demo flag (new tab, pasted link): turn
  // the demo back on for this tab and reload in place, rather than asking
  // the real API for a demo id and bouncing to sign-in.
  //
  // The other way round, a tab still in demo mode that loads a real page (a
  // bookmark, a typed URL, the homepage's "my school" or "go to app" link)
  // leaves the demo, so a signed-in teacher gets their real data and not
  // "School not found" or the demo school.
  useBrowserLayoutEffect(() => {
    markFirstLoadChecked();
    const topic = getDemoTopic();
    if (topic) {
      const check = demoLoadCheck(
        router.asPath,
        topic,
        peekDemoStore(topic),
        readLocalStorage,
      );
      if (check.action === "switch") {
        // Another topic's demo page (Back after "Next topic"): go over to
        // that topic. The flag is never absent in between, so none of this
        // page's requests can reach the real API or the sign-in bounce.
        enterDemo(check.topic, check.language ?? undefined);
        if (isDemoFlagStored()) window.location.reload();
      } else if (check.action === "leave") {
        exitDemo();
        window.location.reload();
      } else if (check.action === "restart") {
        // The demo data was kept in memory only and is gone with the last
        // page: open the topic again from a fresh sample.
        window.location.replace(`/demo/${topic}`);
      }
      return;
    }
    const found = demoTopicForPath(router.asPath, readLocalStorage);
    if (!found) return;
    enterDemo(found.topic, found.language ?? undefined);
    // Reload only when the flag will still be there afterwards. When the
    // browser cannot keep it, the demo carries on from memory in this page
    // (nothing has been fetched yet), instead of reloading for ever.
    if (isDemoFlagStored()) window.location.reload();
  }, []);

  // The checks above run once per page load. A page the browser restores from
  // its back/forward cache (Back after Exit, Sign up or Logout) runs none of
  // them: it would show demo data in a tab that has left the demo and ask the
  // real API for demo ids. Reload it so they run again. So is a demo page
  // restored after Start over: it shows a school the demo no longer has.
  //
  // The topic is noted when the page is put away, not at mount: the demo's
  // entry page turns the demo on only after this effect has run.
  useEffect(() => {
    let topicWhenHidden = getDemoTopic();
    const onPageHide = () => {
      topicWhenHidden = getDemoTopic();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (
        isStaleRestoredPage(
          event.persisted,
          topicWhenHidden,
          getDemoTopic(),
          window.location.pathname,
          peekDemoStore,
        )
      ) {
        window.location.reload();
      }
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  // Any /auth/* page ends the demo, with a full page load so no demo data
  // stays in the query cache.
  useBrowserLayoutEffect(() => {
    if (!router.pathname.startsWith("/auth/") || !isDemoMode()) return;
    exitDemo();
    window.location.reload();
  }, [router.pathname]);

  useEffect(() => {
    // A real-account return address means nothing inside the demo; keep it
    // for after the demo ends.
    if (isDemoMode()) return;
    // Read through the helper: a browser that blocks storage throws on
    // access, and that must not take the whole app (or the demo) down.
    const returnUrl = readLocalStorage("returnUrl");
    const pathName = router.pathname;

    if (
      returnUrl &&
      pathName !== "/auth/sign-up" &&
      pathName !== "/auth/sign-in"
    ) {
      try {
        window.localStorage.removeItem("returnUrl");
      } catch {
        // nothing to clear
      }
      router.push(returnUrl);
    }
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
      </Head>
      <ReactQueryDevtools initialIsOpen={false} />
      <PrimeReactProvider
        value={{
          unstyled: true,
          pt: {
            global: {
              css(option) {
                return `
              .progressbar-value-animate::after {
                    will-change: left, right;
                    animation: p-progressbar-indeterminate-anim-short 2.1s cubic-bezier(0.165, 0.84, 0.44, 1) infinite;
                }
                .progressbar-value-animate::before {
                    will-change: left, right;
                    animation: p-progressbar-indeterminate-anim 2.1s cubic-bezier(0.65, 0.815, 0.735, 0.395) infinite;
                }
                @keyframes p-progressbar-indeterminate-anim {
                    0% {
                        left: -35%;
                        right: 100%;
                    }
                    60% {
                        left: 100%;
                        right: -90%;
                    }
                    100% {
                        left: 100%;
                        right: -90%;
                    }
                }

              .progress-spinner-circle {
                  stroke-dasharray: 89, 200;
                  stroke-dashoffset: 0;
                  animation: p-progress-spinner-dash 1.5s ease-in-out infinite, p-progress-spinner-color 6s ease-in-out infinite;
                  stroke-linecap: round;
              }
      
              @keyframes p-progress-spinner-dash{
                  0% {
                      stroke-dasharray: 1, 200;
                      stroke-dashoffset: 0;
                  }
                  
                  50% {
                      stroke-dasharray: 89, 200;
                      stroke-dashoffset: -35px;
                  }
                  100% {
                      stroke-dasharray: 89, 200;
                      stroke-dashoffset: -124px;
                  }
              }
              @keyframes p-progress-spinner-color {
                  100%, 0% {
                      stroke: #ff5757;
                  }
                  40% {
                      stroke: #696cff;
                  }
                  66% {
                      stroke: #1ea97c;
                  }
                  80%, 90% {
                      stroke: #cc8925;
                  }
              }
          `;
              },
            },
            toast: {
              root: {
                className: classNames("w-96", "opacity-90"),
              },
              message: (option: any) => ({
                className: classNames("my-4 rounded-2xl w-full", {
                  "bg-blue-100 border-solid border-0 border-l-4 border-blue-500 text-blue-700":
                    option?.state.messages[option?.index] &&
                    option?.state.messages[option?.index].message.severity ==
                      "info",
                  "bg-green-100 border-solid border-0 border-l-4 border-green-500 text-green-700":
                    option?.state.messages[option?.index as any] &&
                    option?.state.messages[option?.index].message.severity ==
                      "success",
                  "bg-orange-100 border-solid border-0 border-l-4 border-orange-500 text-orange-700":
                    option?.state.messages[option?.index] &&
                    option?.state.messages[option?.index].message.severity ==
                      "warn",
                  "bg-red-100 border-solid border-0 border-l-4 border-red-500 text-red-700":
                    option?.state.messages[option?.index] &&
                    option?.state.messages[option?.index].message.severity ==
                      "error",
                }),
              }),
              content: {
                className: "flex items-center py-5 px-7",
              },
              icon: {
                className: classNames("w-6 h-6", "text-lg mr-2"),
              },
              text: {
                className:
                  "text-base font-normal flex flex-col flex-1 grow shrink ml-4",
              },
              summary: {
                className: "font-bold block",
              },
              detail: {
                className: "mt-1 block",
              },
              closeButton(options) {
                return {
                  className: classNames(
                    "w-8 h-8 rounded-full bg-transparent transition duration-200 ease-in-out",
                    "ml-auto overflow-hidden relative",
                    "flex items-center justify-center",
                    "hover:bg-white/30",
                  ),
                };
              },
              transition: {
                enterFromClass:
                  "opacity-0 translate-x-0 translate-y-2/4 translate-z-0",
                enterActiveClass:
                  "transition-transform transition-opacity duration-300",
                leaveFromClass: "max-h-40",
                leaveActiveClass: "transition-all duration-500 ease-in",
                leaveToClass: "max-h-0 opacity-0 mb-0 overflow-hidden",
              } as any,
            },
            progressbar: {
              root: {
                className: classNames(
                  "overflow-hidden relative",
                  "border-0 h-6 bg-gray-200 rounded-2xl ",
                ),
              },
              value: (option) => ({
                className: classNames("border-0 m-0 bg-blue-500", {
                  "transition-width duration-1000 ease-in-out absolute items-center border-0 flex h-full justify-center overflow-hidden w-0":
                    option?.props.mode !== "indeterminate",
                  "progressbar-value-animate before:absolute before:top-0 before:left-0 before:bottom-0 before:bg-inherit after:absolute after:top-0 after:left-0 after:bottom-0 after:bg-inherit after:delay-1000":
                    option?.props.mode == "indeterminate",
                }),
              }),
              label: {
                className: classNames("inline-flex", "text-white leading-6"),
              },
            },
            progressspinner: {
              root: {
                className: classNames(
                  "relative mx-auto w-28 h-28 inline-block",
                  "before:block before:pt-full",
                ),
              },
              spinner: {
                className:
                  "absolute top-0 bottom-0 left-0 right-0 m-auto w-full h-full transform origin-center animate-spin",
              },
              circle: {
                className: "text-red-500 progress-spinner-circle",
              },
            },
          },
        }}
      >
        <PagesProgressBar
          height="4px"
          color="#D2122E"
          options={{ showSpinner: false }}
          shallowRouting
        />
        <div className={prompt.className}>
          <ErrorBoundary>
            <Component {...pageProps} />
          </ErrorBoundary>
          {/* The subject countdown timer, on every /subject/:id page. */}
          <StopWatchHost />
          <RateLimitNotice />
          {/* Renders nothing unless this tab is in demo mode. */}
          <DemoGuide />
        </div>
      </PrimeReactProvider>
    </QueryClientProvider>
  );
}

export default MyApp;
