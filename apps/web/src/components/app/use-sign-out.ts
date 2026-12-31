import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api";

/** Returns a function that signs out here, or on every device. It resolves to false when it fails. */
export function useSignOut() {
  return async (everywhere: boolean): Promise<boolean> => {
    try {
      await api(everywhere ? "/auth/sign-out-everywhere" : "/auth/sign-out", { method: "POST" });
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
    // A full page load drops everything this person had in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
    return true;
  };
}
