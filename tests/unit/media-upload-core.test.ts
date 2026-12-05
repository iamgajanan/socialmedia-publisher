import test from "node:test";
import assert from "node:assert/strict";

import {
  alignMediaFilenameWithType,
  detectApiMediaType,
  getMediaFileFromFormData,
} from "../../lib/api/media-upload-core.ts";

const bytes = (...values: number[]) => new Uint8Array(values);

test("reads the canonical multipart file field", () => {
  const formData = new FormData();
  const file = new File(["image"], "slide.png", { type: "image/png" });
  formData.set("file", file);

  assert.equal(getMediaFileFromFormData(formData), file);
});

test("accepts the legacy n8n multipart field name =file", () => {
  const formData = new FormData();
  const file = new File(["image"], "slide.png", { type: "image/png" });
  formData.set("=file", file);

  assert.equal(getMediaFileFromFormData(formData), file);
});

test("prefers the canonical file field when both multipart fields exist", () => {
  const formData = new FormData();
  const canonicalFile = new File(["canonical"], "canonical.png", { type: "image/png" });
  const legacyFile = new File(["legacy"], "legacy.png", { type: "image/png" });
  formData.set("file", canonicalFile);
  formData.set("=file", legacyFile);

  assert.equal(getMediaFileFromFormData(formData), canonicalFile);
});

test("rejects missing or non-file multipart values", () => {
  const formData = new FormData();
  formData.set("file", "not a file");

  assert.equal(getMediaFileFromFormData(formData), null);
});

test("detects PNG bytes even when the multipart header incorrectly says JPEG", () => {
  assert.equal(
    detectApiMediaType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), "slide.png", "image/jpeg"),
    "image/png",
  );
});

test("detects JPEG, GIF, WebP, BMP, TIFF and PDF signatures", () => {
  assert.equal(detectApiMediaType(bytes(0xff, 0xd8, 0xff, 0x00), "photo.jpg", "image/png"), "image/jpeg");
  assert.equal(detectApiMediaType(bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61), "animation.gif"), "image/gif");
  assert.equal(detectApiMediaType(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50), "image.webp"), "image/webp");
  assert.equal(detectApiMediaType(bytes(0x42, 0x4d, 0, 0), "image.bmp"), "image/bmp");
  assert.equal(detectApiMediaType(bytes(0x49, 0x49, 0x2a, 0x00), "image.tiff"), "image/tiff");
  assert.equal(detectApiMediaType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d), "document.pdf", "application/octet-stream"), "application/pdf");
});

test("detects AVIF, MP4 and QuickTime ISO-BMFF brands", () => {
  const ftyp = (brand: string) => bytes(
    0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70,
    ...Array.from(brand).map((character) => character.charCodeAt(0)),
    0, 0, 0, 0, 0, 0, 0, 0,
  );
  assert.equal(detectApiMediaType(ftyp("avif"), "image.avif"), "image/avif");
  assert.equal(detectApiMediaType(ftyp("isom"), "clip.mp4"), "video/mp4");
  assert.equal(detectApiMediaType(ftyp("qt  "), "clip.mov"), "video/quicktime");
});

test("distinguishes WebM and Matroska using filename or supported declared MIME", () => {
  const ebml = bytes(0x1a, 0x45, 0xdf, 0xa3, 0x00);
  assert.equal(detectApiMediaType(ebml, "clip.webm", "video/x-matroska"), "video/x-matroska");
  assert.equal(detectApiMediaType(ebml, "clip.mkv", "video/webm"), "video/x-matroska");
  assert.equal(detectApiMediaType(ebml, "clip.webm"), "video/webm");
});

test("rejects unknown bytes instead of trusting a misleading supported MIME header", () => {
  assert.equal(detectApiMediaType(bytes(0x00, 0x01, 0x02), "unknown.bin", "image/png"), null);
});

test("aligns a mismatched filename extension with the detected media MIME type", () => {
  assert.equal(alignMediaFilenameWithType("slide-01.png", "image/jpeg"), "slide-01.jpg");
  assert.equal(alignMediaFilenameWithType("photo.jpg", "image/png"), "photo.png");
  assert.equal(alignMediaFilenameWithType("carousel-slide", "image/webp"), "carousel-slide.webp");
  assert.equal(alignMediaFilenameWithType("clip.mp4", "video/quicktime"), "clip.mov");
  assert.equal(alignMediaFilenameWithType("document.png", "application/pdf"), "document.pdf");
});

import {
  fetchMediaFileFromUrl,
  MediaUrlError,
} from "../../lib/api/media-upload-core.ts";

test("fetchMediaFileFromUrl downloads from an allow-listed host", async () => {
  const fake = (async () =>
    new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: { "content-type": "image/png" },
    })) as unknown as typeof fetch;
  const file = await fetchMediaFileFromUrl("https://assets.omnidecoder.live/carousel/1/slide-01.png", fake);
  assert.equal(file.name, "slide-01.png");
  assert.equal(file.size, 3);
});

test("fetchMediaFileFromUrl rejects disallowed hosts, http and bad urls", async () => {
  for (const url of ["https://evil.example.com/a.png", "http://assets.omnidecoder.live/a.png", "not a url"]) {
    await assert.rejects(() => fetchMediaFileFromUrl(url), (error: unknown) => error instanceof MediaUrlError && error.status === 400);
  }
});

test("fetchMediaFileFromUrl maps upstream failures to 502", async () => {
  const fake = (async () => new Response("nope", { status: 404 })) as unknown as typeof fetch;
  await assert.rejects(
    () => fetchMediaFileFromUrl("https://assets.omnidecoder.live/missing.png", fake),
    (error: unknown) => error instanceof MediaUrlError && error.status === 502,
  );
});
