"use client";

import { PlusIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { LiveSwitch } from "@/components/app/live-switch";
import { Panel } from "@/components/app/page-parts";
import { PaymentCard } from "@/components/app/payment-card";
import { PaymentSheet } from "@/components/app/payment-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api";
import { CURRENCY_LABELS } from "@/lib/labels";
import { useLead, usePayments, usePreview, useUpdateLead } from "@/lib/queries";
import { CURRENCIES, type Currency, type Lead } from "@/lib/types";

export default function DealPage() {
  const { id } = useParams<{ id: string }>();
  const { data: lead } = useLead(id);
  if (!lead) return null;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.8fr_1fr]">
      <Payments lead={lead} />
      <div className="flex flex-col gap-6">
        <Value key={`${lead.deal_value}-${lead.currency}`} lead={lead} />
        <Handover lead={lead} />
      </div>
    </div>
  );
}

function Payments({ lead }: { lead: Lead }) {
  const { data: payments } = usePayments(lead.id);
  const [creating, setCreating] = useState(false);
  return (
    <Panel
      title="Payment requests"
      action={
        <Button variant={payments?.length ? "outline" : "default"} onClick={() => setCreating(true)}>
          <PlusIcon /> New request
        </Button>
      }
    >
      {!payments ? (
        <Skeleton className="h-24 rounded-2xl" aria-label="Loading" />
      ) : payments.length === 0 ? (
        <p className="max-w-[56ch] text-muted-foreground">
          When they say yes, make a request with your price, the deposit and how to pay you. It becomes a PDF with your
          name or logo on it.
        </p>
      ) : (
        <ul>
          {payments.map((payment) => (
            <PaymentCard key={payment.id} payment={payment} />
          ))}
        </ul>
      )}
      <PaymentSheet
        open={creating}
        onOpenChange={setCreating}
        leadId={lead.id}
        defaults={{
          client_name: lead.business_name,
          scope: "",
          currency: lead.currency,
          total: lead.deal_value,
          deposit_percent: 50,
        }}
      />
    </Panel>
  );
}

function Value({ lead }: { lead: Lead }) {
  const [value, setValue] = useState(lead.deal_value === null ? "" : String(lead.deal_value));
  const [currency, setCurrency] = useState<Currency>(lead.currency);
  const update = useUpdateLead(lead.id);
  const amount = value.trim() === "" ? null : Number(value);
  const changed = amount !== lead.deal_value || currency !== lead.currency;

  return (
    <Panel title="What this deal is worth">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          update.mutate(
            { deal_value: amount, currency },
            {
              onSuccess: () => toast.success("Value saved"),
              onError: (error) => toast.error(errorMessage(error)),
            },
          );
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            aria-label="Deal value"
            min={0}
            step={0.01}
            inputMode="decimal"
            placeholder="Not set"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <NativeSelect
            aria-label="Currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as Currency)}
          >
            {CURRENCIES.map((code) => (
              <NativeSelectOption key={code} value={code}>
                {CURRENCY_LABELS[code]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Button variant="outline" className="self-start" disabled={!changed || update.isPending}>
          Save value
        </Button>
      </form>
    </Panel>
  );
}

function Handover({ lead }: { lead: Lead }) {
  const { data: preview } = usePreview(lead.id);
  const [notes, setNotes] = useState(lead.handover_notes);
  const update = useUpdateLead(lead.id);
  const isPaid = lead.status === "DEPOSIT_PAID" || lead.status === "COMPLETED";
  const changed = notes.trim() !== lead.handover_notes;
  return (
    <Panel title="Handover">
      <p className="text-muted-foreground">
        {preview && !preview.is_concept
          ? "The site is the client's own. The concept label and your details are off."
          : isPaid
            ? "The deposit is in. Hand the site over when it is ready."
            : "After the deposit, you can take the concept label off here."}
      </p>
      {preview && <LiveSwitch lead={lead} preview={preview} blocked={false} />}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="handover">Domain and access notes</Label>
        <Textarea
          id="handover"
          rows={4}
          maxLength={4000}
          placeholder="Domain name, where it is registered, who has access. Do not write passwords here."
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() =>
            changed &&
            update.mutate({ handover_notes: notes }, { onError: (error) => toast.error(errorMessage(error)) })
          }
          aria-describedby="handover-state"
        />
        <p id="handover-state" aria-live="polite" className="text-sm text-muted-foreground">
          {update.isPending ? "Saving" : changed ? "Not saved" : "Saved"}
        </p>
      </div>
    </Panel>
  );
}
