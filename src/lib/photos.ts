import { supabase } from "@/integrations/supabase/client";

const BUCKET = "product-images";

// Shrinks a photo to at most 1600px on its long side and saves it as JPEG, so uploads stay small.
async function resize(file: File, max = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can’t resize photos.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be resized."))), "image/jpeg", 0.85),
  );
}

export async function uploadPhoto(folder: string, file: File): Promise<{ path: string; url: string }> {
  const blob = await resize(file);
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return { path, url: `/api/public/media/${path}` };
}

// Removes files that no product photo points at any more (a duplicated product shares its photos).
export async function removeUnusedPhotos(paths: (string | null)[]): Promise<void> {
  const unused: string[] = [];
  for (const path of paths) {
    if (!path) continue;
    const { count } = await supabase.from("product_images").select("id", { count: "exact", head: true }).eq("path", path);
    if (!count) unused.push(path);
  }
  if (unused.length > 0) await supabase.storage.from(BUCKET).remove(unused);
}
