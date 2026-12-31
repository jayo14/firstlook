"use client";

import { useState } from "react";

import { ObjectionList } from "@/components/app/objection-list";
import { PageTitle, Panel } from "@/components/app/page-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfile } from "@/lib/queries";

export default function PlaybookPage() {
  const { data: profile } = useProfile();
  const [price, setPrice] = useState("");
  const [deposit, setDeposit] = useState("50");
  const terms = {
    price: Number(price) > 0 ? Number(price) : null,
    depositPercent: Math.min(100, Math.max(1, Number(deposit) || 50)),
    currency: profile?.currency ?? "NGN",
  };
  return (
    <div className="flex flex-col gap-6">
      <PageTitle text="Drafts for the replies you will hear most. Change them until they sound like you.">
        Playbook
      </PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[1.8fr_1fr]">
        <Panel className="py-2 sm:py-2">
          <ObjectionList terms={terms} />
        </Panel>
        <Panel title="Your usual terms">
          <p className="text-muted-foreground">These fill in the drafts on this page.</p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="price">Price for a setup ({terms.currency})</Label>
            <Input
              id="price"
              type="number"
              min={0}
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="deposit">Deposit (%)</Label>
            <Input
              id="deposit"
              type="number"
              min={1}
              max={100}
              value={deposit}
              onChange={(event) => setDeposit(event.target.value)}
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}
