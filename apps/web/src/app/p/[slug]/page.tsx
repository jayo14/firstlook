import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ConceptView } from "@/components/preview/concept-view";
import { PreviewPage } from "@/components/preview/preview-page";
import { ViewTracker } from "@/components/preview/view-tracker";
import { photoUrl } from "@/lib/api";
import { toPreviewPhotos } from "@/lib/photos";
import { getPublicPreview } from "@/lib/server-api";

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const preview = await getPublicPreview((await params).slug);
  if (!preview) return { title: "Page not found", robots: { index: false, follow: false } };

  const title = { absolute: `${preview.business_name}, ${preview.area}` };
  const description = preview.content.subheadline || preview.content.headline;
  const cover = preview.photos[0];
  return {
    title,
    description,
    // Unpaid concepts must not compete with the real business in search results.
    robots: preview.is_concept ? { index: false, follow: false } : { index: true, follow: true },
    alternates: { canonical: `/p/${preview.slug}` },
    openGraph: {
      title: title.absolute,
      description: preview.content.headline,
      url: `/p/${preview.slug}`,
      images: cover ? [{ url: photoUrl(cover.id, 640) }] : [],
    },
  };
}

export default async function PublicPreviewPage({ params }: PageProps<"/p/[slug]">) {
  const preview = await getPublicPreview((await params).slug);
  if (!preview) notFound();
  const page = {
    template: preview.template_key,
    businessName: preview.business_name,
    area: preview.area,
    phone: preview.phone,
    email: preview.email,
    instagram: preview.instagram_handle,
    content: preview.content,
    photos: toPreviewPhotos(preview.photos),
  };
  return (
    <div className="min-h-svh bg-white">
      <ViewTracker slug={preview.slug} />
      {preview.maker ? (
        <ConceptView
          {...page}
          opportunity={preview.opportunity}
          websiteStatus={preview.website_status}
          maker={preview.maker}
          audit={preview.content.audit}
          showBefore={preview.content.show_before}
        />
      ) : (
        <PreviewPage {...page} isConcept={false} />
      )}
    </div>
  );
}
