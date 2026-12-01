// QuizMe PWA icon generator - pure Node (zlib only), no dependencies.
// Renders the vector logo (indigo rounded square + white Q ring + tail)
// to PNG at 512, 192 and 180 (apple-touch-icon) with 3x3 supersampling.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function pngFromRGBA(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;   // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Geometry in a 512x512 design space
const R_CORNER = 96;
const RING = { cx: 256, cy: 256, r: 120, half: 26 };
const TAIL = { x1: 330, y1: 330, x2: 396, y2: 396, half: 26 };
const INDIGO = [79, 70, 229]; // #4f46e5
const WHITE = [255, 255, 255];

function distSeg(px, py, s) {
  const dx = (TAIL.x2 - TAIL.x1) * s, dy = (TAIL.y2 - TAIL.y1) * s;
  const l2 = dx * dx + dy * dy;
  let t = ((px - TAIL.x1 * s) * dx + (py - TAIL.y1 * s) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const qx = TAIL.x1 * s + t * dx, qy = TAIL.y1 * s + t * dy;
  return Math.hypot(px - qx, py - qy);
}
function insideRoundedRect(px, py, size) {
  const r = R_CORNER * (size / 512);
  if (px < 0 || py < 0 || px > size || py > size) return false;
  const cx = size - r, cy = size - r;
  if ((px > r && px < cx) || (py > r && py < cy)) return true;
  const nx = px < r ? r : cx, ny = py < r ? r : cy;
  return Math.hypot(px - nx, py - ny) <= r;
}
function sample(px, py, size) {
  const s = size / 512;
  const ringDist = Math.abs(Math.hypot(px - RING.cx * s, py - RING.cy * s) - RING.r * s);
  if (ringDist <= RING.half * s || distSeg(px, py, s) <= TAIL.half * s) return WHITE;
  if (insideRoundedRect(px, py, size)) return INDIGO;
  return null;
}
function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const S = 3; // supersampling
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = sample(x + (sx + 0.5) / S, y + (sy + 0.5) / S, size);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
        }
      }
      const i = (y * size + x) * 4;
      const cov = a / (255 * S * S);
      rgba[i] = cov > 0 ? Math.round(r / (a / 255)) : 0;
      rgba[i + 1] = cov > 0 ? Math.round(g / (a / 255)) : 0;
      rgba[i + 2] = cov > 0 ? Math.round(b / (a / 255)) : 0;
      rgba[i + 3] = Math.round(255 * cov);
    }
  }
  return pngFromRGBA(size, size, rgba);
}

mkdirSync("public", { recursive: true });
const targets = [
  ["public/icon-512.png", 512],
  ["public/icon-192.png", 192],
  ["public/apple-touch-icon.png", 180],
];
for (const [path, size] of targets) {
  const png = render(size);
  writeFileSync(path, png);
  console.log(path + ": " + size + "x" + size + " (" + png.length + " bytes)");
}
