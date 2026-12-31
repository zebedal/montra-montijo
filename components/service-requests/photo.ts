import { isRequestPhoto } from "@/lib/service-request";

const MAX_SIDE = 1280;

/**
 * Reduz a fotografia no browser. Ao desenhá-la de novo, perdem-se também os
 * dados escondidos do ficheiro, como o local onde foi tirada.
 */
export async function shrinkPhoto(file: File) {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image"
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponível");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const photo = canvas.toDataURL("image/jpeg", 0.75);
  if (!isRequestPhoto(photo)) throw new Error("Fotografia demasiado grande");
  return photo;
}
