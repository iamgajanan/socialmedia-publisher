import { SupportContact } from "@/components/marketing/support-contact";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-header";

export const metadata = { title: "Privacy Policy | OmniSocial" };

export default function PrivacyPage() {
  return (
    <><SiteHeader /><main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-medium">Privacy Policy</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: January 1, 2027</p>
      <div className="mt-10 space-y-8 text-sm leading-7">
        <section><h2 className="text-xl font-medium">Information we process</h2><p className="mt-2">OmniSocial processes account information, social account identifiers, publishing content, scheduling information, and platform analytics needed to provide the service.</p></section>
        <section><h2 className="text-xl font-medium">Social platform data</h2><p className="mt-2">When you connect a social platform, OmniSocial uses the permissions you grant to authenticate, publish content, retrieve account information, and retrieve analytics supported by that platform.</p></section>
        <section><h2 className="text-xl font-medium">YouTube and Google data</h2>
          <p className="mt-2">OmniSocial uses YouTube API Services to connect YouTube channels. Google&apos;s handling of your data is described in the <a href="https://www.google.com/policies/privacy" className="underline underline-offset-4">Google Privacy Policy</a>.</p>
          <p className="mt-3">When you connect a YouTube channel, we access and store:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>your channel ID, name, handle, picture, and link, to show which channel is connected;</li>
            <li>access and refresh tokens, stored encrypted, to publish without asking you to sign in each time;</li>
            <li>the IDs of videos you publish through OmniSocial, to show your publishing history;</li>
            <li>channel and video statistics, such as views, likes, comments, and subscriber counts, to show your analytics.</li>
          </ul>
          <p className="mt-3">We upload a video to YouTube only when you, or someone or an API key you have authorized, publishes or schedules it. We do not sell Google user data or use it for advertising.</p>
          <p className="mt-3">Disconnecting a channel in OmniSocial deletes its stored tokens, channel details, and statistics from our database. Videos already on YouTube stay there. You can also remove OmniSocial&apos;s access at any time in your <a href="https://security.google.com/settings/security/permissions" className="underline underline-offset-4">Google security settings</a>.</p>
          <p className="mt-3">OmniSocial&apos;s use and transfer of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy" className="underline underline-offset-4">Google API Services User Data Policy</a>, including its Limited Use requirements.</p>
        </section>
        <section><h2 className="text-xl font-medium">Service providers and cookies</h2><p className="mt-2">We use service providers to run OmniSocial, including Vercel for hosting, Supabase for accounts, database, and file storage, and Resend for email. If you use AI content features, the text you provide is sent to OpenAI to generate a result. When you publish, your content is sent to the platforms you choose. We use cookies to keep you signed in and to complete account connections securely, and we save your theme choice in your browser.</p></section>
        <section><h2 className="text-xl font-medium">Security</h2><p className="mt-2">OAuth credentials and access tokens are handled server-side and protected using application security controls. We do not intentionally expose access tokens in the client interface.</p></section>
        <section><h2 className="text-xl font-medium">Retention and deletion</h2><p className="mt-2">Data is retained only as needed to provide the service, maintain account and publishing history, and meet operational or legal requirements. You can disconnect connected social accounts from OmniSocial and revoke authorization with the relevant platform.</p></section>
        <section><h2 className="text-xl font-medium">Contact</h2><p className="mt-2"><SupportContact about="For privacy questions or requests, write to" fallback="For privacy questions or requests, use the support contact provided by the service operator." /></p></section>
      </div>
    </main><SiteFooter /></>
  );
}
