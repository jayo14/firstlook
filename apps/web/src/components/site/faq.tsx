import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { QUESTIONS } from "@/components/site/questions";

export function Faq() {
  return (
    <Accordion type="single" collapsible defaultValue="0">
      {QUESTIONS.map(({ question, answer }, index) => (
        <AccordionItem key={question} value={String(index)}>
          <AccordionTrigger className="py-7 text-xl font-medium tracking-[-0.02em] hover:no-underline sm:text-2xl [&>svg]:size-5">
            {question}
          </AccordionTrigger>
          <AccordionContent keepInPage className="max-w-[60ch] pb-8 text-lg leading-relaxed text-muted-foreground">
            {answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
