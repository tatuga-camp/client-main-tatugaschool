import { Elements } from "@stripe/react-stripe-js";
import type { Stripe } from "@stripe/stripe-js";
// The /pure entry adds Stripe's script only when loadStripe is called; the
// plain one adds it as soon as it is imported.
import { loadStripe } from "@stripe/stripe-js/pure";
import type { ReactNode } from "react";
import { isDemoMode } from "../../demo/mode";
import { demoTopicForPath } from "../../demo/reentry";

type LayoutProps = {
  children: ReactNode;
  clientSecret?: string;
};
let stripePromise: Promise<Stripe | null> | null = null;

/**
 * True on a demo URL opened without the demo flag (a new tab, a pasted link,
 * Back after the demo ended): _app turns the demo back on for it right after
 * this module has loaded, so it already counts as a demo page here.
 */
function isDemoReentryPage(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      demoTopicForPath(window.location.pathname, (key) =>
        window.localStorage.getItem(key),
      ) !== null
    );
  } catch {
    return false;
  }
}

/** Stripe for this tab. Null in the demo: nothing can be paid for there. */
function getStripe(): Promise<Stripe | null> | null {
  if (isDemoMode()) return null;
  if (stripePromise) return stripePromise;
  if (isDemoReentryPage()) return null;
  stripePromise = loadStripe(
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY as string,
  );
  return stripePromise;
}

// Outside the demo the script still loads with this module, as it always has.
getStripe();

function StripeLayout({ children, clientSecret }: LayoutProps) {
  return (
    <Elements
      stripe={getStripe()}
      options={{
        appearance: {
          theme: "stripe",
        },
        clientSecret,
      }}
    >
      {children}
    </Elements>
  );
}

export default StripeLayout;
