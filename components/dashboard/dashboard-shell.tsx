"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronsUpDown, CircleHelp, LogOut, Monitor, Moon, Plus, Settings, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { logout } from "@/app/auth/actions";
import { switchWorkspace } from "@/app/workspace/actions";
import { LogoMark } from "@/components/brand/logo-mark";
import { CommandMenu } from "@/components/dashboard/command-menu";
import { AccessProvider, useAccess, type Access } from "@/components/dashboard/access";
import { isActive, navGroupsFor } from "@/components/dashboard/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { readableInk } from "@/lib/workspace/readable-ink";

type DashboardShellProps = {
  access: Access;
  children: React.ReactNode;
  user: { name: string; email: string; avatarUrl: string | null };
  currentWorkspace: { id: string; name: string; logoUrl: string | null; primaryColor: string };
  workspaces: { id: string; name: string; role: string }[];
};

function WorkspaceMark({ workspace }: { workspace: DashboardShellProps["currentWorkspace"] }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ backgroundColor: workspace.primaryColor, color: readableInk(workspace.primaryColor) }}>
      {workspace.logoUrl
        // eslint-disable-next-line @next/next/no-img-element -- workspace logos live on any host
        ? <img src={workspace.logoUrl} alt="" className="size-full object-cover" />
        : <LogoMark className="size-5" />}
    </span>
  );
}

function WorkspaceMenu({ currentWorkspace, workspaces }: Pick<DashboardShellProps, "currentWorkspace" | "workspaces">) {
  const name = <span className="truncate text-sm font-medium text-foreground">{currentWorkspace.name}</span>;
  if (workspaces.length < 2) {
    return <Link href="/dashboard" className="flex h-12 min-w-0 items-center gap-2.5 rounded-lg px-2 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"><WorkspaceMark workspace={currentWorkspace} />{name}</Link>;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Switch workspace" className="flex h-12 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          <WorkspaceMark workspace={currentWorkspace} />{name}<ChevronsUpDown className="ml-auto size-4 shrink-0" strokeWidth={1.5} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Workspaces</DropdownMenuLabel>
        {workspaces.map((workspace) => (
          <form key={workspace.id} action={switchWorkspace}>
            <input type="hidden" name="workspaceId" value={workspace.id} />
            <DropdownMenuItem asChild disabled={workspace.id === currentWorkspace.id}>
              <button type="submit" className="w-full"><span className="truncate">{workspace.name}</span>{workspace.id === currentWorkspace.id && <Check className="ml-auto" />}</button>
            </DropdownMenuItem>
          </form>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountMenu({ user }: Pick<DashboardShellProps, "user">) {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Account menu" className="flex h-12 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          <Avatar className="size-8"><AvatarImage src={user.avatarUrl ?? undefined} alt="" /><AvatarFallback className="bg-sidebar-accent text-xs">{user.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-foreground">{user.name}</span><span className="block truncate text-xs">{user.email}</span></span>
          <ChevronsUpDown className="size-4 shrink-0" strokeWidth={1.5} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuItem asChild><Link href="/settings"><Settings />Settings</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/help"><CircleHelp />Help</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light"><Sun />Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark"><Moon />Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system"><Monitor />Same as device</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <form action={logout}><DropdownMenuItem asChild><button type="submit" className="w-full"><LogOut />Log out</button></DropdownMenuItem></form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Navigation() {
  const { isOwner } = useAccess();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);
  return navGroupsFor(isOwner).map((group) => (
    <SidebarGroup key={group.label} className="py-1.5">
      <SidebarGroupLabel className="font-normal">{group.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {group.items.map((item) => {
            const active = isActive(pathname, item);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={active} className="h-9 md:h-8">
                  <Link href={item.href} onClick={close} aria-current={active ? "page" : undefined}><item.icon strokeWidth={1.6} /><span>{item.label}</span></Link>
                </SidebarMenuButton>
                {item.children && active && (
                  <SidebarMenuSub>
                    {item.children.map((child) => <SidebarMenuSubItem key={child.href}><SidebarMenuSubButton asChild isActive={pathname === child.href}><Link href={child.href} onClick={close} aria-current={pathname === child.href ? "page" : undefined}>{child.label}</Link></SidebarMenuSubButton></SidebarMenuSubItem>)}
                  </SidebarMenuSub>
                )}
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
}

export function DashboardShell({ children, access, user, currentWorkspace, workspaces }: DashboardShellProps) {
  const pathname = usePathname();
  return (
    <AccessProvider value={access}><SidebarProvider>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg">Skip to content</a>
      <Sidebar>
        <SidebarHeader><WorkspaceMenu currentWorkspace={currentWorkspace} workspaces={workspaces} /></SidebarHeader>
        <SidebarContent className="gap-1"><Navigation /></SidebarContent>
        <SidebarFooter className="border-t"><AccountMenu user={user} /></SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background px-4 sm:px-6">
          <SidebarTrigger className="-ml-2" />
          <div className="ml-auto flex items-center gap-2">
            <CommandMenu />
            {access.canEdit && pathname !== "/create-post" && <Button asChild size="sm"><Link href="/create-post"><Plus />New post</Link></Button>}
          </div>
        </header>
        <div id="main-content" className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</div>
      </SidebarInset>
    </SidebarProvider></AccessProvider>
  );
}
