import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import stallPhoto from "@/assets/photos/market-stall.webp";
import { Logo } from "@/components/site/logo";

export function AuthShell({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-svh gap-3 p-3 lg:grid-cols-2">
      <main className="flex flex-col px-5 py-5 sm:px-10">
        <Link href="/" aria-label="FirstLook home" className="self-start">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 py-14">
          <div className="flex flex-col gap-4">
            <h1 className="text-5xl leading-none font-medium tracking-[-0.05em] text-balance sm:text-6xl">{title}</h1>
            <p className="text-lg leading-relaxed text-pretty text-muted-foreground">{intro}</p>
          </div>
          {children}
        </div>
      </main>
      <div className="relative hidden overflow-hidden rounded-[2rem] lg:block">
        <Image
          src={stallPhoto}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="50vw"
          className="object-cover object-[60%_20%]"
        />
      </div>
    </div>
  );
}
