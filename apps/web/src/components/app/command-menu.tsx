"use client";

import { FileUpIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";

import { NAV_LINKS } from "@/components/app/nav-links";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { STATUS_LABELS } from "@/lib/labels";
import { useLeads } from "@/lib/queries";

const ACTIONS = [
  { href: "/app/leads?add=1", label: "Add a lead", icon: PlusIcon },
  { href: "/app/leads/import", label: "Import a CSV", icon: FileUpIcon },
];

export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen((current) => !current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(href: string) {
    setOpen(false);
    setText("");
    router.push(href);
  }

  return (
    <>
      <Button
        variant="outline"
        aria-label="Search everything"
        onClick={() => setOpen(true)}
        className="size-10 border-border px-0 font-normal text-muted-foreground sm:w-56 sm:justify-start sm:px-4"
      >
        <SearchIcon />
        <span className="hidden sm:inline">Search</span>
        <kbd className="ml-auto hidden rounded-md bg-card px-1.5 py-0.5 font-sans text-xs sm:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Find a lead or open a page">
        <CommandInput placeholder="A business, a page or an action" value={text} onValueChange={setText} />
        <CommandList className="max-h-96">
          <CommandEmpty>Nothing matches.</CommandEmpty>
          {open && q.length > 1 && <LeadResults q={q} onPick={go} />}
          <CommandGroup heading="Actions">
            {ACTIONS.map(({ href, label, icon: Icon }) => (
              <CommandItem key={href} onSelect={() => go(href)} className="h-11">
                <Icon /> {label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Pages">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => (
              <CommandItem key={href} onSelect={() => go(href)} className="h-11">
                <Icon /> {label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

function LeadResults({ q, onPick }: { q: string; onPick: (href: string) => void }) {
  const { data } = useLeads({ q, status: "", niche: "", opportunity: "", area: "", page: 1, page_size: 6 });
  if (!data?.items.length) return null;
  return (
    <CommandGroup heading="Leads">
      {data.items.map((lead) => (
        <CommandItem
          key={lead.id}
          value={`${lead.business_name} ${lead.id}`}
          keywords={[q]}
          onSelect={() => onPick(`/app/leads/${lead.id}`)}
          className="h-11"
        >
          <span className="truncate font-medium">{lead.business_name}</span>
          <span className="ml-auto shrink-0 text-muted-foreground">{STATUS_LABELS[lead.status]}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
