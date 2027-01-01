import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roundedRectSdf(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderMark(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4;
  const inv = 1 / samples;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = (x + (sx + 0.5) * inv) / size;
          const v = (y + (sy + 0.5) * inv) / size;
          let pr = 0, pg = 0, pb = 0, pa = 0;
          const tile = roundedRectSdf(u, v, 0.5, 0.5, 0.48, 0.48, 0.22);
          if (tile <= 0) {
            pr = pg = pb = 0;
            pa = 1;
            if (tile > -0.018) { pr = 25; pg = 25; pb = 29; }
          }
          const outer = distToSegment(u, v, 0.22, 0.30, 0.50, 0.76) < 0.068
            || distToSegment(u, v, 0.78, 0.30, 0.50, 0.76) < 0.068;
          const inner = distToSegment(u, v, 0.34, 0.30, 0.50, 0.56) < 0.04
            || distToSegment(u, v, 0.66, 0.30, 0.50, 0.56) < 0.04;
          const breeze = distToSegment(u, v, 0.28, 0.24, 0.72, 0.24) < 0.028;
          if (outer) { pr = pg = pb = 255; pa = 1; }
          else if (inner) { pr = 212; pg = 212; pb = 216; pa = 1; }
          else if (breeze) { pr = 161; pg = 161; pb = 170; pa = 1; }
          r += pr * pa; g += pg * pa; b += pb * pa; a += pa;
        }
      }
      const norm = samples * samples;
      const outA = a / norm;
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        rgba[idx] = Math.min(255, Math.round(r / a));
        rgba[idx + 1] = Math.min(255, Math.round(g / a));
        rgba[idx + 2] = Math.min(255, Math.round(b / a));
        rgba[idx + 3] = Math.min(255, Math.round(outA * 255));
      }
    }
  }
  return encodePng(size, size, rgba);
}

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + entries.length * 16;
  const dir = [];
  const blobs = [];
  for (const e of entries) {
    const rec = Buffer.alloc(16);
    rec[0] = e.size >= 256 ? 0 : e.size;
    rec[1] = e.size >= 256 ? 0 : e.size;
    rec.writeUInt16LE(1, 4);
    rec.writeUInt16LE(32, 6);
    rec.writeUInt32LE(e.png.length, 8);
    rec.writeUInt32LE(offset, 12);
    dir.push(rec);
    blobs.push(e.png);
    offset += e.png.length;
  }
  return Buffer.concat([header, ...dir, ...blobs]);
}

const outDir = resolve(process.cwd(), 'assets/icons');
mkdirSync(outDir, { recursive: true });
const sizes = [16, 24, 32, 48, 64, 128, 256];
const entries = sizes.map((size) => ({ size, png: renderMark(size) }));
writeFileSync(resolve(outDir, 'icon.ico'), encodeIco(entries));
for (const e of entries) {
  writeFileSync(resolve(outDir, `icon-${e.size}.png`), e.png);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
  <rect x="6" y="6" width="244" height="244" rx="56" fill="#000000" stroke="#19191D" stroke-width="4"/>
  <path d="M56 77L128 195L200 77" stroke="#FFFFFF" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M87 77L128 143L169 77" stroke="#D4D4D8" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M72 61H184" stroke="#A1A1AA" stroke-width="11" stroke-linecap="round"/>
</svg>\n`;
writeFileSync(resolve(outDir, 'app.svg'), svg, 'utf8');
console.log('Generated monochrome Vayu icons in assets/icons');
