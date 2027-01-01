"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";

import { GoogleRating } from "@/components/app/google-rating";
import { LeadSide } from "@/components/app/lead-side";
import { PhotoGrid } from "@/components/app/photo-grid";
import { WebsiteCheck } from "@/components/app/website-check";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { errorMessage } from "@/lib/api";
import { CHECKS } from "@/lib/labels";
import { useLead, useUpdateLead } from "@/lib/queries";
import type { Checks, Lead } from "@/lib/types";

function evidenceLink(key: keyof Checks, lead: Lead): { href: string; label: string } | null {
  if (key === "no_site") {
    const query = encodeURIComponent(`${lead.business_name} ${lead.area}`);
    return { href: `https://www.google.com/search?q=${query}`, label: "Search Google" };
  }
  return key === "wa_verified" && lead.phone ? { href: `https://wa.me/${lead.phone}`, label: "Open the chat" } : null;
}

export default function CheckPage() {
  const { id } = useParams<{ id: string }>();
  const { data: lead } = useLead(id);
  const update = useUpdateLead(id);
  if (!lead) return null;

  // Show the tick at once, and fall back to the saved value if saving fails.
  const checks = (update.isPending && update.variables.verification_checks) || lead.verification_checks;
  // Without a phone number there is nothing to look for on WhatsApp.
  const needed = CHECKS.filter(({ key }) => key !== "wa_verified" || lead.phone);
  const left = needed.filter(({ key }) => !checks[key]).length;

  function toggle(key: keyof Checks, on: boolean) {
    update.mutate(
      { verification_checks: { ...checks, [key]: on } },
      { onError: (error) => toast.error(errorMessage(error)) },
    );
  }

  return (
    <div className="grid items-start gap-10 xl:grid-cols-[1.8fr_1fr] xl:gap-14">
      <div className="flex flex-col gap-10">
        <WebsiteCheck lead={lead} />
        <GoogleRating lead={lead} />
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium tracking-[-0.02em]">Confirm these before you write</h2>
          <ul>
            {needed.map(({ key, label, hint }) => {
              const link = evidenceLink(key, lead);
              return (
                <li key={key} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b py-4 last:border-0">
                  <label htmlFor={key} className="flex min-w-60 flex-1 cursor-pointer items-center gap-4">
                    <Checkbox
                      id={key}
                      checked={checks[key]}
                      onCheckedChange={(on) => toggle(key, on === true)}
                      className="size-6 rounded-[0.5rem] [&_svg]:size-4"
                    />
                    <span>
                      <span className="block font-medium">{label}</span>
                      <span className="text-muted-foreground">{hint}</span>
                    </span>
                  </label>
                  {link && (
                    <Button asChild variant="outline">
                      <a href={link.href} target="_blank" rel="noopener noreferrer">
                        {link.label}
                      </a>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button asChild size="lg">
              <Link href={`/app/leads/${id}/preview`}>Go to the preview</Link>
            </Button>
            <p aria-live="polite" className="text-muted-foreground">
              {left === 0 ? "Everything is confirmed." : `${left} left to confirm. You can make the preview now.`}
            </p>
          </div>
        </section>
        <PhotoGrid leadId={id} />
      </div>
      <LeadSide key={lead.id} lead={lead} />
    </div>
  );
}
