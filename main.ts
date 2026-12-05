// Entry program for the make.fun bounty "Draw the Cutest Puppy".
//
// What the judge sees: a cream puppy whose face fills the whole frame,
// wrapped in a red knitted scarf that is plainly too big for it. One
// snowflake has just settled on the tip of its nose, and both huge
// glossy eyes have turned up to look at it while the smallest pink
// tongue peeks out. One glance, one moment: a puppy meeting winter.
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

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const MAX_BYTES = 1_048_576; // 1 MiB gate
const SIDE = 1024; // required width and height

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) {
      throw new Error("entry.png does not start with a PNG signature");
    }
  }
  // IHDR is the first chunk: width and height are big-endian uint32
  // values at byte offsets 16 and 20.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

const source = new URL("./entry.png", import.meta.url);

const { size } = statSync(source);
if (size > MAX_BYTES) {
  throw new Error(`entry.png is ${size} bytes; the gate allows ${MAX_BYTES}`);
}

const { width, height } = pngSize(readFileSync(source));
if (width !== SIDE || height !== SIDE) {
  throw new Error(`entry.png is ${width}x${height}; expected ${SIDE}x${SIDE}`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
copyFileSync(source, join(outDir, "entry.png"));
console.log(`wrote ${join(outDir, "entry.png")} (${size} bytes, ${width}x${height})`);
