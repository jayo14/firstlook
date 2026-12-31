import type { PreviewPhoto } from "@/components/preview/preview-page";
import { photoUrl } from "@/lib/api";
import type { Photo } from "@/lib/types";

export function toPreviewPhotos(photos: Photo[]): PreviewPhoto[] {
  return photos
    .filter((photo) => photo.status === "READY")
    .map((photo) => ({
      src: photoUrl(photo.id, 1600),
      srcSet: `${photoUrl(photo.id, 640)} 640w, ${photoUrl(photo.id, 1600)} 1600w`,
      width: photo.width ?? 1600,
      height: photo.height ?? 1200,
    }));
}
