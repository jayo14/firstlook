import Link from "next/link";

import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/labels";
import type { ListedLead, NextStep } from "@/lib/types";

const STEPS: Record<Exclude<NextStep, "wait" | "none">, { label: string; path: string; isQuiet?: boolean }> = {
  send_preview: { label: "Send the preview", path: "/message?kind=first" },
  send_price: { label: "Send the price", path: "/deal" },
  call_back: { label: "Call back now", path: "/call" },
  follow_up: { label: "Follow up today", path: "/message?kind=follow_up" },
  call_again: { label: "Call again today", path: "/call" },
  finish: { label: "Finish the website", path: "/deal" },
  get_deposit: { label: "Ask for the deposit", path: "/deal" },
  call: { label: "Call now", path: "/call" },
  message: { label: "Send a message", path: "/message?kind=opener" },
  check_website: { label: "Check their website", path: "", isQuiet: true },
  give_up: { label: "Archive or try once more", path: "", isQuiet: true },
};

/** The one thing to do next with this lead. It opens the page where it is done. */
export function NextStepButton({ lead }: { lead: ListedLead }) {
  if (lead.next_step === "none") return <span className="text-muted-foreground">Nothing left to do</span>;
  if (lead.next_step === "wait") {
    const day = lead.status === "CALL_BOOKED" ? lead.call_at : lead.follow_up_at;
    const plan = lead.status === "CALL_BOOKED" ? "Call on" : "Wait until";
    return <span className="text-muted-foreground">{day ? `${plan} ${formatDay(day)}` : "Wait for a reply"}</span>;
  }
  const { label, path, isQuiet } = STEPS[lead.next_step];
  return (
    <Button asChild size="sm" variant={isQuiet ? "outline" : "default"} className="h-10 self-start px-5 text-[15px]">
      <Link
        href={lead.next_step === "give_up" ? "/app/follow-ups" : `/app/leads/${lead.id}${path}`}
        aria-label={`${label}, ${lead.business_name}`}
      >
        {label}
      </Link>
    </Button>
  );
}
