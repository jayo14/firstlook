"use client";

import { ChevronDownIcon } from "lucide-react";
import { Fragment } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TRADE_GROUPS } from "@/lib/kinds";
import { TRADE_CHOICE_LABELS } from "@/lib/labels";
import type { TradeChoice } from "@/lib/types";

const ITEM = "min-h-11 rounded-lg text-base";

/** Picks what to search for. Every kind here can pay for a website and would save work with one. */
export function TradeMenu({
  value,
  labelId,
  onChange,
}: {
  value: TradeChoice;
  labelId: string;
  onChange: (trade: TradeChoice) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id="trade"
          type="button"
          variant="outline"
          aria-labelledby={`${labelId} trade`}
          className="h-11 w-full justify-between rounded-xl border-input bg-card px-3.5 text-base font-normal"
        >
          <span className="truncate">{TRADE_CHOICE_LABELS[value]}</span>
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-[min(28rem,var(--radix-dropdown-menu-content-available-height))] w-(--radix-dropdown-menu-trigger-width) min-w-72 rounded-2xl p-1.5"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as TradeChoice)}>
          <DropdownMenuRadioItem value="all" className={ITEM}>
            {TRADE_CHOICE_LABELS.all}
          </DropdownMenuRadioItem>
          {TRADE_GROUPS.map(({ label, trades }) => (
            <Fragment key={label}>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-muted-foreground">{label}</DropdownMenuLabel>
              {trades.map(({ value: trade, gain }) => (
                <DropdownMenuRadioItem
                  key={trade}
                  value={trade}
                  textValue={TRADE_CHOICE_LABELS[trade]}
                  aria-label={TRADE_CHOICE_LABELS[trade]}
                  className={ITEM}
                >
                  <span className="min-w-0">
                    <span className="block leading-snug">{TRADE_CHOICE_LABELS[trade]}</span>
                    <span className="block text-sm leading-snug text-muted-foreground">{gain}</span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </Fragment>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
