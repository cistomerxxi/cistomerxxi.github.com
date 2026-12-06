// Membuat ikon aplikasi (PNG) tanpa dependensi tambahan.
// Dijalankan otomatis sebelum build/dev lewat "prebuild" dan "predev".
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const BG = [15, 23, 42]; // #0f172a
const FG = [255, 255, 255];

// Huruf "e" dan "2" pada kisi 5 x 7 (baris atas ke bawah)
const GLYPHS = [
  [
    "00000",
    "00000",
    ".###.",
    "#...#",
    "#####",
    "#....",
    ".####",
  ],
  [
    ".###.",
    "#...#",
    "....#",
    "...#.",
    "..#..",
    ".#...",
    "#####",
  ],
].map((g) => g.map((row) => row.replaceAll("0", ".")));

const COLS = 11; // 5 + jarak 1 + 5
const ROWS = 7;

function glyphOn(col, row) {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
  if (col === 5) return false;
  const g = col < 5 ? GLYPHS[0] : GLYPHS[1];
  return g[row][col < 5 ? col : col - 6] === "#";
}

/** Satu titik sampel: kembalikan [r, g, b, a] dengan a 0..1 */
function sample(u, v, { rounded, textWidth }) {
  if (rounded) {
    const r = 0.1875;
    const cx = Math.min(Math.max(u, r), 1 - r);
    const cy = Math.min(Math.max(v, r), 1 - r);
    if ((u - cx) ** 2 + (v - cy) ** 2 > r * r) return [0, 0, 0, 0];
  }
  const cell = textWidth / COLS;
  const x0 = (1 - COLS * cell) / 2;
  const y0 = (1 - ROWS * cell) / 2;
  const col = Math.floor((u - x0) / cell);
  const row = Math.floor((v - y0) / cell);
  return glyphOn(col, row) ? [...FG, 1] : [...BG, 1];
}

const SS = 3; // supersampling agar tepi halus

function render(size, opts) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let p = 0;
  for (let y = 0; y < size; y++) {
    raw[p++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const s = sample(
            (x + (sx + 0.5) / SS) / size,
            (y + (sy + 0.5) / SS) / size,
            opts,
          );
          r += s[0] * s[3];
          g += s[1] * s[3];
          b += s[2] * s[3];
          a += s[3];
        }
      }
      const n = SS * SS;
      if (a > 0) {
        raw[p++] = Math.round(r / a);
        raw[p++] = Math.round(g / a);
        raw[p++] = Math.round(b / a);
      } else {
        raw[p++] = 0;
        raw[p++] = 0;
        raw[p++] = 0;
      }
      raw[p++] = Math.round((a / n) * 255);
    }
  }
  return encodePng(size, raw);
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(size, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // kedalaman bit
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
const any = { rounded: true, textWidth: 0.58 };
const full = { rounded: false, textWidth: 0.5 }; // maskable / iOS: latar penuh
writeFileSync(join(OUT, "icon-192.png"), render(192, any));
writeFileSync(join(OUT, "icon-512.png"), render(512, any));
writeFileSync(join(OUT, "icon-maskable-512.png"), render(512, full));
writeFileSync(join(OUT, "apple-touch-icon.png"), render(180, full));
console.log("Ikon PWA dibuat di", OUT);
