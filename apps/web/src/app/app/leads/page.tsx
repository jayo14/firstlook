"use client";

import { Columns3Icon, ListIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { KindSelect } from "@/components/app/kind-select";
import { LeadBoard } from "@/components/app/lead-board";
import { LeadSheet } from "@/components/app/lead-form";
import { LeadsTable } from "@/components/app/leads-table";
import { EmptyState, LoadFailed, PageTitle } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CALL_STATUS_LABELS,
  FOLLOW_UP_LABELS,
  OPPORTUNITY_LABELS,
  STATUS_LABELS,
  WEBSITE_STATUS_LABELS,
} from "@/lib/labels";
import { leadParams, useCreateLead, useLeads, type LeadFilters } from "@/lib/queries";
import { readKind } from "@/lib/sectors";
import {
  CALL_STATUSES,
  FOLLOW_UP_TIMES,
  LEAD_STATUSES,
  NICHES,
  OPPORTUNITIES,
  SECTORS,
  WEBSITE_STATUSES,
} from "@/lib/types";

const SEARCH_DELAY_MS = 250;
const FILTER = "rounded-full text-ellipsis sm:w-36";
const VIEW_BUTTON = "data-[state=on]:bg-background h-9 rounded-full! px-4 text-[15px] data-[state=on]:shadow-sm";

const CHOICES = [
  { name: "website_status", label: "Website", any: "Any website", options: WEBSITE_STATUS_LABELS },
  { name: "call_status", label: "Last call", any: "Any call", options: CALL_STATUS_LABELS },
  { name: "follow_up", label: "Next follow-up", any: "Any follow-up", options: FOLLOW_UP_LABELS },
  { name: "opportunity", label: "Why they need you", any: "Any reason", options: OPPORTUNITY_LABELS },
] as const;

function readFilters(params: URLSearchParams): LeadFilters {
  /** The address can hold anything, so only known values are used. */
  function known<T extends string>(name: string, values: readonly T[]): T | "" {
    return values.find((value) => value === params.get(name)) ?? "";
  }
  return {
    q: (params.get("q") ?? "").slice(0, 80),
    status: known("status", LEAD_STATUSES),
    niche: known("niche", NICHES),
    sector: known("sector", SECTORS),
    opportunity: known("opportunity", OPPORTUNITIES),
    website_status: known("website_status", WEBSITE_STATUSES),
    call_status: known("call_status", CALL_STATUSES),
    follow_up: known("follow_up", FOLLOW_UP_TIMES),
    area: (params.get("area") ?? "").slice(0, 60),
    page: Math.max(1, Math.min(10_000, Number.parseInt(params.get("page") ?? "1", 10) || 1)),
  };
}

export default function LeadsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const filters = readFilters(params);
  const adding = params.get("add") === "1";
  const isBoard = params.get("view") === "board";
  const [search, setSearch] = useState(filters.q);
  const { data, error, refetch, isPlaceholderData } = useLeads(
    isBoard ? { ...filters, status: "", page: 1, page_size: 300 } : filters,
  );
  const create = useCreateLead();

  function setParams(changes: Partial<Record<keyof LeadFilters | "add" | "view", string>>) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    if (!("page" in changes) && !("add" in changes)) next.delete("page");
    router.replace(next.size ? `/app/leads?${next}` : "/app/leads", { scroll: false });
  }

  useEffect(() => {
    if (search.trim() === filters.q) return;
    const timer = setTimeout(() => setParams({ q: search.trim() }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });

  const chosen = { ...filters, page: 0 };
  const filtered = Object.values(chosen).some(Boolean);
  // The file holds every match, not only this page. The board shows all stages, so its file does too.
  const exported = leadParams(isBoard ? { ...chosen, status: "" } : chosen);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/app/leads/import">Import a CSV</Link>
            </Button>
            <Button asChild variant="outline">
              <a href={`/api/leads/export?${exported}`} download>
                Export call list
              </a>
            </Button>
            <Button variant="outline" onClick={() => setParams({ add: "1" })}>
              Add a lead
            </Button>
          </>
        }
      >
        Leads
      </PageTitle>

      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap max-sm:[&_[data-slot=native-select-wrapper]]:w-full">
        <ToggleGroup
          type="single"
          aria-label="View"
          value={isBoard ? "board" : "list"}
          onValueChange={(value) => value && setParams({ view: value === "board" ? "board" : "" })}
          className="col-span-2 rounded-full bg-card p-1"
        >
          <ToggleGroupItem value="list" className={VIEW_BUTTON}>
            <ListIcon /> List
          </ToggleGroupItem>
          <ToggleGroupItem value="board" className={VIEW_BUTTON}>
            <Columns3Icon /> Board
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="relative col-span-2 sm:w-36">
          <SearchIcon className="absolute top-3.5 left-4 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            aria-label="Search leads by name"
            placeholder="Search"
            maxLength={80}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="rounded-full pl-10"
          />
        </div>
        {!isBoard && (
          <NativeSelect
            aria-label="Stage"
            className={FILTER}
            value={filters.status}
            onChange={(event) => setParams({ status: event.target.value })}
          >
            <NativeSelectOption value="">Any stage</NativeSelectOption>
            {LEAD_STATUSES.map((status) => (
              <NativeSelectOption key={status} value={status}>
                {STATUS_LABELS[status]}
                {data ? ` (${data.status_counts[status]})` : ""}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        <KindSelect
          aria-label="Sector"
          any="Any sector"
          className={FILTER}
          value={filters.sector ? `sector:${filters.sector}` : filters.niche ? `niche:${filters.niche}` : ""}
          onKind={(kind) => {
            const { sector, niche } = readKind(kind);
            setParams({ sector: sector ?? "", niche: niche ?? "" });
          }}
        />
        {CHOICES.map(({ name, label, any, options }) => (
          <NativeSelect
            key={name}
            aria-label={label}
            className={FILTER}
            value={filters[name]}
            onChange={(event) => setParams({ [name]: event.target.value })}
          >
            <NativeSelectOption value="">{any}</NativeSelectOption>
            {Object.entries(options).map(([value, text]) => (
              <NativeSelectOption key={value} value={value}>
                {text}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ))}
        <NativeSelect
          aria-label="Area"
          className={FILTER}
          value={filters.area}
          onChange={(event) => setParams({ area: event.target.value })}
        >
          <NativeSelectOption value="">Any area</NativeSelectOption>
          {data?.areas.map((area) => (
            <NativeSelectOption key={area} value={area}>
              {area}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {filtered && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setParams(Object.fromEntries(Object.keys(chosen).map((name) => [name, ""])));
            }}
          >
            Clear
          </Button>
        )}
        {data && (
          <p aria-live="polite" className="text-muted-foreground max-sm:col-span-2 sm:ml-auto">
            {data.total} {data.total === 1 ? "lead" : "leads"}
          </p>
        )}
      </div>

      {error ? (
        <LoadFailed error={error} retry={() => void refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 rounded-[2rem]" aria-label="Loading" />
      ) : data.items.length > 0 ? (
        <div className={isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {isBoard ? <LeadBoard leads={data.items} total={data.total} /> : <LeadsTable leads={data.items} />}
        </div>
      ) : filtered || filters.page > 1 ? (
        <EmptyState title="No leads match" text="Clear the filters, or add this business as a new lead." />
      ) : (
        <EmptyState
          title="No leads yet"
          text="Search an area to find businesses without a website, or add one you know."
        >
          <Button asChild>
            <Link href="/app/find">Find leads</Link>
          </Button>
        </EmptyState>
      )}

      {pages > 1 && !isBoard && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-4">
          <Button
            variant="outline"
            disabled={filters.page <= 1}
            onClick={() => setParams({ page: String(filters.page - 1) })}
          >
            Previous
          </Button>
          <span className="tabular-nums">
            {filters.page} of {pages}
          </span>
          <Button
            variant="outline"
            disabled={filters.page >= pages}
            onClick={() => setParams({ page: String(filters.page + 1) })}
          >
            Next
          </Button>
        </nav>
      )}

      <LeadSheet
        open={adding}
        onOpenChange={(open) => setParams({ add: open ? "1" : "" })}
        title="Add a lead"
        save={async (values) => {
          const lead = await create.mutateAsync(values);
          toast.success(`${lead.business_name} was added`);
          router.push(`/app/leads/${lead.id}`);
        }}
      />
    </div>
  );
}
