"use client";

import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import Link from "next/link";

import { NextStepButton } from "@/components/app/next-step";
import { StatusBadge } from "@/components/app/page-parts";
import { StatusSelect } from "@/components/app/status-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney, NICHE_LABELS, OPPORTUNITY_LABELS } from "@/lib/labels";
import type { ListedLead } from "@/lib/types";

const column = createColumnHelper<ListedLead>();

const columns = [
  column.accessor("business_name", {
    header: "Business",
    cell: ({ row, getValue }) => (
      <Link href={`/app/leads/${row.original.id}`} className="block py-2 text-base leading-snug font-medium">
        {getValue()}
        <span className="block text-sm font-normal text-muted-foreground">{NICHE_LABELS[row.original.niche]}</span>
      </Link>
    ),
  }),
  column.accessor("opportunity", { header: "Why", cell: ({ getValue }) => OPPORTUNITY_LABELS[getValue()] }),
  column.accessor("area", { header: "Area" }),
  column.accessor("status", { header: "Stage", cell: ({ row }) => <StatusSelect lead={row.original} /> }),
  column.accessor("deal_value", {
    header: "Value",
    cell: ({ row: { original: lead } }) =>
      lead.deal_value === null ? (
        <span className="text-muted-foreground">Not set</span>
      ) : (
        <span className="tabular-nums">{formatMoney(lead.deal_value, lead.currency)}</span>
      ),
  }),
  column.accessor("next_step", { header: "Next step", cell: ({ row }) => <NextStepButton lead={row.original} /> }),
];

export function LeadsTable({ leads }: { leads: ListedLead[] }) {
  // TanStack Table returns functions the React Compiler cannot memoise. This component is small enough not to need it.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: leads,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (lead) => lead.id,
  });
  return (
    <>
      <ul className="md:hidden">
        {leads.map((lead) => (
          <li key={lead.id} className="flex flex-col gap-3 border-b py-4 last:border-0">
            <Link href={`/app/leads/${lead.id}`} className="flex items-center justify-between gap-4">
              <span className="min-w-0">
                <span className="block truncate text-lg font-medium">{lead.business_name}</span>
                <span className="text-muted-foreground">{lead.area}</span>
              </span>
              <StatusBadge status={lead.status} />
            </Link>
            <NextStepButton lead={lead} />
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table className="text-base">
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => (
                  <TableHead key={header.id} className="px-3 font-normal text-muted-foreground first:pl-0">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} className="hover:bg-card/70">
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className="px-3 py-1.5 first:pl-0">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
