"use client";

import type { FormEvent } from "react";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import { ApiError, errorMessage } from "@/lib/api";
import { formatPhone } from "@/lib/labels";
import { useUpdateProfile } from "@/lib/queries";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile, action, onSaved }: { profile: Profile; action: string; onSaved: () => void }) {
  const hydrated = useHydrated();
  const update = useUpdateProfile();
  const fields = update.error instanceof ApiError ? update.error.fields : {};
  const other = update.error && !fields.display_name && !fields.whatsapp_number ? errorMessage(update.error) : null;

  // The fields keep their own values, so what is typed before the page finishes loading is not lost.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    update.mutate(
      { display_name: String(form.get("name")), whatsapp_number: String(form.get("phone")).trim() || null },
      { onSuccess: onSaved },
    );
  }

  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-5">
      <FormField id="display-name" label="Your name" error={fields.display_name}>
        {(field) => (
          <Input
            {...field}
            required
            maxLength={80}
            autoComplete="name"
            name="name"
            defaultValue={profile.display_name}
          />
        )}
      </FormField>
      <FormField
        id="whatsapp"
        label="Your WhatsApp number"
        hint="Optional. Add it to your messages with [Your number]."
        error={fields.whatsapp_number}
      >
        {(field) => (
          <Input
            {...field}
            type="tel"
            maxLength={40}
            autoComplete="tel"
            name="phone"
            defaultValue={profile.whatsapp_number ? formatPhone(profile.whatsapp_number) : ""}
          />
        )}
      </FormField>
      {other && (
        <p role="alert" className="text-destructive">
          {other}
        </p>
      )}
      <Button size="lg" disabled={!hydrated || update.isPending} className="self-start">
        {update.isPending ? "Saving" : action}
      </Button>
    </form>
  );
}
