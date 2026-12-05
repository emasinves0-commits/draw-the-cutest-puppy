// make.fun entry: "Draw the Cutest Puppy"
//
// The entry is the picture beside this file: a tiny cream puppy in an
// oversized red knitted scarf, its face filling the frame, huge glossy
// eyes turned up toward a single snowflake that has just landed on its
// nose. The program writes that picture to /output/entry.png exactly as
// shipped, so the judge sees the same bytes that sit in this repository
// (1024x1024, well under the 1 MiB gate).
//
// Node 22 standard library only (node:fs, node:path); the same file runs
// under Node and Bun. Outside the grader's container, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// The bounty gate accepts a whole PNG or JPEG of at most 1 MiB at
// 1024x1024. Check the shipped picture against that gate before writing
// it out, so a bad asset fails here with a clear message instead of
// scoring Valid 0 in silence.
const MAX_BYTES = 1_048_576;
const EXPECTED = 1024;

function imageSize(bytes: Uint8Array): { width: number; height: number } {
  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (isPng) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  if (isJpeg) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1];
      const length = (bytes[i + 2] << 8) | bytes[i + 3];
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) {
        return {
          height: (bytes[i + 5] << 8) | bytes[i + 6],
          width: (bytes[i + 7] << 8) | bytes[i + 8],
        };
      }
      i += 2 + length;
    }
  }
  throw new Error("entry.png is neither a PNG nor a JPEG");
}

const source = new URL("./entry.png", import.meta.url);
const { size } = statSync(source);
if (size > MAX_BYTES) {
  throw new Error(`entry.png is ${size} bytes, over the 1 MiB gate`);
}
const { width, height } = imageSize(readFileSync(source));
if (width !== EXPECTED || height !== EXPECTED) {
  throw new Error(`entry.png is ${width}x${height}, expected 1024x1024`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
copyFileSync(source, join(outDir, "entry.png"));
