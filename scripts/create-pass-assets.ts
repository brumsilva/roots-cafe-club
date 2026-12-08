import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PNG } from "pngjs";

const output = path.join(process.cwd(), "src/wallet/apple-pass");

function makeCup(size: number) {
  const png = new PNG({ width: size, height: size });
  const px = (x: number, y: number, color: [number, number, number, number]) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (size * y + x) * 4;
    png.data[i] = color[0]; png.data[i + 1] = color[1]; png.data[i + 2] = color[2]; png.data[i + 3] = color[3];
  };
  const block = (x: number, y: number, w: number, h: number, c: [number, number, number, number]) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) px(xx, yy, c);
  };
  const dark: [number, number, number, number] = [31, 54, 45, 255];
  const scale = size / 64;
  const rect = (x: number, y: number, w: number, h: number) => block(Math.round(x * scale), Math.round(y * scale), Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), dark);
  // A small cup with two rising steam strokes, legible at pass icon sizes.
  rect(20, 27, 26, 3); rect(22, 30, 22, 19); rect(24, 49, 18, 3); rect(46, 32, 5, 9); rect(51, 35, 3, 4); rect(46, 41, 5, 4);
  rect(25, 14, 3, 8); rect(28, 11, 3, 3); rect(39, 14, 3, 8); rect(36, 11, 3, 3);
  return PNG.sync.write(png);
}

async function main() {
  await mkdir(output, { recursive: true });
  for (const size of [29, 58, 87]) {
    const suffix = size === 29 ? "" : `@${size / 29}x`;
    await writeFile(path.join(output, `icon${suffix}.png`), makeCup(size));
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
