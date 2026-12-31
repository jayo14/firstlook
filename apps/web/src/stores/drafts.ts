import { create } from "zustand";

import type { Niche, Preview, PreviewContent } from "@/lib/types";

export type Draft = { template_key: Niche; content: PreviewContent; version: number };

type DraftState = {
  drafts: Record<string, Draft>;
  edit: (saved: Preview, change: Partial<PreviewContent>) => void;
  setTemplate: (saved: Preview, template: Niche) => void;
  discard: (leadId: string) => void;
};

export function toDraft({ template_key, content, version }: Preview): Draft {
  return { template_key, content, version };
}

/** Unsaved preview edits by lead, so moving between the steps of a lead does not lose them. */
export const useDrafts = create<DraftState>()((set) => {
  const update = (saved: Preview, apply: (draft: Draft) => Draft) =>
    set(({ drafts }) => ({
      drafts: { ...drafts, [saved.lead_id]: apply(drafts[saved.lead_id] ?? toDraft(saved)) },
    }));
  return {
    drafts: {},
    edit: (saved, change) => update(saved, (draft) => ({ ...draft, content: { ...draft.content, ...change } })),
    setTemplate: (saved, template_key) => update(saved, (draft) => ({ ...draft, template_key })),
    discard: (leadId) =>
      set(({ drafts }) => ({ drafts: Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== leadId)) })),
  };
});
