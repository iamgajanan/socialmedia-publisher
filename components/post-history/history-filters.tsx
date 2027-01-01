"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

const STATUSES = [["all", "Any status"], ["draft", "Draft"], ["scheduled", "Scheduled"], ["publishing", "Publishing"], ["published", "Published"], ["failed", "Failed"], ["cancelled", "Cancelled"]];

export function HistoryFilters({ query, status }: { query: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function apply(nextQuery: string, nextStatus: string) {
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
    startTransition(() => router.push(params.size ? `/post-history?${params}` : "/post-history"));
  }

  return (
    <form className="flex gap-2" role="search" onSubmit={(event) => { event.preventDefault(); apply(String(new FormData(event.currentTarget).get("q") ?? ""), status); }}>
      <div className="relative min-w-0 flex-1 sm:max-w-sm">
        {pending ? <Spinner className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" /> : <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.6} />}
        <Input name="q" type="search" defaultValue={query} key={query} placeholder="Search" aria-label="Search posts, channels and accounts" className="bg-card pl-9" />
      </div>
      <Select value={status || "all"} onValueChange={(value) => apply(query, value)}>
        <SelectTrigger aria-label="Status" className="w-36 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>{STATUSES.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
    </form>
  );
}
