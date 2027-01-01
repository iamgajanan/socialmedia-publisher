import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div className="space-y-6" role="status" aria-label="Loading overview"><Skeleton className="h-9 w-40" /><Skeleton className="h-28 w-full rounded-xl" /><Skeleton className="h-80 w-full rounded-xl" /><Skeleton className="h-64 w-full rounded-xl" /></div>;
}
