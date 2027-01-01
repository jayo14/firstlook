import { QUESTIONS } from "@/components/site/questions";
import { TRADE_GROUPS } from "@/lib/kinds";
import { TRADE_LABELS } from "@/lib/labels";
import { absoluteUrl, REPOSITORY, SITE_PAGES } from "@/lib/site";

export const dynamic = "force-dynamic";

/** A short description of the site for AI tools, in the format of llmstxt.org. */
export function GET(): Response {
  const body = [
    "# FirstLook",
    "",
    "> FirstLook is a web app for freelancers and small agencies who sell websites. It lists local businesses with no working website in an area, checks whether the listing missed one, and prepares a call script, a first message and a preview page for each. The person makes the call and sends the message. It was made in Lagos, Nigeria, and is free for now.",
    "",
    "## Pages",
    "",
    ...SITE_PAGES.map(({ path, name, description }) => `- [${name}](${absoluteUrl(path)}): ${description}`),
    `- [Code on GitHub](${REPOSITORY}): The source code of the web app and the API.`,
    "",
    "## Kinds of business it finds",
    "",
    ...TRADE_GROUPS.flatMap(({ trades }) => trades).map(({ value, gain }) => `- ${TRADE_LABELS[value]}: ${gain}`),
    "",
    "## Questions",
    "",
    ...QUESTIONS.flatMap(({ question, answer }) => [`### ${question}`, "", answer, ""]),
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
