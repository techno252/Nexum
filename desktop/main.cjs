/** Nexum as a desktop app: a Chromium window that runs the database and server for as long as it is open. */
const { app, BrowserWindow, ipcMain, Menu, nativeTheme, session, shell, utilityProcess } = require("electron");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { startDatabase, stopDatabase } = require("./database.cjs");
const { envFile, home, project, serverLog } = require("./paths.cjs");

// Away from 3000, so the app and `npm run dev` can run side by side.
const PORT = 41730;
const ORIGIN = `http://localhost:${PORT}`;
// Proves to the server that a request comes from this window, which is then signed in without a password.
const KEY = randomBytes(32).toString("hex");
const LOADING = path.join(__dirname, "loading.html");
const BOUNDS = path.join(home, "window.json");

app.setPath("userData", path.join(home, "shell"));
app.setAppUserModelId("app.nexum.desktop");
nativeTheme.themeSource = "dark";

let win = null;
let server = null;
let startedDatabase = false;
let quitting = false;

const setting = (name) => new RegExp(`^${name}=(.*)$`, "m").exec(fs.readFileSync(envFile, "utf8"))?.[1].trim() ?? "";
const isOurs = (url) => { try { return new URL(url).origin === ORIGIN; } catch { return false; } };
const openOutside = (url) => { if (/^https?:\/\//i.test(url)) void shell.openExternal(url); };

/* ---------- The Nexum server ---------- */

const portTaken = () => new Promise((resolve) => {
  const probe = net.createServer().once("error", () => resolve(true)).once("listening", () => probe.close(() => resolve(false)));
  probe.listen(PORT, "127.0.0.1");
});

async function startServer() {
  if (!fs.existsSync(path.join(project, ".next", "BUILD_ID"))) throw new Error("Nexum hasn't been built yet. Run: npm run desktop:setup");
  if (await portTaken()) throw new Error(`Another program is using port ${PORT}, which Nexum needs. If Nexum was just closed, wait a few seconds. Otherwise restart your computer.`);
  fs.writeFileSync(serverLog, "");
  const child = utilityProcess.fork(path.join(project, "node_modules", "next", "dist", "bin", "next"), ["start", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: project, stdio: "pipe", serviceName: "Nexum server", env: { ...process.env, NODE_ENV: "production", BETTER_AUTH_URL: ORIGIN, NEXUM_DESKTOP_KEY: KEY },
  });
  server = child;
  let ended = false;
  let output = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (d) => { fs.appendFileSync(serverLog, d); output = (output + d).slice(-1500); });
  child.on("exit", () => {
    ended = true;
    if (server !== child) return;
    server = null;
    if (!quitting && win?.webContents.getURL().startsWith(ORIGIN)) void showProblem(new Error(`Nexum's server stopped.\n${output}`));
  });
  for (let i = 0; i < 120; i++) {
    if (ended) {
      // Its last output can arrive just after it exits.
      await new Promise((r) => setTimeout(r, 200));
      throw new Error(`Nexum's server didn't start.\n${output}`);
    }
    if (await fetch(`${ORIGIN}/sign-in`, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Nexum's server took too long to answer.\n${output}`);
}

const stopServer = () => new Promise((resolve) => {
  const child = server;
  server = null;
  if (!child) return resolve();
  child.once("exit", resolve);
  child.kill();
  setTimeout(resolve, 5000);
});

const showProblem = (error) => win?.loadFile(LOADING, { query: { problem: error.message } });

async function open() {
  try {
    await win.loadFile(LOADING);
    if (!fs.existsSync(envFile)) throw new Error("Nexum isn't set up yet. Run: npm run desktop:setup");
    startedDatabase = (await startDatabase(setting("DATABASE_URL"))) || startedDatabase;
    if (!server) await startServer();
    if (!quitting) await win.loadURL(`${ORIGIN}/api/auth/desktop/open`, { extraHeaders: `x-nexum-desktop: ${KEY}` });
  } catch (error) {
    if (!quitting) await showProblem(error);
  }
}

/* ---------- Connecting the real catalogue ---------- */

/** Checks a TMDB token, saves it in .env and restarts the server so it takes effect. */
async function connectLibrary(value) {
  const token = String(value ?? "").trim();
  if (/^[0-9a-f]{32}$/i.test(token)) return { ok: false, error: "That's the shorter API key. Copy the longer “API Read Access Token” from the same page." };
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return { ok: false, error: "That doesn't look like a TMDB token. It's a long code that starts with “eyJ”." };
  try {
    const res = await fetch("https://api.themoviedb.org/3/authentication", { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
    if (res.status === 401) return { ok: false, error: "TMDB didn't accept that token. Copy it again and make sure none of it is missing." };
    if (!res.ok) return { ok: false, error: "TMDB isn't responding properly right now. Try again in a minute." };
  } catch {
    return { ok: false, error: "Couldn't reach TMDB. Check your internet connection." };
  }
  const env = fs.readFileSync(envFile, "utf8");
  const line = `TMDB_ACCESS_TOKEN=${token}`;
  fs.writeFileSync(envFile, /^TMDB_ACCESS_TOKEN=.*$/m.test(env) ? env.replace(/^TMDB_ACCESS_TOKEN=.*$/m, () => line) : `${env.trimEnd()}\n${line}\n`);
  setTimeout(async () => { await stopServer(); await open(); }, 300);
  return { ok: true };
}

ipcMain.handle("connect-library", (event, token) => {
  // Only Nexum's own page may change settings, never an embedded video.
  if (!event.senderFrame || event.senderFrame.parent || !isOurs(event.senderFrame.url)) return { ok: false, error: "Not allowed." };
  return connectLibrary(token);
});

/* ---------- The window ---------- */

function createWindow() {
  let bounds = { width: 1360, height: 860 };
  try { bounds = { ...bounds, ...JSON.parse(fs.readFileSync(BOUNDS, "utf8")) }; } catch { /* first launch */ }
  win = new BrowserWindow({
    ...bounds, minWidth: 380, minHeight: 560, backgroundColor: "#09090a", autoHideMenuBar: true, title: "Nexum", icon: path.join(__dirname, "icon.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (bounds.maximized) win.maximize();
  win.on("close", () => {
    const { width, height } = win.getNormalBounds();
    try { fs.writeFileSync(BOUNDS, JSON.stringify({ width, height, maximized: win.isMaximized() })); } catch { /* not worth stopping for */ }
  });
  win.on("closed", () => { win = null; });
  win.on("app-command", (_, command) => { if (command === "browser-backward") goBack(); if (command === "browser-forward") goForward(); });
  // Streaming services open in the person's own browser, where they are signed in.
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (event) => { if (!isOurs(event.url)) { event.preventDefault(); openOutside(event.url); } });
}

const history = () => win?.webContents.navigationHistory;
function goBack() {
  const h = history();
  // Never step back onto the loading screen.
  if (h?.canGoBack() && isOurs(h.getEntryAtIndex(h.getActiveIndex() - 1)?.url)) h.goBack();
}
function goForward() { if (history()?.canGoForward()) history().goForward(); }

const menu = Menu.buildFromTemplate([
  { label: "Nexum", submenu: [
    { label: "Home", accelerator: "Alt+Home", click: () => { if (server) void win?.loadURL(ORIGIN); } },
    { label: "Back", accelerator: "Alt+Left", click: goBack },
    { label: "Forward", accelerator: "Alt+Right", click: goForward },
    { type: "separator" },
    { role: "quit", label: "Quit Nexum" },
  ] },
  { role: "editMenu" },
  { label: "View", submenu: [{ role: "reload" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }] },
]);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.whenReady().then(() => {
    const allowed = ["fullscreen", "clipboard-sanitized-write"];
    session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(allowed.includes(permission)));
    Menu.setApplicationMenu(menu);
    createWindow();
    return open();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", (event) => {
    if (quitting) return;
    quitting = true;
    event.preventDefault();
    void stopServer().then(() => startedDatabase && stopDatabase()).catch(() => {}).finally(() => app.exit(0));
  });
}
