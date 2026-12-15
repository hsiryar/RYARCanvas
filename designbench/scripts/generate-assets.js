import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Helper to create an uncompressed / deflated PNG in pure Node.js without external canvas
function createPNG(width, height, getPixel) {
  // getPixel: (x, y) => [r, g, b, a]
  const bytesPerPixel = 4;
  const rowSize = 1 + width * bytesPerPixel;
  const rawData = Buffer.alloc(rowSize * height);

  let offset = 0;
  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = getPixel(x, y);
      rawData[offset++] = r;
      rawData[offset++] = g;
      rawData[offset++] = b;
      rawData[offset++] = a;
    }
  }

  const compressed = zlib.deflateSync(rawData);

  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // Color type 6 (RGBA)
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // IDAT chunk
  const idatChunk = makeChunk('IDAT', compressed);

  // IEND chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type);
  const len = data.length;
  const chunk = Buffer.alloc(8 + len + 4);
  chunk.writeUInt32BE(len, 0);
  typeBuf.copy(chunk, 4);
  data.copy(chunk, 8);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  chunk.writeUInt32BE(crc, 8 + len);
  return chunk;
}

// Ensure directories
const imgDir = path.resolve('public/assets/img');
const ogDir = path.resolve('public/assets/img/og');
fs.mkdirSync(imgDir, { recursive: true });
fs.mkdirSync(ogDir, { recursive: true });

// 1. Apple Touch Icon (180x180) - Indigo to Cyan diagonal gradient with bench icon
console.log('Generating apple-touch-icon.png...');
const appleTouchIcon = createPNG(180, 180, (x, y) => {
  const t = (x + y) / (180 + 180);
  // Indigo #6366F1 (99, 102, 241) to Cyan #06B6D4 (6, 182, 212)
  const r = Math.round(99 * (1 - t) + 6 * t);
  const g = Math.round(102 * (1 - t) + 182 * t);
  const b = Math.round(241 * (1 - t) + 212 * t);
  
  // Draw artboard ruler notch in center
  if (x >= 40 && x <= 140 && y >= 70 && y <= 76) return [255, 255, 255, 220];
  if (x >= 40 && x <= 110 && y >= 110 && y <= 118) return [255, 255, 255, 230];
  if (Math.hypot(x - 55, y - 95) <= 10) return [255, 255, 255, 240];
  if (Math.hypot(x - 85, y - 95) <= 10) return [255, 255, 255, 240];

  // Pixel grid top right
  if (x >= 120 && x <= 150 && y >= 30 && y <= 60) {
    if (x >= 123 && x <= 133 && y >= 33 && y <= 43) return [99, 102, 241, 255];
    if (x >= 137 && x <= 147 && y >= 33 && y <= 43) return [6, 182, 212, 255];
    if (x >= 123 && x <= 133 && y >= 47 && y <= 57) return [6, 182, 212, 255];
    if (x >= 137 && x <= 147 && y >= 47 && y <= 57) return [99, 102, 241, 255];
    return [255, 255, 255, 250];
  }

  return [r, g, b, 255];
});
fs.writeFileSync(path.join(imgDir, 'apple-touch-icon.png'), appleTouchIcon);

// 2. Favicon 16x16 and 32x32 PNG to build favicon.ico
console.log('Generating favicon.ico...');
const fav32 = createPNG(32, 32, (x, y) => {
  const t = (x + y) / 64;
  const r = Math.round(99 * (1 - t) + 6 * t);
  const g = Math.round(102 * (1 - t) + 182 * t);
  const b = Math.round(241 * (1 - t) + 212 * t);
  if (x >= 6 && x <= 26 && y >= 10 && y <= 12) return [255, 255, 255, 200];
  if (x >= 6 && x <= 20 && y >= 20 && y <= 22) return [255, 255, 255, 230];
  if (x >= 22 && x <= 29 && y >= 4 && y <= 11) return [255, 255, 255, 240];
  return [r, g, b, 255];
});

// ICO format wrapping PNG
function buildIco(pngBuffers) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let dataOffset = 6 + count * 16;
  const dataList = [];

  for (const png of pngBuffers) {
    const entry = Buffer.alloc(16);
    entry[0] = 32; // Width
    entry[1] = 32; // Height
    entry[2] = 0;  // Colors
    entry[3] = 0;  // Reserved
    entry.writeUInt16LE(1, 4); // Planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(dataOffset, 12);
    dirEntries.push(entry);
    dataList.push(png);
    dataOffset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...dataList]);
}

const faviconIco = buildIco([fav32]);
fs.writeFileSync(path.join(imgDir, 'favicon.ico'), faviconIco);

// 3. Open Graph Image (1200x630)
console.log('Generating og/default.png (1200x630)...');
const ogDefault = createPNG(1200, 630, (x, y) => {
  // Dark luxury background #0B0F14 with subtle radial glow around (600, 315)
  const dx = (x - 600) / 600;
  const dy = (y - 315) / 315;
  const dist = Math.sqrt(dx * dx + dy * dy);
  
  let bgR = 11 + Math.max(0, 30 * (1 - dist));
  let bgG = 15 + Math.max(0, 25 * (1 - dist));
  let bgB = 20 + Math.max(0, 45 * (1 - dist));

  // Top banner accent bar
  if (y < 8) {
    const t = x / 1200;
    return [Math.round(99 * (1 - t) + 6 * t), Math.round(102 * (1 - t) + 182 * t), Math.round(241 * (1 - t) + 212 * t), 255];
  }

  // Large Logo Box at center (500 to 700, 160 to 360)
  if (x >= 520 && x <= 680 && y >= 160 && y <= 320) {
    const lx = (x - 520) / 160;
    const ly = (y - 160) / 160;
    const t = (lx + ly) / 2;
    // Notch top right
    if (lx >= 0.75 && ly <= 0.25) {
      return [255, 255, 255, 255];
    }
    // Ruler mark
    if (ly >= 0.45 && ly <= 0.50 && lx >= 0.2 && lx <= 0.8) return [255, 255, 255, 220];
    if (ly >= 0.70 && ly <= 0.75 && lx >= 0.2 && lx <= 0.6) return [255, 255, 255, 240];
    return [Math.round(99 * (1 - t) + 6 * t), Math.round(102 * (1 - t) + 182 * t), Math.round(241 * (1 - t) + 212 * t), 255];
  }

  // Subtext indicator bars
  if (y >= 430 && y <= 440 && x >= 460 && x <= 740) {
    return [230, 237, 243, 230];
  }
  if (y >= 460 && y <= 468 && x >= 360 && x <= 840) {
    return [139, 152, 165, 200];
  }

  return [Math.min(255, Math.round(bgR)), Math.min(255, Math.round(bgG)), Math.min(255, Math.round(bgB)), 255];
});

fs.writeFileSync(path.join(ogDir, 'default.png'), ogDefault);

// Copy or create per-page OG images
const ogPages = [
  'image-compressor',
  'image-resizer',
  'image-converter',
  'favicon-generator',
  'css-gradient-generator',
  'color-palette-generator',
  'svg-cleaner',
  'about',
  'contact',
  'privacy-policy',
  'terms'
];

for (const page of ogPages) {
  fs.writeFileSync(path.join(ogDir, `${page}.png`), ogDefault);
}

console.log('All image assets created successfully!');
