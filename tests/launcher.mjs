import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { spawnSync } from "node:child_process";
import { available, dockerProblem } from "../scripts/runtime.mjs";

test("missing Docker gives recovery instructions", () => {
  assert.match(
    dockerProblem("./no-such-docker-binary"),
    /Docker CLI missing.*--local/,
  );
});
test("busy and invalid ports are caught", async () => {
  const s = createServer();
  await new Promise((ok) => s.listen(0, "127.0.0.1", ok));
  try {
    assert.equal(await available("127.0.0.1", s.address().port), false);
  } finally {
    s.close();
  }
  await assert.rejects(available("127.0.0.1", 65536), /Port must/);
});
test("no implicit migrations from an inherited database URL", () => {
  const r = spawnSync(process.execPath, ["scripts/start.mjs"], {
    encoding: "utf8",
    env: {
      ...process.env,
      DATABASE_URL: "postgresql://example.invalid/test",
      BMS_MODE: "",
    },
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /BMS_MODE=external/);
});
