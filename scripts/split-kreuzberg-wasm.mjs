#!/usr/bin/env node
/**
 * Split public/kreuzberg/kreuzberg_wasm_bg.wasm (~87 MiB) into parts that fit
 * Cloudflare Workers' 25 MiB per-asset limit, and write a manifest the glue
 * loader reads to fetch and re-join them in the browser.
 *
 * Usage (only needed after upgrading @kreuzberg/wasm):
 *   1. copy the new kreuzberg_wasm_bg.wasm into public/kreuzberg/
 *   2. node scripts/split-kreuzberg-wasm.mjs
 *   3. commit the .part files and manifest; the original .wasm is deleted.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PART_SIZE = 20 * 1024 * 1024; // 20 MiB, safely under the 25 MiB limit
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "kreuzberg");
const source = join(dir, "kreuzberg_wasm_bg.wasm");

if (!existsSync(source)) {
  console.error(`Nothing to split: ${source} not found.`);
  process.exit(1);
}

const bytes = readFileSync(source);
for (const old of readdirSync(dir).filter((f) => /^kreuzberg_wasm_bg\.wasm\.part\d+$/.test(f))) {
  unlinkSync(join(dir, old));
}

const parts = [];
for (let i = 0, offset = 0; offset < bytes.length; i++, offset += PART_SIZE) {
  const name = `kreuzberg_wasm_bg.wasm.part${i}`;
  writeFileSync(join(dir, name), bytes.subarray(offset, offset + PART_SIZE));
  parts.push(name);
}

const manifest = {
  size: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  parts,
};
writeFileSync(join(dir, "kreuzberg_wasm_bg.parts.json"), JSON.stringify(manifest, null, 2) + "\n");
unlinkSync(source);

console.log(`Split ${(bytes.length / 1048576).toFixed(1)} MiB into ${parts.length} parts of up to 20 MiB.`);
