import { cn } from "cn";
import type { ReactNode } from "react";

const PAGE_WIDTH = 375;
const BEZEL = 16;

/**
 * A phone-sized window onto a page. The page is laid out at a real phone's width
 * and scaled to fit. It scrolls, but its links are switched off.
 */
export function PhoneFrame({
  label,
  width,
  className,
  children,
}: {
  label: string;
  width: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("shrink-0 rounded-[2.6rem] bg-[#1d1a18] p-2 shadow-float", className)} style={{ width }}>
      <div
        className="h-full [scrollbar-width:none] overflow-y-auto overscroll-contain rounded-[2.1rem] bg-white"
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        <div inert style={{ zoom: (width - BEZEL) / PAGE_WIDTH }}>
          {children}
        </div>
      </div>
    </div>
  );
}
