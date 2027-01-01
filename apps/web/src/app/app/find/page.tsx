"use client";

import { BookmarkIcon, BookmarkCheckIcon, StarIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AreaLoading } from "@/components/app/area-loading";
import { EmptyState, LoadFailed, PageTitle } from "@/components/app/page-parts";
import { PlaceRow } from "@/components/app/place-card";
import { TradeMenu } from "@/components/app/trade-menu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BUCKET_LABELS, TRADE_CHOICE_LABELS, TRADE_LABELS } from "@/lib/labels";
import {
  useArea,
  useCheckSites,
  useFindAreas,
  usePlaces,
  useProfile,
  useReadRatings,
  useSavedSearches,
  useSavePlace,
  useTools,
  type PlaceFilters,
} from "@/lib/queries";
import { BUCKETS, TRADES, type Area, type Bucket, type FoundPlace, type TradeChoice } from "@/lib/types";

const TRADE_CHOICES: TradeChoice[] = ["all", ...TRADES];
const UUID = /^[0-9a-f-]{36}$/;

export default function FindPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: profile } = useProfile();
  const areaId = UUID.test(params.get("area") ?? "") ? params.get("area") : null;
  const tradeParam = params.get("trade") as TradeChoice;
  const trade = TRADE_CHOICES.includes(tradeParam) ? tradeParam : (profile?.trades[0] ?? "all");
  const bucketParam = params.get("bucket") as Bucket;
  const bucket = BUCKETS.includes(bucketParam) ? bucketParam : "no_website";

  const [text, setText] = useState("");
  const [others, setOthers] = useState<Area[]>([]);
  const findAreas = useFindAreas();
  const area = useArea(areaId);

  function open(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    router.replace(`/app/find?${next}`, { scroll: false });
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    const found = await findAreas.mutateAsync(text).catch(() => null);
    if (!found) return;
    if (found.length === 0) {
      toast.error("No area has that name. Check the spelling, or try the town or city.");
      return;
    }
    setOthers(found.slice(1));
    open({ area: found[0].id, trade });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle text="See who has no website, a broken one, or a working one, and how to reach them.">
        Find leads
      </PageTitle>
      <form
        onSubmit={(event) => void search(event)}
        className="flex flex-wrap items-end gap-3 rounded-3xl bg-card p-4 sm:p-5"
      >
        <div className="flex min-w-52 flex-1 flex-col gap-1.5">
          <Label id="trade-label" htmlFor="trade">
            Kind of business
          </Label>
          <TradeMenu value={trade} labelId="trade-label" onChange={(next) => open({ trade: next })} />
        </div>
        <div className="flex min-w-52 flex-[1.4] flex-col gap-1.5">
          <Label htmlFor="area">Area</Label>
          <Input
            id="area"
            value={text}
            maxLength={80}
            placeholder={area.data?.name ?? "Ikorodu, Lekki, Ikeja"}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Button disabled={findAreas.isPending || text.trim().length < 2}>
          {findAreas.isPending ? "Searching" : "Search"}
        </Button>
      </form>

      <SavedSearches onOpen={(saved) => open({ area: saved.area.id, trade: saved.trade, bucket: saved.bucket })} />

      {others.length > 0 && area.data && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
          Showing {area.data.label}. Did you mean
          {others.map((other) => (
            <button
              key={other.id}
              type="button"
              onClick={() => {
                setOthers([]);
                open({ area: other.id });
              }}
              className="text-foreground underline underline-offset-4"
            >
              {other.label.split(", ").slice(0, 3).join(", ")}
            </button>
          ))}
        </p>
      )}

      {area.error ? (
        <LoadFailed error={area.error} retry={() => void area.refetch()} />
      ) : !areaId ? (
        <EmptyState
          title="Start with an area you know"
          text="You will spot good leads faster, and you can mention the street when you message them."
        />
      ) : !area.data ? (
        <Skeleton className="h-64 rounded-3xl" aria-label="Loading" />
      ) : area.data.status === "READY" ? (
        <Results key={`${areaId}-${trade}`} area={area.data} trade={trade} bucket={bucket} open={open} />
      ) : area.data.status === "FAILED" ? (
        <EmptyState
          title={`Could not read the businesses in ${area.data.name}`}
          text="The open data service did not answer. Your other areas still work."
        >
          <Button onClick={() => void area.refetch()}>Try again</Button>
        </EmptyState>
      ) : (
        <AreaLoading name={area.data.name} />
      )}

      <p className="text-sm text-muted-foreground">
        Business data from{" "}
        <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener" className="underline">
          Overture Maps Foundation
        </a>
        . Areas ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" className="underline">
          OpenStreetMap contributors
        </a>
        . Listings can be out of date, so check each one before you write.
      </p>
    </div>
  );
}

function SavedSearches({ onOpen }: { onOpen: (saved: { area: Area; trade: TradeChoice; bucket: Bucket }) => void }) {
  const { data: saved = [], remove } = useSavedSearches();
  if (saved.length === 0) return null;
  return (
    <ul aria-label="Saved searches" className="flex flex-wrap gap-2">
      {saved.map((search) => (
        <li key={search.id} className="flex items-center rounded-full bg-card">
          <button type="button" onClick={() => onOpen(search)} className="h-10 rounded-full pr-1 pl-4 text-[15px]">
            {TRADE_CHOICE_LABELS[search.trade]} in {search.area.name}
            <span className="text-muted-foreground">, {BUCKET_LABELS[search.bucket].toLowerCase()}</span>
          </button>
          <button
            type="button"
            aria-label={`Remove the search ${TRADE_CHOICE_LABELS[search.trade]} in ${search.area.name}`}
            onClick={() => remove.mutate(search.id)}
            className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Results({
  area,
  trade,
  bucket,
  open,
}: {
  area: Area;
  trade: TradeChoice;
  bucket: Bucket;
  open: (changes: Record<string, string>) => void;
}) {
  const router = useRouter();
  const [mobileOnly, setMobileOnly] = useState(false);
  const [page, setPage] = useState(1);
  const filters: PlaceFilters = { area_id: area.id, trade, bucket, mobile_only: mobileOnly, page };
  const { data, error, refetch, isPlaceholderData } = usePlaces(filters);
  const { mutate: checkSites } = useCheckSites();
  const savePlace = useSavePlace();
  const { data: saved = [], add } = useSavedSearches();
  const asked = useRef(false);
  const unchecked = data?.checking ?? 0;

  useEffect(() => {
    // Ask for the website check once for each search. The list refreshes itself while it runs.
    if (unchecked === 0 || asked.current) return;
    asked.current = true;
    checkSites({ area_id: area.id, trade });
  }, [unchecked, area.id, trade, checkSites]);

  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-96 rounded-3xl" aria-label="Loading" />;

  const isSaved = saved.some((item) => item.area.id === area.id && item.trade === trade && item.bucket === bucket);
  const pages = Math.max(1, Math.ceil(data.total / data.page_size));
  return (
    <section aria-label="Results" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Tabs
          value={bucket}
          className="max-w-full"
          onValueChange={(value) => {
            setPage(1);
            open({ bucket: value });
          }}
        >
          <TabsList className="h-11! max-w-full [scrollbar-width:none] justify-start overflow-x-auto rounded-full bg-transparent p-0">
            {BUCKETS.map((name) => (
              <TabsTrigger
                key={name}
                value={name}
                className="h-full flex-none rounded-full px-4 text-[15px] shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
              >
                {BUCKET_LABELS[name]} <span className="tabular-nums opacity-70">{data.counts[name]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <label className="flex h-11 cursor-pointer items-center gap-2.5">
          <Checkbox
            checked={mobileOnly}
            onCheckedChange={(on) => {
              setPage(1);
              setMobileOnly(on === true);
            }}
            className="size-5 rounded-[0.4rem]"
          />
          Mobile numbers only
        </label>
        <Button
          variant="ghost"
          className="-ml-5 sm:ml-auto"
          disabled={isSaved || add.isPending}
          onClick={() => add.mutate({ area_id: area.id, trade, bucket })}
        >
          {isSaved ? <BookmarkCheckIcon /> : <BookmarkIcon />} {isSaved ? "Search saved" : "Save this search"}
        </Button>
      </div>
      {unchecked > 0 && (
        <p role="status" className="text-muted-foreground">
          Looking for a website for {unchecked} {unchecked === 1 ? "business" : "businesses"}. Any that have one will
          leave this list.
        </p>
      )}
      {data.items.length > 0 && <Ratings areaId={area.id} places={data.items} />}
      {data.items.length === 0 ? (
        <EmptyState
          title={`No ${trade === "all" ? "businesses" : TRADE_LABELS[trade].toLowerCase()} here`}
          text="Try another kind of business, a nearby area, or the other tabs."
        />
      ) : (
        <ul className={isPlaceholderData ? "opacity-60" : undefined}>
          {data.items.map((place) => (
            <PlaceRow
              key={place.id}
              place={place}
              showTrade={trade === "all"}
              saving={savePlace.isPending}
              checking={savePlace.isPending && savePlace.variables.place_id === place.id}
              onSave={() =>
                savePlace.mutate(
                  { place_id: place.id, trade, area_id: area.id },
                  {
                    onSuccess: (lead) =>
                      toast.success(`${lead.business_name} was saved`, {
                        action: { label: "Open", onClick: () => router.push(`/app/leads/${lead.id}`) },
                      }),
                  },
                )
              }
            />
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-4 pt-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="tabular-nums">
            {page} of {pages}
          </span>
          <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
      {data.items.some((place) => place.lead_id) && (
        <p>
          <Link href="/app/leads?status=FOUND" className="font-medium text-primary underline underline-offset-4">
            See the leads you saved
          </Link>
        </p>
      )}
    </section>
  );
}

const CREDITS_EACH = 3;

/** Reading ratings spends the person's Serper credits, so the price is on the button's line. */
function Ratings({ areaId, places }: { areaId: string; places: FoundPlace[] }) {
  const { data: tools } = useTools();
  const ratings = useReadRatings();
  const due = places.filter((place) => !place.rated_at);
  const key = tools?.find((tool) => tool.id === "serper")?.key;
  if (!tools || due.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-card px-5 py-3">
      <p className="min-w-60 flex-1 text-muted-foreground">
        {key && !key.refused
          ? `See who is busy and well rated, so you call them first. Uses up to ${due.length * CREDITS_EACH} Serper credits.`
          : "Add a Serper key to see Google ratings here, so you can call the busy businesses first."}
      </p>
      {key && !key.refused ? (
        <Button
          variant="outline"
          disabled={ratings.isPending}
          onClick={() => ratings.mutate({ area_id: areaId, place_ids: due.map((place) => place.id) })}
        >
          <StarIcon /> {ratings.isPending ? "Reading Google" : "Check ratings"}
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link href="/app/settings?tab=ai">Add a key</Link>
        </Button>
      )}
    </div>
  );
}
