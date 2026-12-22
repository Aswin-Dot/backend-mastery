#!/usr/bin/env node
/**
 * Checks that every "Watch first" video in the lesson content still exists.
 * YouTube's oEmbed endpoint answers 200 for a live video and 4xx for one that
 * was removed or made private. Run by .github/workflows/check-videos.yml weekly.
 *
 *   node scripts/check-videos.mjs
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { tracks } = JSON.parse(readFileSync(join(root, "data/tracks.json"), "utf8"));

const videos = new Map(); // url → ["track/module", …]
for (const track of tracks) {
  const dir = join(root, track.phasesDir);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const { modules } = JSON.parse(readFileSync(join(dir, file), "utf8"));
    for (const [id, mod] of Object.entries(modules)) {
      for (const v of mod.videos || []) {
        if (!videos.has(v.url)) videos.set(v.url, []);
        videos.get(v.url).push(`${track.id}/${id}`);
      }
    }
  }
}

const dead = [];
for (const [url, where] of videos) {
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`).catch((e) => ({ ok: false, status: e.message }));
  if (!res.ok) dead.push(`${url} (${res.status}) — used in ${where.join(", ")}`);
}

console.log(`Checked ${videos.size} video(s).`);
if (dead.length) {
  console.error(`\n✗ ${dead.length} video(s) no longer available:\n${dead.map((d) => `  - ${d}`).join("\n")}`);
  process.exit(1);
}
console.log("✓ All videos are available.");
