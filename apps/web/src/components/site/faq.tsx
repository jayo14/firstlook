import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const QUESTIONS = [
  {
    question: "Does FirstLook message businesses for me?",
    answer:
      "No. It opens WhatsApp with the message written, and you press send. There is no bulk sending and no bot, so your number is not put at risk by one.",
  },
  {
    question: "Do I have to pay for AI?",
    answer:
      "Only if you want it to write a first draft. You add your own OpenAI, Gemini or OpenRouter key and pay them directly. The key stays in your browser and goes straight to the provider, never to our server.",
  },
  {
    question: "Will a preview show up on Google?",
    answer:
      "Not while it is a concept. The page asks search engines not to list it. That changes only when the business has paid its deposit and you mark the site as live.",
  },
  {
    question: "What if I do not know a detail?",
    answer:
      "Leave it empty and the page leaves it out. FirstLook does not fill gaps with invented prices, reviews or ratings.",
  },
  {
    question: "Can I use my own domain?",
    answer:
      "Not inside FirstLook yet. Previews have a firstlook.app address, and you connect a domain by hand after the deposit.",
  },
];

export function Faq() {
  return (
    <Accordion type="single" collapsible defaultValue="0">
      {QUESTIONS.map(({ question, answer }, index) => (
        <AccordionItem key={question} value={String(index)}>
          <AccordionTrigger className="py-7 text-xl font-medium tracking-[-0.02em] hover:no-underline sm:text-2xl [&>svg]:size-5">
            {question}
          </AccordionTrigger>
          <AccordionContent className="max-w-[60ch] pb-8 text-lg leading-relaxed text-muted-foreground">
            {answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
