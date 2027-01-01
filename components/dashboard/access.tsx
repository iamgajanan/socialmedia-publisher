"use client";

import { createContext, useContext } from "react";

export type Access = { isOwner: boolean; canEdit: boolean };

const AccessContext = createContext<Access>({ isOwner: false, canEdit: false });

/** Decides which buttons to show. The server and the database check every change again. */
export function AccessProvider({ value, children }: { value: Access; children: React.ReactNode }) {
  return <AccessContext value={value}>{children}</AccessContext>;
}

export const useAccess = () => useContext(AccessContext);

export function CanEdit({ children }: { children: React.ReactNode }) {
  return useAccess().canEdit ? children : null;
}
