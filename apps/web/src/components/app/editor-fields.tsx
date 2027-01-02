"use client";

import { cn } from "cn";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { photoUrl } from "@/lib/api";
import { SECTOR_PAGES } from "@/lib/sectors";
import {
  ACCENTS,
  type Accent,
  type Audit,
  type CopyField,
  type Lead,
  type Niche,
  type Photo,
  type PreviewContent,
  type ReviewCount,
} from "@/lib/types";

export type EditorProps = {
  content: PreviewContent;
  errors: Record<string, string>;
  edit: (change: Partial<PreviewContent>) => void;
};

export function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium tracking-[-0.02em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const COPY: { name: CopyField; label: string; maxLength: number; rows: number }[] = [
  { name: "headline", label: "Headline", maxLength: 90, rows: 2 },
  { name: "subheadline", label: "Line under the headline", maxLength: 200, rows: 2 },
  { name: "about", label: "About the business", maxLength: 600, rows: 4 },
];

export function CopyFields({ content, errors, edit, action }: EditorProps & { action: ReactNode }) {
  const confirm = (name: CopyField) => ({ unreviewed: content.unreviewed.filter((item) => item !== name) });
  return (
    <Group title="Words" action={action}>
      {COPY.map(({ name, label, maxLength, rows }) => {
        const unreviewed = content.unreviewed.includes(name);
        return (
          <div key={name} className="flex flex-col gap-1">
            <FormField id={name} label={label} error={errors[name]}>
              {(field) => (
                <Textarea
                  {...field}
                  rows={rows}
                  maxLength={maxLength}
                  value={content[name]}
                  onChange={(event) => edit({ [name]: event.target.value, ...confirm(name) })}
                  className={cn("min-h-0", unreviewed && "border-primary ring-1 ring-primary")}
                />
              )}
            </FormField>
            {unreviewed && (
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <p className="text-muted-foreground">Written by AI. Is every word true?</p>
                <Button variant="link" className="px-0" onClick={() => edit(confirm(name))}>
                  Yes, keep it
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </Group>
  );
}

const DETAILS: { name: "capacity" | "hours" | "address"; label: string; maxLength: number; placeholder: string }[] = [
  { name: "capacity", label: "Capacity", maxLength: 40, placeholder: "300 guests" },
  { name: "hours", label: "Opening hours", maxLength: 120, placeholder: "Monday to Saturday, 9am to 7pm" },
  { name: "address", label: "Address", maxLength: 160, placeholder: "Street and landmark" },
];

const MAX_FEATURES = 8;

export function DetailFields({ template, content, errors, edit }: EditorProps & { template: Niche }) {
  const setFeature = (index: number, value: string) =>
    edit({ features: content.features.map((item, position) => (position === index ? value : item)) });
  return (
    <Group title="Details">
      <p className="-mt-3 text-muted-foreground">Leave out anything you do not know. The page will not mention it.</p>
      {DETAILS.filter(({ name }) => name !== "capacity" || (content.sector ?? template) === "event_centre").map(
        ({ name, label, ...input }) => (
          <FormField key={name} id={name} label={label} error={errors[name]}>
            {(field) => (
              <Input
                {...field}
                {...input}
                value={content[name]}
                onChange={(event) => edit({ [name]: event.target.value })}
              />
            )}
          </FormField>
        ),
      )}
      <FormField id="map_url" label="Map link" error={errors.map_url}>
        {(field) => (
          <Input
            {...field}
            inputMode="url"
            maxLength={500}
            placeholder="https://maps.app.goo.gl/"
            value={content.map_url ?? ""}
            onChange={(event) => edit({ map_url: event.target.value || null })}
          />
        )}
      </FormField>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-medium">Highlights</legend>
        {content.features.map((feature, index) => (
          <div key={index} className="flex gap-2">
            <Input
              aria-label={`Highlight ${index + 1}`}
              aria-invalid={Boolean(errors[`features.${index}`])}
              maxLength={80}
              placeholder="Parking inside the compound"
              value={feature}
              onChange={(event) => setFeature(index, event.target.value)}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove highlight ${index + 1}`}
              onClick={() => edit({ features: content.features.filter((_, position) => position !== index) })}
            >
              <XIcon />
            </Button>
          </div>
        ))}
        {content.features.length < MAX_FEATURES && (
          <Button variant="ghost" className="self-start" onClick={() => edit({ features: [...content.features, ""] })}>
            <PlusIcon /> Add a highlight
          </Button>
        )}
      </fieldset>
    </Group>
  );
}

const ITEM_TITLES: Record<Niche, { title: string; add: string; name: string }> = {
  event_centre: { title: "Packages", add: "Add a package", name: "Saturday, full day" },
  car_property: { title: "Listings", add: "Add a listing", name: "Toyota Corolla" },
  salon_food: { title: "Menu and services", add: "Add an item", name: "Jollof rice and chicken" },
  clinic_spa: { title: "Treatments", add: "Add a treatment", name: "Dental cleaning" },
  hotel_shortlet: { title: "Rooms", add: "Add a room", name: "One-bedroom flat" },
  school: { title: "Classes and programmes", add: "Add a class", name: "Nursery" },
  professional: { title: "What they do", add: "Add a service", name: "Company registration" },
  contractor: { title: "Projects and services", add: "Add a project", name: "Four-bedroom duplex" },
  furniture: { title: "Collection", add: "Add a piece", name: "Six-seat dining set" },
  logistics: { title: "Services", add: "Add a service", name: "Door-to-door delivery" },
  travel: { title: "Trips and services", add: "Add a trip", name: "Weekend in Accra" },
};
const MAX_ITEMS = 12;

export function ItemFields({ template, content, errors, edit }: EditorProps & { template: Niche }) {
  const page = content.sector && SECTOR_PAGES[content.sector];
  const labels = page ? { title: page.titles.items, ...page.item } : ITEM_TITLES[template];
  const setItem = (index: number, change: Partial<PreviewContent["items"][number]>) =>
    edit({ items: content.items.map((item, position) => (position === index ? { ...item, ...change } : item)) });
  return (
    <Group title={labels.title}>
      {content.items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {content.items.map((item, index) => (
            <li key={index} className="flex flex-col gap-2.5 rounded-3xl bg-card p-4">
              <div className="flex gap-2">
                <Input
                  aria-label={`Name of item ${index + 1}`}
                  aria-invalid={Boolean(errors[`items.${index}.name`])}
                  maxLength={80}
                  placeholder={labels.name}
                  value={item.name}
                  onChange={(event) => setItem(index, { name: event.target.value })}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove item ${index + 1}`}
                  onClick={() => edit({ items: content.items.filter((_, position) => position !== index) })}
                >
                  <XIcon />
                </Button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-[2fr_1fr]">
                <Input
                  aria-label={`Detail of item ${index + 1}`}
                  maxLength={160}
                  placeholder="Detail"
                  value={item.detail}
                  onChange={(event) => setItem(index, { detail: event.target.value })}
                />
                <Input
                  aria-label={`Price of item ${index + 1}`}
                  maxLength={40}
                  placeholder="Price they gave you"
                  value={item.price}
                  onChange={(event) => setItem(index, { price: event.target.value })}
                />
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start pr-3">
                <Checkbox
                  checked={item.is_sample}
                  onCheckedChange={(on) => setItem(index, { is_sample: on === true })}
                  className="size-5 rounded-[0.4rem]"
                />
                This is a sample, not a real listing
              </label>
            </li>
          ))}
        </ul>
      )}
      {content.items.length < MAX_ITEMS && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => edit({ items: [...content.items, { name: "", detail: "", price: "", is_sample: false }] })}
        >
          <PlusIcon /> {labels.add}
        </Button>
      )}
    </Group>
  );
}

const ACCENT_NAMES: Record<Accent, { label: string; color: string }> = {
  rust: { label: "Rust", color: "#8c3b1c" },
  forest: { label: "Forest", color: "#2c4a3b" },
  ink: { label: "Ink", color: "#26282d" },
  plum: { label: "Plum", color: "#5a2a3e" },
};
const MAX_CHOSEN_PHOTOS = 8;

export function LookFields({ photos, content, edit }: EditorProps & { photos: Photo[] }) {
  const ready = photos.filter((photo) => photo.status === "READY");
  const toggle = (id: string) =>
    edit({
      photo_ids: content.photo_ids.includes(id)
        ? content.photo_ids.filter((item) => item !== id)
        : [...content.photo_ids, id].slice(0, MAX_CHOSEN_PHOTOS),
    });
  return (
    <Group title="Look">
      <div role="group" aria-label="Main colour" className="flex gap-3">
        {ACCENTS.map((accent) => (
          <button
            key={accent}
            type="button"
            aria-label={ACCENT_NAMES[accent].label}
            aria-pressed={content.accent === accent}
            onClick={() => edit({ accent })}
            style={{ backgroundColor: ACCENT_NAMES[accent].color }}
            className="flex size-12 items-center justify-center rounded-full text-white ring-offset-3 ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
          >
            {content.accent === accent && <CheckIcon className="size-5" />}
          </button>
        ))}
      </div>
      {ready.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground">Choose photos in the order you want them. The first one is the cover.</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {ready.map((photo, index) => {
              const place = content.photo_ids.indexOf(photo.id);
              return (
                <button
                  key={photo.id}
                  type="button"
                  aria-pressed={place >= 0}
                  aria-label={place >= 0 ? `Photo ${index + 1}, in place ${place + 1}` : `Photo ${index + 1}, not used`}
                  onClick={() => toggle(photo.id)}
                  className="relative aspect-square overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-primary"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                  <img src={photoUrl(photo.id, 640)} alt="" className="size-full object-cover" />
                  {place >= 0 && (
                    <span className="absolute top-1.5 left-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                      {place + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground">Add photos in step 1 and they will appear here.</p>
      )}
    </Group>
  );
}

const STARTER_TIPS = [
  "Ask happy customers for a review after each visit",
  "Add your website link to your Google listing",
  "Reply to every new review",
];

function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

/** Starts with the numbers FirstLook read on Google Maps, if it did. The user can correct them, and stands behind them. */
export function AuditFields({ lead, content, errors, edit }: EditorProps & { lead: Lead }) {
  const { audit } = content;
  const search = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lead.business_name} ${lead.area}`)}`;
  const set = (change: Partial<Audit>) => audit && edit({ audit: { ...audit, ...change } });
  const setNearby = (index: number, value: ReviewCount) =>
    audit && set({ nearby: audit.nearby.map((item, position) => (position === index ? value : item)) });

  return (
    <Group
      title="Review check"
      action={
        audit ? (
          <Button variant="ghost" onClick={() => edit({ audit: null })}>
            Remove
          </Button>
        ) : undefined
      }
    >
      <p className="-mt-3 text-muted-foreground">
        Compare their Google reviews with the top places nearby. A gap they can see gets more replies.
      </p>
      {audit ? (
        <div className="flex flex-col gap-5">
          <p>
            <a href={search} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
              Open Google Maps
            </a>{" "}
            and check these numbers.
          </p>
          <ReviewInputs
            label={lead.business_name}
            value={audit.own}
            errors={errors}
            path="audit.own"
            onChange={(own) => set({ own })}
          />
          {audit.nearby.map((value, index) => (
            <ReviewInputs
              key={index}
              label={`Nearby place ${index + 1}`}
              value={value}
              errors={errors}
              path={`audit.nearby.${index}`}
              onChange={(next) => setNearby(index, next)}
              onRemove={
                audit.nearby.length > 1
                  ? () => set({ nearby: audit.nearby.filter((_, position) => position !== index) })
                  : undefined
              }
            />
          ))}
          {audit.nearby.length < 3 && (
            <Button
              variant="ghost"
              className="self-start"
              onClick={() => set({ nearby: [...audit.nearby, { rating: 0, reviews: 0 }] })}
            >
              <PlusIcon /> Add a nearby place
            </Button>
          )}
          <FormField id="checked-on" label="Day you looked" error={errors["audit.checked_on"]}>
            {(field) => (
              <Input
                {...field}
                type="date"
                max={today()}
                value={audit.checked_on}
                onChange={(event) => event.target.value && set({ checked_on: event.target.value })}
              />
            )}
          </FormField>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[15px] font-medium">What would help them</legend>
            {[0, 1, 2].map((index) => (
              <Input
                key={index}
                aria-label={`Tip ${index + 1}`}
                maxLength={140}
                value={audit.tips[index] ?? ""}
                onChange={(event) => {
                  const tips = [0, 1, 2].map((position) =>
                    position === index ? event.target.value : (audit.tips[position] ?? ""),
                  );
                  set({ tips });
                }}
              />
            ))}
          </fieldset>
        </div>
      ) : (
        <Button
          variant="outline"
          className="self-start"
          onClick={() =>
            edit({
              audit: {
                own: { rating: lead.rating ?? 0, reviews: lead.reviews ?? 0 },
                nearby: lead.nearby.length
                  ? lead.nearby.map(({ rating, reviews }) => ({ rating, reviews }))
                  : [{ rating: 0, reviews: 0 }],
                checked_on: lead.rated_at ? new Date(lead.rated_at).toLocaleDateString("en-CA") : today(),
                tips: STARTER_TIPS,
              },
            })
          }
        >
          <PlusIcon /> Add a review check
        </Button>
      )}
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <Checkbox
          checked={content.show_before}
          onCheckedChange={(on) => edit({ show_before: on === true })}
          className="size-5 rounded-[0.4rem]"
        />
        Let them switch between today and the new website
      </label>
    </Group>
  );
}

function ReviewInputs({
  label,
  value,
  errors,
  path,
  onChange,
  onRemove,
}: {
  label: string;
  value: ReviewCount;
  errors: Record<string, string>;
  path: string;
  onChange: (value: ReviewCount) => void;
  onRemove?: () => void;
}) {
  const error = errors[`${path}.rating`] ?? errors[`${path}.reviews`];
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[15px] font-medium">{label}</p>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          aria-label={`Stars for ${label}`}
          aria-invalid={Boolean(errors[`${path}.rating`])}
          min={0}
          max={5}
          step={0.1}
          value={value.rating || ""}
          placeholder="Stars"
          onChange={(event) => onChange({ ...value, rating: Number(event.target.value) })}
        />
        <Input
          type="number"
          aria-label={`Reviews for ${label}`}
          aria-invalid={Boolean(errors[`${path}.reviews`])}
          min={0}
          step={1}
          value={value.reviews || ""}
          placeholder="Reviews"
          onChange={(event) => onChange({ ...value, reviews: Number(event.target.value) })}
        />
        {onRemove && (
          <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={onRemove}>
            <XIcon />
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
