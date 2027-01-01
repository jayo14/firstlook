import { ProviderLogo } from "@/components/app/provider-logo";

// The same services people connect in Settings. Firecrawl is left out, because nothing uses it yet.
const SERVICES = [
  { id: "serper", name: "Serper" },
  { id: "groq", name: "Groq" },
  { id: "gemini", name: "Gemini" },
  { id: "openrouter", name: "OpenRouter" },
  { id: "nvidia", name: "NVIDIA" },
  { id: "openai", name: "OpenAI" },
];

export function WorksWith() {
  return (
    <section
      aria-label="Works with"
      className="mx-auto flex max-w-[88rem] flex-col gap-x-16 gap-y-7 px-5 py-14 sm:px-10 lg:flex-row lg:items-center lg:justify-between"
    >
      <p className="max-w-[30ch] text-lg leading-snug text-pretty">
        Opens WhatsApp, Instagram, Facebook or email with your message written. Uses your own keys.
      </p>
      <ul className="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-6">
        {SERVICES.map(({ id, name }) => (
          <li key={id} className="flex items-center gap-2.5 font-medium 2xl:text-lg">
            <ProviderLogo id={id} className="size-10 rounded-xl" />
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
