import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3133"],
  { stdio: "inherit" },
);
const url = "http://127.0.0.1:3133/api/requests";
let cookie = "";
async function call(method, body, status) {
  const r = await fetch(url, {
    method,
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (r.headers.has("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  console.log(method, r.status);
  assert.equal(r.status, status);
  return r.json();
}
try {
  await sleep(4000);
  assert.equal(server.exitCode, null);
  assert.ok((await call("GET", undefined, 200)).demo);
  await call("POST", {}, 401);
  await call("PUT", { account: "maya", password: "" }, 200);
  await call("POST", { title: "   ", description: "x" }, 422);
  const { id } = await call(
    "POST",
    { title: "Test", description: "Smoke test" },
    201,
  );
  await call("PATCH", { id, action: "Approve" }, 403);
  await call("PATCH", { id, action: "Submit" }, 200);
  await call("PATCH", { id, action: "Submit" }, 409);
  await call("PUT", { account: "leo", password: "" }, 200);
  await call("POST", { title: "test", description: "test" }, 403);
  await call("PATCH", { id, action: "Approve" }, 200);
  await call("PUT", { account: "maya", password: "" }, 200);
  await call("PATCH", { id, action: "Cancel" }, 409);
} finally {
  server.kill();
}
