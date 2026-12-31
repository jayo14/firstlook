const MAX_SIDE = 2400;
const LEAVE_ALONE_BYTES = 1_500_000;
/** The API and Vercel refuse anything larger. Keep in step with apps/api/app/routers/photos.py. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Make a large phone photo smaller before upload, to save the person's mobile data. */
export async function shrinkImage(file: File): Promise<File> {
  if (file.size <= LEAVE_ALONE_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob && blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    // The browser cannot read it. The server checks every file and explains what is wrong.
    return file;
  }
}
