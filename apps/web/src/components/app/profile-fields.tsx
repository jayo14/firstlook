"use client";

import { cn } from "cn";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useHydrated } from "@/hooks/use-hydrated";
import { ApiError, errorMessage, logoUrl } from "@/lib/api";
import { CHANNEL_LABELS, COUNTRIES, CURRENCY_LABELS, formatPhone } from "@/lib/labels";
import { useChangeLogo, useUpdateProfile, type ProfileChanges } from "@/lib/queries";
import { CHANNELS, CURRENCIES, type Channel, type Currency, type Profile } from "@/lib/types";

type FormProps = { profile: Profile; action: string; onSaved: () => void; extra?: ReactNode };

/** Saves one group of profile fields, and hands each field its own error. */
function useProfileForm(onSaved: () => void) {
  const hydrated = useHydrated();
  const update = useUpdateProfile();
  const errors = update.error instanceof ApiError ? update.error.fields : {};
  return {
    errors,
    general: update.error && Object.keys(errors).length === 0 ? errorMessage(update.error) : null,
    isDisabled: !hydrated || update.isPending,
    isPending: update.isPending,
    save: (changes: ProfileChanges) => update.mutate(changes, { onSuccess: onSaved }),
  };
}

function FormEnd({
  form,
  action,
  extra,
}: {
  form: Pick<ReturnType<typeof useProfileForm>, "general" | "isDisabled" | "isPending">;
  action: string;
  extra?: ReactNode;
}) {
  return (
    <>
      {form.general && (
        <p role="alert" className="text-destructive">
          {form.general}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" disabled={form.isDisabled}>
          {form.isPending ? "Saving" : action}
        </Button>
        {extra}
      </div>
    </>
  );
}

const IDENTITY = [
  { name: "display_name", label: "Your name", autoComplete: "name", maxLength: 80, required: true },
  { name: "brand_name", label: "Business or brand name", autoComplete: "organization", maxLength: 80 },
  { name: "whatsapp_number", label: "WhatsApp number", autoComplete: "tel", type: "tel", maxLength: 40 },
  { name: "contact_email", label: "Contact email", autoComplete: "email", type: "email", maxLength: 254 },
] as const;

export function IdentityForm({ profile, action, onSaved, extra }: FormProps) {
  const form = useProfileForm(onSaved);

  // The fields keep their own values, so what is typed before the page finishes loading is not lost.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const read = (name: string) => String(values.get(name) ?? "").trim();
    form.save({
      display_name: read("display_name"),
      brand_name: read("brand_name"),
      whatsapp_number: read("whatsapp_number") || null,
      contact_email: read("contact_email") || null,
    });
  }

  const start: Record<string, string> = {
    display_name: profile.display_name,
    brand_name: profile.brand_name,
    whatsapp_number: profile.whatsapp_number ? formatPhone(profile.whatsapp_number) : "",
    contact_email: profile.contact_email ?? "",
  };
  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {IDENTITY.map(({ name, label, ...input }) => (
          <FormField key={name} id={name} label={label} error={form.errors[name]}>
            {(field) => <Input {...field} {...input} name={name} defaultValue={start[name]} />}
          </FormField>
        ))}
      </div>
      <p className="text-muted-foreground">
        These sign your messages, previews and payment requests. Only your name is required.
      </p>
      <FormEnd form={form} action={action} extra={extra} />
    </form>
  );
}

export function LogoField({ profile }: { profile: Profile }) {
  const change = useChangeLogo();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-2xl bg-card p-2">
        {profile.logo_id ? (
          // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
          <img src={logoUrl(profile.logo_id)} alt="Your logo" className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-sm text-muted-foreground">No logo</span>
        )}
      </div>
      <Button asChild variant="outline">
        <label className="cursor-pointer focus-within:ring-[3px] focus-within:ring-ring/50">
          {change.isPending ? "Saving" : profile.logo_id ? "Replace logo" : "Add a logo"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={change.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) change.mutate(file, { onSuccess: () => toast.success("Logo saved") });
              event.target.value = "";
            }}
          />
        </label>
      </Button>
      {profile.logo_id && (
        <Button
          variant="ghost"
          disabled={change.isPending}
          onClick={() => change.mutate(null, { onSuccess: () => toast.success("Logo removed") })}
        >
          Remove
        </Button>
      )}
    </div>
  );
}

export function MarketForm({ profile, action, onSaved, extra }: FormProps) {
  const [country, setCountry] = useState(profile.country);
  const [currency, setCurrency] = useState<Currency>(profile.currency);
  const [channel, setChannel] = useState<Channel>(profile.channel);
  const form = useProfileForm(onSaved);

  function changeCountry(code: string) {
    setCountry(code);
    const match = COUNTRIES.find((item) => item.code === code);
    if (match) setCurrency(match.currency);
  }

  return (
    <form
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        form.save({ country, currency, channel });
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid gap-5 sm:grid-cols-2 [&_[data-slot=native-select-wrapper]]:w-full">
        <FormField id="country" label="Country" error={form.errors.country}>
          {(field) => (
            <NativeSelect {...field} value={country} onChange={(event) => changeCountry(event.target.value)}>
              {COUNTRIES.map((item) => (
                <NativeSelectOption key={item.code} value={item.code}>
                  {item.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField id="currency" label="Currency" error={form.errors.currency}>
          {(field) => (
            <NativeSelect {...field} value={currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
              {CURRENCIES.map((code) => (
                <NativeSelectOption key={code} value={code}>
                  {CURRENCY_LABELS[code]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-medium">How you usually reach people</legend>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map((name) => (
            <Choice key={name} name="channel" checked={channel === name} onChange={() => setChannel(name)}>
              {CHANNEL_LABELS[name]}
            </Choice>
          ))}
        </div>
      </fieldset>
      <FormEnd form={form} action={action} extra={extra} />
    </form>
  );
}

/** A pill that behaves as a radio button or a checkbox. */
export function Choice({
  type = "radio",
  name,
  checked,
  disabled,
  onChange,
  className,
  children,
}: {
  type?: "radio" | "checkbox";
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center rounded-full px-5 ring-1 ring-input transition-colors duration-300 ring-inset has-checked:bg-foreground has-checked:text-background has-checked:ring-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring",
        "has-disabled:cursor-not-allowed has-disabled:opacity-50",
        className,
      )}
    >
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

const BANK = [
  { name: "bank_name", label: "Bank", maxLength: 80 },
  { name: "account_name", label: "Account name", maxLength: 100 },
  { name: "account_number", label: "Account number", maxLength: 40, inputMode: "numeric" },
  { name: "payment_link", label: "Payment link", maxLength: 500, placeholder: "https://paystack.com/pay/your-name" },
] as const;

export function PaymentDetailsForm({ profile, action, onSaved }: FormProps) {
  const form = useProfileForm(onSaved);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const read = (name: string) => String(values.get(name) ?? "").trim();
    form.save({
      payment_details: {
        bank_name: read("bank_name"),
        account_name: read("account_name"),
        account_number: read("account_number"),
        payment_link: read("payment_link") || null,
      },
    });
  }

  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {BANK.map(({ name, label, ...input }) => (
          <FormField key={name} id={name} label={label} error={form.errors[`payment_details.${name}`]}>
            {(field) => <Input {...field} {...input} name={name} defaultValue={profile.payment_details[name] ?? ""} />}
          </FormField>
        ))}
      </div>
      <FormEnd form={form} action={action} />
    </form>
  );
}
