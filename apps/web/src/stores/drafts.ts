import { create } from "zustand";

import { changeSector } from "@/lib/preview-content";
import type { Niche, Preview, PreviewContent, Sector } from "@/lib/types";

export type Draft = { template_key: Niche; content: PreviewContent; version: number };

type DraftState = {
  drafts: Record<string, Draft>;
  edit: (saved: Preview, change: Partial<PreviewContent>) => void;
  setTemplate: (saved: Preview, kind: { sector: Sector | null; niche: Niche | null }) => void;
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
    setTemplate: (saved, { sector, niche }) =>
      update(saved, (draft) => ({
        ...draft,
        // For a sector, the API sets the type when the draft is saved.
        template_key: niche ?? draft.template_key,
        content: changeSector(draft.content, sector),
      })),
    discard: (leadId) =>
      set(({ drafts }) => ({ drafts: Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== leadId)) })),
  };
});
