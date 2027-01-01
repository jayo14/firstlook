import type { Metadata } from "next";
import Link from "next/link";

import { Article } from "@/components/site/article";
import { ABOUT, CONTACT_EMAIL, pageMetadata, PRIVACY, TERMS } from "@/lib/site";

export const metadata: Metadata = pageMetadata(TERMS);

export default function TermsPage() {
  return (
    <Article
      page={TERMS}
      heading="What do you agree to when you use FirstLook?"
      answer="You may use FirstLook to find businesses, prepare messages and previews, and keep track of your deals. You are responsible for who you contact, what you say and what you publish. FirstLook is free for now, comes without guarantees, and you can stop using it at any time."
      takeaways={[
        "Check what FirstLook prepares before you say it, send it or publish it.",
        "Respect a no, and follow the laws on contacting businesses where you and they are.",
        "Your work stays yours. Deals and payments are between you and your client.",
      ]}
      next={[PRIVACY, ABOUT]}
    >
      <h2>Who are these terms between?</h2>
      <p>
        They are between you and the maker of FirstLook, called “we” here. By signing in, you accept them. If you use
        FirstLook for a company, you confirm that you may accept them for it. You must be at least 18.
      </p>

      <h2>What may you use it for?</h2>
      <p>You may use FirstLook for your own freelance or agency work. You may not use it to:</p>
      <ul>
        <li>send bulk messages, harass anyone, or contact a business again after it said no</li>
        <li>lie about who you are, or about a business, its reviews or its website</li>
        <li>publish a preview to trick people into thinking it is the business’s official website</li>
        <li>break the law, or use photos, names or words you have no right to use</li>
        <li>collect listings to resell them, attack the service, or get into another person’s account</li>
      </ul>

      <h2>Who is responsible for calls, messages and previews?</h2>
      <p>
        You are. FirstLook prepares the words, and you decide whether to use them. A preview is a concept until the
        business agrees to it. If a business asks you to take its preview down, do it promptly. We may take a preview
        offline if the business complains or if it breaks these terms.
      </p>

      <h2>How reliable is the business data?</h2>
      <p>
        Listings come from open data and ratings from Google Maps, through services we do not control. They can be
        wrong, old or incomplete. A business shown without a website may have one. Words written by AI can also be
        wrong, so confirm them before you use them.
      </p>

      <h2>Who owns what?</h2>
      <p>
        What you write and upload stays yours. You allow us to store it and show it where you ask us to, such as on a
        preview you publish. The FirstLook name, design and software stay ours. Open data keeps the licence of its
        source.
      </p>

      <h2>What about your own keys?</h2>
      <p>
        Serper and AI services have their own terms and prices. You pay them for what your keys use, including searches
        that FirstLook makes when you ask it to. You can remove a key at any time.
      </p>

      <h2>What does it cost, and who handles payments?</h2>
      <p>
        FirstLook is free for now. If we start to charge, we will tell you first, and you will not be charged unless you
        agree. Payment requests you make are between you and your client. We never receive or hold that money.
      </p>

      <h2>Can the service change or stop?</h2>
      <p>
        Yes. We may change or end FirstLook, and it may sometimes be offline. Keep a copy of anything you cannot afford
        to lose. We may close an account that breaks these terms. You can ask us to delete yours, as the{" "}
        <Link href={PRIVACY.path}>privacy page</Link> explains.
      </p>

      <h2>What are we not liable for?</h2>
      <p>
        FirstLook is provided as it is, and we do not promise that it will bring you clients. As far as the law allows,
        we are not liable for lost income, lost data, or disputes between you and a business. Nothing here removes
        rights that the law says cannot be removed.
      </p>

      <h2>Which law applies, and how do these terms change?</h2>
      <p>
        The law of Nigeria applies. Where you live, consumer law may give you further rights. When we change these
        terms, we change the date at the top of this page, and we will email you about important changes.
      </p>
      <p>
        Questions? Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </Article>
  );
}
