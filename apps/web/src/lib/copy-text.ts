import { toast } from "sonner";

/** Copy text and say so. Returns false when the browser refuses. */
export async function copyText(text: string, done: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
    return true;
  } catch {
    toast.error("Your browser blocked copying. Select the text and copy it.");
    return false;
  }
}
