import type { Metadata } from "next";
import Link from "next/link";

import { Article, DataTable } from "@/components/site/article";
import { ABOUT, pageMetadata, PRIVACY, REPOSITORY } from "@/lib/site";

export const metadata: Metadata = pageMetadata(PRIVACY);

// Every line here describes what the code does. Change it together with the code.
export default function PrivacyPage() {
  return (
    <Article
      page={PRIVACY}
      heading="What does FirstLook store about you?"
      answer="FirstLook stores your email address, the profile you fill in, and the leads, previews and payment requests you make. Keys you add are encrypted. There are no advertising or analytics scripts on this site, and no code that sells your data."
      next={[ABOUT]}
    >
      <h2>What is kept?</h2>
      <ul>
        <li>Your email address, and the name, brand, phone number and logo you add to your profile.</li>
        <li>The bank details you type in for payment requests, so they can be printed on the PDF.</li>
        <li>Your leads, notes, photos, messages you recorded, calls you recorded, previews and payment requests.</li>
        <li>Keys for AI services and Serper, encrypted. After saving, the page shows only the last four characters.</li>
        <li>Business listings from open data. These are shared by every account and belong to no one.</li>
      </ul>

      <h2>Who else receives data?</h2>
      <DataTable
        caption="Services FirstLook sends data to"
        head={["Service", "What it gets", "When"]}
        rows={[
          ["Vercel and Pxxl", "All traffic and stored data, because they host the site and the API", "Always"],
          ["Resend", "Your email address", "When a sign-in link is sent"],
          ["OpenStreetMap", "The area name you typed", "When you search a new area"],
          ["Cloudflare DNS", "Website names made from a business’s name", "When looking for its website"],
          ["Serper", "The business’s name, area and phone number", "Only if you add a key"],
          [
            "Your AI service",
            "Facts about the business, your name, and what you typed",
            "Only if you add a key and ask it to write",
          ],
        ]}
      />

      <h2>Which cookies are set?</h2>
      <p>
        One keeps you signed in, for 30 days unless you sign out. One remembers whether the side menu is open. There are
        no advertising cookies.
      </p>

      <h2>What is recorded when someone opens a preview?</h2>
      <p>
        The time and how long the page was open. Nothing that identifies the visitor is stored with it. Their network
        address is used for a few minutes to limit abuse.
      </p>

      <h2>How do you get your data removed?</h2>
      <p>
        You can delete a lead, with its photos and preview, and remove any key at any time. There is no button to delete
        a whole account yet. Ask for it on <a href={`${REPOSITORY}/issues`}>GitHub</a>, without writing your email
        address there, because issues are public. More about who makes FirstLook is on the{" "}
        <Link href={ABOUT.path}>about page</Link>.
      </p>
    </Article>
  );
}
