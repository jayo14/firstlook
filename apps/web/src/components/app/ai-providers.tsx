"use client";

import { MoreHorizontalIcon, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ConnectSheet } from "@/components/app/ai-connect";
import { ModelNotes, ModelPicker } from "@/components/app/ai-models";
import { LoadFailed } from "@/components/app/page-parts";
import { ProviderLogo } from "@/components/app/provider-logo";
import { SortableItem, SortableList } from "@/components/app/sortable";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAi, useAiChange, useAiOrder, useAiRecheck, useAiRemove } from "@/lib/queries";
import type { AiProvider } from "@/lib/types";

const OLD_KEY = "firstlook-ai-key";

/** Earlier versions kept one key in the browser. It is deleted, never uploaded. */
function useOldKeyRemoved(): boolean {
  const [removed, setRemoved] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(OLD_KEY) === null) return;
    const had = localStorage.getItem(OLD_KEY)?.includes('"key"') ?? false;
    localStorage.removeItem(OLD_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser after loading
    setRemoved(had);
  }, []);
  return removed;
}

export function AiProviders() {
  const { data, error, refetch } = useAi();
  const order = useAiOrder();
  const [sheet, setSheet] = useState<{ open: boolean; visit: number; replacing?: string }>({ open: false, visit: 0 });
  // Each opening starts from the first step, even while the last one is still sliding away.
  const openSheet = (replacing?: string) => setSheet(({ visit }) => ({ open: true, visit: visit + 1, replacing }));
  const oldKeyRemoved = useOldKeyRemoved();
  if (error) return <LoadFailed error={error} retry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-40 rounded-3xl" aria-label="Loading" />;
  const { catalog, connected } = data;
  const nameOf = (id: string) => catalog.find((item) => item.id === id)?.name ?? id;

  return (
    <div className="flex flex-col gap-5">
      {oldKeyRemoved && (
        <p role="note" className="rounded-3xl bg-secondary p-5">
          Keys are now kept encrypted in your account, so AI can work on every device. The old key was removed from this
          browser. Add it again here.
        </p>
      )}
      {connected.length > 0 && (
        <SortableList
          label="AI providers"
          ids={connected.map((item) => item.provider)}
          onOrder={(ids) => order.mutate(ids)}
          className="flex flex-col gap-3"
        >
          {connected.map((item) => (
            <Connected
              key={item.provider}
              provider={item}
              name={nameOf(item.provider)}
              onReplace={() => openSheet(item.provider)}
            />
          ))}
        </SortableList>
      )}
      {connected.length === 0 && (
        <p className="max-w-[56ch] text-muted-foreground">
          Nothing is connected yet. Groq and Google Gemini are free to start with, and need no card.
        </p>
      )}
      <Button variant={connected.length ? "outline" : "default"} className="self-start" onClick={() => openSheet()}>
        <PlusIcon /> Add a provider
      </Button>
      <ConnectSheet
        key={sheet.visit}
        open={sheet.open}
        // A sheet that is still closing must not close the one opened after it.
        onOpenChange={(open) => setSheet((now) => (now.visit === sheet.visit ? { ...now, open } : now))}
        catalog={catalog}
        connected={connected.map((item) => item.provider)}
        replacing={sheet.replacing}
      />
    </div>
  );
}

function stateOf({ enabled, refused, resting_seconds: rest }: AiProvider): { text: string; className: string } {
  if (!enabled) return { text: "Turned off", className: "bg-secondary" };
  if (refused) return { text: "Key refused", className: "bg-[#f3e1d7] text-[#74300f]" };
  if (rest > 0) return { text: `Resting, back in ${Math.ceil(rest / 60)} min`, className: "bg-secondary" };
  return { text: "Working", className: "bg-[#dbe6dc] text-[#23452f]" };
}

function Connected({ provider, name, onReplace }: { provider: AiProvider; name: string; onReplace: () => void }) {
  const [choosing, setChoosing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const change = useAiChange();
  const recheck = useAiRecheck();
  const remove = useAiRemove();
  const state = stateOf(provider);
  const id = provider.provider;
  const busy = change.isPending || recheck.isPending || remove.isPending;

  return (
    <SortableItem id={id} label={name} className="rounded-3xl bg-card py-4 pr-4 pl-1.5">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <ProviderLogo id={id} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="text-lg font-medium">{name}</h3>
              <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${state.className}`}>
                {recheck.isPending ? "Testing" : state.text}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">Key ending in {provider.key_hint}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" disabled={busy} aria-label={`More for ${name}`}>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="rounded-2xl p-1.5 [&_[role=menuitem]]:h-10 [&_[role=menuitem]]:rounded-xl"
            >
              <DropdownMenuItem
                onSelect={() => recheck.mutate(id, { onSuccess: () => toast.success(`${name} answered`) })}
              >
                Test again
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onReplace}>Replace the key</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => change.mutate({ provider: id, enabled: !provider.enabled })}>
                {provider.enabled ? "Turn off" : "Turn on"}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(true)}>
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <ol className="flex flex-col gap-1.5">
          {provider.chosen.map((model, index) => (
            <li key={model.id} className="flex flex-wrap items-baseline gap-x-3">
              <span className="min-w-0 break-words">
                <span className="mr-2 text-muted-foreground tabular-nums">{index + 1}</span>
                {model.name}
              </span>
              <ModelNotes model={model} />
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          {provider.refused && <Button onClick={onReplace}>Replace the key</Button>}
          <Button variant="outline" onClick={() => setChoosing(true)}>
            Change models
          </Button>
        </div>
      </div>

      <Sheet open={choosing} onOpenChange={setChoosing}>
        <SheetContent className="w-full gap-0 overflow-y-auto rounded-l-3xl border-0 p-2 sm:max-w-lg">
          <SheetHeader className="p-6 pb-2">
            <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">{name} models</SheetTitle>
            <SheetDescription className="text-base">FirstLook tries them from top to bottom.</SheetDescription>
          </SheetHeader>
          <div className="p-6">
            <ModelPicker
              provider={provider}
              saving={change.isPending}
              action="Save models"
              onSave={(models) => change.mutate({ provider: id, models }, { onSuccess: () => setChoosing(false) })}
            />
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent className="rounded-[2rem]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-medium tracking-[-0.03em]">Remove {name}?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              Its key is deleted from FirstLook now. To stop the key everywhere, delete it at {name} too.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => remove.mutate(id, { onSuccess: () => toast.success(`${name} was removed`) })}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SortableItem>
  );
}
