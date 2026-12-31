"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ModelPicker } from "@/components/app/ai-models";
import { KeyForm } from "@/components/app/key-form";
import { ProviderLogo } from "@/components/app/provider-logo";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAiChange, useAiConnect } from "@/lib/queries";
import type { AiCatalogItem, AiProvider } from "@/lib/types";

/** Connect a provider: choose it, paste a key that is tested, then check the chosen models. */
export function ConnectSheet({
  open,
  onOpenChange,
  catalog,
  connected,
  replacing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalog: AiCatalogItem[];
  connected: string[];
  /** Set to give an already connected provider a new key. */
  replacing?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto rounded-l-3xl border-0 p-2 sm:max-w-lg">
        <Connect
          catalog={catalog}
          connected={connected}
          replacing={catalog.find((item) => item.id === replacing)}
          onDone={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function Connect({
  catalog,
  connected,
  replacing,
  onDone,
}: {
  catalog: AiCatalogItem[];
  connected: string[];
  replacing?: AiCatalogItem;
  onDone: () => void;
}) {
  const [picked, setPicked] = useState(replacing);
  const [saved, setSaved] = useState<AiProvider | null>(null);
  const connect = useAiConnect();

  if (picked && saved) {
    return <Finish item={picked} provider={saved} onDone={onDone} />;
  }
  if (picked) {
    return (
      <KeyForm
        item={picked}
        onBack={replacing ? undefined : () => setPicked(undefined)}
        connect={connect}
        onKey={(key) => connect.mutate({ provider: picked.id, key }, { onSuccess: setSaved })}
        waiting="Asking a few models to answer. This can take up to a minute."
        note={
          picked.keeps_prompts &&
          "With free models, what is sent may be kept or used for training. It is mostly public business details."
        }
      />
    );
  }
  const left = catalog.filter((item) => !connected.includes(item.id));
  return (
    <>
      <SheetHeader className="p-6 pb-2">
        <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">Add an AI provider</SheetTitle>
        <SheetDescription className="text-base">
          Connect two or more. When one is busy or over its limit, FirstLook uses the next.
        </SheetDescription>
      </SheetHeader>
      <ul className="flex flex-col gap-2 p-6">
        {left.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setPicked(item)}
              className="flex w-full items-center gap-4 rounded-3xl bg-card p-4 text-left transition-colors duration-300 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ProviderLogo id={item.id} />
              <span>
                <span className="block text-lg font-medium">{item.name}</span>
                <span className="text-muted-foreground">{item.about}</span>
              </span>
            </button>
          </li>
        ))}
        {left.length === 0 && <li className="text-muted-foreground">Every provider is connected.</li>}
      </ul>
    </>
  );
}

function Finish({ item, provider, onDone }: { item: AiCatalogItem; provider: AiProvider; onDone: () => void }) {
  const change = useAiChange();
  const allPaid = provider.chosen.every((model) => !model.free);
  return (
    <>
      <SheetHeader className="p-6 pb-2">
        <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">{item.name} works</SheetTitle>
        <SheetDescription className="text-base">
          {allPaid
            ? "It has no free models for this key, so these are low-cost ones. You pay the provider for what you use."
            : "These answered and are the best fit. FirstLook tries them from top to bottom."}
        </SheetDescription>
      </SheetHeader>
      <div className="p-6">
        <ModelPicker
          provider={provider}
          saving={change.isPending}
          action="Done"
          onSave={(models) =>
            change.mutate(
              { provider: provider.provider, models },
              {
                onSuccess: () => {
                  toast.success(`${item.name} is connected`);
                  onDone();
                },
              },
            )
          }
        />
      </div>
    </>
  );
}
