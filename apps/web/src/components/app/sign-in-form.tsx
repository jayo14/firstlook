"use client";

import { useEffect, useState, type FormEvent } from "react";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { api, ApiError, errorMessage } from "@/lib/api";

const RESEND_SECONDS = 30;

export function SignInForm() {
  const hydrated = useHydrated();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function send(address: string) {
    setBusy(true);
    setError(undefined);
    try {
      await api("/auth/magic-link", { method: "POST", json: { email: address } });
      setSentTo(address);
      setWait(RESEND_SECONDS);
    } catch (caught) {
      const invalid = caught instanceof ApiError && caught.fields.email;
      setError(invalid ? "Enter a full email address, like you@example.com." : errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  // The field keeps its own value, so what is typed before the page finishes loading is not lost.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(String(new FormData(event.currentTarget).get("email")).trim());
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-6">
        <p role="status" className="rounded-3xl bg-card p-6 text-lg leading-relaxed">
          Open the link we sent to <b className="font-semibold break-all">{sentTo}</b>. It works once and lasts 15
          minutes.
        </p>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy || wait > 0} onClick={() => void send(sentTo)}>
            {wait > 0 ? `Send again in ${wait}s` : "Send it again"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSentTo(null);
              setError(undefined);
            }}
          >
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-5">
      <FormField id="email" label="Email" error={error}>
        {(field) => (
          <Input
            {...field}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            name="email"
            placeholder="you@example.com"
            className="h-13"
          />
        )}
      </FormField>
      <Button size="lg" disabled={!hydrated || busy}>
        {busy ? "Sending" : "Email me a sign-in link"}
      </Button>
    </form>
  );
}
