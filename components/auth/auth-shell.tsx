import { DeliveryScene } from "@/components/marketing/delivery-scene";
import { Wordmark } from "@/components/marketing/site-header";

export function AuthShell({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-svh bg-background lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Wordmark />
        <div className="m-auto w-full max-w-sm py-12">
          <h1 className="text-[1.75rem] leading-tight font-medium">{title}</h1>
          {description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>}
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
      <div className="hidden items-center justify-center border-l bg-paper p-12 lg:flex"><DeliveryScene compact className="w-full max-w-md" /></div>
    </main>
  );
}
