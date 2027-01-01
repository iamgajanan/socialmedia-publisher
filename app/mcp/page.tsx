import Link from "next/link";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;
export const metadata = { title: "MCP server | OmniSocial" };

const tools = [
  ["list_connected_accounts", "See which channels are connected"],
  ["publish_post", "Publish now, only after a clear confirmation"],
  ["schedule_post", "Schedule for later, only after a clear confirmation"],
  ["get_post_status", "Check how far a post got"],
  ["get_analytics", "Read totals, posts, accounts and reports"],
  ["generate_platform_content", "Draft a version for each channel"],
];

export default function McpPage() {
  const site = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/$/, "");
  return (
    <div className="space-y-6">
      <PageHeader title="MCP server" description="Lets an AI agent such as Claude work with your channels. It cannot delete posts or disconnect accounts."><Button asChild variant="outline"><Link href="/api-keys">API keys</Link></Button></PageHeader>
      <Card>
        <CardHeader><CardTitle>Connect an agent</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]">
            <dt className="text-muted-foreground">Address</dt><dd className="font-mono text-[0.8125rem] break-all">{site}/api/mcp</dd>
            <dt className="text-muted-foreground">Header</dt><dd className="font-mono text-[0.8125rem] break-all">Authorization: Bearer YOUR_API_KEY</dd>
            <dt className="text-muted-foreground">Safety</dt><dd className="max-w-prose leading-6">Publishing and scheduling need <code className="font-mono text-[0.8125rem]">confirm=true</code>. Your channel logins are never shared with the agent, and every call is recorded.</dd>
          </dl>
        </CardContent>
      </Card>
      <Card className="gap-0 py-0">
        <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>What an agent can do</CardTitle></CardHeader>
        <dl className="divide-y">{tools.map(([name, text]) => <div key={name} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[16rem_minmax(0,1fr)]"><dt className="font-mono text-[0.8125rem]">{name}</dt><dd className="text-muted-foreground">{text}</dd></div>)}</dl>
      </Card>
    </div>
  );
}
