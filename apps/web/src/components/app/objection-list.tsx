"use client";

import { CopyIcon } from "lucide-react";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy-text";
import { fillReply, OBJECTIONS, type Terms } from "@/lib/playbook";

export function ObjectionList({ terms }: { terms: Terms }) {
  return (
    <Accordion type="single" collapsible defaultValue={OBJECTIONS[0].id}>
      {OBJECTIONS.map(({ id, theySay, advice, reply }) => {
        const text = fillReply(reply, terms);
        return (
          <AccordionItem key={id} value={id}>
            <AccordionTrigger className="py-4 text-lg font-medium tracking-[-0.02em] hover:no-underline">
              “{theySay}”
            </AccordionTrigger>
            <AccordionContent className="flex flex-col items-start gap-4 pb-6 text-base">
              <p className="text-muted-foreground">{advice}</p>
              <p className="rounded-3xl rounded-bl-md bg-background p-5 leading-relaxed">{text}</p>
              <Button variant="outline" onClick={() => void copyText(text, "Reply copied")}>
                <CopyIcon /> Copy reply
              </Button>
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}
