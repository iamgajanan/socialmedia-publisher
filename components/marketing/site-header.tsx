"use client";

import Link from "next/link";
import { Menu } from "lucide-react";

import { LogoMark } from "@/components/brand/logo-mark";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const LINKS = [["Channels", "/#platforms"], ["Who it is for", "/#solutions"], ["What it does", "/#features"], ["Pricing", "/#pricing"]];

export function Wordmark() {
  return <Link href="/" className="flex items-center gap-2.5 rounded-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><LogoMark className="size-5" /></span>OmniSocial</Link>;
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 lg:px-8">
        <Wordmark />
        <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">{LINKS.map(([label, href]) => <Link key={href} href={href} className="transition-colors hover:text-foreground">{label}</Link>)}</nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-3">
          <Link href="/auth/login" className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">Log in</Link>
          <Button asChild size="sm"><Link href="/auth/sign-up">Start free</Link></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Menu" className="md:hidden"><Menu /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">{LINKS.map(([label, href]) => <DropdownMenuItem key={href} asChild><Link href={href}>{label}</Link></DropdownMenuItem>)}<DropdownMenuSeparator /><DropdownMenuItem asChild><Link href="/auth/login">Log in</Link></DropdownMenuItem></DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <p>© OmniSocial</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2"><Link href="/help" className="hover:text-foreground">Help</Link><Link href="/privacy" className="hover:text-foreground">Privacy</Link><Link href="/terms" className="hover:text-foreground">Terms</Link><Link href="/auth/login" className="hover:text-foreground">Log in</Link></nav>
      </div>
    </footer>
  );
}
