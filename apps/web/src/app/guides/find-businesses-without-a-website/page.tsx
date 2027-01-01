import type { Metadata } from "next";
import Link from "next/link";

import { Article, DataTable } from "@/components/site/article";
import { FIND_GUIDE, LAGOS_GUIDE, pageMetadata, SCRIPT_GUIDE } from "@/lib/site";

export const metadata: Metadata = pageMetadata(FIND_GUIDE);

export default function FindGuide() {
  return (
    <Article
      page={FIND_GUIDE}
      heading="How do you find businesses without a website?"
      answer="List the businesses of one kind in one area, keep the ones whose listing shows no website, then check that the listing did not simply miss it. Look at their email address, try the addresses their name suggests, and search Google for their name and phone number. What is left is your call list."
      takeaways={[
        "A listing without a website is only a hint. In a sample of 60 such businesses in Ikorodu, we found a working website for 5.",
        "The email address is the quickest check. An address like info@theirname.com points to a website.",
        "Choose kinds of business where one customer is worth a lot, or the answer will be no for lack of money.",
      ]}
      next={[SCRIPT_GUIDE, LAGOS_GUIDE]}
    >
      <h2>What are the five checks?</h2>
      <ol>
        <li>
          <strong>The listing.</strong> Read the website field. Ignore links to Facebook, Instagram, WhatsApp, link
          pages and booking sites. A page there is not their own website.
        </li>
        <li>
          <strong>The email address.</strong> If it ends in their own name and not in gmail.com or yahoo.com, open that
          name in a browser.
        </li>
        <li>
          <strong>Likely addresses.</strong> Try the name with .com, .com.ng and .ng, with and without words like
          “limited” or the town.
        </li>
        <li>
          <strong>Google.</strong> Search the name with the area, then the phone number in quotes. Open what looks like
          theirs, and look for the same phone number on the page.
        </li>
        <li>
          <strong>The website itself.</strong> If there is one, open it. A page that does not load, or that the browser
          calls not secure, is also a reason to call.
        </li>
      </ol>
      <p>
        FirstLook does these checks for you. The Google part needs your own Serper key. Without one, it asks you to
        confirm before you write.
      </p>

      <h2>Where can you get the list?</h2>
      <DataTable
        caption="Ways to build a list of local businesses"
        head={["Source", "Good for", "What it misses"]}
        rows={[
          [
            "Google Maps, by hand",
            "A few businesses, with ratings and opening hours",
            "You open and check each one yourself",
          ],
          [
            "Overture Maps open data",
            "Thousands of businesses at once, free to store and reuse",
            "Ratings, and many websites that do exist",
          ],
          ["Walking down a street", "Businesses that are not online at all", "Anything further away than your feet go"],
          [
            "FirstLook",
            "Overture Maps data with the five checks done, and Google ratings with a Serper key",
            "Businesses that are in neither Overture Maps nor your own list",
          ],
        ]}
      />

      <h2>Which businesses can pay for a website?</h2>
      <p>
        Look for two things. One customer should be worth a lot to them, and a website should take work off them, such
        as answering the same questions about fees or free dates all day. Schools, clinics, hotels, event centres, real
        estate companies, builders and law firms fit. Many good Google reviews are another sign, because they mean the
        business has customers.
      </p>
      <p>
        See <Link href={LAGOS_GUIDE.path}>how many of each kind list no website in Lagos</Link>.
      </p>

      <h2>What do you do with the list?</h2>
      <p>
        Call. Say who you are, name the one problem you saw, ask one question, and stop talking. The{" "}
        <Link href={SCRIPT_GUIDE.path}>cold call script</Link> has the words, and a question for each kind of business.
      </p>
    </Article>
  );
}
