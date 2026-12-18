import { PHOTO_SIZES, type PhotoVariant } from "@/lib/photos";

function encode(source: ImageBitmap, variant: PhotoVariant): Promise<Blob> {
  const { maxEdge, quality } = PHOTO_SIZES[variant];
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't resize photos");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't convert the photo"))),
      "image/jpeg",
      quality,
    ),
  );
}

/**
 * Resizes a photo on the phone into the frame's full-size and thumbnail JPEGs,
 * upright per its EXIF orientation. iPhone HEIC photos are decoded by the browser.
 */
export async function preparePhoto(file: File): Promise<FormData> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const form = new FormData();
    form.set("full", await encode(bitmap, "full"), "full.jpg");
    form.set("thumb", await encode(bitmap, "thumb"), "thumb.jpg");
    return form;
  } finally {
    bitmap.close();
  }
}
