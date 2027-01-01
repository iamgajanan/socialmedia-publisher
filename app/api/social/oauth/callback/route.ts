import { isWorkspaceOwner } from "@/lib/workspace/membership";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptToken } from "@/lib/social/token-crypto";
import { canCreatePageContent, discoverMetaPages } from "@/lib/social/meta-discovery";
import { isYoutubeChannelMissing } from "@/lib/social/youtube-connect";
import { getPkceVerifierCookieName, getProviderConfig, SOCIAL_PLATFORMS, type SocialPlatform } from "@/lib/social/oauth";

function isPlatform(value: string): value is SocialPlatform { return SOCIAL_PLATFORMS.includes(value as SocialPlatform); }
type JsonRecord = Record<string, unknown>;
type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: number; refresh_expires_in?: number; scope?: string; open_id?: string; data?: Array<{ access_token?: string; user_id?: string; permissions?: string; expires_in?: number }> };
function record(value: unknown): JsonRecord { return value && typeof value === "object" ? value as JsonRecord : {}; }
function stringValue(value: unknown) { return typeof value === "string" ? value : undefined; }

async function checkExistingAssignment(
  admin: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  platform: SocialPlatform,
  externalAccountId: string,
  workspaceUserId: string,
) {
  const { data, error } = await admin
    .from("socialmedia_social_accounts")
    .select("id, socialmedia_user_id")
    .eq("workspace_id", workspaceId)
    .eq("platform", platform)
    .eq("external_account_id", externalAccountId)
    .maybeSingle();

  if (error) return { error: true, alreadyAssigned: false };
  return { error: false, alreadyAssigned: Boolean(data?.socialmedia_user_id && data.socialmedia_user_id !== workspaceUserId) };
}

function profileValues(platform: SocialPlatform, payload: unknown) {
  const root = record(payload);
  if (platform === "youtube") { const items = Array.isArray(root.items) ? root.items : []; const item = record(items[0]); const snippet = record(item.snippet); const thumbnails = record(snippet.thumbnails); const thumbnail = record(thumbnails.default); const id = stringValue(item.id); return { id, name: stringValue(snippet.title), username: stringValue(snippet.customUrl), avatar: stringValue(thumbnail.url), url: id ? `https://youtube.com/channel/${id}` : undefined }; }
  if (platform === "x") { const item = record(root.data); const username = stringValue(item.username); return { id: stringValue(item.id), name: stringValue(item.name), username, avatar: stringValue(item.profile_image_url), url: username ? `https://x.com/${username}` : undefined }; }
  if (platform === "threads") return { id: stringValue(root.id), name: stringValue(root.name), username: stringValue(root.username), avatar: stringValue(root.threads_profile_picture_url), url: stringValue(root.username) ? `https://www.threads.com/@${root.username}` : undefined };
  if (platform === "tiktok") { const item = record(root.data && typeof root.data === "object" ? record(root.data).user ?? root.data : root.data); return { id: stringValue(item.open_id), name: stringValue(item.display_name), username: stringValue(item.username), avatar: stringValue(item.avatar_url), url: stringValue(item.profile_deep_link) }; }
  if (platform === "linkedin") return { id: stringValue(root.sub), name: stringValue(root.name), username: stringValue(root.email), avatar: stringValue(root.picture), url: undefined };
  const picture = record(root.picture); const pictureData = record(picture.data); return { id: stringValue(root.id), name: stringValue(root.name), username: stringValue(root.username), avatar: stringValue(pictureData.url) ?? stringValue(root.picture), url: undefined };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const store = await cookies();
  const state = url.searchParams.get("state");
  const expectedState = store.get("social_oauth_state")?.value;
  const platformValue = store.get("social_oauth_platform")?.value;
  const workspaceUserCookie = store.get("social_oauth_user")?.value;
  const pkce = store.get(getPkceVerifierCookieName())?.value;
  const code = url.searchParams.get("code");
  store.delete("social_oauth_state"); store.delete("social_oauth_platform"); store.delete("social_oauth_user"); store.delete(getPkceVerifierCookieName());

  if (!state || !expectedState || state !== expectedState || !platformValue || !isPlatform(platformValue)) return NextResponse.redirect(new URL("/connect-accounts?error=state", request.url));
  const platform = platformValue;
  if (!code) return NextResponse.redirect(new URL(`/connect-accounts?error=denied&platform=${platform}`, request.url));

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return NextResponse.redirect(new URL("/auth/login", request.url));
  if (!(await isWorkspaceOwner(String(userId)))) return NextResponse.redirect(new URL("/dashboard", request.url));

  const { data: ownerProfile } = await supabase.from("socialmedia_profiles").select("workspace_id").eq("id", String(userId)).maybeSingle();
  if (!ownerProfile?.workspace_id) return NextResponse.redirect(new URL("/users?error=workspace", request.url));
  const { data: selectedUser } = await supabase.from("socialmedia_users").select("id").eq("workspace_id", ownerProfile.workspace_id).eq("id", workspaceUserCookie ?? "").maybeSingle();
  const { data: fallbackUser } = selectedUser ? { data: selectedUser } : await supabase.from("socialmedia_users").select("id").eq("workspace_id", ownerProfile.workspace_id).order("created_at", { ascending: true }).limit(1).maybeSingle();
  const workspaceUserId = fallbackUser?.id;
  if (!workspaceUserId) return NextResponse.redirect(new URL("/users?error=user_required", request.url));

  const config = getProviderConfig(platform);
  if (!config) return NextResponse.redirect(new URL(`/connect-accounts?error=setup&platform=${platform}`, request.url));

  const body = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: config.redirectUri });
  if (config.tokenClientKey) { body.set(config.tokenClientKey, config.clientId); body.set("client_secret", config.clientSecret); } else { body.set("client_id", config.clientId); if (!config.clientSecretInBasicAuth) body.set("client_secret", config.clientSecret); }
  if (pkce) body.set("code_verifier", pkce);
  const headers: HeadersInit = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
  if (config.clientSecretInBasicAuth) headers.Authorization = `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`;
  const tokenResponse = await fetch(config.tokenUrl, { method: "POST", headers, body, cache: "no-store" });
  if (!tokenResponse.ok) return NextResponse.redirect(new URL(`/connect-accounts?error=token&platform=${platform}`, request.url));
  const tokens = (await tokenResponse.json()) as TokenResponse;
  const instagramToken = platform === "instagram" ? tokens.data?.[0] : undefined;
  const initialAccessToken = instagramToken?.access_token ?? tokens.access_token;
  if (!initialAccessToken) return NextResponse.redirect(new URL(`/connect-accounts?error=token&platform=${platform}`, request.url));
  let accessToken = initialAccessToken;
  let expiresIn = instagramToken?.expires_in ?? tokens.expires_in;
  const grantedScopes = instagramToken?.permissions ? instagramToken.permissions.split(/[ ,]+/).filter(Boolean) : tokens.scope ? tokens.scope.split(/[ ,]+/).filter(Boolean) : config.scopes;

  if (platform === "instagram") {
    const longLivedUrl = new URL("https://graph.instagram.com/access_token"); longLivedUrl.searchParams.set("grant_type", "ig_exchange_token"); longLivedUrl.searchParams.set("client_secret", config.clientSecret); longLivedUrl.searchParams.set("access_token", accessToken);
    const longLivedResponse = await fetch(longLivedUrl, { method: "GET", cache: "no-store" });
    if (!longLivedResponse.ok) return NextResponse.redirect(new URL(`/connect-accounts?error=token&platform=${platform}`, request.url));
    const longLived = (await longLivedResponse.json()) as TokenResponse; if (!longLived.access_token) return NextResponse.redirect(new URL(`/connect-accounts?error=token&platform=${platform}`, request.url));
    accessToken = longLived.access_token; expiresIn = longLived.expires_in ?? expiresIn;
    const profileResponse = await fetch(config.profileUrl, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
    if (!profileResponse.ok) return NextResponse.redirect(new URL(`/connect-accounts?error=profile&platform=${platform}`, request.url));
    const profile = record(await profileResponse.json()); const externalId = stringValue(profile.user_id) ?? stringValue(profile.id);
    if (!externalId) return NextResponse.redirect(new URL(`/connect-accounts?error=profile&platform=${platform}`, request.url));
    const admin = createAdminClient();
    const assignment = await checkExistingAssignment(admin, ownerProfile.workspace_id, platform, externalId, workspaceUserId);
    if (assignment.error) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    if (assignment.alreadyAssigned) return NextResponse.redirect(new URL(`/connect-accounts?error=already_connected&platform=${platform}&user=${workspaceUserId}`, request.url));
    const { error: profileError } = await admin.from("socialmedia_profiles").upsert({ id: String(userId) }, { onConflict: "id" });
    if (profileError) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    const username = stringValue(profile.username);
    const { data: savedAccount, error: accountError } = await admin.from("socialmedia_social_accounts").upsert({ profile_id: String(userId), workspace_id: ownerProfile.workspace_id, socialmedia_user_id: workspaceUserId, platform, account_name: username ? `@${username}` : "Instagram", external_account_id: externalId, username, avatar_url: stringValue(profile.profile_picture_url) ?? null, status: "connected", metadata: { meta_connection_type: "instagram_login", instagram_account_type: stringValue(profile.account_type) ?? null }, token_expires_at: typeof expiresIn === "number" ? new Date(Date.now() + expiresIn * 1000).toISOString() : null, provider_account_url: username ? `https://www.instagram.com/${username}` : null, scopes: grantedScopes }, { onConflict: "profile_id,platform,external_account_id" }).select("id").single();
    if (accountError || !savedAccount?.id) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    const { error: secretError } = await admin.from("socialmedia_account_secrets").upsert({ social_account_id: savedAccount.id, access_token_ciphertext: encryptToken(accessToken), refresh_token_ciphertext: null }, { onConflict: "social_account_id" });
    if (secretError) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    return NextResponse.redirect(new URL(`/connect-accounts?connected=1&platform=instagram&user=${workspaceUserId}`, request.url));
  }

  if (platform === "threads") {
    const longLivedUrl = new URL("https://graph.threads.net/access_token"); longLivedUrl.searchParams.set("grant_type", "th_exchange_token"); longLivedUrl.searchParams.set("client_secret", config.clientSecret); longLivedUrl.searchParams.set("access_token", accessToken);
    const longLivedResponse = await fetch(longLivedUrl, { method: "GET", cache: "no-store" }); if (!longLivedResponse.ok) return NextResponse.redirect(new URL(`/connect-accounts?error=token&platform=${platform}`, request.url));
    const longLived = (await longLivedResponse.json()) as TokenResponse; if (!longLived.access_token) return NextResponse.redirect(new URL(`/connect-accounts?error=token&platform=${platform}`, request.url)); accessToken = longLived.access_token; expiresIn = longLived.expires_in;
  }

  if (platform === "facebook") {
    const graphVersion = process.env.META_GRAPH_VERSION?.trim(); if (!graphVersion) return NextResponse.redirect(new URL(`/connect-accounts?error=setup&platform=${platform}`, request.url));
    const admin = createAdminClient(); const { error: profileError } = await admin.from("socialmedia_profiles").upsert({ id: String(userId) }, { onConflict: "id" }); if (profileError) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    let pages;
    try { pages = await discoverMetaPages(accessToken, graphVersion); } catch { return NextResponse.redirect(new URL(`/connect-accounts?error=profile&platform=${platform}`, request.url)); }
    const destinations = pages.filter(canCreatePageContent); if (!destinations.length) return NextResponse.redirect(new URL(`/connect-accounts?error=profile&platform=${platform}`, request.url));
    const page = destinations[0];
    const externalAccountId = page.id; const metadata = { meta_page_id: page.id, facebook_page_id: page.id, ...(page.instagramBusinessAccountId ? { instagram_business_account_id: page.instagramBusinessAccountId } : {}), meta_page_tasks: page.tasks, meta_connection_type: "facebook" };
    const assignment = await checkExistingAssignment(admin, ownerProfile.workspace_id, platform, externalAccountId, workspaceUserId);
    if (assignment.error) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    if (assignment.alreadyAssigned) return NextResponse.redirect(new URL(`/connect-accounts?error=already_connected&platform=${platform}&user=${workspaceUserId}`, request.url));
    const { data: savedAccount, error: accountError } = await admin.from("socialmedia_social_accounts").upsert({ profile_id: String(userId), workspace_id: ownerProfile.workspace_id, socialmedia_user_id: workspaceUserId, platform, account_name: page.name, external_account_id: externalAccountId, username: null, avatar_url: null, status: "connected", metadata, token_expires_at: null, provider_account_url: `https://www.facebook.com/${page.id}`, scopes: grantedScopes }, { onConflict: "profile_id,platform,external_account_id" }).select("id").single();
    if (accountError || !savedAccount?.id) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    const { error: secretError } = await admin.from("socialmedia_account_secrets").upsert({ social_account_id: savedAccount.id, access_token_ciphertext: encryptToken(page.accessToken), refresh_token_ciphertext: null }, { onConflict: "social_account_id" });
    if (secretError) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
    return NextResponse.redirect(new URL(`/connect-accounts?connected=1&platform=facebook&user=${workspaceUserId}`, request.url));
  }

  let profilePayload: unknown = {};
  const profileResponse = await fetch(config.profileUrl, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  if (profileResponse.ok) profilePayload = await profileResponse.json();
  if (platform === "youtube") {
    const youtubePayload = profileResponse.ok ? profilePayload : await profileResponse.json().catch(() => null);
    if (isYoutubeChannelMissing(profileResponse.status, youtubePayload)) return NextResponse.redirect(new URL(`/connect-accounts?error=youtube_channel&platform=${platform}&user=${workspaceUserId}`, request.url));
  }
  const values = profileValues(platform, profilePayload); const externalId = String(values.id || tokens.open_id || "");
  if (!externalId) return NextResponse.redirect(new URL(`/connect-accounts?error=profile&platform=${platform}`, request.url));
  const admin = createAdminClient();
  const assignment = await checkExistingAssignment(admin, ownerProfile.workspace_id, platform, externalId, workspaceUserId);
  if (assignment.error) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
  if (assignment.alreadyAssigned) return NextResponse.redirect(new URL(`/connect-accounts?error=already_connected&platform=${platform}&user=${workspaceUserId}`, request.url));
  const { error: profileError } = await admin.from("socialmedia_profiles").upsert({ id: String(userId) }, { onConflict: "id" });
  if (profileError) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
  const { data: savedAccount, error: accountError } = await admin.from("socialmedia_social_accounts").upsert({ profile_id: String(userId), workspace_id: ownerProfile.workspace_id, socialmedia_user_id: workspaceUserId, platform, account_name: String(values.name || values.username || platform), external_account_id: externalId, username: values.username ? String(values.username) : null, avatar_url: values.avatar ? String(values.avatar) : null, status: "connected", token_expires_at: typeof expiresIn === "number" ? new Date(Date.now() + expiresIn * 1000).toISOString() : null, refresh_token_expires_at: typeof tokens.refresh_expires_in === "number" ? new Date(Date.now() + tokens.refresh_expires_in * 1000).toISOString() : null, provider_account_url: values.url ? String(values.url) : null, scopes: tokens.scope ? tokens.scope.split(/[ ,]+/).filter(Boolean) : config.scopes }, { onConflict: "profile_id,platform,external_account_id" }).select("id").single();
  if (accountError || !savedAccount?.id) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
  const { error: secretError } = await admin.from("socialmedia_account_secrets").upsert({ social_account_id: savedAccount.id, access_token_ciphertext: encryptToken(accessToken), refresh_token_ciphertext: tokens.refresh_token ? encryptToken(tokens.refresh_token) : null }, { onConflict: "social_account_id" });
  if (secretError) return NextResponse.redirect(new URL(`/connect-accounts?error=save&platform=${platform}`, request.url));
  return NextResponse.redirect(new URL(`/connect-accounts?connected=1&platform=${platform}&user=${workspaceUserId}`, request.url));
}
