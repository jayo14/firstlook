import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SideNav, TabBar } from "@/components/app/nav";
import { Providers } from "@/components/app/providers";
import { getProfile } from "@/lib/server-api";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function WorkspaceLayout({ children }: LayoutProps<"/app">) {
  // This decides what to show. The API checks the session again on every request.
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (!profile.display_name) redirect("/setup");
  return (
    <Providers>
      <div className="mx-auto flex max-w-[96rem]">
        <SideNav />
        <main className="min-w-0 flex-1 px-5 pt-8 pb-32 sm:px-10 lg:pt-12 lg:pb-16">{children}</main>
      </div>
      <TabBar />
    </Providers>
  );
}
