"use client";

import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { timeAgo } from "@/lib/labels";
import { useNotices } from "@/lib/queries";

export function NoticesMenu() {
  const { data, markSeen } = useNotices();
  const [open, setOpen] = useState(false);
  const unread = data?.unread ?? 0;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && unread > 0) markSeen();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={unread > 0 ? `Notices, ${unread} new` : "Notices"}
          className="relative size-10"
        >
          <BellIcon className="size-[18px]!" strokeWidth={1.7} />
          {unread > 0 && (
            <span className="absolute top-0.5 right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-medium text-primary-foreground">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 max-w-[calc(100vw-2rem)] rounded-3xl p-2">
        <h2 className="px-3 pt-2 pb-1 font-medium">Who opened a preview</h2>
        {data?.items.length ? (
          <ul className="max-h-96 overflow-y-auto">
            {data.items.map((item, index) => (
              <li key={item.id}>
                <Link
                  href={`/app/leads/${item.lead_id}/message`}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-3 rounded-2xl p-3 hover:bg-card"
                >
                  <span
                    className={`mt-2 size-2 shrink-0 rounded-full ${index < unread ? "bg-primary" : "bg-transparent"}`}
                    aria-hidden="true"
                  />
                  <span>
                    <b className="font-medium">{item.business_name}</b> opened the preview. A good time to follow up.
                    <span className="block text-sm text-muted-foreground">{timeAgo(item.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 pt-1 pb-3 text-muted-foreground">
            When a business opens the link you sent, it shows here.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
