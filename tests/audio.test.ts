import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, open, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { atEnd } from "../client/openui/video-utils.js";
import { loadLocalAudio } from "../server/local-audio.js";

assert.equal(atEnd(0, 0), false, "durata ancora sconosciuta");
assert.equal(atEnd(0.4, 1.7), false);
assert.equal(atEnd(1.68, 1.7), true);

async function main() {
  const dir = await mkdtemp(join(tmpdir(), "gui-audio-"));
  try {
    const load = async (seconds: number) => {
      const path = join(dir, `tono-${seconds}.m4a`);
      execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `sine=frequency=9000:sample_rate=44100:duration=${seconds}`, "-ac", "2", path]);
      const file = await open(path);
      try { return await loadLocalAudio(file, (await stat(path)).size); } finally { await file.close(); }
    };
    const short = await load(2);
    assert.deepEqual([short.mime, short.clipped], ["audio/mpeg", false]);
    const mp3 = join(dir, "out.mp3");
    await writeFile(mp3, short.bytes);
    const probe = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels", "-of", "csv=p=0", mp3], { encoding: "utf8" }).trim();
    assert.equal(probe, "44100,2", "un effetto sonoro mantiene la qualità piena");
    const long = await load(130);
    assert.equal(long.clipped, true);
    assert.ok(long.bytes.length <= 1024 * 1024, "due minuti restano sotto il limite");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  console.log("audio: ok");
}

void main();
