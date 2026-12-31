"use client";

import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ModelPicker } from "@/components/app/ai-models";
import { FormField } from "@/components/app/form-field";
import { ProviderLogo } from "@/components/app/provider-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError, errorMessage } from "@/lib/api";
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

  if (picked && saved) {
    return <Finish item={picked} provider={saved} onDone={onDone} />;
  }
  if (picked) {
    return <KeyForm item={picked} onBack={replacing ? undefined : () => setPicked(undefined)} onSaved={setSaved} />;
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

function KeyForm({
  item,
  onBack,
  onSaved,
}: {
  item: AiCatalogItem;
  onBack?: () => void;
  onSaved: (provider: AiProvider) => void;
}) {
  const connect = useAiConnect();
  const fields = connect.error instanceof ApiError ? connect.error.fields : {};
  const error = connect.error ? (fields.key ?? errorMessage(connect.error)) : undefined;

  // The key stays in the input only, and is dropped as soon as the form closes.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get("key") ?? "");
    connect.mutate({ provider: item.id, key }, { onSuccess: onSaved });
  }

  return (
    <>
      <SheetHeader className="gap-4 p-6 pb-2">
        {onBack && (
          <Button variant="ghost" className="-ml-4 self-start" onClick={onBack}>
            <ArrowLeftIcon /> Back
          </Button>
        )}
        <ProviderLogo id={item.id} className="size-14" />
        <div className="flex flex-col gap-1.5">
          <SheetTitle className="text-2xl font-medium tracking-[-0.04em]">{item.name}</SheetTitle>
          <SheetDescription className="text-base">{item.about}</SheetDescription>
        </div>
      </SheetHeader>
      <form method="post" onSubmit={submit} autoComplete="off" className="flex flex-col gap-5 p-6">
        <FormField
          id="ai-key"
          label="Key"
          error={error}
          hint="It is encrypted before it is saved. After that, only its last four characters are shown."
        >
          {(field) => (
            <Input
              {...field}
              name="key"
              type="password"
              required
              autoComplete="off"
              spellCheck={false}
              maxLength={400}
            />
          )}
        </FormField>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" disabled={connect.isPending}>
            {connect.isPending ? "Testing" : "Test and save"}
          </Button>
          <Button asChild size="lg" variant="ghost">
            <a href={item.keys_url} target="_blank" rel="noopener noreferrer">
              Get a key <ExternalLinkIcon />
            </a>
          </Button>
        </div>
        {connect.isPending && (
          <p role="status" className="text-muted-foreground">
            Asking a few models to answer. This can take up to a minute.
          </p>
        )}
        <div className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>Make a separate key for FirstLook, with a spending limit if {item.name} offers one.</p>
          {item.keeps_prompts && (
            <p>
              With free models, what is sent may be kept or used for training. It is mostly public business details.
            </p>
          )}
        </div>
      </form>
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
