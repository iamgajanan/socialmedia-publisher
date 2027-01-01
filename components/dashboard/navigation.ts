import { BarChart3, CalendarDays, CreditCard, FileText, Gauge, Image as ImageIcon, KeyRound, LayoutDashboard, Link2, ListChecks, Palette, PenLine, Plug, Settings, Users, Webhook, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; exact?: boolean; children?: { label: string; href: string }[] };

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Publishing",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Calendar", href: "/schedule", icon: CalendarDays },
      { label: "Posts", href: "/post-history", icon: FileText },
      { label: "Media", href: "/media", icon: ImageIcon },
      {
        label: "Analytics", href: "/analytics", icon: BarChart3,
        children: [{ label: "Summary", href: "/analytics" }, { label: "Posts", href: "/analytics/posts" }, { label: "Accounts", href: "/analytics/accounts" }, { label: "Reports", href: "/analytics/reports" }],
      },
    ],
  },
  {
    label: "Channels",
    items: [
      { label: "Accounts", href: "/connect-accounts", icon: Link2 },
      { label: "Publishing users", href: "/users", icon: Users },
    ],
  },
  {
    label: "Automation",
    items: [
      { label: "Writing assistant", href: "/ai-content", icon: PenLine, exact: true },
      { label: "Approvals", href: "/ai-content/approvals", icon: ListChecks },
      { label: "MCP server", href: "/mcp", icon: Plug },
      { label: "API keys", href: "/api-keys", icon: KeyRound },
      { label: "Webhooks", href: "/webhooks", icon: Webhook },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Settings", href: "/settings", icon: Settings, exact: true },
      { label: "Branding", href: "/settings/branding", icon: Palette },
      { label: "Plan", href: "/billing", icon: CreditCard },
      { label: "Usage", href: "/usage", icon: Gauge },
    ],
  },
];

export function isActive(pathname: string, item: { href: string; exact?: boolean }) {
  return pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
}
