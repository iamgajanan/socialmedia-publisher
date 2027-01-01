import { BarChart3, CalendarDays, CreditCard, FileText, Gauge, Image as ImageIcon, KeyRound, LayoutDashboard, Link2, ListChecks, Palette, PenLine, Plug, Settings, Users, UsersRound, Webhook, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon; exact?: boolean; /** Hidden from team members. */ ownerOnly?: boolean; children?: { label: string; href: string }[] };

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
      { label: "Accounts", href: "/connect-accounts", icon: Link2, ownerOnly: true },
      { label: "Publishing users", href: "/users", icon: Users, ownerOnly: true },
    ],
  },
  {
    label: "Automation",
    items: [
      { label: "Writing assistant", href: "/ai-content", icon: PenLine, exact: true, ownerOnly: true },
      { label: "Approvals", href: "/ai-content/approvals", icon: ListChecks, ownerOnly: true },
      { label: "MCP server", href: "/mcp", icon: Plug, ownerOnly: true },
      { label: "API keys", href: "/api-keys", icon: KeyRound, ownerOnly: true },
      { label: "Webhooks", href: "/webhooks", icon: Webhook, ownerOnly: true },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Settings", href: "/settings", icon: Settings, exact: true },
      { label: "Team", href: "/team", icon: UsersRound },
      { label: "Branding", href: "/settings/branding", icon: Palette, ownerOnly: true },
      { label: "Plan", href: "/billing", icon: CreditCard, ownerOnly: true },
      { label: "Usage", href: "/usage", icon: Gauge, ownerOnly: true },
    ],
  },
];

/** The menu for this person. */
export function navGroupsFor(isOwner: boolean) {
  return NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => isOwner || !item.ownerOnly) })).filter((group) => group.items.length > 0);
}

export function isActive(pathname: string, item: { href: string; exact?: boolean }) {
  return pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
}
