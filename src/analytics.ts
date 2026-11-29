// Anonymous play analytics, sent straight to PostHog's capture API (EU cloud). No SDK, no cookies.
// Only with the player's consent, only from the live site, never from ?debug sessions.
// Every event carries game: "old-maw" so one PostHog project can hold several games.

const KEY = "phc_uS5Ckmetmxs7Qu5WBDnjzFHKXLDWQiCPeJ6wrWDKNBF4";
const HOST = "https://eu.i.posthog.com";
const GAME = "old-maw";
const LIVE_HOSTS = ["old-maw.vercel.app"];

const CONSENT = "oldmaw.analytics.consent.v1"; // "yes" | "no"
const ID = "oldmaw.analytics.id.v1";

export type Consent = "yes" | "no" | null;

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(CONSENT);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return "no";
  }
}

export function setConsent(c: "yes" | "no") {
  try {
    localStorage.setItem(CONSENT, c);
    if (c === "no") localStorage.removeItem(ID);
  } catch {
    /* fine */
  }
  if (c === "yes") track("analytics_opt_in");
}

function live(): boolean {
  try {
    if (/[?&]debug\b/.test(location.search)) return false;
    return LIVE_HOSTS.includes(location.hostname);
  } catch {
    return false;
  }
}

function uuid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
}

/** An anonymous id for this browser, kept only with consent. */
function playerId(): string {
  let id = localStorage.getItem(ID);
  if (!id) {
    id = uuid();
    localStorage.setItem(ID, id);
  }
  return id;
}

const SESSION = uuid();
const STARTED = Date.now();

function device() {
  const ua = navigator.userAgent;
  return {
    $os: /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "macOS" : /Win/.test(ua) ? "Windows" : "Other",
    mobile: /Mobi|Android|iPhone|iPad/.test(ua),
    $screen_width: screen.width,
    $screen_height: screen.height,
  };
}

/** Send one event. Silently does nothing without consent, off the live site, or on any error. */
export function track(event: string, props: Record<string, unknown> = {}) {
  if (!live() || getConsent() !== "yes") return;
  try {
    const body = JSON.stringify({
      api_key: KEY,
      event,
      distinct_id: playerId(),
      timestamp: new Date().toISOString(),
      properties: {
        game: GAME,
        $session_id: SESSION,
        $current_url: location.origin + location.pathname,
        $lib: "old-maw-web",
        ...device(),
        ...props,
      },
    });
    void fetch(`${HOST}/i/v0/e/`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  } catch {
    /* analytics must never break the game */
  }
}

/** Session start now, session end (with its length) when the page is hidden or closed. */
let sessionStarted = false;
export function startSession() {
  if (sessionStarted || getConsent() !== "yes") return;
  sessionStarted = true;
  track("game_open", { referrer: document.referrer || null });
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    track("session_end", { seconds: Math.round((Date.now() - STARTED) / 1000) });
  };
  window.addEventListener("pagehide", end);
  document.addEventListener("visibilitychange", () => document.hidden && end());
}
