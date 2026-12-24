/** Starts the production build and checks that people can sign in. Needs a build and the seeded demo account. */
import { spawn } from "node:child_process";

const URL_BASE = "http://localhost:3000";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3000"], { stdio: ["ignore", "inherit", "inherit"] });
let exited = false;
server.on("exit", () => { exited = true; });

const get = (path, cookie = "") => fetch(URL_BASE + path, { redirect: "manual", headers: { cookie }, signal: AbortSignal.timeout(15_000) });
const check = (name, passed, detail) => {
  console.log(`${passed ? "ok  " : "FAIL"} ${name}${passed ? "" : `: ${detail}`}`);
  if (!passed) process.exitCode = 1;
};

try {
  let up = false;
  for (let i = 0; i < 60 && !up && !exited; i++) {
    up = await get("/sign-in").then((r) => r.ok, () => false);
    if (!up) await new Promise((r) => setTimeout(r, 500));
  }
  if (exited) throw new Error("The server stopped before it was ready. Is port 3000 already in use?");
  check("the sign-in page loads", up, "no answer after 30 seconds");

  const signIn = await fetch(`${URL_BASE}/api/auth/sign-in/email`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: URL_BASE },
    body: JSON.stringify({ email: "demo@nexum.local", password: "nexum-demo" }),
  });
  check("the demo account signs in", signIn.ok, `status ${signIn.status}`);
  const cookie = signIn.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const profiles = await get("/profiles", cookie);
  const page = await profiles.text();
  check("its profiles are listed", profiles.ok && page.includes("Maya") && page.includes("Theo"), `status ${profiles.status}`);
  const api = await get("/api/notifications");
  check("private data needs a session", api.status === 401, `status ${api.status}`);
} catch (error) {
  check("the app runs", false, error.message);
} finally {
  server.kill();
}
