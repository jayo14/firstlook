"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { LeadSheet } from "@/components/app/lead-form";
import { LeadsTable } from "@/components/app/leads-table";
import { EmptyState, LoadFailed, PageTitle } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { NICHE_LABELS, STATUS_LABELS } from "@/lib/labels";
import { useCreateLead, useLeads, type LeadFilters } from "@/lib/queries";
import { LEAD_STATUSES, NICHES, type LeadStatus, type Niche } from "@/lib/types";

const SEARCH_DELAY_MS = 250;

function readFilters(params: URLSearchParams): LeadFilters {
  const status = params.get("status") as LeadStatus;
  const niche = params.get("niche") as Niche;
  return {
    q: (params.get("q") ?? "").slice(0, 80),
    status: LEAD_STATUSES.includes(status) ? status : "",
    niche: NICHES.includes(niche) ? niche : "",
    area: (params.get("area") ?? "").slice(0, 60),
    page: Math.max(1, Math.min(10_000, Number.parseInt(params.get("page") ?? "1", 10) || 1)),
  };
}

export default function LeadsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const filters = readFilters(params);
  const adding = params.get("add") === "1";
  const [search, setSearch] = useState(filters.q);
  const { data, error, refetch, isPlaceholderData } = useLeads(filters);
  const create = useCreateLead();

  function setParams(changes: Partial<Record<keyof LeadFilters | "add", string>>) {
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

  const filtered = Boolean(filters.q || filters.status || filters.niche || filters.area);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="flex flex-col gap-8">
      <PageTitle
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/app/leads/import">Import a CSV</Link>
            </Button>
            <Button onClick={() => setParams({ add: "1" })}>Add a lead</Button>
          </>
        }
      >
        Leads
      </PageTitle>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <SearchIcon className="absolute top-3.5 left-4 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            aria-label="Search leads by name"
            placeholder="Search by name"
            maxLength={80}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="rounded-full pl-10"
          />
        </div>
        <NativeSelect
          aria-label="Status"
          className="rounded-full"
          value={filters.status}
          onChange={(event) => setParams({ status: event.target.value })}
        >
          <NativeSelectOption value="">Any status</NativeSelectOption>
          {LEAD_STATUSES.map((status) => (
            <NativeSelectOption key={status} value={status}>
              {STATUS_LABELS[status]}
              {data ? ` (${data.status_counts[status]})` : ""}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Type"
          className="rounded-full"
          value={filters.niche}
          onChange={(event) => setParams({ niche: event.target.value })}
        >
          <NativeSelectOption value="">Any type</NativeSelectOption>
          {NICHES.map((niche) => (
            <NativeSelectOption key={niche} value={niche}>
              {NICHE_LABELS[niche]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Area"
          className="max-w-52 rounded-full"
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
              setParams({ q: "", status: "", niche: "", area: "" });
            }}
          >
            Clear
          </Button>
        )}
        {data && (
          <p aria-live="polite" className="ml-auto text-muted-foreground">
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
          <LeadsTable leads={data.items} />
        </div>
      ) : filtered || filters.page > 1 ? (
        <EmptyState title="No leads match" text="Clear the filters, or add this business as a new lead." />
      ) : (
        <EmptyState title="No leads yet" text="Add one business, or bring in a list from a CSV file." />
      )}

      {pages > 1 && (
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
