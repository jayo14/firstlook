/** Shown while a new area is read for the first time. */
export function AreaLoading({ name }: { name: string }) {
  return (
    <div role="status" className="flex flex-col gap-5 rounded-3xl bg-card p-7 sm:p-10">
      <div className="flex flex-col gap-1.5">
        <p className="text-xl font-medium tracking-[-0.03em]">Reading the businesses in {name}</p>
        <p className="max-w-[56ch] text-muted-foreground">
          The first search in a new area takes up to a minute. After that it is instant, for every kind of business.
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-border">
        <div className="h-full w-1/3 rounded-full bg-primary motion-safe:animate-[slide_1.8s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}
