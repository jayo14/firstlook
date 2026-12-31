"use client";

import { useEffect } from "react";

const COUNT_AFTER_MS = 1500;
const MAX_SECONDS = 3600;

/**
 * Tells the maker that this page was opened and for how long. It sends a number
 * made up for this one visit, and nothing about the visitor.
 */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const id = crypto.randomUUID();
    const opened = performance.now();
    let counted = false;

    function report() {
      const seconds = Math.min(Math.round((performance.now() - opened) / 1000), MAX_SECONDS);
      // Missing one report is fine, and the visitor should never see an error about it.
      fetch(`/api/public/previews/${slug}/views`, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, seconds }),
      }).catch(() => undefined);
    }

    // Pages opened in the background, or closed at once, are not counted.
    const timer = setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      counted = true;
      report();
    }, COUNT_AFTER_MS);
    const onHide = () => {
      if (counted && document.visibilityState === "hidden") report();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [slug]);
  return null;
}
