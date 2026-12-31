import { afterEach, describe, expect, it, vi } from "vitest";

import { AiError, collectFacts, findInventedClaim, listModels, writeCopy } from "@/lib/ai";
import type { PreviewContent } from "@/lib/types";

const content: PreviewContent = {
  headline: "Old headline",
  subheadline: "",
  about: "",
  features: ["Parking"],
  items: [
    { name: "Hall hire", detail: "", price: "₦150,000", is_sample: false },
    { name: "Fake car", detail: "", price: "₦1", is_sample: true },
  ],
  capacity: "300 guests",
  hours: "",
  address: "",
  map_url: null,
  accent: "rust",
  photo_ids: [],
  show_before: true,
  audit: null,
  unreviewed: [],
};
const facts = collectFacts({ business_name: "Royal Hall", niche: "event_centre", area: "Ikorodu" }, content);
const copy = (about: string) => ({ headline: "A hall in Ikorodu", subheadline: "", about });
const ai = { provider: "openai", key: "sk-secret-key", model: "gpt-test" } as const;

function reply(body: unknown, status = 200) {
  const mock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
}
const chat = (text: string) => ({ choices: [{ message: { content: text } }] });

afterEach(() => vi.unstubAllGlobals());

describe("collectFacts", () => {
  it("leaves out empty details and samples", () => {
    expect(facts).toEqual({
      business_name: "Royal Hall",
      type: "Event centre",
      area: "Ikorodu",
      features: ["Parking"],
      capacity: "300 guests",
      offers: ["Hall hire, ₦150,000"],
    });
  });
});

describe("findInventedClaim", () => {
  it.each([
    "Trusted by families for years.",
    "Rated by our guests.",
    "Serving Ikorodu since 1998.",
    "Room for 500 guests.",
    "From ₦20,000 a day.",
    "An award-winning venue.",
  ])("refuses %s", (about) => expect(findInventedClaim(copy(about), facts)).not.toBeNull());

  it.each(["Room for 300 guests, with parking.", "Hall hire is ₦150,000.", "Send a message to visit."])(
    "accepts %s",
    (about) => expect(findInventedClaim(copy(about), facts)).toBeNull(),
  );
});

describe("writeCopy", () => {
  it("returns checked copy and sends the key only to the provider", async () => {
    const mock = reply(
      chat('```json\n{"headline":"A hall in Ikorodu","subheadline":"Ask for a date","about":""}\n```'),
    );
    await expect(writeCopy(ai, facts)).resolves.toEqual({
      headline: "A hall in Ikorodu",
      subheadline: "Ask for a date",
      about: "",
    });
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][0]).toBe("https://api.openai.com/v1/chat/completions");
    expect(String(mock.mock.calls[0][1]?.body)).not.toContain(ai.key);
  });

  it.each([
    ["not json", chat("Sure, here you go")],
    ["a missing field", chat('{"headline":"Hi"}')],
    ["an unexpected shape", { error: "?" }],
    ["an invented price", chat('{"headline":"Only ₦5,000","subheadline":"","about":""}')],
  ])("refuses %s", async (_, body) => {
    reply(body);
    await expect(writeCopy(ai, facts)).rejects.toBeInstanceOf(AiError);
  });

  it.each([401, 402, 404, 429, 500])("explains status %i without showing the key", async (status) => {
    reply({ error: { message: `Incorrect API key provided: ${ai.key}` } }, status);
    const error = await writeCopy(ai, facts).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AiError);
    expect((error as Error).message).not.toContain(ai.key);
  });
});

describe("listModels", () => {
  it("keeps only text models", async () => {
    reply({ data: [{ id: "gpt-b" }, { id: "gpt-a" }, { id: "gpt-audio" }, { id: "text-embedding-3" }] });
    await expect(listModels("openai", "k")).resolves.toEqual(["gpt-a", "gpt-b"]);
  });

  it("reads Gemini's list and sends its key in a header", async () => {
    const mock = reply({
      models: [
        { name: "models/gemini-x", supportedGenerationMethods: ["generateContent"] },
        { name: "models/embed", supportedGenerationMethods: ["embedContent"] },
      ],
    });
    await expect(listModels("gemini", "secret")).resolves.toEqual(["gemini-x"]);
    expect(String(mock.mock.calls[0][0])).not.toContain("secret");
  });
});
