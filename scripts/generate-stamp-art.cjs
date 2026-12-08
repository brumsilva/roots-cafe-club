/* eslint @typescript-eslint/no-require-imports: "off" -- This script intentionally uses CommonJS. */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'public/brand/stamps');
const bannerPath = path.join(root, 'public/brand/roots-cafe-club-banner.png');
const width = 1125;
const height = 432;
const centers = [76, 166, 256, 346, 436];
const rows = [126, 236];

function cupStamp(x, y, earned, reward) {
  const fill = earned ? '#F0B184' : '#FFFDFB';
  const stroke = '#54285F';
  const cup = `<g transform="translate(${x} ${y})" fill="none" stroke="${stroke}" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">
    <circle r="25" fill="${fill}" stroke-width="2.4"/>
    <path d="M-10-6h14v12c0 5-3 8-7 8s-7-3-7-8V-6Zm14 2h3.5a4 4 0 0 1 0 8H4M-12 16h20" ${earned ? 'fill="#54285F"' : ''}/>
    ${earned ? '<path d="M-6 2h3M0 2h1" stroke="#FFF6E8" stroke-width="2"/>' : ''}
    ${reward ? '<path d="M18-20l2.5 5.5L26-12l-5.5 2.5L18-4l-2.5-5.5L10-12l5.5-2.5Z" fill="#54285F" stroke="#FFF6E8" stroke-width="1.5"/>' : ''}
  </g>`;
  return cup;
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const background = fs.readFileSync(bannerPath).toString('base64');
  for (let balance = 0; balance <= 10; balance += 1) {
    const stamps = centers.flatMap((x, column) => rows.map((y, row) => {
      const index = row * centers.length + column;
      return cupStamp(x, y, index < balance, balance === 10 && index === 9);
    })).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <image href="data:image/png;base64,${background}" width="${width}" height="${height}"/>
      ${stamps}
    </svg>`;
    const name = `roots-stamp-${String(balance).padStart(2, '0')}.png`;
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(path.join(output, name));
  }
  console.log(`Generated 11 stamp-card states in ${path.relative(root, output)}`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
