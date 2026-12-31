"use client";

import { ArrowLeftIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { AiSettings } from "@/components/app/ai-settings";
import { AreaLoading } from "@/components/app/area-loading";
import { Choice, IdentityForm, LogoField, MarketForm } from "@/components/app/profile-fields";
import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useHydrated } from "@/hooks/use-hydrated";
import { api } from "@/lib/api";
import { formatPhone, TRADE_LABELS } from "@/lib/labels";
import {
  useArea,
  useFindAreas,
  useFinishOnboarding,
  usePlaces,
  useProfile,
  useSavePlace,
  useUpdateProfile,
} from "@/lib/queries";
import { TRADES, type FoundPlace, type Profile, type ProfileKind, type Trade } from "@/lib/types";
import { useAiKey } from "@/stores/ai-key";

const KINDS: { value: ProfileKind; label: string; text: string }[] = [
  { value: "solo", label: "Freelancer", text: "I build websites myself" },
  { value: "agency", label: "Agency", text: "We build websites as a team" },
  { value: "side", label: "Side work", text: "I am starting out, or doing this beside a job" },
];

const STEPS = ["kind", "market", "trades", "identity", "ai", "search"] as const;
const MAX_TRADES = 2;

export function Onboarding({ profile: initial }: { profile: Profile }) {
  const { data: profile = initial } = useProfile(initial);
  const [step, setStep] = useState(0);
  const next = () => setStep((current) => Math.min(current + 1, STEPS.length - 1));
  const name = STEPS[step];
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col px-5 py-6 sm:py-8">
      <div className="flex items-center justify-between gap-6">
        <Logo />
        <span className="text-sm text-muted-foreground tabular-nums">
          {step + 1} of {STEPS.length}
        </span>
      </div>
      <Progress value={((step + 1) / STEPS.length) * 100} aria-label="Setup progress" className="mt-5 h-1 bg-border" />
      <main className="flex flex-1 flex-col justify-center gap-8 py-12">
        {step > 0 && (
          <Button variant="ghost" className="-ml-4 self-start" onClick={() => setStep(step - 1)}>
            <ArrowLeftIcon /> Back
          </Button>
        )}
        {name === "kind" && <KindStep profile={profile} next={next} />}
        {name === "market" && (
          <Step title="Where do you find clients?" text="This sets your currency and how phone numbers are read.">
            <MarketForm profile={profile} action="Continue" onSaved={next} />
          </Step>
        )}
        {name === "trades" && <TradesStep profile={profile} next={next} />}
        {name === "identity" && (
          <Step title="Who is the message from?" text="Businesses answer people, so sign with a real name.">
            <LogoField profile={profile} />
            <IdentityForm profile={profile} action="Continue" onSaved={next} />
          </Step>
        )}
        {name === "ai" && <AiStep next={next} />}
        {name === "search" && <SearchStep profile={profile} />}
      </main>
    </div>
  );
}

function Step({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl leading-[1.02] font-medium tracking-[-0.05em] text-balance sm:text-5xl">{title}</h1>
        <p className="text-lg text-pretty text-muted-foreground">{text}</p>
      </div>
      {children}
    </>
  );
}

function KindStep({ profile, next }: { profile: Profile; next: () => void }) {
  const hydrated = useHydrated();
  const [kind, setKind] = useState(profile.profile_kind);
  const update = useUpdateProfile();
  return (
    <Step title="How do you work?" text="It sets how your messages introduce you.">
      <fieldset className="flex flex-col gap-2.5">
        <legend className="sr-only">How do you work?</legend>
        {KINDS.map(({ value, label, text }) => (
          <Choice
            key={value}
            name="kind"
            checked={kind === value}
            onChange={() => setKind(value)}
            className="rounded-3xl px-6 py-4"
          >
            <span>
              <span className="block text-lg font-medium">{label}</span>
              <span className="opacity-75">{text}</span>
            </span>
          </Choice>
        ))}
      </fieldset>
      <Button
        size="lg"
        className="self-start"
        disabled={!hydrated || update.isPending}
        onClick={() => update.mutate({ profile_kind: kind }, { onSuccess: next })}
      >
        Continue
      </Button>
    </Step>
  );
}

function TradesStep({ profile, next }: { profile: Profile; next: () => void }) {
  const [trades, setTrades] = useState<Trade[]>(profile.trades.slice(0, MAX_TRADES));
  const update = useUpdateProfile();
  const toggle = (trade: Trade) =>
    setTrades(trades.includes(trade) ? trades.filter((item) => item !== trade) : [...trades, trade]);
  return (
    <Step
      title="Who do you want to work with?"
      text="Pick one or two to start with. People who focus learn what to say faster."
    >
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Kinds of business</legend>
        {TRADES.map((trade) => (
          <Choice
            key={trade}
            type="checkbox"
            name={trade}
            checked={trades.includes(trade)}
            disabled={!trades.includes(trade) && trades.length === MAX_TRADES}
            onChange={() => toggle(trade)}
          >
            {TRADE_LABELS[trade]}
          </Choice>
        ))}
      </fieldset>
      <Button
        size="lg"
        className="self-start"
        disabled={trades.length === 0 || update.isPending}
        onClick={() => update.mutate({ trades }, { onSuccess: next })}
      >
        Continue
      </Button>
    </Step>
  );
}

function AiStep({ next }: { next: () => void }) {
  const hasKey = useAiKey((state) => Boolean(state.saved));
  return (
    <Step
      title="Want AI to draft the words?"
      text="Use your own OpenAI, Gemini or OpenRouter key. It stays in this browser. Previews work without one."
    >
      <AiSettings />
      <Button size="lg" variant={hasKey ? "default" : "outline"} className="self-start" onClick={next}>
        {hasKey ? "Continue" : "Skip for now"}
      </Button>
    </Step>
  );
}

function SearchStep({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [areaId, setAreaId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const findAreas = useFindAreas();
  const { data: area, error, refetch } = useArea(areaId);
  const trade = profile.trades[0] ?? "event_centres";
  const { data: places } = usePlaces(
    area?.status === "READY" ? { area_id: area.id, trade, bucket: "no_website", mobile_only: false, page: 1 } : null,
  );
  const savePlace = useSavePlace();
  const finish = useFinishOnboarding();
  const failed = Boolean(error) || area?.status === "FAILED";

  async function search(event: FormEvent) {
    event.preventDefault();
    const found = await findAreas.mutateAsync(text).catch(() => null);
    if (!found) return;
    // The same area again means the last load failed, so ask for it once more.
    if (found.length && found[0].id === areaId) void refetch();
    else if (found.length) setAreaId(found[0].id);
    else toast.error("No area has that name. Check the spelling, or try the town or city.");
  }

  async function makePreview(place: FoundPlace) {
    if (!area) return;
    setPicked(place.id);
    try {
      const leadId = place.lead_id ?? (await savePlace.mutateAsync({ place_id: place.id, trade, area_id: area.id })).id;
      await api(`/leads/${leadId}/preview`, { method: "POST" });
      await finish.mutateAsync();
      router.push(`/app/leads/${leadId}/preview`);
    } catch {
      // The failed request already showed its own message.
      setPicked(null);
    }
  }

  const leave = () => finish.mutate(undefined, { onSuccess: () => router.push("/app") });

  return (
    <Step
      title="Find your first business"
      text={`We look for ${TRADE_LABELS[trade].toLowerCase()} with no website. Start with an area you know.`}
    >
      <form onSubmit={(event) => void search(event)} className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-52 flex-1 flex-col gap-1.5">
          <Label htmlFor="first-area">Area</Label>
          <Input
            id="first-area"
            value={text}
            maxLength={80}
            placeholder="Ikorodu, Lekki, Ikeja"
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Button disabled={findAreas.isPending || text.trim().length < 2}>
          {findAreas.isPending ? "Searching" : "Search"}
        </Button>
      </form>
      {area?.status === "LOADING" && <AreaLoading name={area.name} />}
      {failed && (
        <p role="alert" className="rounded-3xl bg-card p-5">
          The business data did not load. Search again, or open your workspace and try later.
        </p>
      )}
      {places && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-medium tracking-[-0.03em]">
            {places.total === 0
              ? "None found here. Try a nearby area."
              : `${places.total} in ${area?.name} have no website. Pick one.`}
          </h2>
          <ul className="flex flex-col gap-2.5">
            {places.items.slice(0, 3).map((place) => (
              <li
                key={place.id}
                className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-3xl bg-card p-5"
              >
                <div className="min-w-0 flex-1 basis-56">
                  <p className="truncate text-lg font-medium">{place.name}</p>
                  <p className="truncate text-muted-foreground">
                    {place.phone ? formatPhone(place.phone) : (place.email ?? "Social page only")}
                  </p>
                </div>
                <Button disabled={picked !== null} onClick={() => void makePreview(place)}>
                  {picked === place.id ? "Making it" : "Make its preview"}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Button variant="ghost" className="-ml-5 self-start" disabled={finish.isPending} onClick={leave}>
        Go to my workspace
      </Button>
    </Step>
  );
}
