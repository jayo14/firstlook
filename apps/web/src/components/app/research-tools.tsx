"use client";

import { MoreHorizontalIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { KeyForm } from "@/components/app/key-form";
import { LoadFailed } from "@/components/app/page-parts";
import { ProviderLogo } from "@/components/app/provider-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToolAction, useToolConnect, useTools } from "@/lib/queries";
import type { ResearchTool, ToolKey } from "@/lib/types";

export function ResearchTools() {
  const { data, error, refetch } = useTools();
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-40 rounded-3xl" aria-label="Loading" />;
  return (
    <ul aria-label="Research tools" className="flex flex-col gap-3">
      {data.map((tool) => (
        <Tool key={tool.id} tool={tool} />
      ))}
    </ul>
  );
}

function describe({ key_hint, credits_left }: ToolKey): string {
  const credits = credits_left === null ? "" : `. ${credits_left.toLocaleString("en-GB")} credits left`;
  return `Key ending in ${key_hint}${credits}`;
}

function Tool({ tool }: { tool: ResearchTool }) {
  const [open, setOpen] = useState(false);
  const action = useToolAction(tool.id);
  const { key, name } = tool;
  const isEmpty = key?.credits_left === 0;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-4 rounded-3xl bg-card p-4">
      <ProviderLogo id={tool.id} />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-lg font-medium">{name}</h3>
          {key && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${key.refused || isEmpty ? "bg-[#f3e1d7] text-[#74300f]" : "bg-[#dbe6dc] text-[#23452f]"}`}
            >
              {action.isPending ? "Testing" : key.refused ? "Key refused" : isEmpty ? "No credits left" : "Working"}
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{key ? describe(key) : tool.about}</p>
      </div>
      {!key && (
        <Button variant="outline" aria-label={`Add the ${name} key`} onClick={() => setOpen(true)}>
          Add key
        </Button>
      )}
      {key?.refused && <Button onClick={() => setOpen(true)}>Replace the key</Button>}
      {key && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" disabled={action.isPending} aria-label={`More for ${name}`}>
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="rounded-2xl p-1.5 [&_[role=menuitem]]:h-10 [&_[role=menuitem]]:rounded-xl"
          >
            <DropdownMenuItem
              onSelect={() => action.mutate("test", { onSuccess: () => toast.success(`${name} answered`) })}
            >
              Test again
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setOpen(true)}>Replace the key</DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => action.mutate("remove", { onSuccess: () => toast.success(`${name} was removed`) })}
            >
              Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 overflow-y-auto rounded-l-3xl border-0 p-2 sm:max-w-lg">
          <ToolKeyForm tool={tool} onDone={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </li>
  );
}

function ToolKeyForm({ tool, onDone }: { tool: ResearchTool; onDone: () => void }) {
  const connect = useToolConnect();
  return (
    <KeyForm
      item={tool}
      connect={connect}
      waiting="Checking the key. This costs no credits."
      onKey={(key) =>
        connect.mutate(
          { tool: tool.id, key },
          {
            onSuccess: () => {
              toast.success(`${tool.name} is connected`);
              onDone();
            },
          },
        )
      }
    />
  );
}
