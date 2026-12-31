"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api";
import type {
  Dashboard,
  ImportResult,
  ImportRow,
  Lead,
  LeadPage,
  LeadStatus,
  Niche,
  Photo,
  PitchDraft,
  PitchKind,
  Preview,
  PreviewContent,
  PreviewSummary,
  Profile,
} from "@/lib/types";

export type LeadFilters = { q: string; status: LeadStatus | ""; niche: Niche | ""; area: string; page: number };
export type LeadInput = Pick<Lead, "business_name" | "niche" | "area" | "phone"> &
  Partial<Pick<Lead, "instagram_handle" | "existing_url" | "notes">>;
export type LeadChanges = Partial<
  LeadInput & Pick<Lead, "status" | "verification_checks" | "call_at" | "instagram_handle" | "existing_url">
>;

const keys = {
  profile: ["profile"],
  dashboard: ["dashboard"],
  leads: ["leads"],
  lead: (id: string) => ["lead", id],
  photos: (id: string) => ["lead", id, "photos"],
  preview: (id: string) => ["lead", id, "preview"],
  pitch: (id: string) => ["lead", id, "pitch"],
  previews: ["previews"],
} as const;

const showError = (error: unknown) => {
  toast.error(errorMessage(error));
};

/** Refresh the lists that summarise leads. Call it after any change to a lead or its preview. */
function useRefreshLists() {
  const client = useQueryClient();
  return () =>
    Promise.all([keys.leads, keys.dashboard, keys.previews].map((queryKey) => client.invalidateQueries({ queryKey })));
}

export function useProfile(initialData?: Profile) {
  return useQuery({ queryKey: keys.profile, queryFn: () => api<Profile>("/me"), initialData });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (
      changes: Partial<Pick<Profile, "display_name" | "whatsapp_number">> & { pitch_template?: string | null },
    ) => api<Profile>("/me", { method: "PATCH", json: changes }),
    onSuccess: async (profile) => {
      client.setQueryData(keys.profile, profile);
      await client.invalidateQueries({ queryKey: ["lead"] });
    },
  });
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>("/dashboard") });
}

export function useLeads(filters: LeadFilters) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, String(value));
  return useQuery({
    queryKey: [...keys.leads, filters],
    queryFn: () => api<LeadPage>(`/leads?${params}`),
    placeholderData: keepPreviousData,
  });
}

export function useLead(id: string) {
  return useQuery({ queryKey: keys.lead(id), queryFn: () => api<Lead>(`/leads/${id}`) });
}

export function useCreateLead() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (lead: LeadInput) => api<Lead>("/leads", { method: "POST", json: lead }),
    onSuccess: refresh,
  });
}

export function useUpdateLead(id: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (changes: LeadChanges) => api<Lead>(`/leads/${id}`, { method: "PATCH", json: changes }),
    // Changes to one lead are sent in order, so a slow early save cannot undo a later one.
    scope: { id: `lead-${id}` },
    onSuccess: async (lead, changes) => {
      client.setQueryData(keys.lead(id), lead);
      const refreshes: Promise<unknown>[] = [client.invalidateQueries({ queryKey: keys.pitch(id) }), refresh()];
      if (changes.status) refreshes.push(client.invalidateQueries({ queryKey: keys.preview(id) }));
      await Promise.all(refreshes);
    },
  });
}

export function useDeleteLead(id: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: () => api(`/leads/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      client.removeQueries({ queryKey: keys.lead(id) });
      await refresh();
    },
    onError: showError,
  });
}

export function useImportLeads() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (input: { rows: ImportRow[]; dry_run: boolean }) =>
      api<ImportResult>("/leads/import", { method: "POST", json: input }),
    onSuccess: (_, { dry_run }) => (dry_run ? undefined : refresh()),
    onError: showError,
  });
}

export function usePhotos(leadId: string) {
  return useQuery({
    queryKey: keys.photos(leadId),
    queryFn: () => api<Photo[]>(`/leads/${leadId}/photos`),
    // Photos are prepared in the background. Ask again until none are waiting.
    refetchInterval: ({ state }) => (state.data?.some((photo) => photo.status === "PROCESSING") ? 1500 : false),
  });
}

export function useUploadPhoto(leadId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.set("file", file);
      return api<Photo>(`/leads/${leadId}/photos`, { method: "POST", form });
    },
    onSettled: () => client.invalidateQueries({ queryKey: keys.photos(leadId) }),
  });
}

export function useDeletePhoto(leadId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (photoId: string) => api(`/leads/${leadId}/photos/${photoId}`, { method: "DELETE" }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.photos(leadId) }),
        client.invalidateQueries({ queryKey: keys.preview(leadId) }),
        client.invalidateQueries({ queryKey: keys.previews }),
      ]),
    onError: showError,
  });
}

/** The lead's preview, made on first visit. */
export function usePreview(leadId: string) {
  return useQuery({
    queryKey: keys.preview(leadId),
    queryFn: () => api<Preview>(`/leads/${leadId}/preview`, { method: "POST" }),
  });
}

function usePreviewChange<Input>(leadId: string, run: (input: Input) => Promise<Preview>) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: run,
    onSuccess: async (preview) => {
      client.setQueryData(keys.preview(leadId), preview);
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.lead(leadId), exact: true }),
        client.invalidateQueries({ queryKey: keys.pitch(leadId) }),
        refresh(),
      ]);
    },
    onError: showError,
  });
}

export function useSavePreview(leadId: string) {
  return usePreviewChange(leadId, (draft: { template_key: Niche; content: PreviewContent; version: number }) =>
    api<Preview>(`/leads/${leadId}/preview`, { method: "PUT", json: draft }),
  );
}

export function usePreviewAction(leadId: string) {
  return usePreviewChange(leadId, (action: "publish" | "unpublish" | "live" | "concept") =>
    api<Preview>(`/leads/${leadId}/preview/${action}`, { method: "POST" }),
  );
}

export function usePreviews() {
  return useQuery({ queryKey: keys.previews, queryFn: () => api<PreviewSummary[]>("/previews") });
}

export function usePitchDraft(leadId: string, kind: PitchKind) {
  return useQuery({
    queryKey: [...keys.pitch(leadId), kind],
    queryFn: () => api<PitchDraft>(`/leads/${leadId}/pitch?kind=${kind}`),
  });
}

export function useRecordPitch(leadId: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  const onSuccess = async (lead: Lead) => {
    client.setQueryData(keys.lead(leadId), lead);
    await refresh();
  };
  return {
    record: useMutation({
      mutationFn: (kind: PitchKind) => api<Lead>(`/leads/${leadId}/pitches`, { method: "POST", json: { kind } }),
      onSuccess,
      onError: showError,
    }),
    undo: useMutation({
      mutationFn: () => api<Lead>(`/leads/${leadId}/pitches/latest`, { method: "DELETE" }),
      onSuccess,
      onError: showError,
    }),
  };
}
