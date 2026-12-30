import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { verifiedJsonBytes } from "../src/useArchivePlayers.ts";

const json = JSON.stringify({ format: "test", players: [{ id: "Q1", name: "Test Player" }] });
const bytes = new TextEncoder().encode(json);
const digest = createHash("sha256").update(bytes).digest("hex");

test("accepts a player data asset with the exact size and checksum", async () => {
  const parsed = await verifiedJsonBytes(new Response(bytes), bytes.byteLength, digest, "test asset") as { format: string };
  assert.equal(parsed.format, "test");
});

test("rejects a player data asset with a mismatched checksum", async () => {
  await assert.rejects(
    verifiedJsonBytes(new Response(bytes), bytes.byteLength, "0".repeat(64), "test asset"),
    /SHA-256 integrity check/
  );
});

test("rejects a player data asset with an unexpected byte length", async () => {
  await assert.rejects(
    verifiedJsonBytes(new Response(bytes), bytes.byteLength + 1, digest, "test asset"),
    /unexpected file size/
  );
});
