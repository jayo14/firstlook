"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { AiSettings } from "@/components/app/ai-settings";
import { FormField } from "@/components/app/form-field";
import { LoadFailed, PageTitle } from "@/components/app/page-parts";
import { ProfileForm } from "@/components/app/profile-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useProfile, useUpdateProfile } from "@/lib/queries";
import type { Profile } from "@/lib/types";
import { useAiKey } from "@/stores/ai-key";

function Section({ id, title, text, children }: { id?: string; title: string; text: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-8 gap-x-16 gap-y-6 border-t py-10 lg:grid-cols-[1fr_1.7fr]">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.03em]">{title}</h2>
        <p className="mt-1 max-w-[36ch] text-pretty text-muted-foreground">{text}</p>
      </div>
      <div className="max-w-xl">{children}</div>
    </section>
  );
}

function MessageTemplate({ profile }: { profile: Profile }) {
  const [template, setTemplate] = useState(profile.pitch_template);
  const update = useUpdateProfile();
  const fields = update.error instanceof ApiError ? Object.values(update.error.fields) : [];
  const error = update.error ? (fields[0] ?? errorMessage(update.error)) : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    update.mutate({ pitch_template: template }, { onSuccess: () => toast.success("Message saved") });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FormField
        id="template"
        label="Message"
        error={error}
        hint="[Your name], [Your number], [Business name], [Area] and [Preview link] are filled in for each lead."
      >
        {(field) => (
          <Textarea
            {...field}
            rows={11}
            required
            maxLength={1500}
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            className="leading-relaxed"
          />
        )}
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button disabled={update.isPending || template === profile.pitch_template}>Save message</Button>
        <Button
          type="button"
          variant="ghost"
          disabled={update.isPending}
          onClick={() =>
            update.mutate(
              { pitch_template: null },
              {
                onSuccess: (saved) => {
                  setTemplate(saved.pitch_template);
                  toast.success("The original message is back");
                },
              },
            )
          }
        >
          Use the original
        </Button>
      </div>
    </form>
  );
}

function Account({ profile }: { profile: Profile }) {
  const [busy, setBusy] = useState(false);
  const clearKey = useAiKey((state) => state.clear);

  async function signOut(everywhere: boolean) {
    setBusy(true);
    try {
      await api(everywhere ? "/auth/sign-out-everywhere" : "/auth/sign-out", { method: "POST" });
      // The next person on this device must not be able to use the key.
      clearKey();
      // A full page load drops everything this person had in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-lg">
        Signed in as <b className="font-medium break-all">{profile.email}</b>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => void signOut(false)}>
          Sign out
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void signOut(true)}>
          Sign out on every device
        </Button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { data: profile, error, refetch } = useProfile();
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  return (
    <div className="flex flex-col gap-10">
      <PageTitle>Settings</PageTitle>
      {profile ? (
        <div>
          <Section title="Your details" text="Your name signs every message.">
            <ProfileForm profile={profile} action="Save details" onSaved={() => toast.success("Details saved")} />
          </Section>
          <Section
            id="ai"
            title="AI key"
            text="Your key goes from this browser straight to the provider. FirstLook never receives it. Add it again on each device. Signing out removes it."
          >
            <AiSettings />
          </Section>
          <Section title="First message" text="Every new pitch starts from this. You can still change each one.">
            <MessageTemplate profile={profile} />
          </Section>
          <Section title="Account" text="You can sign in on more than one device.">
            <Account profile={profile} />
          </Section>
        </div>
      ) : (
        <Skeleton className="h-96 rounded-[2rem]" aria-label="Loading" />
      )}
    </div>
  );
}
