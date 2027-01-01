"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { AiProviders } from "@/components/app/ai-providers";
import { ResearchTools } from "@/components/app/research-tools";
import { FormField } from "@/components/app/form-field";
import { LoadFailed, PageTitle } from "@/components/app/page-parts";
import { IdentityForm, LogoField, MarketForm, PaymentDetailsForm } from "@/components/app/profile-fields";
import { useSignOut } from "@/components/app/use-sign-out";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, errorMessage } from "@/lib/api";
import { STARTER_MESSAGE } from "@/lib/pitch-starter";
import { useProfile, useUpdateProfile } from "@/lib/queries";
import type { Profile } from "@/lib/types";

const TABS = {
  profile: "Profile",
  messages: "Messages",
  ai: "AI",
  payments: "Getting paid",
  account: "Account",
} as const;
type Tab = keyof typeof TABS;

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 border-b py-8 first:pt-2 last:border-0 lg:grid-cols-[1fr_2fr]">
      <div>
        <h2 className="text-lg font-medium tracking-[-0.02em]">{title}</h2>
        <p className="mt-1 max-w-[36ch] text-pretty text-muted-foreground">{text}</p>
      </div>
      <div className="max-w-2xl">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: profile, error, refetch } = useProfile();
  const asked = params.get("tab") as Tab;
  const tab: Tab = asked in TABS ? asked : "profile";
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!profile) return <Skeleton className="h-96 rounded-3xl" aria-label="Loading" />;

  const saved = () => toast.success("Saved");
  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Settings</PageTitle>
      <Tabs
        value={tab}
        onValueChange={(value) => router.replace(`/app/settings?tab=${value}`, { scroll: false })}
        className="gap-6"
      >
        <TabsList className="h-11! max-w-full [scrollbar-width:none] justify-start overflow-x-auto rounded-full bg-transparent p-0">
          {Object.entries(TABS).map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-full flex-none rounded-full px-4 text-[15px] shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="profile">
          <Section title="You and your brand" text="Businesses see these on your previews and payment requests.">
            <div className="flex flex-col gap-7">
              <LogoField profile={profile} />
              <IdentityForm profile={profile} action="Save" onSaved={saved} />
            </div>
          </Section>
          <Section title="Your market" text="Sets how phone numbers are read and which currency new deals use.">
            <MarketForm profile={profile} action="Save" onSaved={saved} />
          </Section>
        </TabsContent>
        <TabsContent value="messages">
          <Section
            title="First message"
            text="This is the message that carries the preview. FirstLook writes a different message for each reason: no website, a broken one, or few reviews. Write your own to use one message for all of them."
          >
            <OwnMessage key={profile.pitch_template} profile={profile} />
          </Section>
        </TabsContent>
        <TabsContent value="ai">
          <Section
            title="AI providers"
            text="FirstLook tries these from top to bottom, and moves to the next when one fails. Your keys are encrypted, and used only to ask the provider they belong to."
          >
            <AiProviders />
          </Section>
          <Section
            title="Research tools"
            text="These search the web and read pages about a business you pick. One is enough to start. Both together find more."
          >
            <ResearchTools />
          </Section>
        </TabsContent>
        <TabsContent value="payments">
          <Section
            title="How clients pay you"
            text="Printed on your payment requests. Use a bank account, a payment link, or both. The money never passes through FirstLook."
          >
            <PaymentDetailsForm profile={profile} action="Save" onSaved={saved} />
          </Section>
        </TabsContent>
        <TabsContent value="account">
          <Section title="Signed in" text="You can be signed in on more than one device.">
            <Account profile={profile} />
          </Section>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OwnMessage({ profile }: { profile: Profile }) {
  const [template, setTemplate] = useState(profile.pitch_template);
  const update = useUpdateProfile();
  const fields = update.error instanceof ApiError ? Object.values(update.error.fields) : [];
  const error = update.error ? (fields[0] ?? errorMessage(update.error)) : undefined;

  if (template === null) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p>You are using the built-in messages. You can still change each one before you send it.</p>
        <Button variant="outline" onClick={() => setTemplate(STARTER_MESSAGE)}>
          Write my own
        </Button>
      </div>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    update.mutate({ pitch_template: template }, { onSuccess: () => toast.success("Message saved") });
  }

  function backToBuiltIn() {
    if (profile.pitch_template === null) return setTemplate(null);
    update.mutate({ pitch_template: null }, { onSuccess: () => toast.success("Using the built-in messages") });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FormField
        id="template"
        label="Your message"
        error={error}
        hint="Filled in for each lead: [Your name], [Your brand], [Your number], [Business name], [Area], [Preview link]."
      >
        {(field) => (
          <Textarea
            {...field}
            rows={10}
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
        <Button type="button" variant="ghost" disabled={update.isPending} onClick={backToBuiltIn}>
          Use the built-in messages
        </Button>
      </div>
    </form>
  );
}

function Account({ profile }: { profile: Profile }) {
  const [busy, setBusy] = useState(false);
  const signOut = useSignOut();

  async function leave(everywhere: boolean) {
    setBusy(true);
    if (!(await signOut(everywhere))) setBusy(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <p>
        Signed in as <b className="font-medium break-all">{profile.email}</b>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => void leave(false)}>
          Sign out
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void leave(true)}>
          Sign out on every device
        </Button>
      </div>
    </div>
  );
}
