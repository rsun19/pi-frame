import "server-only";
import { randomBytes } from "node:crypto";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PHOTO_SIZES, type PhotoVariant } from "@/lib/photos";
import { ApiError } from "./api";
import { liveSource } from "./live-source";
import { dataDir } from "./storage";

/** IDs start with a base-36 timestamp, so sorting them sorts by upload time. */
const ID_PATTERN = /^[a-z0-9]{8,}-[a-f0-9]{8}$/;
const FULL_FILE = /^([a-z0-9]{8,}-[a-f0-9]{8})\.jpg$/;
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

const photosDir = () => dataDir("photos");

async function photoPath(id: string, variant: PhotoVariant): Promise<string> {
  if (!ID_PATTERN.test(id)) throw new ApiError("Photo not found", 404);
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
    if (error instanceof ApiError) throw error;
    throw new ApiError("Photo not found", 404);
  }
}

async function validJpeg(file: FormDataEntryValue | null, variant: PhotoVariant): Promise<Uint8Array> {
  if (!(file instanceof Blob)) throw new ApiError(`Missing ${variant} image`, 400);
  if (file.size > PHOTO_SIZES[variant].maxBytes) throw new ApiError(`The ${variant} image is too large`, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!JPEG_MAGIC.every((byte, i) => bytes[i] === byte)) throw new ApiError("Photos must be JPEG", 400);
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
