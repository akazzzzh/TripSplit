import sharp from "sharp";
import { readdir } from "node:fs/promises";
for (const file of (await readdir("images")).filter((n) =>
  n.endsWith(".jpg"),
)) {
  for (const width of [480, 960, 1600])
    await sharp("images/" + file)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile("images/" + file.replace(".jpg", "-" + width + ".webp"));
}
console.log("Generated responsive WebP pictures at 480, 960 and 1600 pixels.");
