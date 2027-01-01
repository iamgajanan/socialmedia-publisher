import { PageHeader } from "@/components/common/page-header";
import { InviteForm, InviteRow, LeaveTeam, MemberRow } from "@/components/team/team-manager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActor } from "@/lib/workspace/actor";
import { roleName } from "@/lib/workspace/invites";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Team | OmniSocial" };

export default async function TeamPage() {
  const [{ userId, workspaceId, isOwner, timezone }, context] = await Promise.all([getActor(), getCurrentWorkspace()]);
  const admin = createAdminClient();
  const [{ data: members, error }, { data: invites }] = await Promise.all([
    admin.from("socialmedia_workspace_members").select("id, profile_id, role, joined_at").eq("workspace_id", workspaceId).eq("status", "active").order("joined_at", { ascending: true }),
    isOwner ? admin.from("socialmedia_team_invites").select("id, label, role, expires_at").eq("workspace_id", workspaceId).is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }) : { data: [] },
  ]);
  if (error) throw new Error("Your team could not be loaded.");

  const { data: profiles } = await admin.from("socialmedia_profiles").select("id, display_name").in("id", (members ?? []).map((member) => member.profile_id));
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.display_name as string | null]));
  // Email addresses are shown to the owner only.
  const emails = new Map(isOwner ? await Promise.all((members ?? []).map(async (member) => [member.profile_id, (await admin.auth.admin.getUserById(member.profile_id)).data.user?.email ?? ""] as const)) : []);
  const people = (members ?? []).map((member) => ({
    id: String(member.id),
    name: names.get(member.profile_id) || emails.get(member.profile_id)?.split("@")[0] || "Team member",
    email: emails.get(member.profile_id) ?? "",
    role: String(member.role),
    isYou: member.profile_id === userId,
  })).sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner"));
  const seats = context.plan.max_team_members;
  const taken = people.length + (invites?.length ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Team" description={isOwner ? "People who work on your posts with their own login. They never see your passwords or channel logins." : `You work in ${context.workspace.name}`}>{!isOwner && <LeaveTeam name={context.workspace.name} />}</PageHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card className="gap-0 overflow-hidden py-0">
            <ul className="divide-y">{people.map((person) => <MemberRow key={person.id} person={person} roleLabel={roleName(person.role)} manage={isOwner && person.role !== "owner"} />)}</ul>
          </Card>
          {invites && invites.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-medium">Open invites</h2>
              <Card className="gap-0 overflow-hidden py-0"><ul className="divide-y">{invites.map((invite) => <InviteRow key={invite.id} id={invite.id} label={invite.label || "Invite link"} detail={`${roleName(invite.role)}, works until ${formatDateTime(invite.expires_at, timezone)}`} />)}</ul></Card>
            </section>
          )}
        </div>
        <div className="space-y-6">
          {isOwner && (
            <Card>
              <CardHeader><CardTitle>Invite someone</CardTitle></CardHeader>
              <CardContent>
                <InviteForm full={taken >= seats} />
                <p className="mt-4 text-xs text-muted-foreground tabular-nums">{taken} of {seats} {seats === 1 ? "place" : "places"} used on the {context.plan.name} plan</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Who can do what</CardTitle></CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm leading-6">
                <div><dt className="font-medium">Editor</dt><dd className="text-muted-foreground">Writes, schedules, publishes and deletes posts and media</dd></div>
                <div><dt className="font-medium">Viewer</dt><dd className="text-muted-foreground">Sees posts, the calendar and the numbers, and changes nothing</dd></div>
                <div><dt className="font-medium">Owner</dt><dd className="text-muted-foreground">Also connects channels and manages people, keys and the plan</dd></div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
