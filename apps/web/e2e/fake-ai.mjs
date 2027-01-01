/**
 * Stands in for the AI providers in the browser tests, so they need no real key.
 * Start the API with AI_TEST_URL=http://127.0.0.1:8200. Production refuses that setting.
 * The key decides what happens: "bad" is refused, and "busy" passes its test but is then over its limit.
 */
import { createServer } from "node:http";

const MODELS = {
  groq: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b", "whisper-large-v3"],
  openai: ["gpt-5-nano", "gpt-5-mini", "gpt-5", "tts-1"],
};
const SCRIPT = {
  script: "That is fine. Can I still send you the page to look at?",
  listen_for: "Whether they say when.",
};
const COPY = { headline: "Your chair is ready in Gbagada", subheadline: "Message us to book", about: "" };

createServer(async (request, response) => {
  const send = (status, body, headers = {}) => {
    response.writeHead(status, { "Content-Type": "application/json", ...headers });
    response.end(JSON.stringify(body));
  };
  const key = request.headers.authorization ?? "";
  const [, provider, ...path] = request.url.split("/");
  let body = "";
  for await (const chunk of request) body += chunk;

  // The research tools, which only tell how many credits are left.
  if (provider === "firecrawl" || provider === "serper") {
    // One well rated listing, which is whichever business was asked about.
    if (path[0] === "maps") {
      const [title, area] = JSON.parse(body).q.split(", ");
      const rivals = [1, 2, 3].map((n) => ({ title: `Rival ${n}`, address: area, rating: 4.8, ratingCount: 200 + n }));
      const own = { title, address: area, rating: 4.5, ratingCount: 132 };
      return send(200, { places: title.includes(" in ") ? rivals.map((r) => ({ ...r, address: title })) : [own] });
    }
    if (path[0] === "search") return send(200, { organic: [] });
    const isBad = `${key}${request.headers["x-api-key"]}`.includes("bad");
    return isBad ? send(403, {}) : send(200, { data: { remainingCredits: 940 }, balance: 2490 });
  }
  if (path[0] === "models") return send(200, { data: (MODELS[provider] ?? []).map((id) => ({ id })) });
  if (key.includes("bad")) return send(401, { error: { message: "Wrong key" } });
  const isTest = !body.includes("Facts:");
  if (key.includes("busy") && !isTest) return send(429, {}, { "Retry-After": "120" });
  if (body.includes("Situation:")) return send(200, { choices: [{ message: { content: JSON.stringify(SCRIPT) } }] });
  send(200, { choices: [{ message: { content: isTest ? "ok" : `Here you go: ${JSON.stringify(COPY)}` } }] });
}).listen(8200, "127.0.0.1", () => console.log("Fake AI on 8200"));
