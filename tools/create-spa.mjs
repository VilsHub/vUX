#!/usr/bin/env node
// create-spa: generates a vUX single-page app in the standard app layout (doc/app-structure.md):
// display/ for the shell, sections and route contents, assets/ for stylesheets, scripts and images,
// site/ for the app's JSON (routes.json, version.json), and the library mounted at lib/vUX. The
// app runs as generated: `node server.js`, then open it.
//
// Zero dependencies, Node 18+.
//
//   node tools/create-spa.mjs <dir> [--name "My App"] [--lib <path to vUX>] [--copy] [--port 8080] [--origin https://example.com] [--force]
//
//   <dir>      the folder to create (must be empty or missing, unless --force)
//   --name     the app's name, used in titles and the header (default: the folder name)
//   --lib      the vUX checkout to mount at lib/vUX (default: the one this tool sits in)
//   --copy     copy the library instead of linking it (a relative symlink by default)
//   --port     the dev server's port (default 8080)
//   --origin   the address the app will have, for its full pages and sitemap.xml (sitemap.origin)
//   --force    write into a folder that already has files: generated files are overwritten and an
//              existing lib/vUX (a link, or a copy with any edits in it) is replaced
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOOL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ------------------------------------------------------------------ arguments */

function usage(message){
    const out = message ? console.error : console.log;
    if (message) out("create-spa: " + message + "\n");
    out('usage: node tools/create-spa.mjs <dir> [--name "My App"] [--lib <path to vUX checkout>] [--copy] [--port 8080] [--origin https://example.com] [--force]');
    out("  --force replaces generated files and an existing lib/vUX (a copy loses any edits in it)");
    process.exit(message ? 1 : 0);
}

const args = process.argv.slice(2);
const opts = { dir: null, name: null, lib: TOOL_ROOT, copy: false, port: 8080, origin: "", force: false };
for (let i = 0; i < args.length; i++){
    const a = args[i];
    const value = () => { if (i + 1 >= args.length) usage(a + " needs a value"); return args[++i]; };
    if (a === "-h" || a === "--help") usage();
    else if (a === "--name") opts.name = value();
    else if (a === "--lib") opts.lib = path.resolve(value());
    else if (a === "--copy") opts.copy = true;
    else if (a === "--port") opts.port = Number(value());
    else if (a === "--origin") opts.origin = value();
    else if (a === "--force") opts.force = true;
    else if (a.startsWith("--")) usage("unknown option " + a);
    else if (opts.dir == null) opts.dir = path.resolve(a);
    else if (/^\d+$/.test(a)) usage("\"" + a + "\" looks like a port: write --port " + a);
    else usage("more than one folder given (\"" + path.basename(opts.dir) + "\" and \"" + a + "\")");
}
if (!opts.dir) usage("no folder given");
if (opts.origin && !/^https?:\/\/[^\/?#\s]+\/?$/.test(opts.origin)) usage("--origin must be only a scheme and a host, such as https://example.com");
if (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535) usage("--port must be a number from 1 to 65535");
if (!fs.existsSync(path.join(opts.lib, "vUX-spaEngine.js"))) usage(opts.lib + " is not a vUX checkout (no vUX-spaEngine.js)");
if (fs.existsSync(opts.dir) && !fs.statSync(opts.dir).isDirectory()) usage(opts.dir + " exists and is not a folder");
if (fs.existsSync(opts.dir) && fs.readdirSync(opts.dir).length && !opts.force) usage(opts.dir + " is not empty (use --force to write into it)");
//Never generate into the library itself (it would overwrite its README and link lib/vUX to itself).
{
    const real = (p) => { try { return fs.realpathSync(p); } catch (e) { return path.resolve(p); } };
    const libReal = real(opts.lib), dirReal = real(opts.dir);
    if (dirReal === libReal || dirReal.startsWith(libReal + path.sep)) usage(opts.dir + " is inside the vUX checkout " + opts.lib + ": pick a folder outside it");
}

const NAME = (opts.name || path.basename(opts.dir)).trim() || "My App";
//The name goes into HTML and JSON: escape it for both.
const H = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const NAME_HTML = H(NAME);

/* ---------------------------------------------------------------------- files */

const files = {};

files["display/index.html"] = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${NAME_HTML}</title>
    <!-- The shell paints before main.js runs and the engine hides the page: its own critical style
         stays here, so it never flashes unstyled. -->
    <style>html{background:#10131a}@media (prefers-color-scheme: light){html{background:#ffffff}}</style>
    <!-- data-id="vUX" and data-library-root are vUX's contract: it finds its own assets from them -->
    <script type="module" src="/assets/js/src/main.js" data-id="vUX" data-library-root="/lib/vUX/"></script>
</head>
<body>
    <!-- Mount points, filled by the engine from site/routes.json:
         head          the head block section (global stylesheet links)
         #pageLinks    the route's page section (its own stylesheet links)
         #header       the header block section (the navigation)
         #content      the route's content
         #footer       the footer block section -->
    <div id="pageLinks"></div>
    <header id="header"></header>
    <main id="content"></main>
    <footer id="footer"></footer>
    <noscript><p>Parts of this app need JavaScript.</p></noscript>
</body>
</html>
`;

files["display/sections/head.html"] = `<link rel="icon" href="/assets/imgs/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/global/colors.css">
<link rel="stylesheet" href="/assets/css/global/page.css">
<link rel="stylesheet" href="/assets/css/global/header.css">
<link rel="stylesheet" href="/assets/css/global/layout.css">
<link rel="stylesheet" href="/assets/css/global/content.css">
<link rel="stylesheet" media="(min-width:1000px)" href="/assets/css/global/large.css">
<link rel="stylesheet" media="(min-width:600px) and (max-width:999px)" href="/assets/css/global/medium.css">
<link rel="stylesheet" media="(max-width:599px)" href="/assets/css/global/small.css">
`;

files["display/sections/header.html"] = `<!-- SPA links: the spa-link class (config.classes.spaLink), an id each (Back and Forward find the
     link by it) and no child elements (the engine handles a click on the link itself).
     data-history-callback="default" on the links to home makes Back onto a home page reached
     through one run the home route's historyCallbacks.default (put it only on links to a route that
     has that callback). -->
<nav class="nav" aria-label="Main">
    <a href="/" id="navHome" class="brand spa-link" data-history-callback="default">${NAME_HTML}</a>
    <a href="/" id="navHomeText" class="spa-link" data-history-callback="default">Home</a>
    <a href="/about" id="navAbout" class="spa-link">About</a>
</nav>
`;

files["display/sections/footer.html"] = `<p>${NAME_HTML} &middot; built with vUX</p>
`;

files["display/pages/home/contents/home.html"] = `<section class="hero">
    <p class="eyebrow">vUX single-page app</p>
    <h1>${NAME_HTML}</h1>
    <p class="lead">This page is a fragment, mounted into the shell by SPAEngine. Its stylesheet came in with
        the route's page section, and its controller (assets/js/pages/home/home.js) has started
        <strong id="homeStarts">0</strong> times.</p>
    <p><a href="/about" id="homeAbout" class="button spa-link">Read about the layout</a></p>
</section>
`;

files["display/pages/home/sections/home-links.html"] = `<link rel="stylesheet" href="/assets/css/pages/home/content.css">
`;

files["display/pages/about/contents/about.html"] = `<article class="prose">
    <h1>About this app</h1>
    <p>It follows the vUX standard app layout:</p>
    <ul>
        <li><code>display/</code>: the shell (<code>index.html</code>), the block sections and each route's contents and page sections</li>
        <li><code>assets/</code>: global and per-page stylesheets, the entry module, page controllers, images</li>
        <li><code>site/routes.json</code>: the routes as data; <code>site/version.json</code>: the release id</li>
        <li><code>lib/vUX</code>: the library</li>
    </ul>
    <p>Add a page: write <code>display/pages/&lt;page&gt;/contents/&lt;page&gt;.html</code>, add its route to
        <code>site/routes.json</code>, a link with the <code>spa-link</code> class, and (if it needs code) a
        controller in <code>assets/js/pages/&lt;page&gt;/</code> attached in <code>main.js</code>.</p>
</article>
`;

files["display/pages/not-found/contents/not-found.html"] = `<article class="prose">
    <h1>Page not found</h1>
    <p>That page does not exist. <a href="/" id="notFoundHome" class="spa-link" data-history-callback="default">Back to the home page</a>.</p>
</article>
`;

files["site/routes.json"] = JSON.stringify({
    sitemap: {
        origin: opts.origin,
        name: NAME,
        notFound: { target: "/display/pages/not-found/contents/not-found.html", title: NAME + " | Not found" }
    },
    blockSections: {
        head: { mountPoint: "head", replaceOld: false, source: "/display/sections/head.html" },
        header: { mountPoint: "#header", replaceOld: true, source: "/display/sections/header.html" },
        footer: { mountPoint: "#footer", replaceOld: true, source: "/display/sections/footer.html" }
    },
    routes: {
        default: {
            pattern: "/", target: "/display/pages/home/contents/home.html", path: "/",
            pageTitle: NAME + " | Home", protected: false, authURL: "", skipInCacheBuilder: false, group: "",
            pageSections: { links: { mountPoint: "#pageLinks", replaceOld: true, source: "/display/pages/home/sections/home-links.html" } },
            flush: [],
            sitemap: { description: "The home page of " + NAME + "." }
        },
        about: {
            pattern: "/about", target: "/display/pages/about/contents/about.html", path: "/about",
            pageTitle: NAME + " | About", protected: false, authURL: "", skipInCacheBuilder: false, group: "",
            pageSections: {},
            flush: ["#pageLinks"],
            sitemap: { description: "How " + NAME + " is laid out." }
        }
    }
}, null, 4) + "\n";

files["site/version.json"] = `{ "build": "1" }
`;

files["assets/js/src/main.js"] = `// The entry module: loads site/routes.json and site/version.json, attaches each route's callbacks
// by route name (JSON holds no functions) and starts SPAEngine. See the vUX guide "App structure"
// (doc/app-structure.md).
import { SPAEngine } from "/lib/vUX/vUX-spaEngine.js";
import { Home } from "/assets/js/pages/home/home.js";

const spa = new SPAEngine($$.ss("#content"));
const home = new Home();

// A missing file can come back as the SPA fallback page (HTML, status 200): res.json() then throws.
async function getJson(url){
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(url + ": " + res.status);
    return res.json();
}

try {
    const [routeConfigs, release] = await Promise.all([
        getJson("/site/routes.json"),
        getJson("/site/version.json").catch(() => null)   // no release id: boot with the cache as it is
    ]);

    // The callbacks, by route name. A controller that must run on every visit needs all three ways
    // in: bootCallback (dispatched below), a click callback (the fallback below) and a history
    // callback (historyCallbacks.default, with data-history-callback="default" on its links).
    const routeCallbacks = {
        default: {
            bootCallback: home.start,
            historyCallbacks: { default: home.start },
            exitCallback: home.stop
        }
    };
    for (const name in routeCallbacks) Object.assign(routeConfigs.routes[name], routeCallbacks[name]);

    // The engine writes a bare "404" for a path that matches no route: give an unknown path a
    // route to the not-found contents instead. Patterns read ":" and ";" as parameters, so such a
    // path is shown at a plain address. The check compares exact patterns: once you add a dynamic
    // route ("/user/;id:[0-9]+"), match it here too, or it would count as unknown.
    const known = Object.values(routeConfigs.routes).some((r) => r.pattern === location.pathname);
    if (!known){
        if (/[:;]/.test(location.pathname)) history.replaceState(null, "", "/not-found");
        routeConfigs.routes.notFound = {
            pattern: location.pathname, target: "/display/pages/not-found/contents/not-found.html", path: location.pathname,
            pageTitle: ${JSON.stringify(NAME + " | Not found")}, protected: false, authURL: "", skipInCacheBuilder: true, group: "",
            pageSections: {}, flush: ["#pageLinks"]
        };
    }

    // One controller start per route, whichever way the route was reached first: at boot, and after a
    // link whose element has no data-click-callback key of its own
    const start = (routeName) => {
        const route = routeConfigs.routes[routeName];
        if (route && route.bootCallback) route.bootCallback();
    };
    spa.config.classes = { spaLink: "spa-link" };
    spa.config.routeConfigs = routeConfigs;
    spa.config.bootCallback = start;
    spa.config.clickLoadCallback = (element, routeName) => {
        window.scrollTo({ top: 0, behavior: "instant" });   // the engine never scrolls on a link click
        start(routeName);
    };
    if (release && release.build != null && release.build !== "") spa.config.cacheVersion = String(release.build);
    spa.initialize();

    // A tab left open across a deploy: check the release again whenever it comes back into view
    document.addEventListener("visibilitychange", async () => {
        if (document.visibilityState !== "visible") return;
        try {
            const latest = await getJson("/site/version.json");
            if (latest && latest.build != null && latest.build !== "") spa.config.cacheVersion = String(latest.build);
        } catch (e) { /* offline: keep the cache */ }
    });
} catch (e) {
    console.error(e);   // the reason, for you; the visitor gets the sentence below
    // (a full page, written by create-sitemap, stays readable without the engine)
    if (!$$.ss("meta[name='vux-full-page']")) document.body.textContent = "The app could not be loaded. Reload the page to try again.";
}
`;

files["assets/js/pages/home/home.js"] = `// The home page's controller. main.js calls start() whenever the home page is mounted (boot, a link
// to it, Back or Forward onto it) and stop() when the engine replaces it (the route's exitCallback).
// Anything start() begins that outlives the page's markup (timers, observers, vUX components) is
// released in stop().
export function Home(){
    let starts = 0;
    let timer = null;

    this.start = function(){
        //The engine runs a history callback 200 ms after its mount: if another page has replaced home
        //meanwhile, there is nothing to start.
        const out = $$.ss("#homeStarts");
        if (!out) return;
        starts++;
        out.textContent = String(starts);
        clearInterval(timer);
        timer = setInterval(function(){ /* a page's own work would run here */ }, 60000);
    };

    this.stop = function(){
        clearInterval(timer);
        timer = null;
    };
}
`;

files["assets/css/global/colors.css"] = `/* Colour tokens: dark by default, light by system preference. */
:root{
    --bg:#10131a; --panel:#171c26; --line:#273041;
    --fg:#e6ebf2; --muted:#9aa6b8;
    --accent:#ffb454; --accent-ink:#1e1408; --link:#5ccfe6;
    --sans:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
    --mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
    color-scheme:dark;
}
@media (prefers-color-scheme: light){
    :root{
        --bg:#ffffff; --panel:#f3f5f8; --line:#d8dee6;
        --fg:#1a2230; --muted:#4a5668;
        --accent:#b45f00; --accent-ink:#ffffff; --link:#0a6a8f;
        color-scheme:light;
    }
}
`;

files["assets/css/global/page.css"] = `/* The page itself. */
*{box-sizing:border-box}
body{margin:0; background:var(--bg); color:var(--fg); font:16px/1.6 var(--sans)}
a{color:var(--link)}
code{font-family:var(--mono); font-size:.9em; background:var(--panel); border:1px solid var(--line); border-radius:4px; padding:.05em .35em}
:focus-visible{outline:2px solid var(--link); outline-offset:2px}
`;

files["assets/css/global/header.css"] = `/* The header block section: the navigation. */
#header{border-bottom:1px solid var(--line)}
.nav{display:flex; align-items:center; gap:20px; max-width:960px; margin:0 auto; padding:14px 24px}
.nav a{color:var(--muted); text-decoration:none}
.nav a:hover{color:var(--fg)}
.nav .brand{margin-right:auto; color:var(--fg); font-weight:700}
`;

files["assets/css/global/layout.css"] = `/* The shell's regions. */
body{display:flex; flex-direction:column; min-height:100vh}
#content{flex:1; width:100%; max-width:960px; margin:0 auto; padding:48px 24px}
#footer{border-top:1px solid var(--line); color:var(--muted); font-size:.9rem}
#footer p{max-width:960px; margin:0 auto; padding:18px 24px}
`;

files["assets/css/global/content.css"] = `/* Route contents shared by every page. */
.prose{max-width:720px}
.prose h1{font-size:2rem; line-height:1.2; margin:0 0 16px}
.prose li{margin:6px 0}
.button{display:inline-block; padding:10px 18px; border-radius:999px; background:var(--accent); color:var(--accent-ink); font-weight:600; text-decoration:none}
`;

files["assets/css/global/large.css"] = `/* Wide screens (linked with media="(min-width:1000px)"). */
#content{padding-top:72px}
`;

files["assets/css/global/medium.css"] = `/* Tablets (linked with media="(min-width:600px) and (max-width:999px)"). */
#content{padding:40px 24px}
`;

files["assets/css/global/small.css"] = `/* Phones (linked with media="(max-width:599px)"). */
.nav{gap:14px; padding:12px 16px}
#content{padding:28px 16px}
`;

files["assets/css/pages/home/content.css"] = `/* The home page only: linked from its page section (display/pages/home/sections/home-links.html). */
.hero{max-width:720px}
.hero h1{font-size:clamp(2.2rem,6vw,3.4rem); line-height:1.1; margin:0 0 16px}
.eyebrow{font-family:var(--mono); font-size:.8rem; letter-spacing:.18em; text-transform:uppercase; color:var(--muted); margin:0 0 12px}
.lead{font-size:1.15rem; color:var(--muted)}
`;

files["assets/imgs/favicon.svg"] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#10131a"/><path d="M16 18 L32 48 L48 18" fill="none" stroke="#ffb454" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
`;

files["server.js"] = `// Dev server for this vUX app: zero dependencies, Node 18+. \`node server.js\`, then open
// http://localhost:${opts.port}/ (PORT overrides; it listens on 0.0.0.0, so a Windows browser reaches it from WSL).
// It applies the rules a production server needs too:
//   - only display/, assets/, site/, lib/ and frameworks/ are served, never a dot-file;
//   - any other path gets the shell, display/index.html (the SPA fallback);
//   - a missing file in one of those folders is a 404, never the shell;
//   - site/*.json is sent no-store;
//   - lib/vUX is followed when it is a symlink.
// \`node server.js --full\` serves the full pages in sitemap/ instead of the shell, as a production
// server does: run create-sitemap first. A path without a rule there gets 404.html with status 404.
// For development it also answers /site/version.json with the newest change under display/, so an
// edited fragment is fetched again on the next reload instead of coming from the engine's cache.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || ${opts.port};
const FULL = process.argv.includes("--full") ? path.join(ROOT, "sitemap") : null;
if (FULL && !fs.existsSync(path.join(FULL, "index.html"))){
    console.error("No full pages in sitemap/: run  node lib/vUX/tools/create-sitemap.mjs  first");
    process.exit(1);
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
    ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
    ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf" };

//An entry that cannot be read (a broken symlink such as an editor's lock file, a file deleted
//meanwhile) is skipped: it must not stop the server.
function newest(dir){
    let time = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })){
        const full = path.join(dir, entry.name);
        try { time = Math.max(time, entry.isDirectory() ? newest(full) : fs.statSync(full).mtimeMs); }
        catch (e) { /* unreadable: skipped */ }
    }
    return Math.floor(time);
}

//Only the app's own public folders are served; dot-files and folders (.git, .env) never are.
const PUBLIC = ["/display/", "/assets/", "/site/", "/lib/", "/frameworks/"];

function send(res, status, type, body, extra = {}){
    res.writeHead(status, Object.assign({ "Content-Type": type }, extra));
    res.end(body);
}

//What a production server sends for a route, by the rules create-sitemap wrote: its full page, the
//shell for a route with parameters, or 404.html with a real 404
const RULES = !FULL ? [] : fs.readFileSync(path.join(FULL, "_root", "_redirects"), "utf8").split("\\n").filter((l) => l.startsWith("/")).map((l) => {
    const [from, to, status] = l.split(" ");
    const escaped = from.replace(/[.+^\${}()|[\\]\\\\]/g, "\\\\$&").replace(/:\\w+/g, "[^/]+");
    return { match: new RegExp("^" + escaped + "$"), to: status === "301" ? to : null, file: to.endsWith("/") ? to + "index.html" : to + ".html" };
});
function fullPage(res, pathname){
    if (pathname === "/sitemap/sitemap.xml") return send(res, 200, "application/xml", fs.readFileSync(path.join(FULL, "sitemap.xml")));
    if (pathname === "/robots.txt") return send(res, 200, "text/plain", fs.readFileSync(path.join(FULL, "_root", "robots.txt")));
    const rule = RULES.find((r) => r.match.test(pathname));
    if (rule && rule.to) return send(res, 301, "text/plain", "", { Location: rule.to });
    if (rule) return send(res, 200, TYPES[".html"], fs.readFileSync(path.join(ROOT, rule.file)));
    const notFound = path.join(FULL, "_root", "404.html");
    send(res, 404, TYPES[".html"], fs.existsSync(notFound) ? fs.readFileSync(notFound) : "Not found");
}

http.createServer((req, res) => {
    try { handle(req, res); }
    catch (e) { console.error(e); if (!res.headersSent) send(res, 500, "text/plain", "Server error"); else res.end(); }
}).listen(PORT, "0.0.0.0", () => console.log(${JSON.stringify(NAME + " on http://localhost:")} + PORT));

function handle(req, res){
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
    catch (e) { return send(res, 400, "text/plain", "Bad request"); }
    if (pathname === "/site/version.json"){
        return send(res, 200, TYPES[".json"], JSON.stringify({ build: "dev-" + newest(path.join(ROOT, "display")) }), { "Cache-Control": "no-store" });
    }
    const file = path.join(ROOT, path.normalize(pathname));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, "text/plain", "Forbidden");
    const isPublic = PUBLIC.some((p) => pathname.startsWith(p)) && !pathname.split("/").some((seg) => seg.startsWith("."));
    let found = false;
    if (isPublic){ try { found = fs.statSync(file).isFile(); } catch (e) { /* missing */ } }
    if (found){
        const headers = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" };
        if (pathname.startsWith("/site/")) headers["Cache-Control"] = "no-store";
        res.writeHead(200, headers);
        return fs.createReadStream(file).pipe(res);
    }
    //A missing file in a public folder is a 404 (a mistyped stylesheet or module shows as one);
    //any other path is a route: the shell.
    if (isPublic) return send(res, 404, "text/plain", "Not found");
    if (FULL) return fullPage(res, pathname);
    res.writeHead(200, { "Content-Type": TYPES[".html"] });
    fs.createReadStream(path.join(ROOT, "display", "index.html")).pipe(res);
}
`;

files["package.json"] = JSON.stringify({ name: path.basename(opts.dir).toLowerCase().replace(/[^a-z0-9._-]+/g, "-") || "vux-app", version: "0.1.0", private: true, type: "module", scripts: { start: "node server.js", sitemap: "node lib/vUX/tools/create-sitemap.mjs", full: "npm run sitemap && node server.js --full" } }, null, 2) + "\n";

files["README.md"] = `# ${NAME}

A vUX single-page app in the standard app layout (see the vUX guide "App structure",
\`doc/app-structure.md\`). Generated by \`create-spa\`.

## Run it

\`\`\`bash
node server.js        # http://localhost:${opts.port}/
\`\`\`

## Layout

| Path | What it is |
|---|---|
| \`display/index.html\` | The one HTML page: the shell with its mount points |
| \`display/sections/\` | Block sections, mounted for every route: \`head\` (global stylesheets), \`header\` (navigation), \`footer\` |
| \`display/pages/<page>/contents/\` | Each route's content (its \`target\`) |
| \`display/pages/<page>/sections/\` | A route's own page sections (its stylesheet links) |
| \`assets/css/global/\` | Stylesheets for every route; \`large\`/\`medium\`/\`small\` behind media attributes |
| \`assets/css/pages/<page>/\` | A route's own stylesheets |
| \`assets/js/src/main.js\` | The entry module: loads the routes, attaches callbacks, starts the engine |
| \`assets/js/pages/<page>/\` | Page controllers |
| \`assets/imgs/\` | Images |
| \`site/routes.json\` | The routes: the engine's routeConfigs, as data |
| \`site/version.json\` | The release id; write a new \`build\` on every deploy |
| \`sitemap/\` | Written by \`npm run sitemap\`: a full page per route, \`sitemap.xml\`, and in \`_root/\` what goes to the root of the site. Never edit it |
| \`lib/vUX\` | The vUX library; \`lib/<name>/\` is for any JavaScript library the app imports |
| \`frameworks/<name>/\` | (add when needed) CSS and font kits the app only links, such as an icon font: mount it here and link it from \`display/sections/head.html\` |
| \`server.js\` | Dev server with the SPA fallback and the \`site/\` rules |

## Add a page

1. \`display/pages/<page>/contents/<page>.html\` (plain HTML, no \`<html>\` or \`<head>\`).
2. A route in \`site/routes.json\`; give it \`"flush": ["#pageLinks"]\` unless it has its own page section.
3. A link with the \`spa-link\` class and an \`id\` (in \`display/sections/header.html\` or a page).
4. If it needs code, a controller in \`assets/js/pages/<page>/\`, attached by route name in \`main.js\`.
5. If search engines should find it, a \`sitemap\` block with its description in the route.

## Deploying

Set \`sitemap.origin\` in \`site/routes.json\` to the app's address, then run \`npm run sitemap\` and deploy the
\`sitemap/\` folder with the rest, with the files of \`sitemap/_root/\` at the root of the site: each route then arrives as a
full page that search engines and link previews can read. \`node server.js --full\` shows the app served that way.

Serve \`display/\`, \`assets/\`, \`site/\`, \`lib/\` and \`frameworks/\` with the same rules as \`server.js\`: unknown paths
get \`404.html\` with status 404 (without the full pages: \`display/index.html\`), a missing file in those folders is a 404, \`site/*.json\` is \`no-store\`,
and nothing else (\`server.js\`, dot-files) is served. Write a new \`build\`
into \`site/version.json\` on every deploy that changes \`display/\`, so open tabs drop their cache.
`;

files[".gitignore"] = `node_modules/
sitemap/
`;

/* ---------------------------------------------------------------------- write */

//The library first, so a failure (no symlink rights on Windows) leaves nothing half written:
//a relative symlink (one source of truth), or a copy of what the browser loads.
fs.mkdirSync(path.join(opts.dir, "lib"), { recursive: true });
const libDir = fs.realpathSync(path.join(opts.dir, "lib"));
const libLink = path.join(libDir, "vUX");
fs.rmSync(libLink, { recursive: true, force: true });
let linkTarget = null;
if (opts.copy){
    fs.mkdirSync(libLink);
    for (const f of fs.readdirSync(opts.lib)){
        if (/^vUX-.*\.js$/.test(f) || f === "LICENSE") fs.cpSync(path.join(opts.lib, f), path.join(libLink, f), { dereference: true });
    }
    fs.cpSync(path.join(opts.lib, "tools/create-sitemap.mjs"), path.join(libLink, "tools/create-sitemap.mjs"));
    for (const d of ["src", "assets"]) fs.cpSync(path.join(opts.lib, d), path.join(libLink, d), { recursive: true, dereference: true });
}else{
    //Both ends resolved first: a folder reached through a symlinked parent would get a link that
    //does not resolve from where it really sits.
    linkTarget = path.relative(libDir, fs.realpathSync(opts.lib)) || ".";
    try { fs.symlinkSync(linkTarget, libLink, "dir"); }
    catch (e){
        const hint = process.platform === "win32" ? " (Windows needs Developer Mode or an elevated shell for symlinks)" : "";
        usage("could not link lib/vUX: " + e.code + hint + "; rerun with --copy to copy the library instead");
    }
}
if (!fs.existsSync(path.join(libLink, "vUX-spaEngine.js"))) usage("lib/vUX does not resolve to the library (" + libLink + ")");

for (const [rel, content] of Object.entries(files)){
    const out = path.join(opts.dir, rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, content);
}

const rel = path.relative(process.cwd(), opts.dir) || ".";
console.log("Created " + NAME + " in " + rel + " (lib/vUX " + (opts.copy ? "copied" : "linked to " + linkTarget) + ").");
console.log("Run it:  cd " + rel + " && node server.js   then open http://localhost:" + opts.port + "/");
