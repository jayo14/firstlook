import type { ComponentProps } from "react";

import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { NICHE_LABELS, SECTOR_LABELS } from "@/lib/labels";
import type { Kind } from "@/lib/sectors";
import { NICHES, SECTORS } from "@/lib/types";

/** Types that a sector with the same meaning replaces. They are listed only while something still uses them. */
const REPLACED: Kind[] = ["niche:event_centre", "niche:hotel_shortlet", "niche:logistics"];

/** Picks a sector, or one of the wider types for a business outside the sectors. */
export function KindSelect({
  value,
  onKind,
  any,
  ...props
}: Omit<ComponentProps<typeof NativeSelect>, "value" | "onChange"> & {
  value: Kind | "";
  onKind: (kind: string) => void;
  /** The words for no choice, where that is allowed. */
  any?: string;
}) {
  return (
    <NativeSelect {...props} value={value} onChange={(event) => onKind(event.target.value)}>
      {any && <NativeSelectOption value="">{any}</NativeSelectOption>}
      <NativeSelectOptGroup label="Sectors">
        {SECTORS.map((sector) => (
          <NativeSelectOption key={sector} value={`sector:${sector}`}>
            {SECTOR_LABELS[sector]}
          </NativeSelectOption>
        ))}
      </NativeSelectOptGroup>
      <NativeSelectOptGroup label="Other types">
        {NICHES.filter((niche) => value === `niche:${niche}` || !REPLACED.includes(`niche:${niche}`)).map((niche) => (
          <NativeSelectOption key={niche} value={`niche:${niche}`}>
            {NICHE_LABELS[niche]}
          </NativeSelectOption>
        ))}
      </NativeSelectOptGroup>
    </NativeSelect>
  );
}
