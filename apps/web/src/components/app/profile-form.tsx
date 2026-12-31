"use client";

import { useState, type FormEvent } from "react";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, errorMessage } from "@/lib/api";
import { formatPhone } from "@/lib/labels";
import { useUpdateProfile } from "@/lib/queries";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile, action, onSaved }: { profile: Profile; action: string; onSaved: () => void }) {
  const [name, setName] = useState(profile.display_name);
  const [phone, setPhone] = useState(profile.whatsapp_number ? formatPhone(profile.whatsapp_number) : "");
  const update = useUpdateProfile();
  const fields = update.error instanceof ApiError ? update.error.fields : {};
  const other = update.error && !fields.display_name && !fields.whatsapp_number ? errorMessage(update.error) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    update.mutate({ display_name: name, whatsapp_number: phone.trim() || null }, { onSuccess: onSaved });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <FormField id="display-name" label="Your name" error={fields.display_name}>
        {(field) => (
          <Input
            {...field}
            required
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </FormField>
      <FormField
        id="whatsapp"
        label="Your WhatsApp number"
        hint="Optional. Any format works, like 0803 000 0000."
        error={fields.whatsapp_number}
      >
        {(field) => (
          <Input
            {...field}
            type="tel"
            maxLength={40}
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        )}
      </FormField>
      {other && (
        <p role="alert" className="text-destructive">
          {other}
        </p>
      )}
      <Button size="lg" disabled={update.isPending} className="self-start">
        {update.isPending ? "Saving" : action}
      </Button>
    </form>
  );
}
