"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";

import { useAccess } from "@/components/dashboard/access";
import { navGroupsFor } from "@/components/dashboard/navigation";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { isOwner, canEdit } = useAccess();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <Button variant="outline" size="sm" aria-label="Search" onClick={() => setOpen(true)} className="text-muted-foreground md:w-52 md:justify-start">
        <Search />
        <span className="hidden flex-1 text-left font-normal md:inline">Go to</span>
        <Kbd className="hidden md:inline-flex">⌘K</Kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Go to" description="Open a page">
        <CommandInput placeholder="Go to a page" />
        <CommandList>
          <CommandEmpty>No page with that name</CommandEmpty>
          {canEdit && <CommandGroup heading="Create"><CommandItem onSelect={() => go("/create-post")}><Plus />New post</CommandItem></CommandGroup>}
          {navGroupsFor(isOwner).map((group) => (
            <CommandGroup key={group.label} heading={group.label}>
              {group.items.flatMap((item) => [
                <CommandItem key={item.href} value={`${group.label} ${item.label}`} onSelect={() => go(item.href)}><item.icon />{item.label}</CommandItem>,
                ...(item.children ?? []).slice(1).map((child) => <CommandItem key={child.href} value={`${item.label} ${child.label}`} onSelect={() => go(child.href)}><item.icon />{item.label}: {child.label}</CommandItem>),
              ])}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
