import type { Metadata } from "next";
import Link from "next/link";

import { Article } from "@/components/site/article";
import { ABOUT, CONTACT_EMAIL, GUIDES, pageMetadata, PRIVACY, REPOSITORY } from "@/lib/site";

export const metadata: Metadata = pageMetadata(ABOUT);

export default function AboutPage() {
  return (
    <Article
      page={ABOUT}
      heading="What is FirstLook, and who makes it?"
      answer="FirstLook is a web app that helps freelancers find local businesses with no working website and prepares what to say to them. It is made in Lagos, Nigeria. It does the searching, checking and writing, and the freelancer makes the call."
      next={[GUIDES, PRIVACY]}
    >
      <h2>What does it do?</h2>
      <ul>
        <li>
          Lists fourteen kinds of local business in an area, and shows which ones have no website or a broken one.
        </li>
        <li>Looks for a website the listing missed before a business becomes a lead.</li>
        <li>Prepares a call script, a first message, follow-ups and a preview page for each lead.</li>
        <li>Reminds you who to call next, and makes a payment request as a PDF.</li>
      </ul>
      <h2>What does it not do?</h2>
      <ul>
        <li>It does not call or message anyone by itself.</li>
        <li>It does not take payments. Money goes straight from the client to you.</li>
        <li>It does not build the finished website for you.</li>
        <li>It does not invent reviews, ratings or prices for a business.</li>
      </ul>
      <h2>Where does the data come from?</h2>
      <p>
        Businesses come from <a href="https://overturemaps.org">Overture Maps</a>, and areas from{" "}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Google ratings come from
        Google Maps through a Serper key that you connect, and are shown with the day they were read.
      </p>
      <h2>How do you reach us?</h2>
      <p>
        Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. To report a fault in the code, you can also
        open an issue on <a href={`${REPOSITORY}/issues`}>GitHub</a>, where anyone can read it. What FirstLook keeps
        about you is on the <Link href={PRIVACY.path}>privacy page</Link>.
      </p>
    </Article>
  );
}
