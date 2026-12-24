/**
 * Prepares the desktop app: settings, database, build and a desktop shortcut.
 * Safe to run again, and the way to apply an update. Close Nexum first.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import postgres from "postgres";

const require = createRequire(import.meta.url);
const { dataDir, envFile, home, managesDatabase, pg, project } = require("./paths.cjs");
const { startDatabase, stopDatabase } = require("./database.cjs");
const ELECTRON = "45.8.2";
const POSTGRES = "16.16.0-beta.19";
const windows = process.platform === "win32";

const step = (text) => console.log(`\n> ${text}`);
function run(command, args, options = {}) {
  const { status, error } = spawnSync(command, args, { cwd: project, stdio: "inherit", ...options });
  if (error || status !== 0) throw new Error(`${path.basename(command)} ${args[0]} failed${error ? `: ${error.message}` : ""}`);
}
const npm = (...args) => run(process.execPath, [process.env.npm_execpath, ...args]);
if (!process.env.npm_execpath) throw new Error("Run this with: npm run desktop:setup");

step("Installing the window and database");
fs.mkdirSync(home, { recursive: true });
npm("install", "--prefix", home, "--no-audit", "--no-fund", `electron@${ELECTRON}`, ...(windows ? [`@embedded-postgres/windows-x64@${POSTGRES}`] : []));
// Loading the package downloads Chromium if it isn't there yet, and returns the program's path.
const electron = require(path.join(home, "node_modules", "electron"));

if (!fs.existsSync(envFile)) {
  step("Creating .env");
  const secret = () => randomBytes(32).toString("base64");
  fs.writeFileSync(envFile, fs.readFileSync(path.join(project, ".env.example"), "utf8")
    .replace(/^BETTER_AUTH_SECRET=.*$/m, () => `BETTER_AUTH_SECRET=${secret()}`)
    .replace(/^CRON_SECRET=.*$/m, () => `CRON_SECRET=${secret()}`)
    .replace("@localhost:5432", "@127.0.0.1:5432"));
}
process.loadEnvFile(envFile);
const url = new URL(process.env.DATABASE_URL);

if (windows && !managesDatabase()) {
  step("Creating the database");
  const password = path.join(home, "pw.txt");
  fs.writeFileSync(password, decodeURIComponent(url.password));
  try {
    run(pg("initdb"), ["-D", dataDir, "-U", decodeURIComponent(url.username), `--pwfile=${password}`, "-A", "scram-sha-256", "-E", "UTF8", "--locale=C"]);
  } finally {
    fs.rmSync(password);
  }
}

const started = await startDatabase(url.href);
try {
  const name = url.pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const sql = postgres(admin.href, { max: 1 });
  if (!(await sql`select 1 from pg_database where datname = ${name}`).length) await sql`create database ${sql(name)}`;
  await sql.end();
  step("Updating the database");
  npm("run", "--silent", "db:migrate");
} finally {
  if (started) await stopDatabase();
}

step("Building Nexum");
npm("run", "--silent", "build");

if (windows) {
  step("Adding the desktop shortcut");
  const script = `
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Nexum.lnk'))
    $s.TargetPath = $env:NEXUM_EXE; $s.Arguments = '"' + $env:NEXUM_APP + '"'; $s.WorkingDirectory = $env:NEXUM_WORK
    $s.IconLocation = $env:NEXUM_APP + '\\icon.ico'; $s.Description = 'All your streaming subscriptions in one place'; $s.Save()`;
  run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { env: { ...process.env, NEXUM_EXE: electron, NEXUM_APP: path.join(project, "desktop"), NEXUM_WORK: home } });
  console.log("\nDone. Open Nexum from the icon on your desktop.");
} else console.log(`\nDone. Start it with:\n"${electron}" "${path.join(project, "desktop")}"`);
