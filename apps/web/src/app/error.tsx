"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col items-start justify-center gap-8 px-5">
      <h1 className="text-5xl leading-none font-medium tracking-[-0.05em] sm:text-7xl">This page did not load</h1>
      <p className="max-w-[44ch] text-lg leading-relaxed text-muted-foreground">
        Something failed on our side. Try again in a moment.
      </p>
      <Button size="lg" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
