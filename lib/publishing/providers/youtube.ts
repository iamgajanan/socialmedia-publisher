import "server-only";
import { PROVIDER_SEND_TIMEOUT_MS, providerFetch } from "./http";
import { buildYoutubeMetadata } from "../youtube-options";
import { PublisherError, type Publisher } from "./types";

export const youtubePublisher: Publisher = {
  platform: "youtube",
  marksSend: true,
  async listRecent(_account, accessToken) {
    const headers = { Authorization: `Bearer ${accessToken}` };
    const channels = await (await providerFetch("https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true", { headers })).json() as { items?: { contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] };
    const uploads = channels.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploads) return [];
    const list = await (await providerFetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=15&playlistId=${encodeURIComponent(uploads)}`, { headers })).json() as { items?: { snippet?: { description?: string; publishedAt?: string; resourceId?: { videoId?: string } } }[] };
    return (list.items ?? []).flatMap((item) => item.snippet?.resourceId?.videoId ? [{ id: item.snippet.resourceId.videoId, text: item.snippet.description ?? "", createdAt: item.snippet.publishedAt ?? "" }] : []);
  },
  validate(input) {
    if (input.media.length !== 1 || !input.media[0].mimeType.startsWith("video/")) throw new PublisherError("YouTube publishing requires exactly one video.", { code: "youtube_video_required" });
    if (input.content.length > 5000) throw new PublisherError("YouTube description exceeds 5,000 characters.", { code: "content_too_long" });
  },
  async publish(input, accessToken) {
    const media = await fetch(input.media[0].url, { cache: "no-store" });
    if (!media.ok) throw new PublisherError("The stored video could not be downloaded for YouTube.", { retryable: true, code: "media_download_failed" });
    const bytes = await media.arrayBuffer();
    const metadata = buildYoutubeMetadata(input.content, input.account.metadata, input.options?.youtube);
    const boundary = `social-publisher-${crypto.randomUUID()}`;
    const encoder = new TextEncoder();
    const prefix = encoder.encode(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${input.media[0].mimeType}\r\n\r\n`);
    const suffix = encoder.encode(`\r\n--${boundary}--\r\n`);
    const body = new Uint8Array(prefix.byteLength + bytes.byteLength + suffix.byteLength);
    body.set(prefix, 0); body.set(new Uint8Array(bytes), prefix.byteLength); body.set(suffix, prefix.byteLength + bytes.byteLength);
    await input.beforeSend?.();
    const response = await providerFetch("https://www.googleapis.com/upload/youtube/v3/videos?part=snippet,status&uploadType=multipart", { method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": `multipart/related; boundary=${boundary}` }, body }, PROVIDER_SEND_TIMEOUT_MS);
    const data = await response.json() as { id?: string };
    if (!data.id) throw new PublisherError("YouTube accepted the upload but did not return a video ID.", { code: "missing_video_id" });
    return { platformPostId: data.id };
  },
  async refreshToken(account, refreshToken) {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim(); const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim(); if (!clientId || !clientSecret) return null;
    const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" });
    const response = await providerFetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    const data = await response.json() as { access_token?: string; expires_in?: number };
    return data.access_token ? { accessToken: data.access_token, expiresIn: data.expires_in } : null;
  },
  async getAccount(accessToken) {
    const response = await providerFetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${accessToken}` } });
    const root = await response.json() as { items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string; thumbnails?: { default?: { url?: string } } } }> };
    const channel = root.items?.[0];
    return { external_account_id: channel?.id, account_name: channel?.snippet?.title, username: channel?.snippet?.customUrl, avatar_url: channel?.snippet?.thumbnails?.default?.url };
  },
};
