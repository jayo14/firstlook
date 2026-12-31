import type { Metadata } from "next";

import { AuthShell } from "@/components/app/auth-shell";
import { VerifyLink } from "@/components/app/verify-link";

export const metadata: Metadata = { title: "Signing in", robots: { index: false }, referrer: "no-referrer" };

export default function VerifyPage() {
  return (
    <AuthShell title="Signing you in" intro="This takes a moment.">
      <VerifyLink />
    </AuthShell>
  );
}
