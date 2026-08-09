import { ref, type InjectionKey, type Ref } from "vue";

/** The part of `navigator.storage` this needs; injected for tests. */
export interface StorageManagerLike {
  persist(): Promise<boolean>;
  persisted(): Promise<boolean>;
}

/** The part of `localStorage` this needs; injected for tests. */
export interface ConsentPrefs {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The record that the app already asked. It outlives the page (Q5). */
const ASKED_KEY = "compstats.storageAsked";

export type StorageOutcome =
  /** Not asked yet. */
  | "unknown"
  /** The browser keeps this origin's data under disk pressure. */
  | "persisted"
  /** The reader said no. */
  | "refused"
  /** The reader said yes and the browser said no. */
  | "denied"
  /** The browser has no StorageManager to ask. */
  | "unavailable";

/**
 * "asking" holds a write until the reader answers. "explaining" is the modal
 * still on screen after the answer, saying what a refusal costs — the write
 * has already gone through by then.
 */
export type ConsentState = "idle" | "asking" | "explaining";

export interface StorageConsent {
  readonly state: Ref<ConsentState>;
  readonly outcome: Ref<StorageOutcome>;
  /**
   * Called before a write. Resolves when the write may go ahead, which is
   * at once unless the modal has to open first.
   */
  ask(): Promise<void>;
  /** The reader's answer to the modal. */
  answer(yes: boolean): Promise<void>;
  /** Closes the modal after an explanation. */
  dismiss(): void;
  /** The way back (Q5): forgets the answer and puts the question up again. */
  reask(): Promise<void>;
}

/** One consent object serves the whole app; the root provides it. */
export const StorageConsentKey: InjectionKey<StorageConsent> =
  Symbol("storageConsent");

/**
 * Durable storage, asked for once and only when it matters (PLAN-008 Q2/Q5).
 *
 * `navigator.storage.persist()` does not grant the right to store. It only
 * exempts the origin from eviction when the disk fills, so a refusal costs
 * durability under pressure, not the notebook. That is why every path here
 * lets the write through: the answer changes what survives a full disk, and
 * nothing else.
 *
 * The app asks at most once. A browser that already persists is never asked,
 * and an answer is written to `prefs` so the next visit does not ask again.
 */
export function createStorageConsent(
  storage: StorageManagerLike | undefined = globalThis.navigator?.storage,
  prefs: ConsentPrefs = localStorage,
): StorageConsent {
  const state = ref<ConsentState>("idle");
  const outcome = ref<StorageOutcome>("unknown");
  // Every write that arrives while the modal is open waits on this one
  // answer, so three saves in a row raise one question.
  let waiting: ((value: void) => void)[] = [];
  let settled = false;

  function release(): void {
    const held = waiting;
    waiting = [];
    for (const resolve of held) resolve();
  }

  /** The checks that need no reader: an absent manager, or a live grant. */
  async function decideWithoutAsking(): Promise<boolean> {
    if (!storage) {
      outcome.value = "unavailable";
      return true;
    }
    if (await storage.persisted().catch(() => false)) {
      outcome.value = "persisted";
      return true;
    }
    return false;
  }

  return {
    state,
    outcome,
    async ask() {
      if (settled) return;
      if (state.value === "asking") {
        await new Promise<void>((resolve) => waiting.push(resolve));
        return;
      }
      if (await decideWithoutAsking()) {
        settled = true;
        return;
      }
      if (prefs.getItem(ASKED_KEY) !== null) {
        // Answered on an earlier visit. The write goes ahead unasked.
        settled = true;
        return;
      }
      state.value = "asking";
      await new Promise<void>((resolve) => waiting.push(resolve));
    },
    async answer(yes) {
      prefs.setItem(ASKED_KEY, yes ? "yes" : "no");
      settled = true;
      if (yes) {
        const granted = await storage?.persist().catch(() => false);
        outcome.value = granted ? "persisted" : "denied";
      } else {
        outcome.value = "refused";
      }
      // The modal stays up on anything but a clean grant, to say what the
      // reader loses and how to change it. The write does not wait for that.
      state.value = outcome.value === "persisted" ? "idle" : "explaining";
      release();
    },
    dismiss() {
      state.value = "idle";
    },
    async reask() {
      prefs.removeItem(ASKED_KEY);
      settled = false;
      outcome.value = "unknown";
      if (await decideWithoutAsking()) {
        settled = true;
        // Nothing to ask, so the modal reports the standing answer instead.
        state.value = "explaining";
        return;
      }
      state.value = "asking";
    },
  };
}
