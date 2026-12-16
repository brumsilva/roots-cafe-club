/**
 * Renders the Roots app icon (the zen mascot on blush, from the Bramble welcome screen) to every size
 * the web app and the iOS app need. Run with: npx tsx scripts/generate-app-icons.ts
 * Needs Playwright with Chromium available (not a project dependency on purpose).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MASCOT_SVG } from "../src/components/mascot-art";

const BLUSH = "#f4c6ce";
const BERRY = "#653870";
const root = join(__dirname, "..");

/** The icon as one SVG: square, full-bleed blush; iOS and browsers round the corners themselves. */
function iconSvg(size: number, { padded = false }: { padded?: boolean } = {}) {
  // The zen pose is 320×240. Maskable icons keep their art inside the middle 80%.
  const artWidth = size * (padded ? 0.62 : 0.78);
  const artHeight = artWidth * (240 / 320);
  const x = (size - artWidth) / 2;
  const y = (size - artHeight) / 2 + size * 0.02;
  const inner = MASCOT_SVG.zen.replace("<svg ", `<svg x="${x}" y="${y}" width="${artWidth}" height="${artHeight}" `).replace(/width="100%" height="100%"/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="color:${BERRY}"><rect width="${size}" height="${size}" fill="${BLUSH}"/>${inner}</svg>`;
}

/** Portrait CSS sizes of current iPhones; each gets its own launch image (see SPLASH_DEVICES in layout.tsx). */
export const SPLASH_DEVICES = [
  { width: 440, height: 956, ratio: 3 }, { width: 402, height: 874, ratio: 3 }, { width: 430, height: 932, ratio: 3 },
  { width: 393, height: 852, ratio: 3 }, { width: 428, height: 926, ratio: 3 }, { width: 390, height: 844, ratio: 3 },
  { width: 375, height: 812, ratio: 3 }, { width: 414, height: 896, ratio: 2 }, { width: 375, height: 667, ratio: 2 },
];

function splashHtml() {
  const zen = MASCOT_SVG.zen;
  return `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Titan+One&family=Patrick+Hand&display=block"></head>
  <body style="margin:0;height:100vh;background:${BLUSH};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;color:#282627">
  <div style="display:flex;font-family:'Titan One';font-size:96px;line-height:1;letter-spacing:-.01em">
    <span style="display:inline-block;transform:rotate(-3deg)">R</span>
    <span style="position:relative;z-index:1;width:71px;height:96px;display:inline-block"><span style="position:absolute;left:-60px;top:-40px;width:192px;height:144px;color:${BERRY}">${zen}</span></span>
    <span style="display:inline-block;transform:rotate(2deg)">O</span><span style="display:inline-block;transform:rotate(-2deg)">T</span><span style="display:inline-block;transform:rotate(3deg)">S</span>
  </div>
  <p style="margin:0 0 0 120px;font-family:'Patrick Hand';font-size:24px;line-height:28px;transform:rotate(-2deg)">A break that grows on you</p>
  </body></html>`;
}

async function main() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  mkdirSync(join(root, "public/splash"), { recursive: true });
  const targets: Array<{ file: string; size: number; padded?: boolean }> = [
    { file: "src/app/apple-icon.png", size: 180 },
    { file: "public/icons/icon-192.png", size: 192 },
    { file: "public/icons/icon-512.png", size: 512 },
    { file: "public/icons/icon-maskable-512.png", size: 512, padded: true },
    { file: "ios/RootsLoyalty/RootsLoyalty/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png", size: 1024 },
  ];
  for (const t of targets) {
    await page.setViewportSize({ width: t.size, height: t.size });
    await page.setContent(`<html><body style="margin:0">${iconSvg(t.size, { padded: t.padded })}</body></html>`);
    const out = join(root, t.file);
    mkdirSync(dirname(out), { recursive: true });
    await page.screenshot({ path: out, clip: { x: 0, y: 0, width: t.size, height: t.size }, omitBackground: false });
  }
  // The browser tab icon stays vector.
  writeFileSync(join(root, "src/app/icon.svg"), iconSvg(64));
  // Launch screen art for iOS: the mascot alone on a transparent ground (the colour set paints the blush).
  await page.setViewportSize({ width: 480, height: 360 });
  await page.setContent(`<html><body style="margin:0;background:transparent"><div style="width:480px;height:360px;color:${BERRY}">${MASCOT_SVG.zen}</div></body></html>`);
  const launch = join(root, "ios/RootsLoyalty/RootsLoyalty/Assets.xcassets/LaunchLogo.imageset/LaunchLogo.png");
  mkdirSync(dirname(launch), { recursive: true });
  await page.screenshot({ path: launch, omitBackground: true });

  // iPhone home-screen launch images (the web app's splash): the BoasVindas lockup on blush.
  for (const device of SPLASH_DEVICES) {
    const splash = await browser.newPage({ viewport: { width: device.width, height: device.height }, deviceScaleFactor: device.ratio });
    await splash.setContent(splashHtml());
    await splash.evaluate(() => document.fonts.ready);
    await splash.screenshot({ path: join(root, "public/splash", `${device.width}x${device.height}@${device.ratio}x.png`) });
    await splash.close();
  }
  await browser.close();
}

main().catch((error) => { console.error(error); process.exit(1); });
