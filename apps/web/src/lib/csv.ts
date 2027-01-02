import Papa from "papaparse";

import { IMPORT_COLUMNS, type ImportColumn, type ImportRow } from "@/lib/types";

export const MAX_ROWS = 500;
const MAX_BYTES = 2 * 1024 * 1024;

const OTHER_NAMES: Record<string, ImportColumn> = {
  name: "business_name",
  business: "business_name",
  company: "business_name",
  type: "niche",
  category: "niche",
  sector: "niche",
  website_state: "website_status",
  location: "area",
  phone_number: "phone",
  whatsapp: "phone",
  mobile: "phone",
  email_address: "email",
  mail: "email",
  instagram: "instagram_url",
  instagram_handle: "instagram_url",
  website: "existing_url",
  url: "existing_url",
  note: "notes",
};

function toColumn(header: string): string {
  const name = header
    .trim()
    .toLowerCase()
    .replace(/[^a-z]+/g, "_")
    .replace(/^_|_$/g, "");
  return OTHER_NAMES[name] ?? name;
}

/** Read a CSV file into rows. Throws an Error with a message for the person. */
export async function readCsv(file: File): Promise<ImportRow[]> {
  if (file.size > MAX_BYTES) throw new Error("This file is over 2 MB. Split it into smaller ones.");
  const { data, meta } = Papa.parse<Record<string, string | undefined>>(await file.text(), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: toColumn,
  });
  const missing = (["business_name", "niche", "area"] as const).filter((name) => !meta.fields?.includes(name));
  if (missing.length > 0) throw new Error(`These columns are missing: ${missing.join(", ")}.`);
  if (data.length === 0) throw new Error("This file has no rows under its header.");
  if (data.length > MAX_ROWS)
    throw new Error(`This file has ${data.length} rows. The most at one time is ${MAX_ROWS}.`);
  return data.map(
    (row) => Object.fromEntries(IMPORT_COLUMNS.map((name) => [name, (row[name] ?? "").trim()])) as ImportRow,
  );
}
