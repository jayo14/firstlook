"use client";

import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isCurrentPath, NAV_GROUPS } from "@/components/app/nav-links";
import { useSignOut } from "@/components/app/use-sign-out";
import { LogoMark } from "@/components/site/logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { logoUrl } from "@/lib/api";
import { useDashboard, useProfile } from "@/lib/queries";
import type { Profile } from "@/lib/types";

export function AppSidebar({ profile: initial }: { profile: Profile }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { data: dashboard } = useDashboard();
  const { data: profile = initial } = useProfile(initial);
  const due = dashboard?.follow_ups_due ?? 0;

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="FirstLook">
              <Link href="/app">
                <LogoMark className="size-8!" />
                <span className="text-lg font-semibold tracking-[-0.03em] text-foreground">FirstLook</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel className="text-[13px]">{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.links.map(({ href, label, icon: Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      asChild
                      tooltip={label}
                      isActive={isCurrentPath(pathname, href)}
                      className="h-10 text-[15px] data-[active=true]:shadow-[0_1px_2px_rgb(34_30_27/0.06)]"
                    >
                      <Link
                        href={href}
                        aria-current={isCurrentPath(pathname, href) ? "page" : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon strokeWidth={1.7} className="size-[18px]!" />
                        <span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                    {href === "/app/follow-ups" && due > 0 && (
                      <SidebarMenuBadge className="top-2.5! rounded-full bg-primary px-1.5 text-primary-foreground!">
                        {due}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <UserMenu profile={profile} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function UserMenu({ profile }: { profile: Profile }) {
  const { isMobile } = useSidebar();
  const signOut = useSignOut();
  const name = profile.brand_name || profile.display_name;
  const picture = (
    <Avatar className="size-8 rounded-lg">
      {profile.logo_id && <AvatarImage src={logoUrl(profile.logo_id)} alt="" className="object-contain" />}
      <AvatarFallback className="rounded-lg bg-secondary font-medium text-foreground">
        {name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
  const who = (
    <div className="grid flex-1 text-left leading-tight">
      <span className="truncate font-medium text-foreground">{name}</span>
      <span className="truncate text-[13px] text-muted-foreground">{profile.email}</span>
    </div>
  );
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" aria-label="Your account" className="data-[state=open]:bg-sidebar-accent">
              {picture}
              {who}
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align="end"
            sideOffset={8}
            className="min-w-60 rounded-2xl p-1.5"
          >
            <DropdownMenuLabel className="flex items-center gap-3 font-normal">
              {picture}
              {who}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="h-10 rounded-xl">
              <Link href="/app/settings">
                <SettingsIcon /> Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem className="h-10 rounded-xl" onSelect={() => void signOut(false)}>
              <LogOutIcon /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
