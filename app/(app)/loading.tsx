import { Skeleton } from "@/components/ui/skeleton";

/** Shown at once after a click, while the page itself is on its way. */
export default function Loading() {
  return <div className="space-y-6" role="status" aria-label="Loading"><Skeleton className="h-9 w-40" /><Skeleton className="h-28 w-full rounded-xl" /><Skeleton className="h-80 w-full rounded-xl" /></div>;
}
