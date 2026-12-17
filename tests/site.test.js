import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
test("模型 manifest 的全部權重均隨網站提供且長度完整", async () => {
  for (const name of ["tiny_face_detector_model", "face_expression_model"]) {
    const manifest = JSON.parse(
      await readFile(`public/models/${name}-weights_manifest.json`, "utf8"),
    );
    for (const group of manifest) {
      let bytes = 0;
      for (const weight of group.weights) {
        const type = weight.quantization?.dtype || weight.dtype;
        bytes +=
          weight.shape.reduce((a, b) => a * b, 1) *
          { float32: 4, int32: 4, bool: 1, uint8: 1, uint16: 2 }[type];
      }
      const shards = await Promise.all(
        group.paths.map((p) => readFile("public/models/" + p)),
      );
      assert.equal(
        shards.reduce((n, b) => n + b.length, 0),
        bytes,
      );
    }
  }
});
test("靜態網站與本機模型資源可讀，舊 API 與舊藥物資料已移除", async () => {
  const port = 24173,
    base = `http://localhost:${port}`;
  const child = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    await Promise.race([
      once(child.stdout, "data"),
      once(child, "exit").then(() => {
        throw Error("server exited");
      }),
    ]);
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Expression Lab/);
    for (const file of [
      "app.js",
      "metrics.js",
      "styles.css",
      "vendor/face-api.min.js",
      "models/face_expression_model-shard1",
      "models/tiny_face_detector_model-shard1",
    ])
      assert.equal((await fetch(base + "/" + file)).status, 200);
    for (const file of ["data.js", "engine.js", "api/explain"])
      assert.equal((await fetch(base + "/" + file)).status, 404);
    assert.equal(
      (await fetch(base, { method: "POST", body: "x" })).status,
      405,
    );
  } finally {
    child.kill();
    await once(child, "exit");
  }
});
