"use client";

import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import type { FormEvent } from "react";

import { FormField } from "@/components/app/form-field";
import { ProviderLogo } from "@/components/app/provider-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError, errorMessage } from "@/lib/api";

/** Paste a key that is tested before it is saved. Used inside a sheet. */
export function KeyForm({
  item,
  connect,
  waiting,
  note,
  onKey,
  onBack,
}: {
  item: { id: string; name: string; about: string; keys_url: string };
  connect: { isPending: boolean; error: unknown };
  waiting: string;
  note?: string | false;
  onKey: (key: string) => void;
  onBack?: () => void;
}) {
  const fields = connect.error instanceof ApiError ? connect.error.fields : {};
  const error = connect.error ? (fields.key ?? errorMessage(connect.error)) : undefined;

  // The key stays in the input only, and is dropped as soon as the form closes.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get("key") ?? "");
    onKey(key);
  }

  return (
    <>
      <SheetHeader className="gap-4 p-6 pb-2">
        {onBack && (
          <Button variant="ghost" className="-ml-4 self-start" onClick={onBack}>
            <ArrowLeftIcon /> Back
          </Button>
        )}
        <ProviderLogo id={item.id} className="size-14" />
        <div className="flex flex-col gap-1.5">
          <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">{item.name}</SheetTitle>
          <SheetDescription className="text-base">{item.about}</SheetDescription>
        </div>
      </SheetHeader>
      <form method="post" onSubmit={submit} autoComplete="off" className="flex flex-col gap-5 p-6">
        <FormField
          id="ai-key"
          label="Key"
          error={error}
          hint="It is encrypted before it is saved. After that, only its last four characters are shown."
        >
          {(field) => (
            <Input
              {...field}
              name="key"
              type="password"
              required
              autoComplete="off"
              spellCheck={false}
              maxLength={400}
            />
          )}
        </FormField>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" disabled={connect.isPending}>
            {connect.isPending ? "Testing" : "Test and save"}
          </Button>
          <Button asChild size="lg" variant="ghost">
            <a href={item.keys_url} target="_blank" rel="noopener noreferrer">
              Get a key <ExternalLinkIcon />
            </a>
          </Button>
        </div>
        {connect.isPending && (
          <p role="status" className="text-muted-foreground">
            {waiting}
          </p>
        )}
        <div className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>Make a separate key for FirstLook, with a spending limit if {item.name} offers one.</p>
          {note && <p>{note}</p>}
        </div>
      </form>
    </>
  );
}
