import assert from "node:assert/strict";
import { decodeChunk, formatBytes, formatTime, positionFromX } from "../client/openui/video-utils.js";

// Funzioni pure del lettore video completo (21 dicembre 2026): nessuna rete, nessun ffmpeg.
assert.equal(formatTime(0), "00:00");
assert.equal(formatTime(9_999), "00:09");
assert.equal(formatTime(75_400), "01:15");
assert.equal(formatTime(3_600_000), "60:00");
assert.equal(formatTime(-5), "00:00");
assert.equal(formatTime(Number.NaN), "00:00");

assert.equal(positionFromX(0, 200, 10_000), 0);
assert.equal(positionFromX(50, 200, 10_000), 2_500);
assert.equal(positionFromX(200, 200, 10_000), 10_000);
assert.equal(positionFromX(-30, 200, 10_000), 0, "un trascinamento oltre il bordo sinistro torna a zero");
assert.equal(positionFromX(260, 200, 10_000), 10_000, "oltre il bordo destro si ferma alla fine");
assert.equal(positionFromX(50, 0, 10_000), 0, "barra non ancora misurata");
assert.equal(positionFromX(50, 200, 0), 0, "video senza durata");

assert.deepEqual([...decodeChunk(Buffer.from([0, 1, 127, 128, 255]).toString("base64"))], [0, 1, 127, 128, 255]);
assert.equal(decodeChunk("").length, 0);

console.log("video-utils: ok");

assert.equal(formatBytes(0), "0 KB");
assert.equal(formatBytes(850 * 1024), "850 KB");
assert.equal(formatBytes(32 * 1024 * 1024), "32 MB");
assert.equal(formatBytes(Math.round(2.5 * 1024 * 1024)), "2,5 MB");
assert.equal(formatBytes(Math.round(1.4 * 1024 * 1024 * 1024)), "1,4 GB");
