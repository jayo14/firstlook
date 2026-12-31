"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { SortableItem, SortableList } from "@/components/app/sortable";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { AiModel, AiProvider } from "@/lib/types";

const MAX_CHOSEN = 10;

export function ModelNotes({ model }: { model: AiModel }) {
  return (
    <span className="flex shrink-0 flex-wrap gap-x-2 text-sm text-muted-foreground">
      {model.missing ? (
        <span className="text-destructive">No longer offered</span>
      ) : (
        <span className={model.free ? "text-[#23452f]" : "text-primary"}>{model.free ? "Free" : "Paid"}</span>
      )}
      {model.images && <span>Reads images</span>}
    </span>
  );
}

/** Choose the models of one provider, and the order they are tried in. */
export function ModelPicker({
  provider,
  saving,
  action,
  onSave,
}: {
  provider: AiProvider;
  saving: boolean;
  action: string;
  onSave: (models: string[]) => void;
}) {
  const [chosen, setChosen] = useState(provider.chosen.filter((model) => !model.missing).map((model) => model.id));
  const [open, setOpen] = useState(false);
  const byId = new Map(provider.models.map((model) => [model.id, model]));
  const others = provider.models.filter((model) => !chosen.includes(model.id));

  return (
    <div className="flex flex-col gap-5">
      <SortableList label="Chosen models" ids={chosen} onOrder={setChosen} className="flex flex-col gap-2">
        {chosen.map((id) => {
          const model = byId.get(id);
          return (
            model && (
              <SortableItem key={id} id={id} label={model.name} className="rounded-2xl bg-card py-1.5 pr-1.5 pl-1">
                <div className="flex min-h-11 items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{model.name}</p>
                    <ModelNotes model={model} />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Leave out ${model.name}`}
                    onClick={() => setChosen(chosen.filter((item) => item !== id))}
                  >
                    <XIcon />
                  </Button>
                </div>
              </SortableItem>
            )
          );
        })}
      </SortableList>
      {others.length > 0 && chosen.length < MAX_CHOSEN && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="self-start">
              <PlusIcon /> Add a model
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-96 max-w-[calc(100vw-3rem)] rounded-3xl p-1.5">
            <Command>
              <CommandInput placeholder="Search models" />
              <CommandList>
                <CommandEmpty>Nothing matches.</CommandEmpty>
                <CommandGroup>
                  {others.map((model) => (
                    <CommandItem
                      key={model.id}
                      value={model.id}
                      className="min-h-11 justify-between gap-3"
                      onSelect={() => {
                        setChosen([...chosen, model.id]);
                        setOpen(false);
                      }}
                    >
                      <span className="min-w-0 break-words">{model.name}</span>
                      <ModelNotes model={model} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
      <Button size="lg" className="self-start" disabled={saving || chosen.length === 0} onClick={() => onSave(chosen)}>
        {saving ? "Saving" : action}
      </Button>
    </div>
  );
}
