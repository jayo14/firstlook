import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api";
import { useAiKey } from "@/stores/ai-key";

/** Returns a function that signs out here, or on every device. It resolves to false when it fails. */
export function useSignOut() {
  const clearKey = useAiKey((state) => state.clear);
  return async (everywhere: boolean): Promise<boolean> => {
    try {
      await api(everywhere ? "/auth/sign-out-everywhere" : "/auth/sign-out", { method: "POST" });
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
    // The next person on this device must not be able to use the key.
    clearKey();
    // A full page load drops everything this person had in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
    return true;
  };
}
