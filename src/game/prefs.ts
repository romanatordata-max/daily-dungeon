// Small player preferences kept in this browser.

export type TurnMode = "standard" | "inverted";

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage unavailable */
  }
};

/** Swipe turning: standard = swipe left turns left; inverted = swipe left turns right (drag the view). */
export const getTurnMode = (): TurnMode => (read("dd.turns") === "inverted" ? "inverted" : "standard");
export const setTurnMode = (m: TurnMode) => write("dd.turns", m);

/** Has the player been through the first-run cards (how to play, turning)? */
export const isOnboarded = () => read("dd.onboarded") === "1";
export const setOnboarded = () => write("dd.onboarded", "1");
