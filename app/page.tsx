import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";

import { StatusDot } from "@/components/common/delivery";
import { PlatformIcon } from "@/components/common/platform-icon";
import { DeliveryScene } from "@/components/marketing/delivery-scene";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-header";
import { WeekPreview } from "@/components/marketing/week-preview";
import { Button } from "@/components/ui/button";
import { platformName } from "@/lib/social/platforms";

const channels = [
  ["instagram", "Photos, carousels and videos"],
  ["facebook", "Text, photos and videos on your Page"],
  ["threads", "Text, photos and videos"],
  ["linkedin", "Text, images, videos and PDF carousels"],
  ["youtube", "Videos and Shorts"],
];

const audiences = [
  ["Creators", "Share a video or thought everywhere your audience follows you"],
  ["Small businesses", "Plan the week's posts in one sitting and let them go out on time"],
  ["Agencies", "Give each client a publishing user with its own connected accounts"],
  ["Marketing teams", "See what is scheduled, what went out and what needs a retry"],
];

const features = [
  ["Write and publish", "Choose the accounts, check the preview for each one, and send"],
  ["Schedule", "Pick a date and time in your own time zone and see the month at a glance"],
  ["Know what arrived", "Every channel reports back on its own, so one problem never hides another"],
  ["Keep your media", "Images and videos you upload stay in your library for the next post"],
  ["Read the numbers", "Views, likes and comments from your channels in one place"],
  ["Connect your tools", "Post from n8n or your own code with an API key and webhooks"],
];

const freePlan = ["10 posts a month", "1 publishing user", "10 connected accounts", "Scheduling and post history"];

export default function Home() {
  return (
    <div className="bg-paper">
      <SiteHeader />
      <main>
        <section className="overflow-hidden border-b">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:px-8 lg:pt-20 lg:pb-20">
            <div>
              <h1 className="text-[2.625rem] leading-[1.05] font-medium tracking-[-0.02em] text-balance sm:text-6xl lg:text-[4rem]">Write it once. Deliver it to every channel</h1>
              <p className="mt-6 max-w-[34rem] text-lg leading-7 text-foreground/70">OmniSocial sends one post to Instagram, Facebook, Threads, LinkedIn and YouTube, now or at the time you choose, and shows you where it arrived.</p>
              <div className="mt-8 flex flex-wrap items-center gap-3"><Button asChild className="h-11 px-5"><Link href="/auth/sign-up">Start free</Link></Button><Button asChild variant="outline" className="h-11 bg-transparent px-5 shadow-none"><Link href="/auth/login">Open workspace</Link></Button></div>
            </div>
            <DeliveryScene />
          </div>
          <div className="mx-auto max-w-6xl px-5 lg:px-8"><WeekPreview /></div>
        </section>

        <section id="platforms" className="scroll-mt-20 border-b">
          <div className="mx-auto max-w-6xl px-5 py-20 lg:px-8 lg:py-24">
            <h2 className="max-w-xl text-3xl leading-tight font-medium sm:text-4xl">Five channels, each in the format it expects</h2>
            <ul className="mt-10 grid border-t sm:grid-cols-2 lg:grid-cols-5">
              {channels.map(([platform, text]) => <li key={platform} className="flex items-start gap-4 border-b py-5 sm:pr-6 lg:block lg:border-b-0"><PlatformIcon platform={platform} className="mt-0.5 size-5" /><div className="lg:mt-5"><p className="font-medium">{platformName(platform)}</p><p className="mt-1 text-sm leading-6 text-foreground/70">{text}</p></div></li>)}
            </ul>
          </div>
        </section>

        <section id="solutions" className="scroll-mt-20 border-b">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:px-8 lg:py-24">
            <h2 className="max-w-sm text-3xl leading-tight font-medium sm:text-4xl">For anyone who runs more than one account</h2>
            <dl className="divide-y border-y">{audiences.map(([name, text]) => <div key={name} className="grid gap-1 py-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6"><dt className="font-medium">{name}</dt><dd className="leading-6 text-foreground/70">{text}</dd></div>)}</dl>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 border-b">
          <div className="mx-auto max-w-6xl px-5 py-20 lg:px-8 lg:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
              <div><h2 className="text-3xl leading-tight font-medium sm:text-4xl">If one channel says no, the rest still go out</h2><p className="mt-4 max-w-md leading-7 text-foreground/70">You see the reason in plain words and try that channel again, without sending the post twice to the others.</p></div>
              <div className="rounded-xl border bg-card p-2 shadow-[0_8px_24px_rgb(0_0_0/0.06)]" role="img" aria-label="Example: a video arrived on YouTube and Instagram, and Facebook can be tried again">
                {[["youtube", "published", "Published"], ["instagram", "published", "Published"], ["facebook", "failed", "Login ran out"]].map(([platform, status, note]) => <div key={platform} className="flex h-14 items-center gap-3 rounded-lg px-4"><PlatformIcon platform={platform} className="text-foreground/70" /><span className="text-sm">{platformName(platform)}</span><span className="ml-auto flex items-center gap-2 text-sm text-muted-foreground"><StatusDot status={status} />{note}</span>{status === "failed" && <span className="ml-1 hidden items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm sm:flex"><RotateCcw className="size-3.5" />Retry</span>}</div>)}
              </div>
            </div>
            <dl className="mt-16 grid gap-x-10 gap-y-8 border-t pt-10 sm:grid-cols-2 lg:grid-cols-3">{features.map(([title, text]) => <div key={title}><dt className="font-medium">{title}</dt><dd className="mt-1.5 text-sm leading-6 text-foreground/70">{text}</dd></div>)}</dl>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 border-b">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 lg:grid-cols-2 lg:px-8 lg:py-24">
            <div><h2 className="text-3xl leading-tight font-medium sm:text-4xl">Free while you get going</h2><p className="mt-4 max-w-md leading-7 text-foreground/70">No card needed. Paid plans with more posts and publishing users are coming.</p></div>
            <div className="rounded-xl border bg-card p-6 sm:p-8">
              <p className="flex items-baseline justify-between"><span className="font-medium">Free plan</span><span className="text-3xl font-medium tabular-nums">₹0</span></p>
              <ul className="mt-6 grid gap-3 border-t pt-6 text-sm sm:grid-cols-2">{freePlan.map((item) => <li key={item} className="flex items-center gap-2.5"><Check className="size-4 text-muted-foreground" strokeWidth={1.6} />{item}</li>)}</ul>
              <Button asChild className="mt-8 h-11 w-full"><Link href="/auth/sign-up">Create a free workspace</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
