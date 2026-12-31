"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, errorMessage } from "@/lib/api";
import { CURRENCY_LABELS, formatMoney } from "@/lib/labels";
import { useSavePayment, type PaymentInput } from "@/lib/queries";
import { CURRENCIES, type Currency, type Payment } from "@/lib/types";

type Defaults = Pick<PaymentInput, "client_name" | "scope" | "currency" | "deposit_percent"> & { total: number | null };

export function PaymentSheet({
  open,
  onOpenChange,
  leadId,
  payment,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  payment?: Payment;
  defaults: Defaults;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto rounded-l-3xl border-0 p-2 sm:max-w-lg">
        <SheetHeader className="p-6 pb-2">
          <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">
            {payment ? `Edit request ${payment.number}` : "New payment request"}
          </SheetTitle>
          <SheetDescription className="text-base">
            You download it as a PDF and send it yourself. The money goes straight to you.
          </SheetDescription>
        </SheetHeader>
        <PaymentForm leadId={leadId} payment={payment} defaults={defaults} onDone={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

function PaymentForm({
  leadId,
  payment,
  defaults,
  onDone,
}: {
  leadId: string;
  payment?: Payment;
  defaults: Defaults;
  onDone: () => void;
}) {
  const [client, setClient] = useState(defaults.client_name);
  const [scope, setScope] = useState(defaults.scope);
  const [currency, setCurrency] = useState<Currency>(defaults.currency);
  const [total, setTotal] = useState(defaults.total ? String(defaults.total) : "");
  const [percent, setPercent] = useState(String(defaults.deposit_percent));
  const save = useSavePayment(leadId, payment?.id);
  const fields = save.error instanceof ApiError ? save.error.fields : {};
  const deposit = Math.round(Number(total) * Number(percent)) / 100;

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(
      { client_name: client, scope, currency, total: Number(total), deposit_percent: Number(percent) },
      {
        onSuccess: () => {
          toast.success("Payment request saved");
          onDone();
        },
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 p-6">
      <FormField id="client" label="Client" error={fields.client_name}>
        {(field) => (
          <Input
            {...field}
            required
            maxLength={100}
            value={client}
            onChange={(event) => setClient(event.target.value)}
          />
        )}
      </FormField>
      <FormField id="scope" label="What you will do" error={fields.scope}>
        {(field) => (
          <Textarea
            {...field}
            required
            rows={4}
            maxLength={1000}
            placeholder={"One-page website\nPhoto gallery\nYour own domain name"}
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          />
        )}
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="total" label="Total" error={fields.total}>
          {(field) => (
            <Input
              {...field}
              type="number"
              required
              min={0.01}
              step={0.01}
              inputMode="decimal"
              value={total}
              onChange={(event) => setTotal(event.target.value)}
            />
          )}
        </FormField>
        <FormField id="currency" label="Currency" error={fields.currency}>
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
      <FormField
        id="deposit"
        label="Deposit (%)"
        error={fields.deposit_percent}
        hint={
          deposit > 0
            ? `They pay ${formatMoney(deposit, currency)} to start, and ${formatMoney(Number(total) - deposit, currency)} when it is live.`
            : "The part they pay before you start."
        }
      >
        {(field) => (
          <Input
            {...field}
            type="number"
            required
            min={1}
            max={100}
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
          />
        )}
      </FormField>
      {save.error && Object.keys(fields).length === 0 && (
        <p role="alert" className="text-destructive">
          {errorMessage(save.error)}
        </p>
      )}
      <Button size="lg" disabled={save.isPending}>
        {save.isPending ? "Saving" : "Save request"}
      </Button>
    </form>
  );
}
