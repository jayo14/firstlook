"use client";

import { DownloadIcon, MoreHorizontalIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { PaymentSheet } from "@/components/app/payment-form";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApiError, errorMessage } from "@/lib/api";
import { formatMoney, PAYMENT_LABELS } from "@/lib/labels";
import { useDeletePayment, useMovePayment } from "@/lib/queries";
import { PAYMENT_STATUSES, type Payment, type PaymentStatus } from "@/lib/types";

const STYLES: Record<PaymentStatus, string> = {
  DRAFT: "ring-1 ring-inset ring-input",
  SENT: "bg-secondary",
  DEPOSIT_PAID: "bg-[#dbe6dc] text-[#23452f]",
  PAID_IN_FULL: "bg-[#2c5a3c] text-white",
};

const NEXT: Record<PaymentStatus, { to: PaymentStatus; label: string } | null> = {
  DRAFT: { to: "SENT", label: "Mark as sent" },
  SENT: { to: "DEPOSIT_PAID", label: "Deposit received" },
  DEPOSIT_PAID: { to: "PAID_IN_FULL", label: "Paid in full" },
  PAID_IN_FULL: null,
};

export function PaymentCard({ payment, showLead = false }: { payment: Payment; showLead?: boolean }) {
  const [editing, setEditing] = useState(false);
  const move = useMovePayment(payment.id);
  const remove = useDeletePayment(payment.id);
  const { status, currency } = payment;
  // With no balance left after the deposit, the deposit is the whole payment.
  const next = status === "SENT" && payment.balance === 0 ? NEXT.DEPOSIT_PAID : NEXT[status];
  const index = PAYMENT_STATUSES.indexOf(status);
  const previous =
    status === "PAID_IN_FULL" && payment.balance === 0 ? "SENT" : index > 0 ? PAYMENT_STATUSES[index - 1] : null;
  const busy = move.isPending || remove.isPending;

  function change(to: PaymentStatus) {
    move.mutate(to, {
      onError: (error) => {
        const needsDetails = error instanceof ApiError && error.code === "no_payment_details";
        toast.error(errorMessage(error), {
          action: needsDetails
            ? { label: "Open Settings", onClick: () => window.open("/app/settings?tab=payments", "_self") }
            : undefined,
        });
      },
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-4 border-b py-4 last:border-0">
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-2.5">
          {showLead ? (
            <Link href={`/app/leads/${payment.lead_id}/deal`} className="font-medium">
              {payment.business_name}
            </Link>
          ) : (
            <span className="font-medium">Request {payment.number}</span>
          )}
          <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${STYLES[status]}`}>
            {PAYMENT_LABELS[status]}
          </span>
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {showLead && `Request ${payment.number}. `}
          {payment.scope.split("\n")[0]}
        </p>
      </div>
      <dl className="flex gap-6 text-sm">
        {(
          [
            ["Total", payment.total],
            ["Deposit", payment.deposit],
            ["Balance", payment.balance],
          ] as const
        ).map(([label, amount]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-base font-medium tabular-nums">{formatMoney(amount, currency)}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-1">
        {next && (
          <Button variant={status === "DRAFT" ? "default" : "outline"} disabled={busy} onClick={() => change(next.to)}>
            {next.label}
          </Button>
        )}
        <Button asChild variant="ghost" size="icon" aria-label={`Download request ${payment.number} as a PDF`}>
          <a href={`/api/payments/${payment.id}/pdf`} download>
            <DownloadIcon />
          </a>
        </Button>
        {previous && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" disabled={busy} aria-label={`More for request ${payment.number}`}>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-2xl p-1.5">
              <DropdownMenuItem className="h-10 rounded-xl" onSelect={() => change(previous)}>
                Move back to {PAYMENT_LABELS[previous].toLowerCase()}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {status === "DRAFT" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" disabled={busy} aria-label={`More for request ${payment.number}`}>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="rounded-2xl p-1.5 [&_[role=menuitem]]:h-10 [&_[role=menuitem]]:rounded-xl"
            >
              <DropdownMenuItem onSelect={() => setEditing(true)}>Edit</DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() =>
                  remove.mutate(undefined, {
                    onSuccess: () => toast.success("Draft deleted"),
                    onError: (error) => toast.error(errorMessage(error)),
                  })
                }
              >
                Delete draft
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <PaymentSheet
        open={editing}
        onOpenChange={setEditing}
        leadId={payment.lead_id}
        payment={payment}
        defaults={payment}
      />
    </li>
  );
}
