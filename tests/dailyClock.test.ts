import test from "node:test";
import assert from "node:assert/strict";
import { getNextPlaygroundReset, getPlaygroundDayKey, getPlaygroundDaysAgo } from "../src/dailyClock.ts";
const utc = (value: string) => Date.parse(value);
test("matchday changes at 12:00 UTC, not midnight", () => {
 assert.equal(getPlaygroundDayKey(utc("2026-12-30T11:59:59.999Z")), "2026-12-29");
 assert.equal(getPlaygroundDayKey(utc("2026-12-30T12:00:00.000Z")), "2026-12-30");
});
test("next reset is the next noon UTC boundary", () => {
 assert.equal(new Date(getNextPlaygroundReset(utc("2026-12-30T09:00:00Z"))).toISOString(), "2026-12-30T12:00:00.000Z");
 assert.equal(new Date(getNextPlaygroundReset(utc("2026-12-30T12:00:00Z"))).toISOString(), "2026-12-31T12:00:00.000Z");
});
test("Locker Room history follows the same matchday", () => {
 assert.equal(getPlaygroundDaysAgo(0, utc("2026-12-30T11:00:00Z")), "2026-12-29");
 assert.equal(getPlaygroundDaysAgo(1, utc("2026-12-30T13:00:00Z")), "2026-12-29");
});
