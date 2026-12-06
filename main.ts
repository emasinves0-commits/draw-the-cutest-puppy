// Entry program for the make.fun bounty "Draw the Cutest Puppy".
//
// What the judge sees: a cream puppy caught mid-splash as it bounds
// through a shallow meltwater puddle at golden hour — both ears flying
// outward, crystal droplets spraying around its face, paws just
// breaking the surface. It wears a chunky red knitted scarf plainly
// too big for it, pink blush warms both cheeks, and one single
// snowflake rests on the tip of its nose while it grins straight at
// the viewer. One glance, one moment: first puddle of the thaw.
//
// This program ships that picture beside itself as entry.png and writes
// it to /output/entry.png unchanged, so the graded bytes are exactly
// the bytes in this repository. Before writing, it verifies the bounty
// gate (whole PNG, at most 1 MiB, exactly 1024x1024) and fails loudly
// if the asset ever drifts, instead of scoring Valid 0 in silence.
//
// Runtime: Node 22 standard library only (node:fs, node:path). The same
// file runs under Node and Bun. For a local check outside the grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const MAX_BYTES = 1_048_576; // 1 MiB gate
const SIDE = 1024; // required width and height

// The gate is checked against the file's own header, not against
// whatever a re-encode might have produced later: signature, first
// chunk shape, dimensions, and the IHDR checksum must all agree
// before a single byte is copied to the output directory.
function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  // A truncated file cannot even hold signature + IHDR (33 bytes).
  if (bytes.length < 33) {
    throw new Error(`entry.png is only ${bytes.length} bytes; too short for a PNG header`);
  }
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) {
      throw new Error("entry.png does not start with a PNG signature");
    }
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The first chunk must be a 13-byte IHDR: length at offset 8,
  // type "IHDR" at offsets 12..15.
  const ihdrLength = view.getUint32(8);
  const ihdrType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (ihdrLength !== 13 || ihdrType !== "IHDR") {
    throw new Error(`entry.png first chunk is ${ihdrType}/${ihdrLength}; expected IHDR/13`);
  }
  // Width and height are big-endian uint32 values at offsets 16 and
  // 20; bit depth (24) and color type (25) must describe a real
  // image, and the IHDR CRC at offset 29 must match its payload so
  // a silently corrupted header fails here, not at grading time.
  const bitDepth = bytes[24];
  const colorType = bytes[25];
  if (![1, 2, 4, 8, 16].includes(bitDepth) || ![0, 2, 3, 4, 6].includes(colorType)) {
    throw new Error(`entry.png IHDR bit depth ${bitDepth}/color type ${colorType} is invalid`);
  }
  const storedCrc = view.getUint32(29);
  if (crc32(bytes.subarray(12, 29)) !== storedCrc) {
    throw new Error("entry.png IHDR CRC mismatch; the header is corrupted");
  }
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

// Table-driven CRC-32 (IEEE 802.3 polynomial), the checksum PNG
// stores after every chunk; kept tiny and dependency-free.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const source = new URL("./entry.png", import.meta.url);

const { size } = statSync(source);
if (size > MAX_BYTES) {
  throw new Error(`entry.png is ${size} bytes; the gate allows ${MAX_BYTES}`);
}

const bytes = readFileSync(source);
// The bytes just read must be the whole file statSync measured, and
// the file must end with the IEND chunk every complete PNG carries;
// either mismatch means a truncated or swapped asset, which the
// judge would see as a broken picture rather than this puppy.
if (bytes.length !== size) {
  throw new Error(`entry.png read ${bytes.length} bytes but stat reported ${size}`);
}
const tail = bytes.subarray(bytes.length - 12);
const iendType = String.fromCharCode(tail[4], tail[5], tail[6], tail[7]);
if (iendType !== "IEND") {
  throw new Error("entry.png does not end with an IEND chunk; the file is incomplete");
}

const { width, height } = pngSize(bytes);
if (width !== SIDE || height !== SIDE) {
  throw new Error(`entry.png is ${width}x${height}; expected ${SIDE}x${SIDE}`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
copyFileSync(source, outPath);
// The grader reads the output as a different user than the one that
// wrote it, and copyFileSync leaves the mode at the mercy of umask
// (0640 under a strict one) — set 0644 explicitly so the judged
// bytes are always readable.
chmodSync(outPath, 0o644);
console.log(`wrote ${outPath} (${size} bytes, ${width}x${height})`);
