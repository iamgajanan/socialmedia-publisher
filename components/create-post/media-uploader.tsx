"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, X } from "lucide-react";

import { createMediaUploadUrl } from "@/app/(app)/create-post/media-actions";
import { MediaPicker } from "@/components/create-post/media-picker";
import { PrivateMedia } from "@/components/media/media-strip";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 16000;
const MAX_VIDEO_DURATION_SECONDS = 600;
const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/tiff",
  "image/bmp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-matroska",
  "application/pdf",
];

export type UploadedMedia = {
  path: string;
  name: string;
  type: string;
  size: number;
  available?: boolean;
};

export function MediaUploader({
  uploaded,
  onUploaded,
  allowedTypes,
  maxFiles = 20,
}: {
  uploaded: UploadedMedia[];
  onUploaded: (media: UploadedMedia[]) => void;
  allowedTypes?: string[];
  maxFiles?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  async function uploadWithRetry(signedUrl: string, file: File, onProgress: (value: number) => void, abortRef: React.MutableRefObject<XMLHttpRequest | null>) {
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        abortRef.current = xhr;
        xhr.open("PUT", signedUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.setRequestHeader("Cache-Control", "max-age=3600");
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
        };
        xhr.onload = () => {
          abortRef.current = null;
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(100);
            resolve();
          } else {
            let detail = "";
            try {
              const payload = JSON.parse(xhr.responseText) as {
                message?: string;
                error?: string;
                code?: string;
              };
              detail = payload.message ?? payload.error ?? payload.code ?? "";
            } catch {
              detail = xhr.responseText?.trim().slice(0, 240) ?? "";
            }
            reject(
              new Error(
                detail
                  ? `Storage returned HTTP ${xhr.status}: ${detail}`
                  : `Storage returned HTTP ${xhr.status}.`,
              ),
            );
          }
        };
        xhr.onerror = () => {
          abortRef.current = null;
          reject(new Error("The storage connection failed."));
        };
        xhr.onabort = () => {
          abortRef.current = null;
          reject(new Error("Upload cancelled."));
        };
        xhr.send(file);
      });
      return;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("The upload failed.");
      if (lastError.message === "Upload cancelled." || attempt === 3) break;
      await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
    }
  }
  throw new Error(`Could not upload ${file.name}: ${lastError?.message ?? "unknown storage error"}`);
}

function removeFromPost(path: string) {
    onUploaded(uploaded.filter((item) => item.path !== path));
    setMessage("File removed from this post. It stays in your library");
  }

  function moveMedia(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= uploaded.length) return;
    const next = [...uploaded];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onUploaded(next);
  }

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;

    setUploading(true);
    setMessage(null);

    try {
      const results: UploadedMedia[] = [];
      for (const file of Array.from(files)) {
        const supportedTypes = allowedTypes?.length ? allowedTypes : ACCEPTED_TYPES;
        if (!supportedTypes.includes(file.type)) {
          throw new Error(`${file.name} (${file.type || "unknown"}) is not supported by the selected destination. Supported: ${supportedTypes.map((type) => type.split("/")[1]?.toUpperCase()).join(", ")}.`);
        }
        if (file.size > MAX_FILE_SIZE) throw new Error(`${file.name} is larger than the 100 MB upload limit.`);
        if (uploaded.length + results.length >= maxFiles) throw new Error(`The selected destination supports at most ${maxFiles} media file${maxFiles === 1 ? "" : "s"} per post.`);

        if (file.type.startsWith("image/")) {
          const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
            const image = new Image();
            const objectUrl = URL.createObjectURL(file);
            image.onload = () => {
              URL.revokeObjectURL(objectUrl);
              resolve({ width: image.naturalWidth, height: image.naturalHeight });
            };
            image.onerror = () => {
              URL.revokeObjectURL(objectUrl);
              reject(new Error(`${file.name} could not be read as an image.`));
            };
            image.src = objectUrl;
          });
          if (dimensions.width > MAX_IMAGE_DIMENSION || dimensions.height > MAX_IMAGE_DIMENSION) {
            throw new Error(`${file.name} exceeds the 16000×16000 pixel validation limit.`);
          }
        }

        if (file.type.startsWith("video/")) {
          const duration = await new Promise<number>((resolve, reject) => {
            const video = document.createElement("video");
            const objectUrl = URL.createObjectURL(file);
            video.preload = "metadata";
            video.onloadedmetadata = () => {
              URL.revokeObjectURL(objectUrl);
              resolve(video.duration);
            };
            video.onerror = () => {
              URL.revokeObjectURL(objectUrl);
              reject(new Error(`${file.name} could not be read as a video.`));
            };
            video.src = objectUrl;
          });
          if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_VIDEO_DURATION_SECONDS) {
            throw new Error(`${file.name} must be a valid video up to 10 minutes.`);
          }
        }

        const { path, signedUrl } = await createMediaUploadUrl(file.name);
        await uploadWithRetry(signedUrl, file, setProgress, xhrRef);

        results.push({ path, name: file.name, type: file.type, size: file.size });
      }

      onUploaded([...uploaded, ...results]);
      setMessage(`${results.length} ${results.length === 1 ? "file" : "files"} uploaded`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The upload failed.");
    } finally {
      xhrRef.current = null;
      setUploading(false);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const room = Math.max(0, maxFiles - uploaded.length);
  const isProblem = Boolean(message) && !/uploaded|removed|added/.test(message ?? "");

  function addFromLibrary(files: UploadedMedia[]) {
    const fresh = files.filter((file) => !uploaded.some((item) => item.path === file.path)).slice(0, room);
    if (!fresh.length) return;
    onUploaded([...uploaded, ...fresh]);
    setMessage(`${fresh.length} ${fresh.length === 1 ? "file" : "files"} added from your library`);
  }

  return (
    <div className="space-y-3">
      {uploaded.length > 0 && (
        <ol className="flex flex-wrap gap-2">
          {uploaded.map((item, index) => (
            <li key={item.path} className="w-28 overflow-hidden rounded-lg border bg-card">
              <div className="relative">
                {item.available === false
                  ? <span className="flex h-28 items-center justify-center bg-destructive/10 px-2 text-center text-xs text-destructive">Missing from storage</span>
                  : <PrivateMedia path={item.path} type={item.type} alt={item.name} className="h-28 w-full object-cover" />}
                <Button type="button" size="icon-xs" variant="secondary" className="absolute top-1 right-1" onClick={() => removeFromPost(item.path)} disabled={uploading} aria-label={`Remove ${item.name} from this post`}><X /></Button>
              </div>
              <div className="flex items-center justify-between gap-1 p-1">
                {uploaded.length > 1 ? (
                  <>
                    <Button type="button" size="icon-xs" variant="ghost" onClick={() => moveMedia(index, -1)} disabled={index === 0 || uploading} aria-label={`Move ${item.name} earlier`}><ArrowLeft /></Button>
                    <span className="text-xs text-muted-foreground tabular-nums">{index + 1}</span>
                    <Button type="button" size="icon-xs" variant="ghost" onClick={() => moveMedia(index, 1)} disabled={index === uploaded.length - 1 || uploading} aria-label={`Move ${item.name} later`}><ArrowRight /></Button>
                  </>
                ) : <span className="truncate px-1 py-0.5 text-xs text-muted-foreground" title={item.name}>{item.name}</span>}
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input ref={inputRef} type="file" multiple accept={(allowedTypes?.length ? allowedTypes : ACCEPTED_TYPES).join(",")} className="sr-only" tabIndex={-1} aria-label="Choose media files" onChange={(event) => handleFiles(event.target.files)} disabled={uploading} />
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading || room === 0}>{uploading ? <Spinner /> : <ImagePlus />}{uploading ? `Uploading ${progress}%` : "Add media"}</Button>
        <MediaPicker disabled={uploading || room === 0} allowedTypes={allowedTypes} onPick={addFromLibrary} />
        {uploading && <Button type="button" variant="ghost" size="sm" onClick={() => xhrRef.current?.abort()}>Cancel</Button>}
      </div>
      {uploading && <Progress value={progress} aria-label="Upload progress" className="h-1.5" />}
      {message && <p role={isProblem ? "alert" : "status"} className={cn("text-sm", isProblem ? "text-destructive" : "text-muted-foreground")}>{message}</p>}
    </div>
  );
}
