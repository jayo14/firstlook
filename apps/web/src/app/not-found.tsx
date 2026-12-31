import Link from "next/link";

import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col items-start justify-center gap-8 px-5">
      <Logo />
      <h1 className="text-5xl leading-none font-medium tracking-[-0.05em] sm:text-7xl">This page is not available</h1>
      <p className="max-w-[44ch] text-lg leading-relaxed text-muted-foreground">
        The link may be wrong, or the page was taken offline by the person who made it.
      </p>
      <Button asChild size="lg">
        <Link href="/">Go to FirstLook</Link>
      </Button>
    </main>
  );
}
