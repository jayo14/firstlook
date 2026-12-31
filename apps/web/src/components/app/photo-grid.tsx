"use client";

import { ImagePlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { errorMessage, photoUrl } from "@/lib/api";
import { useDeletePhoto, usePhotos, useUploadPhoto } from "@/lib/queries";
import { MAX_UPLOAD_BYTES, shrinkImage } from "@/lib/shrink-image";

const MAX_PHOTOS = 12;

export function PhotoGrid({ leadId }: { leadId: string }) {
  const { data: photos = [], error } = usePhotos(leadId);
  const upload = useUploadPhoto(leadId);
  const remove = useDeletePhoto(leadId);
  const room = MAX_PHOTOS - photos.length;

  async function addPhotos(files: File[]) {
    if (files.length > room) toast.info(`A lead can have ${MAX_PHOTOS} photos. The extra ones were left out.`);
    // One at a time: it is kinder to a slow connection, and a failure stops only its own photo.
    for (const file of files.slice(0, room)) {
      try {
        const photo = await shrinkImage(file);
        if (photo.size > MAX_UPLOAD_BYTES) toast.error(`${file.name}: Use a photo under 4 MB.`);
        else await upload.mutateAsync(photo);
      } catch (caught) {
        toast.error(`${file.name}: ${errorMessage(caught)}`);
      }
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.03em]">Photos</h2>
        <p className="text-muted-foreground">Use photos the business has shared publicly.</p>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {errorMessage(error)}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {photos.map((photo, index) => (
          <li key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary">
            {photo.status === "READY" ? (
              // eslint-disable-next-line @next/next/no-img-element -- already resized by the API
              <img src={photoUrl(photo.id, 640)} alt={`Photo ${index + 1}`} className="size-full object-cover" />
            ) : (
              <p className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
                {photo.status === "PROCESSING"
                  ? "Preparing"
                  : "This photo could not be read. Remove it and try another."}
              </p>
            )}
            <Button
              variant="secondary"
              size="icon"
              aria-label={`Remove photo ${index + 1}`}
              disabled={remove.isPending}
              onClick={() => remove.mutate(photo.id)}
              className="absolute top-2 right-2 bg-card/80 backdrop-blur-md"
            >
              <XIcon />
            </Button>
          </li>
        ))}
        {room > 0 && (
          <li className="aspect-[4/3]">
            <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-input text-center transition-colors duration-300 focus-within:ring-[3px] focus-within:ring-ring/50 hover:bg-card">
              <ImagePlusIcon className="size-6" strokeWidth={1.5} aria-hidden="true" />
              {upload.isPending ? "Uploading" : "Add photos"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                disabled={upload.isPending}
                onChange={(event) => {
                  void addPhotos([...(event.target.files ?? [])]);
                  event.target.value = "";
                }}
              />
            </label>
          </li>
        )}
      </ul>
    </section>
  );
}
