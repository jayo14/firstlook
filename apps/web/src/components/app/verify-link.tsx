"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";

export function VerifyLink() {
  const [error, setError] = useState<string>();
  const started = useRef(false);

  useEffect(() => {
    // The link works once, so a second run of this effect must not use it again.
    if (started.current) return;
    started.current = true;
    const token = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);

    async function verify() {
      try {
        if (!token) throw new Error("missing token");
        await api("/auth/verify", { method: "POST", json: { token } });
        // Load the workspace fresh, so the server sees the new session.
        window.location.replace("/app");
      } catch (caught) {
        setError(token ? errorMessage(caught) : "This link is not complete. Copy the whole link from the email.");
      }
    }
    void verify();
  }, []);

  if (!error) return <p role="status">Checking your link</p>;
  return (
    <div className="flex flex-col items-start gap-6">
      <p role="alert" className="w-full rounded-3xl bg-card p-6 text-lg leading-relaxed">
        {error}
      </p>
      <Button asChild size="lg">
        <Link href="/sign-in">Get a new link</Link>
      </Button>
    </div>
  );
}
