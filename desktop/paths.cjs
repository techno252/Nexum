const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

/** The database, logs and window settings live here, outside the project so a synced folder can't damage them. */
const home = process.env.NEXUM_HOME || path.join(os.homedir(), "NexumDev");
const project = path.join(__dirname, "..");
const exe = process.platform === "win32" ? ".exe" : "";
const pgBin = path.join(home, "node_modules", "@embedded-postgres", "windows-x64", "native", "bin");

module.exports = {
  home,
  project,
  envFile: path.join(project, ".env"),
  dataDir: path.join(home, "data"),
  pgLog: path.join(home, "postgres.log"),
  serverLog: path.join(home, "nexum.log"),
  pg: (tool) => path.join(pgBin, tool + exe),
  /** False where PostgreSQL is run some other way, such as Docker. */
  managesDatabase: () => fs.existsSync(path.join(home, "data", "PG_VERSION")),
};
