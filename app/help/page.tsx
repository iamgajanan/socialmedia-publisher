import Link from "next/link";

import { SiteFooter, SiteHeader } from "@/components/marketing/site-header";
import { SUPPORT_EMAIL } from "@/lib/support";

export const metadata = { title: "Help | OmniSocial", description: "How to connect channels, publish posts and fix common problems in OmniSocial." };

const link = "underline underline-offset-4";

const SECTIONS: { id: string; title: string; items: [string, React.ReactNode][] }[] = [
  {
    id: "start",
    title: "Getting started",
    items: [
      ["How do I publish my first post?", <>Connect a channel under <Link href="/connect-accounts" className={link}>Accounts</Link>, then open <Link href="/create-post" className={link}>New post</Link>. Write the text, add a picture or video, choose the channels and press Publish now or Schedule.</>],
      ["What is a publishing user?", "A person, brand or client you post as. Each one has its own channels, so posts for one client cannot land on another client's page."],
      ["Can each channel have its own text?", "Yes. Above the text box, choose a channel and type there. The other channels keep the main text."],
    ],
  },
  {
    id: "channels",
    title: "Connecting channels",
    items: [
      ["Which networks work?", "Facebook Pages, Instagram professional accounts, Threads, LinkedIn profiles and Company Pages, and YouTube channels."],
      ["Instagram does not connect", "Instagram only lets professional accounts publish through other apps. In the Instagram app, switch to a business or creator account, then connect again."],
      ["Google says it has not verified this app", "Google is still reviewing OmniSocial. The connect page explains which buttons to press on that screen."],
      ["A channel says “Needs login”", <>Networks end a login after some time or after a password change. Open <Link href="/connect-accounts" className={link}>Accounts</Link> and connect the channel again. Your scheduled posts stay.</>],
    ],
  },
  {
    id: "posts",
    title: "Posts and media",
    items: [
      ["My post failed", "Open the post to see the reason for each channel. Fix it, then choose Retry failed channels from the menu. Channels that already have the post are left alone."],
      ["A post says “Needs your check”", "The connection dropped while we were sending, so the post may already be online. Look at the channel, then tell OmniSocial whether it is there. Nothing is sent twice without your answer."],
      ["How do I move a scheduled post?", "Drag it to another day on the calendar, or open the post and enter a new date and time. On a phone, use the second way."],
      ["What files can I use?", "Images and videos up to 100 MB each. Instagram needs at least one file and YouTube needs one video."],
    ],
  },
  {
    id: "account",
    title: "Team, account and data",
    items: [
      ["How do I add someone to my team?", <>Create an invite link under <Link href="/team" className={link}>Team</Link>. Editors can write and publish, viewers can only look. Team members never see your channel logins.</>],
      ["I forgot my password", <>Use <Link href="/auth/forgot-password" className={link}>password reset</Link>. We send a link to your email address.</>],
      ["How do I remove a channel or delete my account?", <>Disconnect a channel under <Link href="/connect-accounts" className={link}>Accounts</Link>. To remove everything, open <Link href="/settings" className={link}>Settings</Link> and choose Delete account. Posts that are already online stay on the networks.</>],
    ],
  },
];

export default function HelpPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16 lg:px-8">
        <h1 className="text-4xl font-medium">Help</h1>
        <p className="mt-3 leading-7 text-muted-foreground">Answers to the questions people ask most.</p>
        <nav aria-label="Topics" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">{SECTIONS.map((section) => <a key={section.id} href={`#${section.id}`} className={link}>{section.title}</a>)}</nav>
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="mt-12 scroll-mt-24">
            <h2 className="text-xl font-medium">{section.title}</h2>
            <div className="mt-3 divide-y border-y">
              {section.items.map(([question, answer]) => (
                <details key={question} className="group py-4">
                  <summary className="cursor-pointer rounded-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">{question}</summary>
                  <p className="mt-2 pl-4 leading-7 text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        {SUPPORT_EMAIL && (
          <section className="mt-12">
            <h2 className="text-xl font-medium">Still stuck?</h2>
            <p className="mt-2 leading-7 text-muted-foreground">Write to <a href={`mailto:${SUPPORT_EMAIL}`} className={link}>{SUPPORT_EMAIL}</a>. Add the link of the post and what you expected to happen.</p>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
