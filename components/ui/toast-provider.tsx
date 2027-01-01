"use client";

import * as React from "react";
import { toast as sonner } from "sonner";

import { Toaster } from "@/components/ui/sonner";

export type ToastVariant = "success" | "error" | "scheduled";
type ToastInput = { title: string; message?: string; variant: ToastVariant };

function show({ title, message, variant }: ToastInput) {
  const options = { description: message, duration: variant === "error" ? 8000 : 5000 };
  if (variant === "error") sonner.error(title, options);
  else if (variant === "scheduled") sonner.info(title, options);
  else sonner.success(title, options);
}

const api = { toast: show };

/** Stable across renders, so it is safe in effect dependencies. */
export function useToast() {
  return api;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return <>{children}<Toaster position="bottom-right" closeButton /></>;
}

const RESULT_PARAMS = ["connected", "disconnected", "error", "platform", "access"];

/** Shows the result of a redirect (such as an account connection) once. */
export function ToastMessage({ title, message, variant = "success" }: { title: string; message?: string; variant?: ToastVariant }) {
  const fired = React.useRef(false);

  React.useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    show({ title, message, variant });

    // Remove the result from the address so a refresh does not show it again.
    const url = new URL(window.location.href);
    if (RESULT_PARAMS.some((key) => url.searchParams.has(key))) {
      RESULT_PARAMS.forEach((key) => url.searchParams.delete(key));
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, [message, title, variant]);

  return null;
}
