import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { createRequire } from "node:module";
test("隨站提供的兩個模型可以解碼權重並真正執行 CPU 推論", async () => {
  const sandbox = {
    exports: {},
    module: { exports: {} },
    require: createRequire(import.meta.url),
    console: { log() {}, warn() {}, error: console.error },
    setTimeout,
    clearTimeout,
    process,
    Buffer,
    TextEncoder,
    TextDecoder,
    URL,
    fetch,
  };
  sandbox.module.exports = sandbox.exports;
  sandbox.global = sandbox;
  vm.runInNewContext(
    await readFile("public/vendor/face-api.min.js", "utf8"),
    sandbox,
  );
  const api = sandbox.exports;
  api.env.monkeyPatch({
    Canvas: class {},
    Image: class {},
    ImageData: class {},
    Video: class {},
  });
  await api.tf.setBackend("cpu");
  for (const name of ["tiny_face_detector_model", "face_expression_model"]) {
    const groups = JSON.parse(
      await readFile(
        "public/models/" + name + "-weights_manifest.json",
        "utf8",
      ),
    );
    const weights = {};
    for (const group of groups) {
      const raw = Buffer.concat(
        await Promise.all(
          group.paths.map((p) => readFile("public/models/" + p)),
        ),
      );
      Object.assign(
        weights,
        api.tf.io.decodeWeights(
          raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
          group.weights,
        ),
      );
    }
    await (
      name.startsWith("tiny")
        ? api.nets.tinyFaceDetector
        : api.nets.faceExpressionNet
    ).loadFromWeightMap(weights);
  }
  const tensor = api.tf.zeros([224, 224, 3]);
  try {
    const detections = await api
      .detectAllFaces(
        tensor,
        new api.TinyFaceDetectorOptions({
          inputSize: 224,
          scoreThreshold: 0.5,
        }),
      )
      .withFaceExpressions();
    assert.equal(detections.length, 0);
    const scores = await api.nets.faceExpressionNet.predictExpressions(tensor);
    assert.equal(Object.keys(scores).length, 7);
    assert.ok(
      Math.abs(Object.values(scores).reduce((a, b) => a + b, 0) - 1) < 1e-5,
    );
  } finally {
    tensor.dispose();
  }
});
