import type { Metadata } from "next";
import Link from "next/link";

import { Article, DataTable } from "@/components/site/article";
import { callScript } from "@/lib/call-script";
import { WORK } from "@/lib/kinds";
import { NICHE_LABELS } from "@/lib/labels";
import { FIND_GUIDE, LAGOS_GUIDE, pageMetadata, SCRIPT_GUIDE } from "@/lib/site";
import { NICHES } from "@/lib/types";

export const metadata: Metadata = pageMetadata(SCRIPT_GUIDE);

// The same script the app shows, with the gaps left open.
const PARTS = callScript(
  {
    business_name: "[business name]",
    area: "[area]",
    niche: "school",
    sector: "private_school",
    website_status: "none",
    opportunity: "no_website",
    rating: null,
    reviews: null,
    deal_value: null,
    currency: "NGN",
  },
  { display_name: "[your name]", brand_name: "", profile_kind: "solo" },
  true,
);
const SHOWN = PARTS.slice(0, 4);
const NO = PARTS[PARTS.length - 1];

export default function ScriptGuide() {
  return (
    <Article
      page={SCRIPT_GUIDE}
      heading="What do you say on a web design cold call?"
      answer="Say your name, name one problem you noticed, such as not finding a website for them, and ask one question. Then stop talking. Offer to send an example only after they have told you how customers find them now and what a missed one costs them."
      takeaways={[
        "Open with their problem, not with your skills.",
        "Ask one question at a time, and let silence do its work.",
        "Let them say what the problem costs. The number they say is the one they believe.",
        "One no is enough. Thank them and do not call again.",
      ]}
      next={[FIND_GUIDE, LAGOS_GUIDE]}
    >
      <h2>What is the script, word for word?</h2>
      <p>This is the script FirstLook shows for a school without a website. Change the words in brackets.</p>
      {SHOWN.map(({ title, say, note }, index) => (
        <section key={title}>
          <h3>
            {index + 1}. {title}
          </h3>
          {say.map((line) => (
            <p key={line}>“{line}”</p>
          ))}
          <p className="text-muted-foreground">{note}</p>
        </section>
      ))}
      <h3>If they say no</h3>
      <p>“{NO.say[0]}”</p>

      <h2>What should you ask each kind of business?</h2>
      <p>
        A question about their own work gets a longer answer than “do you need a website?”. The last column is what you
        can offer later, as a second job.
      </p>
      <DataTable
        caption="One question for each kind of business"
        head={["Kind of business", "Ask", "Offer later"]}
        rows={NICHES.map((niche) => [NICHE_LABELS[niche], WORK[niche].question, WORK[niche].later])}
      />

      <h2>What if nobody picks up?</h2>
      <p>
        Try again the next day. After the third try, archive the business and move on. FirstLook sets that reminder for
        you when you record a call as “No answer”.
      </p>
      <p>
        No list yet? Start with <Link href={FIND_GUIDE.path}>how to find businesses without a website</Link>.
      </p>
    </Article>
  );
}
