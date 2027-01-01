import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { reportAppError } = await import("@/lib/ops/alerts");
  await reportAppError({
    source: context.routeType,
    message: error instanceof Error ? error.message : String(error),
    route: `${request.method} ${context.routePath}`,
  });
};
