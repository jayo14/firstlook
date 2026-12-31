"use client";

import { CompassIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";

import { CommandMenu } from "@/components/app/command-menu";
import { isCurrentPath, NAV_LINKS } from "@/components/app/nav-links";
import { NoticesMenu } from "@/components/app/notices";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useLead } from "@/lib/queries";

const LEAD_PATH = /^\/app\/leads\/([0-9a-f-]{36})/;

export function SiteHeader() {
  const pathname = usePathname();
  const section = NAV_LINKS.find((link) => isCurrentPath(pathname, link.href));
  const leadId = LEAD_PATH.exec(pathname)?.[1];
  const trail = section ? [{ href: section.href, label: section.label }] : [];
  if (pathname === "/app/leads/import") trail.push({ href: pathname, label: "Import" });

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 bg-background/85 px-4 backdrop-blur-xl md:rounded-t-xl md:px-6">
      <SidebarTrigger className="-ml-1.5 size-10" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap text-[15px]">
          {trail.map((item, index) => (
            <Fragment key={item.href}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {index === trail.length - 1 && !leadId ? (
                  <BreadcrumbPage>{item.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={item.href}>{item.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
          {leadId && <LeadCrumb id={leadId} />}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex items-center gap-1.5">
        <CommandMenu />
        <NoticesMenu />
        <Button asChild className="ml-1 hidden h-10 lg:inline-flex">
          <Link href="/app/find">
            <CompassIcon /> Find leads
          </Link>
        </Button>
      </div>
    </header>
  );
}

function LeadCrumb({ id }: { id: string }) {
  const { data: lead } = useLead(id);
  if (!lead) return null;
  return (
    <>
      <BreadcrumbSeparator className="hidden sm:block" />
      <BreadcrumbItem className="hidden min-w-0 sm:block">
        <BreadcrumbPage className="block truncate">{lead.business_name}</BreadcrumbPage>
      </BreadcrumbItem>
    </>
  );
}
