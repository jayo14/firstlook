import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/app/app-sidebar";
import { Providers } from "@/components/app/providers";
import { SiteHeader } from "@/components/app/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getProfile } from "@/lib/server-api";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function WorkspaceLayout({ children }: LayoutProps<"/app">) {
  // This decides what to show. The API checks the session again on every request.
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (!profile.onboarded_at) redirect("/setup");
  const isOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  return (
    <Providers>
      <SidebarProvider defaultOpen={isOpen}>
        <AppSidebar profile={profile} />
        <SidebarInset className="workspace min-w-0">
          <SiteHeader />
          <div className="mx-auto w-full max-w-[84rem] flex-1 px-4 pt-4 pb-16 md:px-8 md:pt-6">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </Providers>
  );
}
