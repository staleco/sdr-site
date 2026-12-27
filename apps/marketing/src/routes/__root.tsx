import { Pill, SplitTileAction } from "@staleco/sdr-components";
import { SiteFooter, type SiteFooterProps, SiteHeader } from "@staleco/sdr-components/marketing";
import { Link, Outlet, createRootRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MarketingAnalytics, useMarketingInteraction } from "../components/MarketingAnalytics";
import { MarketingLink } from "../components/MarketingLink";
import { type Challenge, WaitlistTurnstile } from "../components/WaitlistTurnstile";
import { buildAccountsHref } from "../lib/accounts-url";
import { registrationFailure } from "../lib/analytics/events";
import { buildDocsHref } from "../lib/docs-url";
import { waitlistSiteKey } from "../lib/turnstile";
import { requestVerification } from "../lib/waitlist";
import styles from "./__root.module.css";

const ROUTE_TITLES: Record<string, string> = {
  "": "SDR — System Design Record",
  "/developers": "Developers — SDR",
  "/agents": "AI Agents — SDR",
  "/capabilities": "Capabilities — SDR",
  "/access": "Access & Security — SDR",
  "/privacy": "Privacy Policy — SDR",
  "/terms": "Terms of Service — SDR",
  "/cookies": "Cookie Policy — SDR",
  "/acceptable-use": "Acceptable Use Policy — SDR",
  "/verify": "Verify your email — SDR waitlist",
  "/unsubscribe": "Unsubscribe — SDR waitlist",
};

export function NotFoundPage() {
  return (
    <section className={styles.notFound} aria-labelledby="not-found-heading">
      <Pill tone="pink">404 · NOT FOUND</Pill>
      <h1 id="not-found-heading" className={styles.notFoundTitle}>
        Page not found.
      </h1>
      <p className={styles.notFoundCopy}>
        The page you requested does not exist on SDR. Return to the home page or explore the
        capabilities overview.
      </p>
      <div className={styles.notFoundActions}>
        <SplitTileAction label="Return Home" renderLink={(props) => <Link to="/" {...props} />} />
      </div>
    </section>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useWaitlist() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<SiteFooterProps["status"]>("idle");
  const [challenge, setChallenge] = useState<Challenge>();
  const pending = useRef<AbortController | null>(null);
  const track = useMarketingInteraction();
  const router = useRouter();
  useEffect(() => () => pending.current?.abort(), []);

  async function submit() {
    if (pending.current || status === "submitted") return;
    const address = email.trim();
    const valid = address.length <= 254 && EMAIL_PATTERN.test(address);
    const sitekey = waitlistSiteKey();
    if (!valid || !sitekey) {
      const result = valid ? "unavailable" : "error";
      setStatus(result);
      track?.(registrationFailure(result));
      return;
    }
    const location = router.state.location;
    const request = new AbortController();
    pending.current = request;
    setStatus("verifying");
    const token = await new Promise<string | undefined>((finish) =>
      setChallenge({ sitekey, finish }),
    );
    if (request.signal.aborted) return;
    if (token) setStatus("submitting");
    const result = token
      ? await requestVerification(address, token, request.signal)
      : "verificationFailed";
    pending.current = null;
    if (request.signal.aborted) return;
    setChallenge(undefined);
    setStatus(result);
    if (result === "submitted") setEmail("");
    else if (router.state.location === location) track?.(registrationFailure(result));
  }

  return { email, status, setEmail, setStatus, submit, challenge };
}

function WaitlistFooter({
  signInHref,
  docsHref,
}: Pick<SiteFooterProps, "signInHref" | "docsHref">) {
  const { email, status, setEmail, setStatus, submit, challenge } = useWaitlist();
  const track = useMarketingInteraction();
  const onDocsClick = docsHref ? () => track?.({ name: "marketing_docs_clicked" }) : undefined;
  return (
    <SiteFooter
      Link={MarketingLink}
      signInHref={signInHref}
      docsHref={docsHref}
      onDocsClick={onDocsClick}
      email={email}
      status={status}
      verification={challenge && <WaitlistTurnstile challenge={challenge} />}
      onEmailChange={(value) => {
        setEmail(value);
        setStatus("idle");
      }}
      onSubmit={submit}
    />
  );
}

function MarketingHeader({
  signInHref,
  docsHref,
}: Pick<SiteFooterProps, "signInHref" | "docsHref">) {
  const track = useMarketingInteraction();
  const onDocsClick = docsHref ? () => track?.({ name: "marketing_docs_clicked" }) : undefined;
  return (
    <SiteHeader
      Link={MarketingLink}
      signInHref={signInHref}
      docsHref={docsHref}
      onDocsClick={onDocsClick}
    />
  );
}

function useRouteTitle(path: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = ROUTE_TITLES[path] ?? "Page not found — SDR";
    return () => {
      document.title = previous;
    };
  }, [path]);
}

export function RootLayout() {
  const path = useRouterState({
    select: (state) => state.location.pathname.replace(/\/$/, ""),
  });
  useRouteTitle(path);
  const main = useRef<HTMLElement>(null);
  const privateLink = path === "/unsubscribe" || path === "/verify";
  const signInHref = buildAccountsHref("/sign-in");
  const docsHref = buildDocsHref();
  const page = (
    <div className={styles.layout}>
      {/* biome-ignore lint/a11y/useValidAnchor: Navigate to the main landmark without changing the fragment used by private email links. */}
      <a
        className={styles.skip}
        href="#content"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus({ preventScroll: true });
          main.current?.scrollIntoView({ block: "start" });
        }}
      >
        Skip to content
      </a>
      <MarketingHeader signInHref={signInHref} docsHref={docsHref} />
      <main ref={main} id="content" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
      {privateLink ? (
        <SiteFooter Link={MarketingLink} signInHref={signInHref} docsHref={docsHref} hideSignup />
      ) : (
        <WaitlistFooter signInHref={signInHref} docsHref={docsHref} />
      )}
    </div>
  );
  return privateLink ? page : <MarketingAnalytics>{page}</MarketingAnalytics>;
}
