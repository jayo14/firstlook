import { formatMoney } from "@/lib/labels";
import type { Currency } from "@/lib/types";

export type Objection = { id: string; theySay: string; advice: string; reply: string };

/** Drafts for the replies people get most. Words in [brackets] are filled in, or left for the user. */
export const OBJECTIONS: Objection[] = [
  {
    id: "price",
    theySay: "How much?",
    advice: "Give one price and what it covers. A range invites a longer talk about price.",
    reply:
      "It is [price] for the full setup. That covers the page you saw with your real photos, your own domain name and the WhatsApp button. You pay [deposit] to start and the rest when it is live. Shall I send the payment details?",
  },
  {
    id: "instagram",
    theySay: "I already have Instagram",
    advice: "Agree first. The website works with their page, not against it.",
    reply:
      "That is good, keep posting there. The website helps the people who search for you on Google and are not on Instagram. It can link to your page, so one brings people to the other. Can I show you how it would look with your own photos?",
  },
  {
    id: "later",
    theySay: "Send it later, I am busy",
    advice: "Offer a day, so there is a next step.",
    reply:
      "No problem. Is Thursday better for you, or should I message you early next week? The preview stays online until then.",
  },
  {
    id: "expensive",
    theySay: "That is too expensive",
    advice: "Do not drop the price first. Make the start smaller.",
    reply:
      "I understand. We can start with one page and add the rest when it has brought you customers. You only pay [deposit] now. Would that work for you?",
  },
  {
    id: "someone",
    theySay: "I have someone who does that",
    advice: "Do not compete with a cousin. Leave the door open.",
    reply:
      "That is fine. You are welcome to show them the preview, it may save them time. If it is not ready by the end of the month, message me and I will finish it.",
  },
  {
    id: "trust",
    theySay: "How do I know you are real?",
    advice: "Give them a way to check you, and take the risk off the deposit.",
    reply:
      "Fair question. This is my own number, and you can call me now. You can also see the page working before you pay anything. I start the full setup when you pay [deposit], and you pay the rest only when it is live.",
  },
  {
    id: "need",
    theySay: "I do not need a website",
    advice: "Ask how people find them now. Let them name the gap.",
    reply:
      "Maybe not. Can I ask how new customers find you now? If most of them search online or ask for a location and photos, one link that answers them saves you a lot of messages.",
  },
  {
    id: "no",
    theySay: "I am not interested",
    advice: "Take it kindly and stop. Archive the lead, so you do not write to them again by mistake.",
    reply: "No problem, and thank you for telling me. I wish you all the best with the business.",
  },
  {
    id: "free",
    theySay: "Can you do it for free first?",
    advice: "The preview was the free part. Say so kindly.",
    reply:
      "The preview you opened is the free part, so you could see it before paying. To make it yours, with your photos and your own name on it, it is [price]. You start with [deposit].",
  },
];

export type Terms = { price: number | null; depositPercent: number; currency: Currency };

export function fillReply(reply: string, { price, depositPercent, currency }: Terms): string {
  if (!price) return reply.replaceAll("[price]", "[your price]").replaceAll("[deposit]", `${depositPercent}%`);
  const deposit = Math.round((price * depositPercent) / 100);
  return reply
    .replaceAll("[price]", formatMoney(price, currency))
    .replaceAll("[deposit]", formatMoney(deposit, currency));
}
