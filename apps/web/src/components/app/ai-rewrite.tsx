"use client";

import { useMutation } from "@tanstack/react-query";
import { SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { AiError, collectFacts, writeCopy, type Copy } from "@/lib/ai";
import type { Lead, PreviewContent } from "@/lib/types";
import { useAiKey } from "@/stores/ai-key";

export function AiRewrite({
  lead,
  content,
  onCopy,
}: {
  lead: Lead;
  content: PreviewContent;
  onCopy: (copy: Copy) => void;
}) {
  const saved = useAiKey((state) => state.saved);
  useEffect(() => void useAiKey.persist.rehydrate(), []);
  const write = useMutation({
    mutationFn: async () => {
      if (!saved) throw new AiError("Add your AI key in Settings first.");
      return writeCopy(saved, collectFacts(lead, content));
    },
    onSuccess: onCopy,
    onError: (error) =>
      toast.error(error instanceof AiError ? error.message : "The AI could not write this. Try again."),
  });

  if (!saved) {
    return (
      <Button asChild variant="outline">
        <Link href="/app/settings?tab=ai">
          <SparklesIcon /> Add an AI key
        </Link>
      </Button>
    );
  }
  return (
    <Button variant="outline" disabled={write.isPending} onClick={() => write.mutate()}>
      <SparklesIcon /> {write.isPending ? "Writing" : "Rewrite with AI"}
    </Button>
  );
}
