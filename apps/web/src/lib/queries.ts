"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api";
import type {
  AiOverview,
  AiProvider,
  Area,
  Bucket,
  CallStatus,
  Channel,
  Currency,
  Dashboard,
  FinderPage,
  FollowUps,
  FollowUpTime,
  ImportResult,
  ImportRow,
  Lead,
  LeadEvent,
  LeadPage,
  LeadStatus,
  Niche,
  Notices,
  Opportunity,
  Payment,
  PaymentStatus,
  Photo,
  PitchDraft,
  PitchKind,
  Preview,
  PreviewContent,
  PreviewSummary,
  Profile,
  ResearchTool,
  Rewrite,
  RewriteFacts,
  SavedSearch,
  Sector,
  ToolKey,
  TradeChoice,
  CallOutcome,
  Script,
  WebsiteStatus,
} from "@/lib/types";

export type LeadFilters = {
  q: string;
  status: LeadStatus | "";
  niche: Niche | "";
  sector: Sector | "";
  website_status: WebsiteStatus | "";
  call_status: CallStatus | "";
  follow_up: FollowUpTime | "";
  opportunity: Opportunity | "";
  area: string;
  page: number;
  page_size?: number;
};
export type LeadInput = Pick<Lead, "business_name" | "area"> & { niche?: Niche } & Partial<
    Pick<
      Lead,
      | "sector"
      | "website_status"
      | "phone"
      | "email"
      | "instagram_handle"
      | "facebook_url"
      | "existing_url"
      | "opportunity"
      | "notes"
    >
  >;
export type LeadChanges = Partial<
  LeadInput & Pick<Lead, "status" | "verification_checks" | "call_at" | "deal_value" | "currency" | "handover_notes">
>;
export type ProfileChanges = Partial<
  Pick<
    Profile,
    | "display_name"
    | "brand_name"
    | "whatsapp_number"
    | "contact_email"
    | "pitch_template"
    | "profile_kind"
    | "country"
    | "currency"
    | "channel"
    | "trades"
    | "payment_details"
  >
>;
export type PaymentInput = {
  client_name: string;
  scope: string;
  currency: Currency;
  total: number;
  deposit_percent: number;
};

export function leadParams(filters: Partial<LeadFilters>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, String(value));
  return params;
}

const keys = {
  profile: ["profile"],
  dashboard: ["dashboard"],
  leads: ["leads"],
  lead: (id: string) => ["lead", id],
  photos: (id: string) => ["lead", id, "photos"],
  preview: (id: string) => ["lead", id, "preview"],
  pitch: (id: string) => ["lead", id, "pitch"],
  events: (id: string) => ["lead", id, "events"],
  previews: ["previews"],
  followUps: ["follow-ups"],
  notices: ["notices"],
  payments: ["payments"],
  area: (id: string) => ["finder", "area", id],
  places: ["finder", "places"],
  savedSearches: ["finder", "saved"],
  ai: ["ai"],
  tools: ["research", "tools"],
} as const;

const showError = (error: unknown) => {
  toast.error(errorMessage(error));
};

/** Refresh the lists that summarise leads. Call it after any change to a lead or its preview. */
function useRefreshLists() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [keys.leads, keys.dashboard, keys.previews, keys.followUps].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
}

export function useProfile(initialData?: Profile) {
  return useQuery({ queryKey: keys.profile, queryFn: () => api<Profile>("/me"), initialData });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: ProfileChanges) => api<Profile>("/me", { method: "PATCH", json: changes }),
    onSuccess: async (profile) => {
      client.setQueryData(keys.profile, profile);
      await client.invalidateQueries({ queryKey: ["lead"] });
    },
  });
}

export function useFinishOnboarding() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<Profile>("/me/onboarded", { method: "POST" }),
    onSuccess: (profile) => client.setQueryData(keys.profile, profile),
    onError: showError,
  });
}

/** Pass a file to replace the logo, or null to remove it. */
export function useChangeLogo() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File | null) => {
      if (!file) return api<Profile>("/me/logo", { method: "DELETE" });
      const form = new FormData();
      form.set("file", file);
      return api<Profile>("/me/logo", { method: "POST", form });
    },
    onSuccess: (profile) => client.setQueryData(keys.profile, profile),
    onError: showError,
  });
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>("/dashboard") });
}

export function useLeads(filters: Partial<LeadFilters>) {
  const params = leadParams(filters);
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
      const refreshes: Promise<unknown>[] = [
        client.invalidateQueries({ queryKey: keys.pitch(id) }),
        client.invalidateQueries({ queryKey: keys.events(id) }),
        refresh(),
      ];
      if (changes.status) refreshes.push(client.invalidateQueries({ queryKey: keys.preview(id) }));
      await Promise.all(refreshes);
    },
  });
}

/** Look for a website of this business. It runs on its own once, so a failure shows on the page and not as a message. */
export function useLookForWebsite(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<Lead>(`/leads/${id}/website`, { method: "POST" }),
    onSuccess: async (lead) => {
      client.setQueryData(keys.lead(id), lead);
      await client.invalidateQueries({ queryKey: keys.pitch(id) });
    },
  });
}

/** Move any lead to another stage. The board uses one of these for all of its cards. */
export function useMoveLead() {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: LeadStatus }) =>
      api<Lead>(`/leads/${id}`, { method: "PATCH", json: { status } }),
    onSuccess: async (lead) => {
      client.setQueryData(keys.lead(lead.id), lead);
      await Promise.all([client.invalidateQueries({ queryKey: ["lead", lead.id] }), refresh()]);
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
export function usePreview(leadId: string, enabled = true) {
  return useQuery({
    queryKey: keys.preview(leadId),
    queryFn: () => api<Preview>(`/leads/${leadId}/preview`, { method: "POST" }),
    enabled,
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
        client.invalidateQueries({ queryKey: keys.events(leadId) }),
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

export function usePitchDraft(leadId: string, kind: PitchKind, channel: Channel) {
  return useQuery({
    queryKey: [...keys.pitch(leadId), kind, channel],
    queryFn: () => api<PitchDraft>(`/leads/${leadId}/pitch?kind=${kind}&channel=${channel}`),
  });
}

/** Save the lead an endpoint returned, and refresh everything that shows it. */
function useKeepLead(leadId: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return async (lead: Lead) => {
    client.setQueryData(keys.lead(leadId), lead);
    await Promise.all([client.invalidateQueries({ queryKey: keys.events(leadId) }), refresh()]);
  };
}

export function useRecordPitch(leadId: string) {
  const onSuccess = useKeepLead(leadId);
  return {
    record: useMutation({
      mutationFn: (sent: { kind: PitchKind; channel: Channel }) =>
        api<Lead>(`/leads/${leadId}/pitches`, { method: "POST", json: sent }),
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

export function useLeadEvents(leadId: string) {
  return useQuery({ queryKey: keys.events(leadId), queryFn: () => api<LeadEvent[]>(`/leads/${leadId}/events`) });
}

export function useFollowUps() {
  return useQuery({ queryKey: keys.followUps, queryFn: () => api<FollowUps>("/follow-ups") });
}

/** Move a reminder to another day, or pass null to stop reminders for this lead. */
export function useChangeFollowUp(leadId: string) {
  return useMutation({
    mutationFn: (at: string | null) => api<Lead>(`/leads/${leadId}/follow-up`, { method: "PUT", json: { at } }),
    onSuccess: useKeepLead(leadId),
    onError: showError,
  });
}

const NOTICE_INTERVAL = 60_000;

export function useNotices() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: keys.notices,
    queryFn: () => api<Notices>("/notices"),
    refetchInterval: NOTICE_INTERVAL,
  });
  const markSeen = useMutation({
    mutationFn: () => api("/notices/seen", { method: "POST" }),
    onSuccess: () =>
      client.setQueryData<Notices>(keys.notices, (current) => (current ? { ...current, unread: 0 } : current)),
  });
  return { ...query, markSeen: markSeen.mutate };
}

export function usePayments(leadId?: string) {
  return useQuery({
    queryKey: [...keys.payments, leadId ?? "all"],
    queryFn: () => api<Payment[]>(leadId ? `/payments?lead_id=${leadId}` : "/payments"),
  });
}

function usePaymentChange<Input>(run: (input: Input) => Promise<Payment | void>) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.payments }),
        client.invalidateQueries({ queryKey: ["lead"] }),
        refresh(),
      ]),
  });
}

export function useSavePayment(leadId: string, paymentId?: string) {
  return usePaymentChange((data: PaymentInput) =>
    paymentId
      ? api<Payment>(`/payments/${paymentId}`, { method: "PUT", json: data })
      : api<Payment>(`/leads/${leadId}/payments`, { method: "POST", json: data }),
  );
}

export function useMovePayment(paymentId: string) {
  return usePaymentChange((status: PaymentStatus) =>
    api<Payment>(`/payments/${paymentId}/status`, { method: "POST", json: { status } }),
  );
}

export function useDeletePayment(paymentId: string) {
  return usePaymentChange(() => api(`/payments/${paymentId}`, { method: "DELETE" }));
}

// Finder

export type PlaceFilters = { area_id: string; trade: TradeChoice; bucket: Bucket; mobile_only: boolean; page: number };

/** Look an area up by name. Only on request: the lookup service does not allow searching while typing. */
export function useFindAreas() {
  return useMutation({
    mutationFn: (text: string) => api<Area[]>(`/finder/areas?q=${encodeURIComponent(text)}`),
    onError: showError,
  });
}

/** One area, loaded with businesses on first use. Asks again until it is ready. */
export function useArea(id: string | null) {
  return useQuery({
    queryKey: keys.area(id ?? ""),
    queryFn: () => api<Area>(`/finder/areas/${id}/load`, { method: "POST" }),
    enabled: Boolean(id),
    staleTime: 0,
    refetchInterval: ({ state }) => (state.data?.status === "LOADING" ? 2000 : false),
  });
}

export function usePlaces(filters: PlaceFilters | null) {
  const params = new URLSearchParams(
    filters ? Object.entries(filters).map(([name, value]) => [name, String(value)]) : [],
  );
  return useQuery({
    queryKey: [...keys.places, filters],
    queryFn: () => api<FinderPage>(`/finder/places?${params}`),
    enabled: Boolean(filters),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) => (state.data?.checking ? 4000 : false),
    refetchIntervalInBackground: false,
  });
}

export function useCheckSites() {
  return useMutation({
    mutationFn: ({ area_id, trade }: Pick<PlaceFilters, "area_id" | "trade">) =>
      api(`/finder/sites/check?area_id=${area_id}&trade=${trade}`, { method: "POST" }),
  });
}

/** Reads Google ratings with the person's own Serper key, so it only runs when they ask. */
export function useReadRatings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (page: { area_id: string; place_ids: string[] }) =>
      api<{ found: number; total: number }>("/finder/ratings", { method: "POST", json: page }),
    onSuccess: ({ found, total }) => toast.success(`Google lists ${found} of these ${total}`),
    onError: showError,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.places }),
        client.invalidateQueries({ queryKey: keys.tools }),
      ]),
  });
}

export function useSavePlace() {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (place: { place_id: string; trade: TradeChoice; area_id: string }) =>
      api<Lead>("/finder/leads", { method: "POST", json: place }),
    // A business that turns out to have a website is refused, and leaves the list.
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: keys.places }), refresh()]),
    onError: showError,
  });
}

export function useRecordCall(leadId: string) {
  return useMutation({
    mutationFn: (call: { outcome: CallOutcome; call_at?: string }) =>
      api<Lead>(`/leads/${leadId}/calls`, { method: "POST", json: call }),
    onSuccess: useKeepLead(leadId),
    onError: showError,
  });
}

export function useScript(leadId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: { way: "call" | "message"; situation: string }) =>
      api<Script>(`/leads/${leadId}/script`, { method: "POST", json: request }),
    onError: showError,
    onSettled: () => client.invalidateQueries({ queryKey: keys.ai }),
  });
}

/** Make the preview from what is known about the lead, and put it online in one go. */
export function useQuickPreview(leadId: string) {
  return usePreviewChange(leadId, async () => {
    await api(`/leads/${leadId}/preview`, { method: "POST" });
    return api<Preview>(`/leads/${leadId}/preview/publish`, { method: "POST" });
  });
}

export function useSavedSearches() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: keys.savedSearches, queryFn: () => api<SavedSearch[]>("/finder/saved") });
  const add = useMutation({
    mutationFn: (search: { area_id: string; trade: TradeChoice; bucket: Bucket }) =>
      api<SavedSearch[]>("/finder/saved", { method: "POST", json: search }),
    onSuccess: (saved) => client.setQueryData(keys.savedSearches, saved),
    onError: showError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/finder/saved/${id}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.savedSearches }),
    onError: showError,
  });
  return { ...query, add, remove };
}

export function useAi() {
  return useQuery({ queryKey: keys.ai, queryFn: () => api<AiOverview>("/ai/providers") });
}

/** Changes a provider, then reads the list again so its order and state are right. */
function useAiMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onError: showError,
    onSettled: () => client.invalidateQueries({ queryKey: keys.ai }),
  });
}

/** The form shows its own errors. The key is not kept in the cache after the request. */
export function useAiConnect() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { provider: string; key: string }) =>
      api<AiProvider>("/ai/providers", { method: "POST", json: input }),
    gcTime: 0,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.ai }),
  });
}

export const useAiChange = () =>
  useAiMutation(({ provider, ...changes }: { provider: string; enabled?: boolean; models?: string[] }) =>
    api<AiProvider>(`/ai/providers/${provider}`, { method: "PATCH", json: changes }),
  );

export const useAiRecheck = () =>
  useAiMutation((provider: string) => api<AiProvider>(`/ai/providers/${provider}/test`, { method: "POST" }));

export const useAiRemove = () =>
  useAiMutation((provider: string) => api(`/ai/providers/${provider}`, { method: "DELETE" }));

export function useAiOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (providers: string[]) => api("/ai/providers/order", { method: "PUT", json: { providers } }),
    // Show the new order at once.
    onMutate: (providers) =>
      client.setQueryData<AiOverview>(
        keys.ai,
        (old) =>
          old && {
            ...old,
            connected: old.connected.toSorted((a, b) => providers.indexOf(a.provider) - providers.indexOf(b.provider)),
          },
      ),
    onError: showError,
    onSettled: () => client.invalidateQueries({ queryKey: keys.ai }),
  });
}

export function useRewrite(leadId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (facts: RewriteFacts) => api<Rewrite>(`/leads/${leadId}/rewrite`, { method: "POST", json: facts }),
    onError: showError,
    onSettled: () => client.invalidateQueries({ queryKey: keys.ai }),
  });
}

export function useTools() {
  return useQuery({ queryKey: keys.tools, queryFn: () => api<ResearchTool[]>("/research/tools") });
}

/** The form shows its own errors. The key is not kept in the cache after the request. */
export function useToolConnect() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { tool: string; key: string }) =>
      api<ToolKey>("/research/tools", { method: "POST", json: input }),
    gcTime: 0,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.tools }),
  });
}

export function useToolAction(tool: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: "test" | "remove") =>
      action === "test"
        ? api<unknown>(`/research/tools/${tool}/test`, { method: "POST" })
        : api<unknown>(`/research/tools/${tool}`, { method: "DELETE" }),
    onError: showError,
    onSettled: () => client.invalidateQueries({ queryKey: keys.tools }),
  });
}
