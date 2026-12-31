import { LeadShell } from "@/components/app/lead-shell";

export default async function LeadLayout({ children, params }: LayoutProps<"/app/leads/[id]">) {
  return <LeadShell leadId={(await params).id}>{children}</LeadShell>;
}
