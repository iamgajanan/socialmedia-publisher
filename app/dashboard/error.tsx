"use client";

import { CircleAlert } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <EmptyState icon={CircleAlert} title="The overview could not load" description="Your posts are safe. Try loading the page again."><Button onClick={() => reset()}>Try again</Button></EmptyState>;
}
