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
const jar = new Map();
async function call(method, body, status) {
  const r = await fetch(url, {
    method,
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  for (const line of r.headers.getSetCookie()) {
    const [key, value] = line.split(";")[0].split("=");
    jar.set(key, value);
  }
  cookie = Array.from(jar, ([k, v]) => k + "=" + v).join("; ");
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
  await call(
    "POST",
    { title: "Forged", description: "x", status: "Approved" },
    422,
  );
  await call("PUT", { account: "leo", password: "" }, 200);
  assert.ok(
    !(await call("GET", undefined, 200)).items.some((i) => i.id === id),
  );
  await call("PUT", { account: "maya", password: "" }, 200);
  await call("PATCH", { id, action: "Approve" }, 403);
  await call("PATCH", { id, action: "Submit" }, 200);
  await call("PATCH", { id, action: "Submit" }, 409);
  await call("PUT", { account: "leo", password: "" }, 200);
  await call("POST", { title: "test", description: "test" }, 403);
  await call("PATCH", { id, action: "Approve" }, 200);
  await call("PUT", { account: "maya", password: "" }, 200);
  await call("PATCH", { id, action: "Cancel" }, 409);
  const list = async () => (await call("GET", undefined, 200)).items;
  assert.equal((await list()).find((i) => i.id === id).history.length, 3);
  const create = async () =>
    (await call("POST", { title: "Extra", description: "Check" }, 201)).id;
  await call("PATCH", { id: await create(), action: "Cancel" }, 200);
  const pending = await create();
  await call("PATCH", { id: pending, action: "Submit" }, 200);
  await call("PATCH", { id: pending, action: "Cancel" }, 200);
  const rejected = await create();
  await call("PATCH", { id: rejected, action: "Submit" }, 200);
  await call("PUT", { account: "leo", password: "" }, 200);
  await call("PATCH", { id: rejected, action: "Reject", note: "Revise" }, 200);
  assert.equal(
    (await list()).find((i) => i.id === rejected).history.at(-1).note,
    "Revise",
  );
  await call("DELETE", {}, 200);
  await call("POST", {}, 401);
  jar.clear();
  cookie = "";
  await call("PUT", { account: "maya", password: "" }, 200);
  assert.ok(!(await list()).some((i) => i.id === id));
} finally {
  server.kill();
}
