import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * False until the page can respond to clicks. Use it to hold back a submit button
 * on server-rendered forms: an earlier click would reload the page and lose the input.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
