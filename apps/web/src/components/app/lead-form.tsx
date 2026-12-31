"use client";

import { useState, type FormEvent } from "react";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError, errorMessage } from "@/lib/api";
import { formatPhone, NICHE_LABELS } from "@/lib/labels";
import type { LeadInput } from "@/lib/queries";
import { NICHES, type Lead, type Niche } from "@/lib/types";

const TEXT_FIELDS = [
  { name: "business_name", label: "Business name", maxLength: 80, required: true },
  { name: "area", label: "Area", maxLength: 60, required: true, placeholder: "Ikeja" },
  { name: "phone", label: "Phone", maxLength: 40, required: true, placeholder: "0803 000 0000", type: "tel" },
  { name: "instagram_handle", label: "Instagram", maxLength: 200, placeholder: "@businessname" },
  { name: "existing_url", label: "Old or broken website", maxLength: 500, placeholder: "www." },
] as const;

type Values = Record<(typeof TEXT_FIELDS)[number]["name"], string> & { niche: Niche };

export function LeadSheet({
  open,
  onOpenChange,
  title,
  lead,
  save,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  lead?: Lead;
  save: (values: LeadInput) => Promise<unknown>;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto rounded-l-[2rem] border-0 p-2 sm:max-w-lg">
        <SheetHeader className="p-6 pb-2">
          <SheetTitle className="text-3xl font-medium tracking-[-0.04em]">{title}</SheetTitle>
          <SheetDescription className="text-base">Phone, Instagram and website can be in any format.</SheetDescription>
        </SheetHeader>
        <LeadForm lead={lead} save={save} />
      </SheetContent>
    </Sheet>
  );
}

function LeadForm({ lead, save }: { lead?: Lead; save: (values: LeadInput) => Promise<unknown> }) {
  const [values, setValues] = useState<Values>({
    business_name: lead?.business_name ?? "",
    niche: lead?.niche ?? "event_centre",
    area: lead?.area ?? "",
    phone: lead ? formatPhone(lead.phone) : "",
    instagram_handle: lead?.instagram_handle ? `@${lead.instagram_handle}` : "",
    existing_url: lead?.existing_url ?? "",
  });
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const fields = error instanceof ApiError ? error.fields : {};

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await save(values);
    } catch (caught) {
      setError(caught);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5 p-6">
      <FormField id="lead-niche" label="Type" error={fields.niche}>
        {(field) => (
          <NativeSelect
            {...field}
            value={values.niche}
            onChange={(event) => setValues({ ...values, niche: event.target.value as Niche })}
          >
            {NICHES.map((niche) => (
              <NativeSelectOption key={niche} value={niche}>
                {NICHE_LABELS[niche]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      {TEXT_FIELDS.map(({ name, label, ...input }) => (
        <FormField key={name} id={`lead-${name}`} label={label} error={fields[name]}>
          {(field) => (
            <Input
              {...field}
              {...input}
              value={values[name]}
              onChange={(event) => setValues({ ...values, [name]: event.target.value })}
            />
          )}
        </FormField>
      ))}
      {error !== null && Object.keys(fields).length === 0 && (
        <p role="alert" className="text-destructive">
          {errorMessage(error)}
        </p>
      )}
      <Button size="lg" disabled={busy}>
        {busy ? "Saving" : "Save lead"}
      </Button>
    </form>
  );
}
