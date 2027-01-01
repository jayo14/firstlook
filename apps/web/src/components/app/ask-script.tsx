"use client";

import { CopyIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/copy-text";
import { useAi, useScript } from "@/lib/queries";

const IDEAS = {
  call: [
    "A receptionist answered, not the owner",
    "They are busy and want to hang up",
    "They ask where I got the number",
  ],
  message: ["They read it and did not reply", "They ask who I have worked with", "They want to think about it"],
};

/** The person describes the moment, and AI writes the words for it. */
export function AskScript({ leadId, way }: { leadId: string; way: "call" | "message" }) {
  const { data: ai } = useAi();
  const write = useScript(leadId);
  const [situation, setSituation] = useState("");
  const isReady = situation.trim().length >= 3;

  function ask(event: FormEvent) {
    event.preventDefault();
    if (isReady) write.mutate({ way, situation });
  }

  return (
    <section aria-label="Ask for a script" className="order-last flex flex-col gap-4 rounded-3xl bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-medium tracking-[-0.02em]">Ask for a script</h2>
        <p className="text-muted-foreground">Say what is happening, and get the words for it.</p>
      </div>
      {ai && ai.connected.length === 0 ? (
        <Button asChild variant="outline" className="self-start">
          <Link href="/app/settings?tab=ai">
            <SparklesIcon /> Connect AI to use this
          </Link>
        </Button>
      ) : (
        <form onSubmit={ask} className="flex flex-col gap-3">
          <Label htmlFor={`situation-${way}`}>What is happening?</Label>
          <Textarea
            id={`situation-${way}`}
            rows={2}
            maxLength={500}
            value={situation}
            placeholder="He says his brother builds websites"
            onChange={(event) => setSituation(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {IDEAS[way].map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setSituation(idea)}
                className="min-h-10 rounded-full bg-background px-4 py-2 text-left text-[15px] transition-colors hover:text-primary"
              >
                {idea}
              </button>
            ))}
          </div>
          <Button className="self-start" disabled={!ai || !isReady || write.isPending}>
            <SparklesIcon /> {write.isPending ? "Writing" : "Write it"}
          </Button>
        </form>
      )}
      {write.data && (
        <div role="status" className="flex flex-col items-start gap-3">
          <p className="rounded-3xl rounded-bl-md bg-background p-5 leading-relaxed whitespace-pre-wrap">
            {write.data.script}
          </p>
          {write.data.listen_for && <p className="text-muted-foreground">{write.data.listen_for}</p>}
          <Button variant="outline" onClick={() => void copyText(write.data.script, "Script copied")}>
            <CopyIcon /> Copy script
          </Button>
          <p className="text-sm text-muted-foreground">Written by AI. Read it once before you use it.</p>
        </div>
      )}
    </section>
  );
}
