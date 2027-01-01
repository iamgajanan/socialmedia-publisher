"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Posts and accounts belong to one publishing user at a time. */
export function UserSwitcher({ users, activeId }: { users: { id: string; name: string }[]; activeId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  if (users.length < 2) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground" id="publishing-as">Publishing as</span>
      <Select value={activeId} disabled={pending} onValueChange={(id) => startTransition(() => router.push(`${pathname}?user=${encodeURIComponent(id)}`))}>
        <SelectTrigger aria-labelledby="publishing-as" className="min-w-36 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent align="end">{users.map((user) => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
