"use client";

import { useActionState, useEffect, useState } from "react";

import { updateBranding, type BrandingState } from "@/app/(app)/settings/branding/actions";
import { LogoMark } from "@/components/brand/logo-mark";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";
import { readableInk } from "@/lib/workspace/readable-ink";

type BrandingValues = {
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  customDomain: string | null;
};

const initialState: BrandingState = { ok: false, message: "" };

export function BrandingForm({ values }: { values: BrandingValues }) {
  const [state, formAction, pending] = useActionState(updateBranding, initialState);
  const { toast } = useToast();
  const [name, setName] = useState(values.name);
  const [logoUrl, setLogoUrl] = useState(values.logoUrl ?? "");
  const [color, setColor] = useState(values.primaryColor);

  useEffect(() => {
    if (state.message) toast({ title: state.ok ? "Saved" : "Not saved", message: state.message, variant: state.ok ? "success" : "error" });
  }, [state, toast]);

  return (
    <Card className="max-w-3xl">
      <CardContent>
        <form action={formAction} className="grid gap-8 md:grid-cols-[minmax(0,1fr)_15rem]">
          <input type="hidden" name="accentColor" value={values.accentColor} />
          <input type="hidden" name="customDomain" value={values.customDomain ?? ""} />
          <div className="space-y-5">
            <div className="space-y-2"><Label htmlFor="brandName">Name</Label><Input id="brandName" name="brandName" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></div>
            <div className="space-y-2"><Label htmlFor="logoUrl">Logo link</Label><Input id="logoUrl" name="logoUrl" type="url" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} placeholder="https://example.com/logo.png" /><p className="text-xs text-muted-foreground">A public image, square works best</p></div>
            <div className="space-y-2">
              <Label htmlFor="primaryColor">Colour</Label>
              <div className="flex items-center gap-2"><input type="color" aria-label="Pick a colour" value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#111827"} onChange={(event) => setColor(event.target.value)} className="size-9 shrink-0 cursor-pointer rounded-md border bg-card p-1" /><Input id="primaryColor" name="primaryColor" value={color} onChange={(event) => setColor(event.target.value)} pattern="#[0-9a-fA-F]{6}" title="Six characters after #, such as #faba0f" required className="w-32 font-mono" /></div>
            </div>
            <Button type="submit" disabled={pending}>{pending && <Spinner />}Save</Button>
          </div>
          <div aria-hidden className="h-fit rounded-xl border bg-sidebar p-3">
            <div className="flex items-center gap-2.5"><span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ backgroundColor: color, color: readableInk(color) }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- workspace logos live on any host */}
              {logoUrl ? <img src={logoUrl} alt="" className="size-full object-cover" /> : <LogoMark className="size-5" />}
            </span><span className="truncate text-sm font-medium">{name || "Your workspace"}</span></div>
            <div className="mt-4 space-y-2.5">{[70, 55, 62, 40].map((width) => <div key={width} className="h-2.5 rounded bg-sidebar-accent" style={{ width: `${width}%` }} />)}</div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
