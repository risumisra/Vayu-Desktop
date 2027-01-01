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
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roundedRectSdf(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderMark(size, transparentBg = false, locked = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4;
  const inv = 1 / samples;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = (x + (sx + 0.5) * inv) / size;
          const v = (y + (sy + 0.5) * inv) / size;

          let pr = 0;
          let pg = 0;
          let pb = 0;
          let pa = 0;

          if (!transparentBg) {
            const tile = roundedRectSdf(u, v, 0.5, 0.5, 0.48, 0.48, 0.22);
            if (tile <= 0) {
              pr = 0;
              pg = 0;
              pb = 0;
              pa = 1;
              if (tile > -0.018) {
                pr = 25;
                pg = 25;
                pb = 29;
              }
            }
          }

          const dLeftWing = distToSegment(u, v, 0.22, 0.30, 0.50, 0.76);
          const dRightWing = distToSegment(u, v, 0.78, 0.30, 0.50, 0.76);
          const dInnerLeft = distToSegment(u, v, 0.34, 0.30, 0.50, 0.56);
          const dInnerRight = distToSegment(u, v, 0.66, 0.30, 0.50, 0.56);
          const dBreeze = distToSegment(u, v, 0.28, 0.24, 0.72, 0.24);

          const strokeOuter = transparentBg ? 0.08 : 0.068;
          const strokeInner = transparentBg ? 0.045 : 0.040;
          const onOuter = dLeftWing < strokeOuter || dRightWing < strokeOuter;
          const onInner = dInnerLeft < strokeInner || dInnerRight < strokeInner;
          const onBreeze = dBreeze < (transparentBg ? 0.036 : 0.028);

          if (onOuter) {
            pr = 255;
            pg = 255;
            pb = 255;
            pa = 1;
          } else if (onInner) {
            pr = 212;
            pg = 212;
            pb = 216;
            pa = 1;
          } else if (onBreeze) {
            pr = 161;
            pg = 161;
            pb = 170;
            pa = 1;
          }

          if (locked) {
            const dotDist = Math.hypot(u - 0.78, v - 0.78);
            if (dotDist < 0.14) {
              pr = 255;
              pg = 255;
              pb = 255;
              pa = 1;
              if (dotDist < 0.08) {
                pr = 13;
                pg = 13;
                pb = 16;
              }
            }
          }

          rAcc += pr * pa;
          gAcc += pg * pa;
          bAcc += pb * pa;
          aAcc += pa;
        }
      }

      const norm = samples * samples;
      const outA = aAcc / norm;
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        rgba[idx] = Math.min(255, Math.round(rAcc / aAcc));
        rgba[idx + 1] = Math.min(255, Math.round(gAcc / aAcc));
        rgba[idx + 2] = Math.min(255, Math.round(bAcc / aAcc));
        rgba[idx + 3] = Math.min(255, Math.round(outA * 255));
      }
    }
  }

  return encodePng(size, size, rgba);
}

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  let offset = 6 + entries.length * 16;
  const dir = [];
  const blobs = [];

  for (const entry of entries) {
    const rec = Buffer.alloc(16);
    rec[0] = entry.size >= 256 ? 0 : entry.size;
    rec[1] = entry.size >= 256 ? 0 : entry.size;
    rec[2] = 0;
    rec[3] = 0;
    rec.writeUInt16LE(1, 4);
    rec.writeUInt16LE(32, 6);
    rec.writeUInt32LE(entry.png.length, 8);
    rec.writeUInt32LE(offset, 12);
    dir.push(rec);
    blobs.push(entry.png);
    offset += entry.png.length;
  }

  return Buffer.concat([header, ...dir, ...blobs]);
}

const outDir = resolve(process.cwd(), 'src-tauri/icons');
mkdirSync(outDir, { recursive: true });

const sizes = [16, 24, 32, 48, 64, 128, 256];
const icoEntries = sizes.map((size) => ({
  size,
  png: renderMark(size, false, false),
}));

writeFileSync(resolve(outDir, 'icon.ico'), encodeIco(icoEntries));
writeFileSync(resolve(outDir, '32x32.png'), renderMark(32, false, false));
writeFileSync(resolve(outDir, '128x128.png'), renderMark(128, false, false));
writeFileSync(resolve(outDir, '128x128@2x.png'), renderMark(256, false, false));
writeFileSync(resolve(outDir, 'icon.png'), renderMark(256, false, false));
writeFileSync(resolve(outDir, 'tray.png'), renderMark(32, true, false));
writeFileSync(resolve(outDir, 'tray-locked.png'), renderMark(32, true, true));

console.log('Generated Vayu Desktop monochrome icons in src-tauri/icons');
