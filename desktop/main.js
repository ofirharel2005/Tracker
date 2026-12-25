// Watchlist for the computer: its own window around the live site, so every update of the site arrives by itself.
// The page gets no special powers: no Node, sandboxed, and only its own address may fill the window.
const { app, BrowserWindow, shell, Menu, session, screen } = require("electron");
const fs = require("fs"), path = require("path");
const HOME = process.env.WL_HOME || "https://ofirharel2005.github.io/Tracker/";
const home = new URL(HOME);
const isHome = u => { try { const x = new URL(u); return x.origin === home.origin && x.pathname.startsWith(home.pathname); } catch { return false; } };
// AniList's sign-in happens in the window and comes back to the app
const isSignIn = u => { try { const x = new URL(u); return x.protocol === "https:" && x.hostname === "anilist.co"; } catch { return false; } };
// Everything else opens outside: web pages in the usual browser, SeriesHub links in SeriesHub
const outside = u => { try { if (["https:", "serieshub:"].includes(new URL(u).protocol)) shell.openExternal(u).catch(() => {}); } catch { /* not an address */ } };

let win = null;
if (!app.requestSingleInstanceLock()) app.exit();
app.setAppUserModelId("io.github.ofirharel2005.watchlist");
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

const stateFile = () => path.join(app.getPath("userData"), "window.json");
function savedBounds() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), "utf8")), a = screen.getDisplayMatching(s).workArea;
    if (s.width >= 380 && s.height >= 400 && s.x < a.x + a.width - 80 && s.x + s.width > a.x + 80 && s.y >= a.y - 10 && s.y < a.y + a.height - 80) return s;
  } catch { /* first start */ }
  return { width: 1280, height: 860 };
}

function open() {
  const s = savedBounds();
  win = new BrowserWindow({ ...s, max: undefined, minWidth: 380, minHeight: 400, title: "Watchlist", backgroundColor: "#07050f", autoHideMenuBar: true, show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, spellcheck: false } });
  win.removeMenu();
  if (s.max) win.maximize();
  win.once("ready-to-show", () => win.show());
  setTimeout(() => win && !win.isVisible() && win.show(), 4000);
  win.on("close", () => { try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { /* not remembered */ } });
  win.on("closed", () => { win = null; });

  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (isHome(url)) wc.loadURL(url); else outside(url); return { action: "deny" }; });
  wc.on("will-navigate", e => { if (!isHome(e.url) && !isSignIn(e.url)) { e.preventDefault(); outside(e.url); } });
  wc.on("will-redirect", e => { if (e.isMainFrame && !isHome(e.url) && !isSignIn(e.url)) e.preventDefault(); });
  wc.on("did-fail-load", (e, code, d, url, main) => { if (main && code !== -3) wc.loadFile(path.join(__dirname, "offline.html"), { query: { u: HOME } }); });
  wc.on("render-process-gone", () => { if (win) wc.loadURL(HOME); });

  const back = () => { if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); };
  win.on("app-command", (e, c) => { if (c === "browser-backward") back(); if (c === "browser-forward" && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward(); });
  wc.on("before-input-event", (e, k) => {
    if (k.type !== "keyDown") return;
    const zoom = z => { wc.setZoomLevel(Math.max(-3, Math.min(4, z))); e.preventDefault(); };
    if (k.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (k.key === "F5" || (k.control && k.code === "KeyR")) { if (isHome(wc.getURL())) wc.reload(); else wc.loadURL(HOME); e.preventDefault(); }
    else if (k.alt && k.key === "ArrowLeft") { back(); e.preventDefault(); }
    else if (k.control && (k.key === "+" || k.key === "=")) zoom(wc.getZoomLevel() + .5);
    else if (k.control && k.key === "-") zoom(wc.getZoomLevel() - .5);
    else if (k.control && k.key === "0") zoom(0);
  });
  // right click: copy and paste (for the sync code and the keys)
  wc.on("context-menu", (e, p) => {
    const m = [];
    if (p.isEditable) m.push({ label: "גזור", role: "cut", enabled: p.editFlags.canCut }, { label: "העתק", role: "copy", enabled: p.editFlags.canCopy }, { label: "הדבק", role: "paste", enabled: p.editFlags.canPaste }, { label: "בחר הכול", role: "selectAll" });
    else if (p.selectionText.trim()) m.push({ label: "העתק", role: "copy" });
    if (m.length) Menu.buildFromTemplate(m).popup({ window: win });
  });
  wc.loadURL(HOME);
}

app.whenReady().then(() => {
  const ok = (wc, perm) => perm === "clipboard-sanitized-write" || perm === "fullscreen" || perm === "persistent-storage";
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(ok(wc, perm) && isHome(wc.getURL())));
  open();
});
app.on("window-all-closed", () => app.quit());
