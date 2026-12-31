/** Browser client for the API. Requests go through this site's own /api path. */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const OFFLINE = "Could not reach FirstLook. Check your connection and try again.";

export async function readError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  const error = (body as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null)
    ?.error;
  return new ApiError(
    response.status,
    error?.code ?? "unknown",
    error?.message ?? "Something failed on our side. Try again.",
    error?.fields ?? {},
  );
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; json?: unknown; form?: FormData };

export async function api<T = void>(path: string, { method = "GET", json, form }: Options = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: json === undefined ? undefined : { "Content-Type": "application/json" },
      body: json === undefined ? form : JSON.stringify(json),
    });
  } catch {
    throw new ApiError(0, "offline", OFFLINE);
  }
  if (response.status === 401) {
    // A full page load also drops everything the last person had in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/sign-in");
  }
  if (!response.ok) throw await readError(response);
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something failed. Try again.";
}

export function photoUrl(id: string, width: 640 | 1600): string {
  return `/api/media/${id}/${width}.webp`;
}

export function logoUrl(id: string): string {
  return `/api/media/logos/${id}.png`;
}
