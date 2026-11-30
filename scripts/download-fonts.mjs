/** Downloads bundled static fonts from the official Google Fonts repository. */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = path.join(root, 'public', 'fonts');
const source = 'https://raw.githubusercontent.com/google/fonts/main/ofl/';
const families = [
  ['lato', 'Lato', 'Lato-Regular.ttf', 'Sans Serif'],
  ['anton', 'Anton', 'Anton-Regular.ttf', 'Plakat'],
  ['abrilfatface', 'Abril Fatface', 'AbrilFatface-Regular.ttf', 'Serif'],
  ['bebasneue', 'Bebas Neue', 'BebasNeue-Regular.ttf', 'Plakat'],
  ['lobster', 'Lobster', 'Lobster-Regular.ttf', 'Schreibschrift'],
  ['pacifico', 'Pacifico', 'Pacifico-Regular.ttf', 'Schreibschrift'],
  ['righteous', 'Righteous', 'Righteous-Regular.ttf', 'Display'],
  ['alfaslabone', 'Alfa Slab One', 'AlfaSlabOne-Regular.ttf', 'Serif'],
  ['bangers', 'Bangers', 'Bangers-Regular.ttf', 'Comic'],
  ['bungee', 'Bungee', 'Bungee-Regular.ttf', 'Plakat'],
  ['greatvibes', 'Great Vibes', 'GreatVibes-Regular.ttf', 'Schreibschrift'],
  ['spacemono', 'Space Mono', 'SpaceMono-Regular.ttf', 'Monospace'],
  ['titilliumweb', 'Titillium Web', 'TitilliumWeb-Regular.ttf', 'Sans Serif'],
];

function verifyStaticFont(buffer, name) {
  if (buffer.readUInt32BE(0) !== 0x00010000) throw new Error(`${name}: not a TrueType font`);
  const tables = new Map();
  for (let i = 0; i < buffer.readUInt16BE(4); i++) {
    const pos = 12 + i * 16;
    tables.set(buffer.toString('ascii', pos, pos + 4), buffer.readUInt32BE(pos + 8));
  }
  if (tables.has('fvar')) throw new Error(`${name}: variable fonts are not supported`);
  if (!tables.has('glyf') || !tables.has('cmap')) throw new Error(`${name}: missing outline or character table`);
  const cmap = tables.get('cmap');
  const subtables = [];
  for (let i = 0; i < buffer.readUInt16BE(cmap + 2); i++) {
    const pos = cmap + 4 + i * 8;
    const platform = buffer.readUInt16BE(pos);
    if (platform === 0 || platform === 3) subtables.push(cmap + buffer.readUInt32BE(pos + 4));
  }
  function hasGlyph(cp) {
    return subtables.some((base) => {
      const format = buffer.readUInt16BE(base);
      if (format === 4) {
        const n = buffer.readUInt16BE(base + 6) / 2;
        for (let i = 0; i < n; i++) {
          const end = buffer.readUInt16BE(base + 14 + i * 2);
          const start = buffer.readUInt16BE(base + 16 + n * 2 + i * 2);
          if (cp < start || cp > end) continue;
          const delta = buffer.readInt16BE(base + 16 + n * 4 + i * 2);
          const rangePos = base + 16 + n * 6 + i * 2;
          const range = buffer.readUInt16BE(rangePos);
          const glyph = range ? buffer.readUInt16BE(rangePos + range + (cp - start) * 2) : cp;
          return range && glyph === 0 ? false : ((glyph + delta) & 0xffff) !== 0;
        }
      }
      if (format === 12) {
        for (let i = 0; i < buffer.readUInt32BE(base + 12); i++) {
          const p = base + 16 + i * 12;
          const first = buffer.readUInt32BE(p);
          const last = buffer.readUInt32BE(p + 4);
          if (cp >= first && cp <= last) return buffer.readUInt32BE(p + 8) + cp - first !== 0;
        }
      }
      return false;
    });
  }
  for (const char of 'ÄÖÜäöüß') {
    if (!hasGlyph(char.codePointAt(0))) throw new Error(`${name}: missing German character ${char}`);
  }
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

await mkdir(dest, { recursive: true });
const fonts = [];
const provenance = [];
let total = 0;
for (const [id, name, filename, category] of families) {
  const fontUrl = `${source}${id}/${filename}`;
  const licenseUrl = `${source}${id}/OFL.txt`;
  const font = await download(fontUrl);
  const license = await download(licenseUrl);
  verifyStaticFont(font, name);
  if (!license.toString('utf8').includes('SIL OPEN FONT LICENSE')) throw new Error(`Invalid OFL for ${name}`);
  await writeFile(path.join(dest, filename), font);
  await writeFile(path.join(dest, `${id}-OFL.txt`), license);
  fonts.push({ id, name, file: `/fonts/${filename}`, category });
  total += font.length;
  provenance.push(`| ${name} | [TTF](${fontUrl}) | [License](${licenseUrl}) | ${createHash('sha256').update(font).digest('hex')} |`);
  console.log(`${name}: ${font.length} bytes, static TrueType, German characters verified`);
}
await writeFile(path.join(root, 'public', 'fonts.json'), JSON.stringify(fonts, null, 2) + '\n');
await writeFile(path.join(dest, 'README.md'), `# Local fonts\n\nAll fonts are unmodified static TrueType files from the official [Google Fonts repository](https://github.com/google/fonts), under the SIL Open Font License 1.1. Each family's license is included beside its font. Fonts load locally; the editor makes no request to Google Fonts.\n\nDownloaded ${new Date().toISOString()}. The downloader verifies TrueType outlines, rejects variable fonts, and verifies ÄÖÜäöüß character mappings. Re-run from the application directory with \`node scripts/download-fonts.mjs\`. The upstream main branch may change; hashes below identify this bundled snapshot.\n\n| Family | Source | License source | SHA-256 |\n| --- | --- | --- | --- |\n${provenance.join('\n')}\n\n${fonts.length} fonts, ${total.toLocaleString('en-US')} bytes of TTF files.\n`);
console.log(`Bundled ${fonts.length} fonts (${total} bytes).`);
