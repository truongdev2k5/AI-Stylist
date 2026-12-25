import test from "node:test";
import assert from "node:assert/strict";
import { cameraMessage, requestCamera } from "../src/features/tryon/engine/camera.ts";

test("Camera retries with basic constraints after a device startup failure", async () => {
  const calls = [], stream = {};
  const devices = { async getUserMedia(options) {
    calls.push(options);
    if (calls.length === 1) throw Object.assign(new Error("busy"), {name:"NotReadableError"});
    return stream;
  }};
  assert.equal(await requestCamera(devices), stream);
  assert.deepEqual(calls[1], {video:true, audio:false});
});

test("Permission denial is reported without a second permission request", async () => {
  let count = 0;
  const error = Object.assign(new Error("denied"), {name:"NotAllowedError"});
  await assert.rejects(requestCamera({async getUserMedia() { count++; throw error; }}), error);
  assert.equal(count, 1);
  assert.match(cameraMessage(error), /quyền/);
});
