import {
  BookOpenIcon,
  CompassIcon,
  HouseIcon,
  MessageCircleReplyIcon,
  ReceiptTextIcon,
  SettingsIcon,
  SmartphoneIcon,
  StoreIcon,
  type LucideIcon,
} from "lucide-react";

export type NavLink = { href: string; label: string; icon: LucideIcon };

export const NAV_GROUPS: { title: string; links: NavLink[] }[] = [
  {
    title: "Today",
    links: [
      { href: "/app", label: "Home", icon: HouseIcon },
      { href: "/app/find", label: "Find leads", icon: CompassIcon },
      { href: "/app/follow-ups", label: "Follow-ups", icon: MessageCircleReplyIcon },
    ],
  },
  {
    title: "Clients",
    links: [
      { href: "/app/leads", label: "Leads", icon: StoreIcon },
      { href: "/app/previews", label: "Previews", icon: SmartphoneIcon },
      { href: "/app/payments", label: "Payments", icon: ReceiptTextIcon },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/app/playbook", label: "Playbook", icon: BookOpenIcon },
      { href: "/app/settings", label: "Settings", icon: SettingsIcon },
    ],
  },
];

export const NAV_LINKS = NAV_GROUPS.flatMap((group) => group.links);

export function isCurrentPath(pathname: string, href: string): boolean {
  return href === "/app" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
