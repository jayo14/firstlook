"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PageTitle } from "@/components/app/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage } from "@/lib/api";
import { readCsv } from "@/lib/csv";
import { NICHE_LABELS, SECTOR_LABELS } from "@/lib/labels";
import { useImportLeads } from "@/lib/queries";
import { type ImportColumn, type ImportResult, type ImportRow } from "@/lib/types";

const COLUMN_LABELS: Record<ImportColumn, string> = {
  business_name: "Business name",
  niche: "Sector",
  website_status: "Website status",
  area: "Area",
  phone: "Phone",
  email: "Email",
  instagram_url: "Instagram",
  existing_url: "Website",
  notes: "Notes",
};

const EXAMPLE = "business_name,niche,area,phone,email,instagram_url,existing_url,website_status,notes";
// A sector wins over a type with the same name, as it does in the API.
const TYPES = Object.entries({ ...NICHE_LABELS, ...SECTOR_LABELS });

/** The API names the Instagram column after the lead field it fills. */
const toColumn = (field: string) => (field === "instagram_handle" ? "instagram_url" : field) as ImportColumn;

export default function ImportPage() {
  const router = useRouter();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [checked, setChecked] = useState<ImportResult["rows"]>([]);
  const [edited, setEdited] = useState(false);
  const [fileError, setFileError] = useState<string>();
  const run = useImportLeads();

  async function check(next: ImportRow[]) {
    const result = await run.mutateAsync({ rows: next, dry_run: true });
    setRows(next);
    setChecked(result.rows);
    setEdited(false);
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return;
    setFileError(undefined);
    try {
      const next = await readCsv(file);
      await check(next);
      setFileName(file.name);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : errorMessage(error));
    }
  }

  function edit(index: number, column: ImportColumn, value: string) {
    setRows(rows.map((row, position) => (position === index ? { ...row, [column]: value } : row)));
    setEdited(true);
  }

  // Failures are shown by the mutation itself, so there is nothing more to do here.
  const recheck = () => void check(rows).catch(() => undefined);
  const skip = (index: number) => {
    const rest = rows.filter((_, position) => position !== index);
    if (rest.length > 0) return void check(rest).catch(() => undefined);
    setRows([]);
    setChecked([]);
  };

  async function save() {
    const result = await run.mutateAsync({ rows, dry_run: false });
    toast.success(result.imported === 1 ? "One lead was imported" : `${result.imported} leads were imported`);
    router.push("/app/leads?status=NEW");
  }

  const problems = checked.filter((row) => Object.keys(row.errors).length > 0);
  const ready = checked.filter((row) => Object.keys(row.errors).length === 0);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <Link href="/app/leads" className="self-start py-1 text-muted-foreground hover:text-foreground">
          Back to leads
        </Link>
        <PageTitle
          actions={
            checked.length > 0 && (
              <Button
                size="lg"
                disabled={problems.length > 0 || edited || run.isPending}
                onClick={() => void save().catch(() => undefined)}
              >
                {run.isPending ? "Working" : `Import ${ready.length} ${ready.length === 1 ? "lead" : "leads"}`}
              </Button>
            )
          }
        >
          {checked.length === 0
            ? "Import a list"
            : problems.length === 0
              ? `All ${ready.length} are ready`
              : `${ready.length} ready, ${problems.length} to fix`}
        </PageTitle>
      </div>

      <div className="flex flex-col items-start gap-5 rounded-[2rem] bg-card p-8 sm:p-10">
        {fileName ? (
          <p className="text-lg">
            <b className="font-medium break-all">{fileName}</b>
            <span className="text-muted-foreground"> with {rows.length} rows</span>
          </p>
        ) : (
          <div className="flex max-w-full flex-col gap-3">
            <p className="text-lg">
              Use a CSV file with this first line. Give a phone, an email or an Instagram name. The rest can be empty.
            </p>
            <code className="overflow-x-auto rounded-xl bg-muted px-4 py-3 text-sm whitespace-nowrap">{EXAMPLE}</code>
          </div>
        )}
        <Button asChild variant={fileName ? "outline" : "default"}>
          <label className="cursor-pointer focus-within:ring-[3px] focus-within:ring-ring/50">
            {fileName ? "Choose another file" : "Choose a CSV file"}
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={run.isPending}
              onChange={(event) => {
                void chooseFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
        </Button>
        {fileError && (
          <p role="alert" className="text-destructive">
            {fileError}
          </p>
        )}
      </div>

      {problems.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-medium tracking-[-0.03em]">Fix these or skip them</h2>
            <Button disabled={!edited || run.isPending} onClick={recheck}>
              Check again
            </Button>
          </div>
          <ul className="flex flex-col gap-3">
            {problems.map(({ index, errors }) => (
              <li key={index} className="flex flex-wrap items-start gap-x-8 gap-y-5 rounded-3xl bg-card p-6">
                <div className="min-w-44 flex-1">
                  <p className="text-lg font-medium">{rows[index]?.business_name || "No name"}</p>
                  <p className="text-muted-foreground">
                    Row {index + 1}
                    {rows[index]?.area && `, ${rows[index].area}`}
                  </p>
                </div>
                <div className="flex min-w-60 flex-[2] flex-col gap-4">
                  {Object.entries(errors).map(([field, message]) => {
                    const column = toColumn(field);
                    const shared = {
                      "aria-label": `${COLUMN_LABELS[column]} for row ${index + 1}`,
                      "aria-describedby": `row-${index}-${column}`,
                      value: rows[index]?.[column] ?? "",
                    };
                    return (
                      <div key={field} className="flex flex-col gap-1.5">
                        {column === "niche" ? (
                          <NativeSelect {...shared} onChange={(event) => edit(index, column, event.target.value)}>
                            {!TYPES.some(([value]) => value === shared.value) && (
                              <NativeSelectOption value={shared.value}>
                                {shared.value || "Choose a sector"}
                              </NativeSelectOption>
                            )}
                            {TYPES.map(([value, label]) => (
                              <NativeSelectOption key={value} value={value}>
                                {label}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        ) : (
                          <Input {...shared} onChange={(event) => edit(index, column, event.target.value)} />
                        )}
                        <p id={`row-${index}-${column}`} className="text-destructive">
                          {message}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <Button variant="ghost" disabled={run.isPending} onClick={() => skip(index)}>
                  Skip
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ready.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-2xl font-medium tracking-[-0.03em]">Ready to import</h2>
          <Table className="text-base">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {["Business", "Area", "Phone"].map((name) => (
                  <TableHead key={name} className="px-3 font-normal text-muted-foreground first:pl-0">
                    {name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {ready.map(({ index, lead }) => (
                <TableRow key={index}>
                  <TableCell className="px-3 py-3.5 pl-0 font-medium">{rows[index]?.business_name}</TableCell>
                  <TableCell className="px-3 py-3.5">{rows[index]?.area}</TableCell>
                  <TableCell className="px-3 py-3.5 tabular-nums">{lead?.phone}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
