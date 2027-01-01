import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function StartButton({ children, light = false }: { children: string; light?: boolean }) {
  return (
    <Button
      asChild
      size="lg"
      variant={light ? "secondary" : "default"}
      className="group h-14 pr-2 pl-7 has-[>svg]:pr-2"
    >
      <Link href="/sign-in">
        {children}
        <span
          className={`ml-2 flex size-10 items-center justify-center rounded-full transition-transform duration-500 ease-settle group-hover:rotate-45 ${light ? "bg-primary text-primary-foreground" : "bg-primary-foreground/15"}`}
        >
          <ArrowUpRightIcon />
        </span>
      </Link>
    </Button>
  );
}
