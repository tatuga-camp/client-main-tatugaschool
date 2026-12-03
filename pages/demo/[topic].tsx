import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ProgressSpinner } from "primereact/progressspinner";
import { demoLanguageData } from "../../data/languages/demo";
import {
  DEMO_TOPIC_IDS,
  DemoTopicId,
  enterDemo,
  exitDemo,
  isDemoMode,
} from "../../demo/mode";
import { loadDemoStore } from "../../demo/store";
import { installDemoStorageShim } from "../../demo/storageShim";
import { demoStartUrl } from "../../demo/topics";
import { useGetLanguage } from "../../react-query/language";

const HOMEPAGE_URL =
  process.env.NEXT_PUBLIC_HOMEPAGE_URL || "https://tatugaschool.com";

function asTopic(value: unknown): DemoTopicId | null {
  return DEMO_TOPIC_IDS.find((topic) => topic === value) ?? null;
}

function asLanguage(value: unknown): "en" | "th" | undefined {
  return value === "en" || value === "th" ? value : undefined;
}

/**
 * The public way into the demo: /demo/<topic>?lang=<en|th>. Turns demo mode
 * on for this tab, makes sure the topic has its sample data, and replaces
 * the URL with the topic's start page. Runs only in the browser.
 */
export default function DemoEntryPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  // Without ?lang= the demo starts in the app's usual language (saved
  // preference, then the browser), and so does this page. Not before the
  // router is ready: until then a ?lang= in the URL is not known yet.
  const detected = useGetLanguage().data;
  const language =
    asLanguage(router.query.lang) ??
    (router.isReady ? detected : undefined) ??
    "en";

  useEffect(() => {
    if (!router.isReady) return;
    const topic = asTopic(router.query.topic);
    if (!topic) {
      // Not a topic (this is also where the guide's Exit lands, as
      // /demo/exit): the demo ends here, on a page that shows no demo data
      // and sends no requests, before going on to the how-to page.
      exitDemo();
      window.location.replace(`${HOMEPAGE_URL}/how-to`);
      return;
    }
    // A browser that blocks site data: the real screens read storage
    // directly, so give them an in-memory one for this page load.
    installDemoStorageShim();
    enterDemo(topic, asLanguage(router.query.lang));
    if (!isDemoMode()) {
      // The flag did not take: an app page would ask the real API.
      window.location.replace(`${HOMEPAGE_URL}/how-to`);
      return;
    }
    const store = loadDemoStore(topic);
    // Nothing fetched before the flag was set may be shown in the demo.
    queryClient.clear();
    router.replace(demoStartUrl(topic, store));
  }, [router.isReady, router.query.topic, router.query.lang]);

  return (
    <>
      <Head>
        <title>Tatuga School Demo</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-background-color font-Anuphan text-icon-color">
        <ProgressSpinner />
        <p>{demoLanguageData.opening(language)}</p>
      </div>
    </>
  );
}
