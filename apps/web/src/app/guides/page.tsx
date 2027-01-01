import type { Metadata } from "next";

import { Article } from "@/components/site/article";
import { FIND_GUIDE, GUIDES, LAGOS_GUIDE, pageMetadata, SCRIPT_GUIDE } from "@/lib/site";

export const metadata: Metadata = pageMetadata(GUIDES);

export default function GuidesPage() {
  return (
    <Article
      page={GUIDES}
      heading="How do freelancers find web design clients?"
      answer="Start with local businesses that have no working website and can pay for one, then call them about one problem and ask one question. These guides cover each part: how to find the businesses, what to say when they pick up, and what the numbers look like in Lagos."
      next={[FIND_GUIDE, SCRIPT_GUIDE, LAGOS_GUIDE]}
    >
      <h2>Which guide should you read first?</h2>
      <p>
        If you have nobody to call, start with how to find businesses. If you have a list and freeze on the phone, start
        with the script. The Lagos numbers help you choose which kind of business to begin with.
      </p>
    </Article>
  );
}
