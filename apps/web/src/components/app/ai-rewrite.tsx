"use client";

import { SparklesIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useAi, useRewrite } from "@/lib/queries";
import type { Lead, PreviewContent, Rewrite } from "@/lib/types";

export type Copy = Pick<PreviewContent, "headline" | "subheadline" | "about">;

/** `content` must have its blank rows removed. */
export function AiRewrite({
  lead,
  content,
  onCopy,
}: {
  lead: Lead;
  content: PreviewContent;
  onCopy: (copy: Copy) => void;
}) {
  const { data: ai } = useAi();
  const write = useRewrite(lead.id);

  if (ai && ai.connected.length === 0) {
    return (
      <Button asChild variant="outline">
        <Link href="/app/settings?tab=ai">
          <SparklesIcon /> Connect AI
        </Link>
      </Button>
    );
  }
  const { features, capacity, hours, address, coverage } = content;
  // Samples are not facts, so AI must not write about them.
  const items = content.items
    .filter((item) => !item.is_sample)
    .map(({ name, detail, price }) => ({ name, detail, price }));
  const services = content.services.filter((service) => !service.is_sample).map(({ name }) => name);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        disabled={!ai || write.isPending}
        onClick={() =>
          write.mutate(
            { services, coverage, features, items, capacity, hours, address },
            { onSuccess: ({ headline, subheadline, about }: Rewrite) => onCopy({ headline, subheadline, about }) },
          )
        }
      >
        <SparklesIcon /> {write.isPending ? "Writing" : "Rewrite with AI"}
      </Button>
      {write.data && (
        <p className="text-sm text-muted-foreground">
          Written by {write.data.model.split("/").pop()} on {write.data.provider}
        </p>
      )}
    </div>
  );
}
