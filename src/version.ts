// Phones keep tabs alive for days, so an open game can be several updates behind.
// Each build writes dist/version.json; when the player is back on a menu and a newer build
// is live, the page reloads itself. Runs are saved in localStorage, so nothing is lost.

declare const __BUILD__: string;
export const BUILD: string = typeof __BUILD__ === "string" ? __BUILD__ : "dev";

let stale = false;

/** Ask the server which build is live. True if it is newer than the one running. */
export async function checkForUpdate(): Promise<boolean> {
  if (BUILD === "dev" || stale) return stale;
  if (!/^https?:/.test(location.protocol)) return false;
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return false;
    const v = (await r.json()) as { build?: string };
    stale = !!v.build && v.build !== BUILD;
  } catch {
    /* offline: carry on with what we have */
  }
  return stale;
}
