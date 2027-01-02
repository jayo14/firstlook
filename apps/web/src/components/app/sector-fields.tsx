"use client";

import { cn } from "cn";
import { PlusIcon, XIcon } from "lucide-react";

import { Group, type EditorProps } from "@/components/app/editor-fields";
import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { actionLabel, SECTOR_PAGES } from "@/lib/sectors";
import { ACTIONS, type Action, type Sector } from "@/lib/types";

type Column<Row> = { key: keyof Row & string; label: string; placeholder: string; maxLength: number; isLong?: boolean };

/** A list of small rows, each with a few text boxes. */
function Rows<Row extends object>({
  name,
  one,
  rows,
  columns,
  blank,
  max,
  errors,
  onRows,
  extra,
}: {
  /** Where the list sits in the content, which is also how the API names its errors. */
  name: string;
  one: string;
  rows: Row[];
  columns: Column<Row>[];
  blank: Row;
  max: number;
  errors: Record<string, string>;
  onRows: (rows: Row[]) => void;
  extra?: (row: Row, change: (next: Partial<Row>) => void) => React.ReactNode;
}) {
  return (
    <>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-3">
          {rows.map((row, index) => {
            const change = (next: Partial<Row>) =>
              onRows(rows.map((item, position) => (position === index ? { ...item, ...next } : item)));
            const problem = columns.map(({ key }) => errors[`${name}.${index}.${key}`]).find(Boolean);
            return (
              <li key={index} className="flex flex-col gap-2.5 rounded-3xl bg-card p-4">
                <div className="flex gap-2">
                  <div className={cn("grid flex-1 gap-2.5", columns.length > 1 && "sm:grid-cols-2")}>
                    {columns.map(({ key, label, placeholder, maxLength, isLong }) => {
                      const shared = {
                        "aria-label": `${label} of ${one} ${index + 1}`,
                        "aria-invalid": Boolean(errors[`${name}.${index}.${key}`]),
                        placeholder,
                        maxLength,
                        value: String(row[key]),
                      };
                      const edit = (value: string) => change({ [key]: value } as Partial<Row>);
                      return isLong ? (
                        <Textarea
                          key={key}
                          {...shared}
                          rows={3}
                          className="min-h-0 sm:col-span-2"
                          onChange={(event) => edit(event.target.value)}
                        />
                      ) : (
                        <Input key={key} {...shared} onChange={(event) => edit(event.target.value)} />
                      );
                    })}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${one} ${index + 1}`}
                    onClick={() => onRows(rows.filter((_, position) => position !== index))}
                  >
                    <XIcon />
                  </Button>
                </div>
                {problem && <p className="text-sm text-destructive">{problem}</p>}
                {extra?.(row, change)}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length < max && (
        <Button variant="outline" className="self-start" onClick={() => onRows([...rows, blank])}>
          <PlusIcon /> Add a {one}
        </Button>
      )}
    </>
  );
}

export function ServiceFields({ sector, content, errors, edit }: EditorProps & { sector: Sector }) {
  return (
    <Group title={SECTOR_PAGES[sector].titles.services}>
      <p className="-mt-3 text-muted-foreground">
        The page marks examples as examples. Untick the ones they offer, and remove the rest.
      </p>
      <Rows
        name="services"
        one="service"
        rows={content.services}
        max={12}
        errors={errors}
        blank={{ name: "", detail: "", is_sample: false }}
        columns={[
          { key: "name", label: "Name", placeholder: "Service", maxLength: 80 },
          { key: "detail", label: "Detail", placeholder: "Detail", maxLength: 160 },
        ]}
        onRows={(services) => edit({ services })}
        extra={(row, change) => (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start pr-3">
            <Checkbox
              checked={row.is_sample}
              onCheckedChange={(on) => change({ is_sample: on === true })}
              className="size-5 rounded-[0.4rem]"
            />
            Only an example, they have not confirmed it
          </label>
        )}
      />
    </Group>
  );
}

export function TrustFields({ sector, content, errors, edit }: EditorProps & { sector: Sector }) {
  const { titles, licence } = SECTOR_PAGES[sector];
  return (
    <>
      <Group title={titles.certifications}>
        <Rows
          name="certifications"
          one="licence"
          rows={content.certifications}
          max={8}
          errors={errors}
          blank={{ name: "", number: "" }}
          columns={[
            { key: "name", label: "Name", placeholder: licence, maxLength: 100 },
            { key: "number", label: "Number", placeholder: "Number, if they gave it", maxLength: 60 },
          ]}
          onRows={(certifications) => edit({ certifications })}
        />
      </Group>
      <Group title={titles.team}>
        <Rows
          name="team"
          one="person"
          rows={content.team}
          max={8}
          errors={errors}
          blank={{ name: "", role: "" }}
          columns={[
            { key: "name", label: "Name", placeholder: "Full name", maxLength: 80 },
            { key: "role", label: "Role", placeholder: "Role", maxLength: 80 },
          ]}
          onRows={(team) => edit({ team })}
        />
      </Group>
      <Group title={titles.coverage}>
        <Rows
          name="coverage"
          one="place"
          // Stored as plain names, and edited as rows like the other lists.
          rows={content.coverage.map((place) => ({ place }))}
          max={12}
          errors={Object.fromEntries(
            Object.entries(errors).map(([path, text]) => [path.replace(/^(coverage\.\d+)$/, "$1.place"), text]),
          )}
          blank={{ place: "" }}
          columns={[{ key: "place", label: "Name", placeholder: "Town or state", maxLength: 60 }]}
          onRows={(rows) => edit({ coverage: rows.map(({ place }) => place) })}
        />
      </Group>
      <Group title="What customers say">
        <p className="-mt-3 text-muted-foreground">
          Copy the words of a real customer, and say who it was and where you read it. Without one, the page has no such
          section.
        </p>
        <Rows
          name="testimonials"
          one="customer"
          rows={content.testimonials}
          max={6}
          errors={errors}
          blank={{ quote: "", author: "", source: "" }}
          columns={[
            { key: "quote", label: "Words", placeholder: "Their exact words", maxLength: 400, isLong: true },
            { key: "author", label: "Name", placeholder: "Who said it", maxLength: 80 },
            { key: "source", label: "Source", placeholder: "Where, such as Google review", maxLength: 80 },
          ]}
          onRows={(testimonials) => edit({ testimonials })}
        />
      </Group>
    </>
  );
}

export function ActionFields({ sector, content, errors, edit }: EditorProps & { sector: Sector }) {
  return (
    <Group title="Main button">
      <FormField id="action" label="What it asks for" error={errors.action}>
        {(field) => (
          <NativeSelect
            {...field}
            value={content.action ?? SECTOR_PAGES[sector].action}
            onChange={(event) => edit({ action: event.target.value as Action })}
          >
            {ACTIONS.map((action) => (
              <NativeSelectOption key={action} value={action}>
                {actionLabel(sector, action)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormField
        id="whatsapp_message"
        label="Message it starts on WhatsApp"
        hint="The customer can change it before they send it."
        error={errors.whatsapp_message}
      >
        {(field) => (
          <Textarea
            {...field}
            rows={2}
            maxLength={300}
            className="min-h-0"
            value={content.whatsapp_message}
            onChange={(event) => edit({ whatsapp_message: event.target.value })}
          />
        )}
      </FormField>
    </Group>
  );
}
