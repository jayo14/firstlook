import { absoluteUrl } from "@/lib/site";

// A route and not robots.ts, because that one cannot write comments.

/** Set to false to keep the site out of AI training. Search and answers keep working. */
const ALLOW_AI_TRAINING = true;

// The slash matters. "/app" alone would also block /apple-icon.png.
const PRIVATE = ["/app/", "/app$", "/api/", "/auth/", "/setup"];

// A crawler that finds its own name ignores the "*" group, so every group repeats the private paths.
// /p/ stays open: crawlers have to load a concept page to see that it must not be listed.
const rules = PRIVATE.map((path) => `Disallow: ${path}`);

const group = (agents: string[], lines: string[]) => [...agents.map((name) => `User-agent: ${name}`), ...lines, ""];

export function GET(): Response {
  const body = [
    "# Everyone, including Googlebot and Bingbot",
    ...group(["*"], ["Allow: /", ...rules]),
    "# AI search and answers: these fetch pages to quote and link to them",
    ...group(
      ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User"],
      ["Allow: /", ...rules],
    ),
    "# AI training: change ALLOW_AI_TRAINING in src/app/robots.txt/route.ts to turn this off",
    "# Google-Extended and Applebot-Extended are only switches. Neither changes Google or Apple search",
    ...group(
      ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended"],
      ALLOW_AI_TRAINING ? ["Allow: /", ...rules] : ["Disallow: /"],
    ),
    `Sitemap: ${absoluteUrl("/sitemap.xml")}`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

// The address comes from the server's settings, so it is read when asked and not at build time.
export const dynamic = "force-dynamic";
