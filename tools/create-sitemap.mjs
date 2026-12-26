#!/usr/bin/env node
// create-sitemap: writes the full pages of a vUX single-page app in the standard app layout
// (doc/app-structure.md), from the "sitemap" settings in its site/routes.json, into <app>/sitemap/.
//
// Search engines and link previews request each address on its own and may not run the app, and the
// first request of a visitor reaches the server before SPAEngine runs. So every route gets a page:
//   - a route with "sitemap" settings: the shell with its block sections, content and page sections
//     already mounted, its own title, description and link preview, and a place in sitemap.xml;
//   - a route without them (or a protected one): the plain shell, marked noindex, not in sitemap.xml.
// SPAEngine takes a full page over without hiding it (it carries <meta name="vux-full-page">).
//
// The folder is served as /sitemap/, and the server answers each route with its page there while the
// address stays the route's own. What has to sit at the root of the site is in sitemap/_root/:
// robots.txt, 404.html, and those rules as a _redirects file (Cloudflare; others need the same rules).
//
// Zero dependencies, Node 18+.
//
//   node tools/create-sitemap.mjs [<app folder>] [--origin https://example.com] [--out sitemap]
//
//   <app folder>   the app (default: the current folder)
//   --origin       the site's address, in place of sitemap.origin in site/routes.json
//   --out          the folder to write, inside the app (default: sitemap)
import fs from "node:fs";
import path from "node:path";

const MARK = "<!-- Written by vUX create-sitemap: do not edit, run the tool again -->";

function fail(message){
    console.error("create-sitemap: " + message);
    process.exit(1);
}

/* ------------------------------------------------------------------ arguments */

const opts = { app: null, origin: null, out: "sitemap" };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++){
    const a = args[i];
    const value = () => {
        const v = args[++i];
        if (v === undefined || v.startsWith("--")) fail(a + " needs a value");
        return v;
    };
    if (a === "--help" || a === "-h"){
        console.log("usage: node tools/create-sitemap.mjs [<app folder>] [--origin https://example.com] [--out sitemap]");
        process.exit(0);
    }
    else if (a === "--origin") opts.origin = value();
    else if (a === "--out") opts.out = value();
    else if (a.startsWith("--")) fail("unknown option " + a);
    else if (opts.app == null) opts.app = a;
    else fail("more than one app folder given (\"" + opts.app + "\" and \"" + a + "\")");
}

const APP = path.resolve(opts.app || ".");
const OUT = path.resolve(APP, opts.out);
if (!OUT.startsWith(APP + path.sep)) fail("--out must be a folder inside the app");
if (!fs.existsSync(APP)) fail("there is no folder " + APP);
{
    //The same through symlinks: the nearest part of --out that exists must really be in the app
    let near = path.dirname(OUT);
    while (!fs.existsSync(near)) near = path.dirname(near);
    const real = fs.realpathSync(near), app = fs.realpathSync(APP);
    if (real !== app && !real.startsWith(app + path.sep)) fail("--out leads outside the app through a link");
    const own = fs.lstatSync(OUT, { throwIfNoEntry: false });
    if (own && !own.isDirectory()) fail(opts.out + " is not a folder");
}
//Where the folder is on the site: "sitemap" -> "/sitemap"
const FOLDER = "/" + path.relative(APP, OUT).split(path.sep).join("/");
if (!/^[\w./-]+$/.test(FOLDER)) fail("--out may hold only letters, digits, \"-\", \"_\" and \".\"");
if (["display", "assets", "site", "lib", "frameworks"].includes(path.relative(APP, OUT).split(path.sep)[0])) fail("--out cannot be one of the app's own folders");

/* --------------------------------------------------------------------- config */

function read(url, usedBy){
    const file = path.join(APP, String(url).split(/[?#]/)[0]);
    if (!file.startsWith(APP + path.sep)) fail(usedBy + " points outside the app: " + url);
    try { return fs.readFileSync(file, "utf8"); }
    catch (e) { fail(usedBy + " cannot be read: " + url + " (" + e.code + ")"); }
}

let config;
try { config = JSON.parse(read("site/routes.json", "site/routes.json")); }
catch (e) { fail("site/routes.json is not valid JSON: " + e.message); }

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
//A misspelt key would silently drop a page's description: refuse it instead
function check(settings, allowed, where){
    if (!isObject(settings)) fail(where + " must be an object" + (where === "sitemap" ? "" : " (or false)"));
    for (const [key, value] of Object.entries(settings)){
        if (!allowed.includes(key)) fail(where + "." + key + " is not a known setting (known: " + allowed.join(", ") + ")");
        if (key !== "notFound" && key !== "priority" && typeof value !== "string") fail(where + "." + key + " must be text");
    }
}

const PAGE_KEYS = ["title", "description", "image", "lastmod", "changefreq", "priority"];
const FREQUENCIES = ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"];
const site = config.sitemap || {};
const routes = config.routes || {};
check(site, ["origin", "name", "image", "contentNode", "notFound"], "sitemap");
if (site.notFound !== undefined){
    check(site.notFound, ["target", "title", "description"], "sitemap.notFound");
    if (!site.notFound.target) fail("sitemap.notFound.target is missing: the not-found page's contents");
}
const contentNode = site.contentNode || "#content";

const given = opts.origin || site.origin;
if (!given) fail("the site's address is missing: set sitemap.origin in site/routes.json, or pass --origin https://example.com");
let origin;
try { origin = new URL(given); } catch (e) { fail("the origin is not a web address: " + given); }
if (!/^https?:$/.test(origin.protocol) || origin.pathname !== "/" || origin.search || origin.hash) fail("the origin must be only a scheme and a host, such as https://example.com: " + given);
origin = origin.origin;

/* ----------------------------------------------------------------------- html */

const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
const REST = "(?:[^>\"']|\"[^\"]*\"|'[^']*')*";   // the inside of a tag: a ">" in a quoted value does not end it

//The same text with comments and the insides of scripts, styles and the like blanked out at the same
//length: tags are searched here, and the positions found are used on the real text
function masked(html){
    const skip = new RegExp("<!--[\\s\\S]*?-->|(<(script|style|noscript|textarea|template|title)(?![\\w-])" + REST + ">)([\\s\\S]*?)(</\\2\\s*>)", "gi");
    const blank = (s) => " ".repeat(s.length);
    return html.replace(skip, (all, open, name, inner, close) => open ? open + blank(inner) + close : blank(all));
}

//Every tag, in order: { close, name, attrs, start, end }
function tags(html){
    return [...masked(html).matchAll(new RegExp("<(/?)([a-z][\\w:-]*)(" + REST + ")>", "gi"))].map((m) => {
        const attrs = {};
        for (const a of m[3].matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attrs[a[1].toLowerCase()] ??= a[2] ?? a[3] ?? a[4] ?? "";
        return { close: m[1] === "/", name: m[2].toLowerCase(), attrs, start: m.index, end: m.index + m[0].length };
    });
}

//Where the inside of a mount point starts and ends. Mount points are a tag name ("head") or "#id",
//as in the standard layout.
function inside(html, mountPoint, usedBy){
    if (typeof mountPoint !== "string" || !/^(#[\w-]+|[a-z][\w-]*)$/i.test(mountPoint)) fail(usedBy + " is mounted into \"" + mountPoint + "\": only a tag name or an #id can be filled in");
    const all = tags(html);
    const at = all.findIndex((t) => !t.close && (mountPoint[0] === "#" ? t.attrs.id === mountPoint.slice(1) : t.name === mountPoint.toLowerCase()));
    if (at === -1) fail(usedBy + " is mounted into \"" + mountPoint + "\", which is not in display/index.html");
    const open = all[at];
    if (VOID.test(open.name)) fail(usedBy + " is mounted into \"" + mountPoint + "\", which cannot hold content");
    let depth = 1;
    for (const t of all.slice(at + 1)){
        if (t.name !== open.name) continue;
        depth += t.close ? -1 : 1;
        if (depth === 0) return { name: open.name, start: open.end, end: t.start };
    }
    fail("\"" + mountPoint + "\" is never closed in the page");
}

const scripts = new Set();
function mount(html, mountPoint, replace, content, usedBy){
    inside(shell, mountPoint, usedBy);   // the engine looks a mount point up before it mounts anything
    const { name, start, end } = inside(html, mountPoint, usedBy);
    //A fragment that closes its own mount point would put everything after it in the wrong place
    let depth = 0;
    for (const t of tags(content)){
        if (t.name === "script" && !t.close) scripts.add(usedBy);
        if (t.name !== name) continue;
        depth += t.close ? -1 : 1;
        if (depth < 0) break;
    }
    if (depth !== 0) fail(usedBy + " has a <" + name + "> tag that is not paired, and it is mounted into a <" + name + ">");
    return html.slice(0, replace ? start : end) + content + html.slice(end);
}

//Puts a tag in the head: in the place of the first one it stands for, without the others, or at the end
function setInHead(html, same, tag){
    const head = inside(html, "head", "the head");
    const old = tags(html).filter((t) => !t.close && t.start >= head.start && t.end <= head.end && same(t));
    for (const t of old.slice(1).reverse()) html = html.slice(0, t.start) + html.slice(t.end);
    if (old.length) return html.slice(0, old[0].start) + tag + html.slice(old[0].end);
    return html.slice(0, head.end) + "    " + tag + "\n" + html.slice(head.end);
}
function setMeta(html, key, name, content){
    const same = (t) => t.name === "meta" && [t.attrs.name, t.attrs.property].some((v) => v !== undefined && v.toLowerCase() === name);
    return setInHead(html, same, "<meta " + key + "=\"" + name + "\" content=\"" + attr(content) + "\">");
}
function setTitle(html, title){
    //Only titles in the head count: an inline SVG may have one too
    const head = inside(html, "head", "the head");
    const all = tags(html).filter((t) => t.name === "title" && t.start >= head.start && t.end <= head.end);
    if (all.some((t, i) => t.close !== (i % 2 === 1)) || all.length % 2) fail("a <title> in the head is never closed");
    for (let i = all.length - 2; i >= 0; i -= 2) html = html.slice(0, all[i].start) + html.slice(all[i + 1].end);
    return setInHead(html, () => false, "<title>" + attr(title) + "</title>");
}

const shell = read("display/index.html", "the shell");

function sections(html, list, replaceByDefault, where){
    for (const [name, s] of Object.entries(list || {})){
        const replace = s.replaceOld === undefined ? replaceByDefault : s.replaceOld;
        html = mount(html, s.mountPoint, replace, "\n" + read(s.source, where + "." + name), where + "." + name);
    }
    return html;
}

//The page as SPAEngine would have it after mounting: block sections, then content, then page sections
function fullPage({ target, pageSections, title, description, image, address, route, where }){
    let html = sections(shell, config.blockSections, true, "blockSections");
    html = mount(html, contentNode, true, "\n" + read(target, where + ".target"), where + ".target");
    html = sections(html, pageSections, true, where + ".pageSections");
    html = setTitle(html, title);
    html = setMeta(html, "name", "vux-full-page", route);
    if (description) html = setMeta(html, "name", "description", description);
    if (!address) return setMeta(html, "name", "robots", "noindex");
    html = setMeta(html, "property", "og:type", "website");
    if (site.name) html = setMeta(html, "property", "og:site_name", site.name);
    html = setMeta(html, "property", "og:title", title);
    if (description) html = setMeta(html, "property", "og:description", description);
    html = setMeta(html, "property", "og:url", address);
    if (image) html = setMeta(html, "property", "og:image", new URL(image, origin).href);
    html = setMeta(html, "name", "twitter:card", image ? "summary_large_image" : "summary");
    return setInHead(html, (t) => t.name === "link" && /(^|\s)canonical(\s|$)/i.test(t.attrs.rel || ""), "<link rel=\"canonical\" href=\"" + attr(address) + "\">");
}

/* ---------------------------------------------------------------------- pages */

const pages = new Map();     // file name -> html
const listed = [];           // sitemap.xml entries
const notes = [], shells = [], rules = [], dynamic = [];
const taken = new Set();     // file names, lower case: some disks do not tell "About" from "about"
const PUBLIC = ["/display", "/assets", "/site", "/lib", "/frameworks"];
const ROOT_FILES = ["/robots.txt", "/404.html", "/_redirects", "/_headers"];

for (const [name, route] of Object.entries(routes)){
    const where = "routes." + name;
    if (!isObject(route)) fail(where + " must be an object");
    const pattern = route.pattern;
    if (typeof pattern !== "string" || !pattern.startsWith("/")) fail(where + ".pattern must start with \"/\"");
    const settings = route.sitemap;
    if (settings !== undefined && settings !== false) check(settings, PAGE_KEYS, where + ".sitemap");

    const parts = pattern.split("/").slice(1);
    const isParam = (part) => /^[:;]/.test(part);
    const plain = (list) => list.every((part) => part !== "" && !/^\.+$/.test(part) && /^[\x21-\x7e]+$/.test(part) && !/[\\:*?"<>|#%]/.test(part));
    const first = "/" + parts[0].toLowerCase();
    if (first === FOLDER.toLowerCase() || (pattern + "/").toLowerCase().startsWith(FOLDER.toLowerCase() + "/")) fail(where + ".pattern is inside " + FOLDER + ", the folder of the full pages");
    if (ROOT_FILES.includes(first) || (PUBLIC.includes(first) && parts.filter(Boolean).length > 1)) fail(where + ".pattern " + pattern + " is the address of the app's own files");
    if (parts.some(isParam)){
        if (settings) fail(where + " has \"sitemap\" settings, but its pattern has parameters (" + pattern + "): it stands for many addresses, so no single page can be written");
        const ends = parts.at(-1) === "" ? parts.slice(0, -1) : parts;
        if (!plain(ends.filter((part) => !isParam(part)))) fail(where + ".pattern is not a plain path: " + pattern);
        //";id:[0-9]+" becomes ":id", and one without a usable name of its own ":vuxp2": the server sends
        //the shell, the engine checks the value
        const used = new Set();
        dynamic.push([pattern, "/" + parts.map((part, i) => {
            if (!isParam(part)) return part;
            let own = part[0] === ";" ? part.slice(1).split(":")[0] : "";
            if (!/^[a-z]\w*$/i.test(own) || used.has(own)) own = "vuxp" + (i + 1);
            used.add(own);
            return ":" + own;
        }).join("/")]);
        continue;
    }
    if (parts.length > 1 && parts.at(-1) === "") parts.pop();   // "/about/" is a route of its own to the engine; its page is about.html
    if (pattern !== "/" && !plain(parts)) fail(where + ".pattern is not a plain path: " + pattern);
    const file = pattern === "/" ? "index.html" : parts.join("/") + ".html";
    if (taken.has(file.toLowerCase())) fail(where + " would write " + file + ", which another route already uses");
    if (parts[0] === "_root") fail(where + ".pattern starts with /_root, which the tool uses itself");
    taken.add(file.toLowerCase());
    rules.push([pattern, FOLDER + (pattern === "/" ? "/" : "/" + parts.join("/"))]);

    if (!settings || route.protected){
        if (settings) notes.push(name + " is protected: its content is left out and it is not listed");
        let html = setMeta(shell, "name", "robots", "noindex");
        if (route.pageTitle) html = setTitle(html, route.pageTitle);
        pages.set(file, html);
        shells.push(pattern);
        continue;
    }

    const title = settings.title || route.pageTitle;
    if (!title) fail(where + " needs a pageTitle or a sitemap.title");
    if (!settings.description) notes.push(name + " has no sitemap.description");
    if (settings.lastmod && (!/^\d{4}-\d\d-\d\d(T.+)?$/.test(settings.lastmod) || isNaN(Date.parse(settings.lastmod)))) fail(where + ".sitemap.lastmod must be a date such as 2026-01-31");
    if (settings.changefreq && !FREQUENCIES.includes(settings.changefreq)) fail(where + ".sitemap.changefreq must be one of: " + FREQUENCIES.join(", "));
    if (settings.priority !== undefined && !(typeof settings.priority === "number" && settings.priority >= 0 && settings.priority <= 1)) fail(where + ".sitemap.priority must be a number from 0 to 1");

    const address = new URL(pattern, origin).href;
    pages.set(file, fullPage({ target: route.target, pageSections: route.pageSections, title, description: settings.description, image: settings.image || site.image, address, route: pattern, where }));
    listed.push("  <url>\n    <loc>" + attr(address) + "</loc>\n" + ["lastmod", "changefreq", "priority"].filter((k) => settings[k] !== undefined).map((k) => "    <" + k + ">" + settings[k] + "</" + k + ">\n").join("") + "  </url>\n");
}
if (!listed.length) fail("no route has \"sitemap\" settings in site/routes.json, so there is nothing to list");

for (const file of taken){
    for (let dir = path.posix.dirname(file); dir !== "."; dir = path.posix.dirname(dir)) if (taken.has(dir)) fail("one route's page is " + dir + " and another's needs a folder of that name");
}

if (site.notFound) pages.set("_root/404.html", fullPage({ target: site.notFound.target, title: site.notFound.title || "Page not found", description: site.notFound.description, route: "404", where: "sitemap.notFound" }));
pages.set("sitemap.xml", "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" + MARK + "\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" + listed.join("") + "</urlset>\n");
pages.set("_root/robots.txt", "User-agent: *\nAllow: /\nSitemap: " + origin + FOLDER + "/sitemap.xml\n");
//Status 200: the page is sent, the address stays. A route with parameters gets the shell. Status 301
//sends the two other addresses a page could be opened at (the route with or without its last slash,
//and the page's own place in the folder) to the route
const patterns = new Set(rules.map(([from]) => from));
const others = rules.flatMap(([from, to]) => {
    const twin = from === "/" ? null : from.endsWith("/") ? from.slice(0, -1) : from + "/";
    return [twin, to].filter((address) => address && !patterns.has(address)).map((address) => address + " " + from + " 301\n");
});
pages.set("_root/_redirects", "# Written by vUX create-sitemap: each route's full page, at the route's own address\n" + rules.map(([from, to]) => from + " " + to + " 200\n").join("") + others.join("") + dynamic.map(([, from]) => from + " /display/ 200\n").join(""));

/* ---------------------------------------------------------------------- write */

//Everything was read and checked above, and the pages are written beside the folder first, so a
//mistake or a full disk leaves the last good pages in place. The whole folder is replaced (a removed
//route must not leave its page behind), but only if this tool wrote it.
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length){
    let own = false;
    try { own = fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8").includes(MARK); } catch (e) { /* not ours */ }
    if (!own) fail(path.relative(process.cwd(), OUT) + " holds files this tool did not write: move them, or pick another folder with --out");
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const NEXT = fs.mkdtempSync(path.join(path.dirname(OUT), "." + path.basename(OUT) + "-"));
try {
    for (const [file, content] of pages){
        const out = path.join(NEXT, file);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, content);
    }
    fs.chmodSync(NEXT, 0o755);   // mkdtemp makes it private
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.renameSync(NEXT, OUT);
} catch (e) {
    fs.rmSync(NEXT, { recursive: true, force: true });
    fail("the pages could not be written: " + e.message);
}

console.log("Wrote " + listed.length + " full page" + (listed.length === 1 ? "" : "s") + (site.notFound ? ", 404.html" : "") + ", sitemap.xml, robots.txt and _redirects to " + (path.relative(process.cwd(), OUT) || ".") + " for " + origin);
if (shells.length) console.log("  not listed (shell only, noindex): " + shells.join(", "));
if (dynamic.length) console.log("  no page (the pattern has parameters; the rules send the shell): " + dynamic.map((d) => d[0]).join(", "));
if (!site.notFound) notes.push("no sitemap.notFound: there is no 404.html");
if (rules.length + others.length > 2000 || dynamic.length > 100) notes.push("_redirects has " + (rules.length + others.length) + " fixed rules and " + dynamic.length + " with parameters; Cloudflare reads at most 2000 and 100");
if (scripts.size) notes.push("a <script> in " + [...scripts].join(", ") + " runs on the full page, but never when the engine mounts it: move it to a controller");
for (const note of notes) console.log("  note: " + note);
