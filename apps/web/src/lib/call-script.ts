import { workOf } from "@/lib/kinds";
import { formatMoney } from "@/lib/labels";
import type { Lead, Opportunity, Profile } from "@/lib/types";

export type CallPart = { title: string; say: string[]; note: string };

const PROBLEMS: Record<Opportunity, { problem: string; question: string; cost: string }> = {
  no_website: {
    problem: "I could not find a website for it",
    question: "Is that something you have thought about?",
    cost: "When someone nearby searches for a place like yours and finds another one first, how often do you think that happens in a month?",
  },
  broken_website: {
    problem: "your website did not open for me",
    question: "Did you know about it?",
    cost: "How many people do you think try that website in a month, and go somewhere else when it does not open?",
  },
  few_reviews: {
    problem: "I noticed it has only a few reviews on Google",
    question: "Is that something you have noticed?",
    cost: "When people compare you with a place that has more reviews, how many do you think you lose in a month?",
  },
};

const BY_WEBSITE = {
  parked: {
    problem: "your web address only shows a placeholder page",
    question: "Did you know about it?",
    cost: PROBLEMS.broken_website.cost,
  },
  unsure: {
    problem: "I wanted to see more of your work",
    question: "Do you have a website I can look at?",
    cost: PROBLEMS.no_website.cost,
  },
  live: {
    problem: "I opened your website",
    question: "Is it bringing you new customers?",
    cost: "How many people do you think visit it in a month, and leave without calling you?",
  },
};

/** What was seen decides the words. What nobody has checked is asked about, and never stated. */
function problemOf({ opportunity, website_status: status }: Pick<Lead, "opportunity" | "website_status">) {
  if (opportunity === "broken_website" && status === "parked") return BY_WEBSITE.parked;
  if (opportunity === "no_website" && (status === "unsure" || status === "live")) return BY_WEBSITE[status];
  return PROBLEMS[opportunity];
}

/** What to say on a first call. It starts with their problem, and the offer comes only after they have talked. */
export function callScript(
  lead: Pick<
    Lead,
    | "business_name"
    | "area"
    | "niche"
    | "sector"
    | "opportunity"
    | "website_status"
    | "rating"
    | "reviews"
    | "deal_value"
    | "currency"
  >,
  profile: Pick<Profile, "display_name" | "brand_name" | "profile_kind">,
  hasPreview: boolean,
): CallPart[] {
  const { problem, question, cost } = problemOf(lead);
  const work = workOf(lead);
  // "But" belongs before bad news only.
  const joint = lead.website_status === "live" && lead.opportunity === "no_website" ? "and" : "but";
  const isPraised = lead.opportunity !== "few_reviews" && (lead.rating ?? 0) >= 4 && (lead.reviews ?? 0) >= 20;
  const found = isPraised
    ? `I saw ${lead.business_name} on Google. ${lead.reviews?.toLocaleString("en-GB")} people have reviewed it, and the rating is ${lead.rating}, ${joint} ${problem}.`
    : `I came across ${lead.business_name} while looking at businesses in ${lead.area}, and ${problem}.`;
  const brand = profile.profile_kind === "agency" && profile.brand_name ? ` from ${profile.brand_name}` : "";
  const price = lead.deal_value
    ? `It is ${formatMoney(lead.deal_value, lead.currency)} for the full setup. You pay a part to start, and the rest when it is live.`
    : "Let me send you the price in writing, so you can look at it calmly.";
  return [
    {
      title: "Open",
      say: [
        `Good day, my name is ${profile.display_name}${brand}. Is this ${lead.business_name}? Am I speaking with the owner?`,
        `${found} ${question}`,
      ],
      note: "Then stop talking. Let them answer, even if it is quiet for a moment.",
    },
    {
      title: "Find out if it fits",
      say: [
        work.question,
        "How do new customers find you now?",
        "Have you tried to fix this before? What stopped you?",
        "If it was done well, when would you want it ready?",
        "Is it you who decides on something like this, or someone else too?",
      ],
      note: "Ask one at a time. You want to hear a need, a time and some money for it. If there is none, thank them and move on.",
    },
    {
      title: "Let them count the cost",
      say: [cost, "And what does one customer usually spend with you?"],
      note: "Do not say a number yourself. The one they say is the one they believe.",
    },
    {
      title: "Offer to show it",
      say: [
        hasPreview
          ? "I have already made an example of how it could look for you. Can I send it to this number on WhatsApp now?"
          : "I can make an example of how it could look for you, free. Can I send it to this number on WhatsApp?",
        "When can I call you again to hear what you think?",
      ],
      note: "Agree on a day before you hang up.",
    },
    {
      title: "If they want more than a page",
      say: [`We can start with the website. Once it is working for you, I can add ${work.later}.`],
      note: "Say this only if they talked about that work. Price it as a second job, after the website is paid for.",
    },
    {
      title: "If they ask the price",
      say: [price],
      note: lead.deal_value ? "Say it once, then wait." : "Set a price in the Deal step to have it here.",
    },
    {
      title: "If they say no",
      say: ["No problem, and thank you for your time. I wish you all the best with the business."],
      note: "One no is enough. Mark it below, and do not call again.",
    },
  ];
}
