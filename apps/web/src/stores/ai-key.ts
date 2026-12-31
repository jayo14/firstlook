import { create } from "zustand";
import { persist } from "zustand/middleware";

export const AI_PROVIDERS = ["openai", "gemini", "openrouter"] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];
export type AiKey = { provider: AiProvider; key: string; model: string };

type AiKeyState = { saved: AiKey | null; save: (value: AiKey) => void; clear: () => void };

/** The person's own AI key. It lives in this browser only and is never sent to our API. */
export const useAiKey = create<AiKeyState>()(
  persist(
    (set) => ({
      saved: null,
      save: (saved) => set({ saved }),
      clear: () => set({ saved: null }),
    }),
    { name: "firstlook-ai-key", skipHydration: true },
  ),
);
