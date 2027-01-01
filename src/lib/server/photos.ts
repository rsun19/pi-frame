import "server-only";
import { randomBytes } from "node:crypto";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { type DeleteResult, PHOTO_SIZES, type PhotoVariant } from "@/lib/photos";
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

const deleteSchema = z.object({ ids: z.array(z.string()).min(1).max(5000) });

/** Deletes one photo. Returns false if it was already gone (or its ID is not a photo ID). */
async function deletePhoto(id: string): Promise<boolean> {
  if (!ID_PATTERN.test(id)) return false;
  try {
    // The full image goes first: once it is gone the photo is out of the list.
    await rm(await photoPath(id, "full"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
  await rm(await photoPath(id, "thumb"), { force: true });
  return true;
}

/**
 * Deletes several photos at once (`{ ids }` from the manage page). Deletes every photo it can:
 * one that is already gone or fails is skipped, not a reason to keep the rest.
 */
export async function deletePhotos(input: unknown): Promise<DeleteResult> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) throw new ApiError("Choose the photos to delete", 400);
  const results = await Promise.allSettled([...new Set(parsed.data.ids)].map(deletePhoto));
  for (const result of results) if (result.status === "rejected") console.error("Couldn't delete a photo", result.reason);
  const deleted = results.filter((result) => result.status === "fulfilled" && result.value).length;
  return { deleted, skipped: results.length - deleted };
}
