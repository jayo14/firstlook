"use client";

import { cn } from "cn";
import { HouseIcon, SettingsIcon, SmartphoneIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/site/logo";

const LINKS = [
  { href: "/app", label: "Home", icon: HouseIcon },
  { href: "/app/leads", label: "Leads", icon: StoreIcon },
  { href: "/app/previews", label: "Previews", icon: SmartphoneIcon },
  { href: "/app/settings", label: "Settings", icon: SettingsIcon },
];

function useCurrent() {
  const path = usePathname();
  return (href: string) => (href === "/app" ? path === href : path.startsWith(href));
}

export function SideNav() {
  const isCurrent = useCurrent();
  return (
    <div className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-10 p-6 lg:flex">
      <Link href="/app" aria-label="FirstLook workspace" className="px-3">
        <Logo />
      </Link>
      <nav aria-label="Workspace" className="flex flex-col gap-1">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent(href) ? "page" : undefined}
            className={cn(
              "flex h-12 items-center gap-3 rounded-full px-4 transition-colors duration-300",
              isCurrent(href) ? "bg-card font-medium" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function TabBar() {
  const isCurrent = useCurrent();
  return (
    <nav
      aria-label="Workspace"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 grid grid-cols-4 rounded-full bg-[#faf8f5]/80 p-1.5 shadow-(--shadow-float) ring-1 ring-black/5 backdrop-blur-xl lg:hidden"
    >
      {LINKS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? "page" : undefined}
          className={cn(
            "flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-xs",
            isCurrent(href) ? "bg-foreground font-medium text-background" : "text-muted-foreground",
          )}
        >
          <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
