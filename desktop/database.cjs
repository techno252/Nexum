const { spawn } = require("node:child_process");
const fs = require("node:fs");
const { dataDir, managesDatabase, pg, pgLog } = require("./paths.cjs");

/** pg_ctl leaves the server running, so its output must not be piped or this would never finish. */
const pgCtl = (args) => new Promise((resolve, reject) => {
  spawn(pg("pg_ctl"), ["-D", dataDir, ...args], { stdio: "ignore", windowsHide: true }).on("error", reject).on("exit", resolve);
});

/** Starts the bundled PostgreSQL. Returns true if this call started it. */
async function startDatabase(url) {
  if (!managesDatabase() || (await pgCtl(["status"])) === 0) return false;
  const port = Number(new URL(url).port) || 5432;
  if ((await pgCtl(["-l", pgLog, "-o", `-h 127.0.0.1 -p ${port}`, "-w", "-t", "45", "start"])) !== 0) {
    const last = fs.existsSync(pgLog) ? fs.readFileSync(pgLog, "utf8").trim().split("\n").slice(-3).join("\n") : "";
    throw new Error(`The database didn't start.\n${last}`);
  }
  return true;
}

const stopDatabase = () => pgCtl(["-m", "fast", "-w", "stop"]);

module.exports = { startDatabase, stopDatabase };
