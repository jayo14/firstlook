"use client";

import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePreviewAction } from "@/lib/queries";
import type { Lead, Preview } from "@/lib/types";

type Action = "live" | "concept" | "unpublish";

const TEXT: Record<Action, { button: string; title: string; text: string; cancel: string; done: string }> = {
  live: {
    button: "Mark as live",
    title: "Mark this site as live?",
    text: "The concept line comes off and Google can list the page. Do this once the deposit has cleared.",
    cancel: "Keep as concept",
    done: "The site is live",
  },
  concept: {
    button: "Return to concept",
    title: "Return this site to a concept?",
    text: "The concept line goes back on, search engines are asked to drop the page, and the lead returns to Deposit paid.",
    cancel: "Keep it live",
    done: "The site is a concept again",
  },
  unpublish: {
    button: "Take offline",
    title: "Take this page offline?",
    text: "Anyone who opens the link will see that the page is not available. You can publish it again at any time.",
    cancel: "Keep it online",
    done: "The page is offline",
  },
};

/** The rarer changes to a published page. Each one is confirmed, because visitors notice it. */
export function LiveSwitch({ lead, preview, blocked }: { lead: Lead; preview: Preview; blocked: boolean }) {
  const run = usePreviewAction(lead.id);
  if (!preview.is_published) return null;
  const actions: Action[] = preview.is_concept
    ? lead.status === "DEPOSIT_PAID"
      ? ["live", "unpublish"]
      : ["unpublish"]
    : ["concept"];
  return (
    <div className="-mx-2 flex flex-wrap gap-1 border-t pt-4">
      {actions.map((action) => (
        <AlertDialog key={action}>
          <AlertDialogTrigger asChild>
            <Button variant={action === "live" ? "secondary" : "ghost"} size="sm" disabled={blocked || run.isPending}>
              {TEXT[action].button}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-[2rem]">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl font-medium tracking-[-0.03em]">
                {TEXT[action].title}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-base">{TEXT[action].text}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{TEXT[action].cancel}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => run.mutate(action, { onSuccess: () => toast.success(TEXT[action].done) })}
              >
                {TEXT[action].button}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ))}
    </div>
  );
}
