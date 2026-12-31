"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState, LoadFailed, PageTitle } from "@/components/app/page-parts";
import { PaymentCard } from "@/components/app/payment-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMoney, PAYMENT_LABELS } from "@/lib/labels";
import { useDashboard, usePayments } from "@/lib/queries";
import { PAYMENT_STATUSES, type PaymentStatus } from "@/lib/types";

export default function PaymentsPage() {
  const { data: payments, error, refetch } = usePayments();
  const { data: dashboard } = useDashboard();
  const [filter, setFilter] = useState<PaymentStatus | "ALL">("ALL");
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  const shown = payments?.filter((payment) => filter === "ALL" || payment.status === filter);
  const money = dashboard?.money.filter((total, index) => index === 0 || total.collected || total.pending);
  return (
    <div className="flex flex-col gap-6">
      <PageTitle text="Requests you made for clients. FirstLook keeps the record, and the money goes straight to you.">
        Payments
      </PageTitle>
      {!payments || !shown ? (
        <Skeleton className="h-80 rounded-3xl" aria-label="Loading" />
      ) : payments.length === 0 ? (
        <EmptyState
          title="No payment requests yet"
          text="Open a lead that said yes, go to its Deal tab, and make a request with a deposit."
        >
          <Button asChild>
            <Link href="/app/leads?status=REPLIED">See who replied</Link>
          </Button>
        </EmptyState>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {money?.map((total) => (
              <div key={total.currency} className="flex gap-10">
                <div>
                  <dt className="text-muted-foreground">Collected</dt>
                  <dd className="text-2xl font-medium tracking-[-0.03em] tabular-nums">
                    {formatMoney(total.collected, total.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Still to come</dt>
                  <dd className="text-2xl font-medium tracking-[-0.03em] tabular-nums">
                    {formatMoney(total.pending, total.currency)}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
          <Tabs value={filter} onValueChange={(value) => setFilter(value as PaymentStatus | "ALL")}>
            <TabsList className="h-11! max-w-full [scrollbar-width:none] justify-start overflow-x-auto rounded-full bg-transparent p-0">
              {(["ALL", ...PAYMENT_STATUSES] as const).map((value) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="h-full flex-none rounded-full px-4 text-[15px] shadow-none data-[state=active]:bg-foreground data-[state=active]:text-background"
                >
                  {value === "ALL" ? "All" : PAYMENT_LABELS[value]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {shown.length ? (
            <ul>
              {shown.map((payment) => (
                <PaymentCard key={payment.id} payment={payment} showLead />
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No requests at this stage.</p>
          )}
        </>
      )}
    </div>
  );
}
