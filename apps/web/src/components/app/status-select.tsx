"use client";

import { cn } from "cn";
import { toast } from "sonner";

import { STATUS_STYLES } from "@/components/app/page-parts";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { errorMessage } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/labels";
import { useUpdateLead } from "@/lib/queries";
import { LEAD_STATUSES, type Lead, type LeadStatus } from "@/lib/types";

const DARK: LeadStatus[] = ["REPLIED", "CALL_BOOKED", "LIVE"];

/** Live is missing on purpose: a lead becomes live when its site is marked as live. */
export function StatusSelect({ lead, id }: { lead: Lead; id?: string }) {
  const update = useUpdateLead(lead.id);
  const status = update.isPending ? (update.variables.status ?? lead.status) : lead.status;

  function change(next: LeadStatus) {
    update.mutate({ status: next }, { onError: (error) => toast.error(errorMessage(error)) });
  }

  return (
    <div className={cn(DARK.includes(status) && "[&_svg]:text-white [&_svg]:opacity-80")}>
      <NativeSelect
        id={id}
        aria-label={`Status of ${lead.business_name}`}
        value={status}
        disabled={update.isPending}
        onChange={(event) => change(event.target.value as LeadStatus)}
        className={cn("rounded-full border-transparent font-medium", STATUS_STYLES[status])}
      >
        {LEAD_STATUSES.filter((item) => item !== "LIVE" || lead.status === "LIVE").map((item) => (
          <NativeSelectOption key={item} value={item}>
            {STATUS_LABELS[item]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
