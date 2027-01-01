import { cn } from "cn";
import Link from "next/link";

import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import {
  ABOUT,
  FIND_GUIDE,
  CONTACT_EMAIL,
  GUIDES,
  LAGOS_GUIDE,
  PRIVACY,
  REPOSITORY,
  SCRIPT_GUIDE,
  TERMS,
} from "@/lib/site";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#who", label: "Who it finds" },
  { href: "/#previews", label: "Previews" },
  { href: "/#price", label: "Price" },
  { href: GUIDES.path, label: GUIDES.name },
];

export function SiteNav() {
  return (
    <header className="fixed inset-x-0 top-4 z-40 px-4">
      <div className="mx-auto flex h-16 max-w-4xl items-center gap-8 rounded-full bg-[#faf8f5]/70 pr-2 pl-5 ring-1 ring-black/5 backdrop-blur-xl backdrop-saturate-150">
        <Link href="/" aria-label="FirstLook home" className="flex items-center">
          <Logo />
        </Link>
        <nav aria-label="Main" className="mr-auto hidden gap-7 text-[15px] md:flex">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="py-3 transition-colors hover:text-primary">
              {link.label}
            </Link>
          ))}
        </nav>
        <Button
          asChild
          variant="ghost"
          className="mr-0 ml-auto h-12 bg-foreground px-6 text-background hover:bg-foreground/85 hover:text-background md:ml-0"
        >
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </div>
    </header>
  );
}

const COLUMNS = [
  { title: "FirstLook", links: [...LINKS.slice(0, 4), { href: ABOUT.path, label: ABOUT.name }] },
  {
    title: "Guides",
    links: [FIND_GUIDE, SCRIPT_GUIDE, LAGOS_GUIDE].map(({ path, name }) => ({ href: path, label: name })),
  },
  {
    title: "Trust",
    links: [
      { href: PRIVACY.path, label: PRIVACY.name },
      { href: TERMS.path, label: TERMS.name },
      { href: `mailto:${CONTACT_EMAIL}`, label: "Email us" },
      { href: REPOSITORY, label: "Code on GitHub" },
    ],
  },
];

/** Links for the dark closing card. They reach every public page in one step. */
export function FooterLinks({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-x-10 gap-y-8 text-[15px] text-background/70 sm:grid-cols-4", className)}>
      <p>FirstLook, made in Lagos</p>
      {COLUMNS.map(({ title, links }) => (
        <nav key={title} aria-label={title}>
          <p className="font-medium text-background">{title}</p>
          <ul className="mt-2">
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className="inline-block py-1.5 transition-colors hover:text-background">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
}
