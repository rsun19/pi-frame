import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { PHOTO_SIZES, type PhotoVariant, UPLOAD_KEY_HEADER } from "@/lib/photos";
import { getConfig } from "./config";
import { liveSource } from "./live-source";

/** IDs start with a base-36 timestamp, so sorting them sorts by upload time. */
const ID_PATTERN = /^[a-z0-9]{8,}-[a-f0-9]{8}$/;
const FULL_FILE = /^([a-z0-9]{8,}-[a-f0-9]{8})\.jpg$/;
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

export class PhotoError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function photosDir(): Promise<string> {
  const dir = path.resolve(getConfig().PHOTOS_DIR);
  await mkdir(dir, { recursive: true });
  return dir;
}

async function photoPath(id: string, variant: PhotoVariant): Promise<string> {
  if (!ID_PATTERN.test(id)) throw new PhotoError("Photo not found", 404);
  return path.join(await photosDir(), variant === "thumb" ? `${id}.thumb.jpg` : `${id}.jpg`);
}

/** Newest first. */
async function listPhotos(): Promise<string[]> {
  const files = await readdir(await photosDir());
  return files
    .flatMap((file) => FULL_FILE.exec(file)?.[1] ?? [])
    .sort()
    .reverse();
}

// Reading a directory is cheap, so always read it fresh (ttl 0) but keep the Live shape.
export const getPhotos = liveSource("photos", 0, listPhotos);

export async function readPhoto(id: string, variant: PhotoVariant): Promise<Buffer> {
  try {
    return await readFile(await photoPath(id, variant));
  } catch (error) {
    if (error instanceof PhotoError) throw error;
    throw new PhotoError("Photo not found", 404);
  }
}

async function validJpeg(file: FormDataEntryValue | null, variant: PhotoVariant): Promise<Uint8Array> {
  if (!(file instanceof Blob)) throw new PhotoError(`Missing ${variant} image`, 400);
  if (file.size > PHOTO_SIZES[variant].maxBytes) throw new PhotoError(`The ${variant} image is too large`, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!JPEG_MAGIC.every((byte, i) => bytes[i] === byte)) throw new PhotoError("Photos must be JPEG", 400);
  return bytes;
}

/** Saves an upload made of a `full` and a `thumb` JPEG. Returns the new photo's ID. */
export async function savePhoto(form: FormData): Promise<string> {
  const [full, thumb] = await Promise.all([validJpeg(form.get("full"), "full"), validJpeg(form.get("thumb"), "thumb")]);
  const id = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
  // The thumbnail is written first: a photo only appears in the list once its full image exists.
  await writeFile(await photoPath(id, "thumb"), thumb);
  await writeFile(await photoPath(id, "full"), full);
  return id;
}

export async function deletePhoto(id: string): Promise<void> {
  await rm(await photoPath(id, "full"), { force: true });
  await rm(await photoPath(id, "thumb"), { force: true });
}

export function isUploadKeyValid(key: string | null | undefined): boolean {
  const expected = getConfig().UPLOAD_KEY;
  if (!expected) return true;
  if (!key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function assertUploadAllowed(request: Request): void {
  if (!isUploadKeyValid(request.headers.get(UPLOAD_KEY_HEADER))) {
    throw new PhotoError("Scan the QR code on the frame to add photos", 401);
  }
}

/** The upload page's address, with the key, as an SVG data URI for an <img>. */
export async function getUploadQrCode(): Promise<{ url: string; image: string }> {
  const { PUBLIC_URL, UPLOAD_KEY } = getConfig();
  const url = new URL("/upload", PUBLIC_URL);
  if (UPLOAD_KEY) url.searchParams.set("key", UPLOAD_KEY);
  const svg = await QRCode.toString(url.toString(), { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { url: url.toString(), image: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` };
}

/** Turns thrown errors into JSON responses for the photo API routes. */
export async function photoResponse(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof PhotoError) return Response.json({ error: error.message }, { status: error.status });
    console.error("[photos]", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
