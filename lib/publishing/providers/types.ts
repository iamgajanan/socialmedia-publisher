import "server-only";
import type { RecentPost } from "../delivery-safety";
import type { YoutubeOptions } from "../youtube-options";
export type PublishOptions = { youtube?: YoutubeOptions };
export type PublisherAccount = { id: string; platform: string; external_account_id: string; account_name: string; username: string | null; metadata: Record<string, unknown>; token_expires_at: string | null };
export type MediaAsset = { path: string; url: string; mimeType: string; size: number };
export type PublishInput = { account: PublisherAccount; content: string; media: MediaAsset[]; idempotencyKey: string; options?: PublishOptions;
  /** Must be awaited right before the one request that makes the post public. */
  beforeSend?: () => Promise<void> };
export type PublishResult = { platformPostId: string };
export type RefreshResult = { accessToken: string; expiresIn?: number; refreshToken?: string };
export type Publisher = { platform: string; validate(input: PublishInput): void; publish(input: PublishInput, accessToken: string): Promise<PublishResult>; refreshToken?(account: PublisherAccount, refreshToken: string): Promise<RefreshResult | null>; refreshAccessToken?(account: PublisherAccount, accessToken: string): Promise<RefreshResult | null>; getAccount(accessToken: string): Promise<Partial<PublisherAccount>>; /** The account's newest posts, to check whether a post with an unknown result arrived. */
  listRecent?(account: PublisherAccount, accessToken: string): Promise<RecentPost[]>; /** The publisher calls beforeSend itself. */ marksSend?: true; disconnect?(accessToken: string, account: PublisherAccount): Promise<void> };
export class PublisherError extends Error { readonly retryable: boolean; readonly code: string; readonly retryAfterSeconds: number | null; constructor(message: string, options: { retryable?: boolean; code?: string; retryAfterSeconds?: number | null } = {}) { super(message); this.name = "PublisherError"; this.retryable = options.retryable ?? false; this.code = options.code ?? "provider_error"; this.retryAfterSeconds = options.retryAfterSeconds ?? null; } }
