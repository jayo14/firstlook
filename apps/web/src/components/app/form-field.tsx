import type { ReactNode } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";

/** A label, one control, a hint, and an error that is announced and tied to the control. */
export function FormField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
}) {
  const note = `${id}-note`;
  return (
    <Field data-invalid={Boolean(error)} className="gap-2">
      <FieldLabel htmlFor={id} className="text-[15px]">
        {label}
      </FieldLabel>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error || hint ? note : undefined })}
      {error ? (
        <FieldError id={note}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={note}>{hint}</FieldDescription>
      )}
    </Field>
  );
}
