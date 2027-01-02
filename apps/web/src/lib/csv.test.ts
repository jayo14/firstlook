import { describe, expect, it } from "vitest";

import { MAX_ROWS, readCsv } from "@/lib/csv";

const file = (text: string) => new File([text], "leads.csv", { type: "text/csv" });
const HEADER = "business_name,niche,area,phone";

describe("readCsv", () => {
  it("reads quoted values, other column names and empty lines", async () => {
    const rows = await readCsv(
      file('\uFEFFName,Category,Location,WhatsApp,Note\n"Ade, Sons",cars,Ikeja,0803,"a ""b"""\n\n'),
    );
    expect(rows).toEqual([
      {
        business_name: "Ade, Sons",
        niche: "cars",
        area: "Ikeja",
        phone: "0803",
        email: "",
        instagram_url: "",
        existing_url: "",
        website_status: "",
        notes: 'a "b"',
      },
    ]);
  });

  it.each([
    ["a missing column", "business_name,area\nA,B", /niche/],
    ["no rows", HEADER, /no rows/],
    ["too many rows", `${HEADER}\n${"A,food,B,1\n".repeat(MAX_ROWS + 1)}`, /501 rows/],
  ])("refuses %s", async (_, text, message) => {
    await expect(readCsv(file(text))).rejects.toThrow(message);
  });
});
