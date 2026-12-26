import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/observability-entry.js";

// Pins the CORS behaviour this Worker must keep producing from the shared
// worker-meta-kit cors.js. It held before the Worker moved onto the kit.

const env = {
  ALLOWED_ORIGINS: "https://atlas-systems.uk,http://localhost:8788",
};
const preflight = (origin) =>
  worker.fetch(
    new Request("https://api.atlas-systems.uk/sonify", {
      method: "OPTIONS",
      headers: origin ? { origin } : {},
    }),
    env,
    { waitUntil() {} },
  );

test("preflight from an allowlisted origin gets the full CORS grant", async () => {
  const res = await preflight("https://atlas-systems.uk");
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), "https://atlas-systems.uk");
  assert.equal(res.headers.get("access-control-allow-methods"), "GET, OPTIONS");
  assert.equal(res.headers.get("access-control-allow-headers"), "content-type");
  assert.equal(res.headers.get("access-control-max-age"), "86400");
  assert.match(res.headers.get("vary"), /origin/i);
});

test("preflight from other origins, null and no origin gets Vary only", async () => {
  for (const origin of ["https://evil.example", "null", undefined]) {
    const res = await preflight(origin);
    assert.equal(res.status, 204);
    for (const h of [
      "access-control-allow-origin",
      "access-control-allow-methods",
      "access-control-allow-headers",
      "access-control-max-age",
    ]) {
      assert.equal(res.headers.get(h), null, `${origin}: ${h}`);
    }
    assert.match(res.headers.get("vary"), /origin/i);
  }
});
