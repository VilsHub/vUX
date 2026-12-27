# App structure: the standard layout

Every vUX single-page app is laid out the same way, so any vUX app reads like any other: one HTML shell, the HTML fragments [SPAEngine](spa-engine.md) mounts into it, the assets they use, the app's JSON in `site/`, and the external code in `lib/` and `frameworks/`. `tools/create-spa.mjs` generates a working app in this layout (see [Generating an app](#generating-an-app)).

[← Back to documentation index](README.md)

## The layout

```text
my-app/
  display/
    index.html                       the one HTML page: the shell with its mount points
    sections/                        block sections, mounted for every route
      head.html                        the global stylesheet links
      header.html                      the navigation
      footer.html
    pages/
      home/
        contents/home.html           the route's content (its target)
        sections/home-links.html     the route's page sections (its own stylesheet links)
      about/
        contents/about.html
      not-found/
        contents/not-found.html      shown for a path that matches no route
  assets/
    css/global/                      stylesheets for every route
                                       colors, page, header, layout, content
                                       large, medium, small: behind media attributes
    css/pages/home/                  a route's own stylesheets, linked from its page section
    js/src/main.js                   the entry module: loads the routes, attaches callbacks, starts the engine
    js/pages/home/home.js            a route's controller: the functions its callbacks call
    imgs/
  site/
    routes.json                      the routes: the engine's routeConfigs, as data
    version.json                     the release id: { "build": "..." }
  sitemap/                           written by create-sitemap: a full page per route, sitemap.xml
    _root/                             for the root of the site: robots.txt, 404.html, _redirects
  lib/vUX/                           JavaScript libraries the app imports
  frameworks/<name>/                 CSS and font kits the app only links (an icon font, a form stylesheet kit)
```

| Part | Holds | Read by |
|---|---|---|
| `display/index.html` | The shell: empty mount points and one `<script type="module">` with `data-id="vUX"` and `data-library-root` | The browser, for every URL (the server's SPA fallback), or as part of a [full page](#full-pages-and-the-sitemap) |
| `display/sections/` | Block sections: HTML mounted once per page load, whatever the route | The engine, from `blockSections` |
| `display/pages/<page>/contents/` | The route's content, swapped into the content node on navigation | The engine, from the route's `target` |
| `display/pages/<page>/sections/` | Page sections: HTML mounted with that route only, usually its `<link>` tags | The engine, from the route's `pageSections` |
| `assets/css/global/` | Stylesheets for every route; responsive ones as separate files behind a `media` attribute on the link | The head section's `<link>` tags |
| `assets/css/pages/<page>/` | One route's own stylesheets | The route's page section |
| `assets/js/src/main.js` | The entry module | The shell's script tag |
| `assets/js/pages/<page>/` | Page controllers | `main.js`, which attaches their functions to the routes by name |
| `site/routes.json` | `blockSections` and `routes`, as plain JSON | `main.js`, before the engine starts |
| `site/version.json` | The release id | `main.js`, given to the engine as `config.cacheVersion` |
| `sitemap/` | The [full pages](#full-pages-and-the-sitemap) and `sitemap.xml`; generated, never edited | Search engines, link previews, and the first request of each visit |
| `lib/<name>/` | JavaScript libraries the app imports, `lib/vUX/` first | The shell's `data-library-root` and the modules' `import`s |
| `frameworks/<name>/` | CSS and font kits the app only links | `<link>` tags in the head section |

## Libraries and frameworks

External code is mounted in two folders, by how the app uses it, each at its own name:

- **`lib/<name>/`** holds JavaScript libraries the app imports: `lib/vUX/`, booted with `data-library-root="/lib/vUX/"`.
- **`frameworks/<name>/`** holds CSS and font kits the app only links: an icon font (`frameworks/vicon/style.css`), a form stylesheet kit.

A kit that ships both goes by its main use: if pages import its JavaScript, it belongs in `lib/`; if they only link its stylesheets or fonts, in `frameworks/`. Each mount is a relative symlink to the library's checkout (one source of truth) or a copy of the files the browser loads. A build that stages the app for deploy keeps both folders, so the paths in the code (`/lib/vUX/`, `/frameworks/vicon/`) are the paths on the server.

## The shell

`display/index.html` is the only HTML page you write. It holds the mount points and nothing the engine fills, plus the critical style it needs before any stylesheet arrives (the engine hides the page while it mounts, but the shell can paint before `main.js` runs):

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>My App</title>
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
```

## The routes: `site/routes.json`

The routes are the engine's `routeConfigs` object written as JSON: `blockSections` for the sections every route shares, and `routes`, one entry per route, with every [route property](spa-engine.md#route-properties) except the callbacks. A route without a page section of its own lists that mount point in `flush`, so the previous route's links go:

```json
{
    "sitemap": {
        "origin": "https://example.com",
        "name": "My App",
        "notFound": {
            "target": "/display/pages/not-found/contents/not-found.html",
            "title": "My App | Not found"
        }
    },
    "blockSections": {
        "head": {
            "mountPoint": "head",
            "replaceOld": false,
            "source": "/display/sections/head.html"
        },
        "header": {
            "mountPoint": "#header",
            "replaceOld": true,
            "source": "/display/sections/header.html"
        },
        "footer": {
            "mountPoint": "#footer",
            "replaceOld": true,
            "source": "/display/sections/footer.html"
        }
    },
    "routes": {
        "default": {
            "pattern": "/",
            "target": "/display/pages/home/contents/home.html",
            "path": "/",
            "pageTitle": "My App | Home",
            "protected": false,
            "authURL": "",
            "skipInCacheBuilder": false,
            "group": "",
            "pageSections": {
                "links": {
                    "mountPoint": "#pageLinks",
                    "replaceOld": true,
                    "source": "/display/pages/home/sections/home-links.html"
                }
            },
            "flush": [],
            "sitemap": {
                "description": "The home page of My App."
            }
        },
        "about": {
            "pattern": "/about",
            "target": "/display/pages/about/contents/about.html",
            "path": "/about",
            "pageTitle": "My App | About",
            "protected": false,
            "authURL": "",
            "skipInCacheBuilder": false,
            "group": "",
            "pageSections": {},
            "flush": [
                "#pageLinks"
            ],
            "sitemap": {
                "description": "How My App is laid out."
            }
        }
    }
}
```

The `sitemap` blocks are not for the engine, which ignores them: `create-sitemap` reads them. Every setting, with an example of each kind of route, is under [Full pages and the sitemap](#full-pages-and-the-sitemap).

`site/` holds the app's JSON files: `routes.json` and `version.json`. Keep other JSON the app fetches there too.

## The entry module: `assets/js/src/main.js`

JSON cannot hold functions, so `main.js` fetches the routes, attaches each route's callbacks by route name and starts the engine. This is the module the generator writes:

```js
// The entry module: loads site/routes.json and site/version.json, attaches each route's callbacks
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
            pageTitle: "My App | Not found", protected: false, authURL: "", skipInCacheBuilder: true, group: "",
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
```

What each part is for:

- **The guard on `getJson()`.** A server with an SPA fallback can answer a missing file with the shell (HTML, status 200). `res.json()` then throws, and the app says so instead of booting on garbage.
- **Callbacks by route name.** `routes.json` carries the data; `routeCallbacks` adds the functions. A route that a link with a `data-click-callback` attribute points at needs a `clickLoadCallbacks` object there, even an empty one: the engine looks the key up in it.
- **Three ways into a controller.** The engine calls `config.bootCallback` after the first mount, a click callback after a link (the link's own key, or `config.clickLoadCallback` as the fallback) and a history callback on Back or Forward (the link's `data-history-callback` key, or `historyCallbacks.default` for an entry with no link). A controller that must run on every visit needs all three; `start()` serves the first two, `historyCallbacks.default` the third. A route's `bootCallback` is this `main.js`'s own convention, not an engine route property: `start()` reads it. Without `start()`, nothing calls it.
- **The not-found route.** The engine writes a bare `404` into the page for a path that matches no route. `main.js` gives the path the app is opened at a route to `display/pages/not-found/` when it matches none. An SPA link whose `href` matches no route still gets the engine's `404`, so link only to routes (paths match exactly: `/about/` is not `/about`).
- **The release id.** `site/version.json` becomes `config.cacheVersion`, read again when the tab comes back into view, so a deploy empties the fragment cache of open tabs (see [New releases](spa-engine.md#new-releases)).

The navigation is a block section. Its links follow the engine's rules for SPA links: the `spa-link` class, an `id` each, no child elements, and `data-history-callback="default"` on the links to the route that has that callback:

```html
<!-- SPA links: the spa-link class (config.classes.spaLink), an id each (Back and Forward find the
     link by it) and no child elements (the engine handles a click on the link itself).
     data-history-callback="default" on the links to home makes Back onto a home page reached
     through one run the home route's historyCallbacks.default (put it only on links to a route that
     has that callback). -->
<nav class="nav" aria-label="Main">
    <a href="/" id="navHome" class="brand spa-link" data-history-callback="default">My App</a>
    <a href="/" id="navHomeText" class="spa-link" data-history-callback="default">Home</a>
    <a href="/about" id="navAbout" class="spa-link">About</a>
</nav>
```

A page controller, here `assets/js/pages/home/home.js`, starts what its page needs and releases it in the route's `exitCallback`:

```js
// The home page's controller. main.js calls start() whenever the home page is mounted (boot, a link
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
```

## Full pages and the sitemap

SPAEngine handles a route once the app is running. The **first** request for `/about` (a typed address, a reload, a result in a search engine) reaches the server before the engine exists, and a search engine or a link preview asks for each address on its own and may never run the app. With only the shell, they all get the same empty page. `tools/create-sitemap.mjs` writes a **full page** for each route instead: the shell with the route's sections and content already in their mount points and its own title, description, canonical address and link preview.

Settings are in `site/routes.json`, in two places. The site's own, at the top level:

| `sitemap` | Required | Description |
|---|---|---|
| `origin` | yes | The app's address, scheme and host only: `https://example.com`. `--origin` replaces it for one run |
| `name` | no | The site's name in link previews |
| `image` | no | The link preview picture, for routes without their own: a path or a full address (1200 x 630 pixels suits most services) |
| `notFound` | no | `{ target, title, description }`: the contents of the not-found page, written as `404.html` |
| `contentNode` | no | The content mount point, when it is not `#content` |

And each route's:

| `routes.<name>.sitemap` | Description |
|---|---|
| `description` | The page's description in search results and link previews. The tool notes a route without one |
| `title` | A title for the full page, when it should differ from `pageTitle` (the engine sets `pageTitle` once it runs) |
| `image` | The page's own link preview picture |
| `lastmod` | The date of the last real change, `2026-01-31` |
| `changefreq`, `priority` | Written to `sitemap.xml` as given. Google ignores both |

A route **with** a `sitemap` block (an empty one will do) gets a full page and a place in `sitemap.xml`. A route **without** one, or with `"sitemap": false`, gets the plain shell marked `noindex` and is not listed: right for a login or an account page. So does a protected route, whatever its settings: its content is never written into a page.

### Example: the `sitemap` settings in `site/routes.json`

One route of each kind. To keep it short, `blockSections` and the route properties that have nothing to do with the sitemap (`skipInCacheBuilder`, `group`, `pageSections`, `flush`) are left out: keep yours, as in [The routes](#the-routes-siteroutesjson).

```json
{
    "sitemap": {
        "origin": "https://example.com",
        "name": "My App",
        "image": "/assets/imgs/preview.png",
        "notFound": {
            "target": "/display/pages/not-found/contents/not-found.html",
            "title": "My App | Not found",
            "description": "This page does not exist."
        }
    },
    "routes": {
        "default": {
            "pattern": "/",
            "target": "/display/pages/home/contents/home.html",
            "path": "/",
            "pageTitle": "My App | Home",
            "sitemap": {
                "description": "Plan your week in one place."
            }
        },
        "about": {
            "pattern": "/about",
            "target": "/display/pages/about/contents/about.html",
            "path": "/about",
            "pageTitle": "My App | About",
            "sitemap": {
                "title": "About My App: who makes it and why",
                "description": "The people behind My App.",
                "image": "/assets/imgs/about-preview.png",
                "lastmod": "2026-12-20"
            }
        },
        "login": {
            "pattern": "/login",
            "target": "/display/pages/login/contents/login.html",
            "path": "/login",
            "pageTitle": "My App | Log in",
            "sitemap": false
        },
        "account": {
            "pattern": "/account",
            "target": "/display/pages/account/contents/account.html",
            "path": "/account",
            "pageTitle": "My App | Account",
            "protected": true,
            "authURL": "/auth"
        },
        "user": {
            "pattern": "/user/;id:[0-9]+",
            "target": "/display/pages/user/contents/user.html",
            "path": "/user/;id",
            "pageTitle": "My App | User"
        }
    }
}
```

| Route | Its settings | What it gets |
|---|---|---|
| `default` | A description | A full page, listed in `sitemap.xml` |
| `about` | Every setting worth using | A full page with its own title and preview picture, listed with its date |
| `login` | `false` | The plain shell, marked `noindex`, not listed |
| `account` | None, and it is protected | The same: its content is never written into a page |
| `user` | None: the pattern has a parameter | No page, only a rule that sends the shell |

The `about` settings become these tags in the head of `sitemap/about.html`:

```html
<title>About My App: who makes it and why</title>
<meta name="description" content="The people behind My App.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="My App">
<meta property="og:title" content="About My App: who makes it and why">
<meta property="og:description" content="The people behind My App.">
<meta property="og:url" content="https://example.com/about">
<meta property="og:image" content="https://example.com/assets/imgs/about-preview.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://example.com/about">
```

And `sitemap/sitemap.xml` lists the two public routes:

```xml
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://example.com/</loc>
  </url>
  <url>
    <loc>https://example.com/about</loc>
    <lastmod>2026-12-20</lastmod>
  </url>
</urlset>
```

### Writing the pages

Run the tool from the app, after every change to `display/` or `site/routes.json` and before every deploy:

```bash
node lib/vUX/tools/create-sitemap.mjs        # npm run sitemap in a generated app
```

| Option | Does |
|---|---|
| `<app folder>` | The app (default: the current folder) |
| `--origin https://example.com` | The app's address, in place of `sitemap.origin` |
| `--out sitemap` | The folder to write, inside the app |

It writes:

| File | Holds |
|---|---|
| `sitemap/index.html`, `sitemap/about.html`, `sitemap/docs/start.html` | The pages of `/`, `/about` and `/docs/start` |
| `sitemap/sitemap.xml` | The list of public addresses |
| `sitemap/_root/_redirects` | One rule per route: which page answers which address |
| `sitemap/_root/robots.txt` | Points search engines at `/sitemap/sitemap.xml`; they look for it at the root only |
| `sitemap/_root/404.html` | The not-found page |

The folder is replaced on each run, so a removed route leaves nothing behind (nor does a file you add to it); a folder the tool did not write is refused. A mistake in the settings (a misspelt key, a missing file, an unknown mount point) stops it before anything is written.

**Deploying.** Serve `sitemap/` beside `display/`, `assets/`, `site/`, `lib/` and `frameworks/`, and put the files of `sitemap/_root/` at the root of the site. The server answers `/about` with `sitemap/about.html` while the address stays `/about`. On Cloudflare the `_redirects` file is all it takes (add your own rules after the generated ones):

```text
/ /sitemap/ 200
/about /sitemap/about 200
/sitemap/ / 301
/about/ /about 301
/sitemap/about /about 301
/user/:id /display/ 200
```

Status 200 sends the page and keeps the address; 301 sends a visitor who opened a page at another address to the route. The last line is a route with parameters: it gets the shell, and the engine reads the address. The 200 rules on nginx, with the deployed folder as `root` (the 301 rules are left out; the canonical address in each page covers them for search engines):

```nginx
error_page 404 /404.html;
location = /     { try_files /sitemap/index.html =404; }
location /user/  { try_files $uri /display/index.html =404; }
location /       { try_files $uri /sitemap$uri.html =404; }
```

In a generated app, `node server.js --full` applies the same rules locally. Once the site is live, [submit the sitemap](#submitting-the-sitemap-to-google).

**In the browser.** A full page carries `<meta name="vux-full-page">` with its route. SPAEngine then mounts the route as usual, but keeps the page visible while it does, keeps the stylesheets already there, and does not add a section with `"replaceOld": false` a second time. Navigation after that is the same as from the shell.

**Limits.**

- A route whose pattern has parameters (`/user/;id:[0-9]+`) stands for many addresses, so it gets no page, only a rule that sends the shell: giving it a `sitemap` block is an error.
- Mount points must be a tag name (`head`) or an `#id`, and in the shell itself.
- Patterns are plain ASCII paths, and none may be the address of the app's own files (`/robots.txt`, `/assets/...`).
- Cloudflare reads at most 2,000 fixed rules and 100 with parameters from `_redirects`. A route takes up to three fixed ones; the tool notes when a file goes over.
- After a navigation in the app, the title follows the route, but the description, canonical address and link preview stay those of the page the visit began on. Search engines and previews ask for each address afresh, so they are not affected.
- A `<script>` inside a fragment runs on the full page but never when the engine mounts it. The tool notes it: move the code to a controller.
- The pages hold the fragments as written: what a controller adds at run time is not in them. Put text that must be found in the fragment.

### Submitting the sitemap to Google

Google finds the sitemap by itself through the `Sitemap:` line in `robots.txt`. Submit it in [Google Search Console](https://search.google.com/search-console) as well: a sitemap in a folder is then accepted for the whole site, and the Sitemaps report shows whether Google could read it (it does not list sitemaps found through `robots.txt`). This is done once per site, after the first deploy:

1. **Check the live files.** `https://example.com/sitemap/sitemap.xml` shows the list of addresses, each starting with the site's real address, and `https://example.com/robots.txt` names the sitemap.
2. **Add the site as a property.** Choose **Domain** and enter `example.com` (no `https://`, no path): it covers every subdomain, and both http and https. A **URL prefix** property covers only the exact address you enter.
3. **Verify that you own it.** A Domain property is verified by DNS only: add the TXT record Search Console gives you where the domain's DNS is managed, then press **Verify**. A new record can take a while to be seen. Leave it in place afterwards. A URL prefix property can also be verified with an HTML file or a `<meta>` tag; the file goes at the root of the site, and the tag in the `<head>` of `display/index.html`, not in `sitemap/`, which is replaced on every run.
4. **Submit.** Open **Sitemaps**, enter `https://example.com/sitemap/sitemap.xml` under **Add a new sitemap** and press **Submit**. This needs owner permission on the property.
5. **Read the status.** **Success** means the file was read. For **Couldn't fetch**, test the sitemap's address with **URL Inspection** (a live test): it must be public, answer 200 and not be blocked by `robots.txt`. Fix the cause and submit again.

There is no need to submit again after each deploy: Google reads the file again on its own schedule. Do so only after a large change. A submitted sitemap helps Google find the pages; it does not promise that each one is indexed.

## Serving the app

The first rule is required; the other three are what to aim for, and the generated dev server applies all four:

1. **The SPA fallback, or full pages (required).** Any path that is not a file gets `display/index.html` (or `index.html` at the root), so a reload or a shared link on `/about` boots the app. With [full pages](#full-pages-and-the-sitemap), each route gets its own page and any other path `404.html` with status 404.
2. **Only the public folders.** Serve `display/`, `assets/`, `site/`, `lib/` and `frameworks/`, never the app's own files (`server.js`, `package.json`) or dot-files. A deploy that stages only those folders meets it; a server that serves the whole project folder should block the rest.
3. **A missing file is a 404.** In those folders a missing file should not get the shell, or a mistyped path shows up as a parse error instead of a 404. Where a static host cannot do this (an SPA fallback that answers every missing file with the shell), the `getJson()` guard still refuses the HTML it gets back.
4. **`site/` is not cached.** Always fetch it with `cache: "no-store"`, as `main.js` does, and send `Cache-Control: no-store` for `site/*.json` where the host allows, so a proxy does not keep an old route or release either.

Write a new `build` into `site/version.json` on every deploy that changes anything under `display/`.

## Adding a page

1. Write its content as `display/pages/<page>/contents/<page>.html`: plain HTML, no `<html>` or `<head>`.
2. Add its route to `site/routes.json`. Give it `"flush": ["#pageLinks"]` unless it has a page section of its own.
3. Give it a link with the `spa-link` class and an `id`, in the navigation or on a page.
4. If it needs its own stylesheet, put it in `assets/css/pages/<page>/` and link it from `display/pages/<page>/sections/<page>-links.html`, mounted into `#pageLinks` through the route's `pageSections`.
5. If it needs code, write a controller in `assets/js/pages/<page>/` and attach its functions to the route by name in `main.js`.
6. If search engines should find it, add a `sitemap` block with its description to the route.

## Generating an app

`tools/create-spa.mjs` writes everything above as a working app: two routes and a not-found page, the head, header and footer block sections, the home page's own stylesheet in a page section, the global stylesheets, `site/routes.json`, `site/version.json`, the entry module and a page controller, a favicon, a README, and a zero-dependency dev server that applies the four serving rules. Node 18 or later, no dependencies. Run it from a vUX checkout (the `dist/<version>/` builds do not include `tools/`):

```bash
node tools/create-spa.mjs ../my-app --name "My App"
cd ../my-app && node server.js        # http://localhost:8080/
```

| Option | Does |
|---|---|
| `<dir>` | The folder to create. It must be empty or missing, and outside the vUX checkout it links |
| `--name "My App"` | The app's name, used in titles and the header (default: the folder name) |
| `--lib <path>` | The vUX checkout to mount at `lib/vUX` (default: the one the tool is in) |
| `--copy` | Copy the library's browser files (and `create-sitemap`) instead of linking it |
| `--port 8080` | The dev server's port (`PORT` overrides it when the server starts) |
| `--origin https://example.com` | The address the app will have, written to `sitemap.origin` |
| `--force` | Write into a folder that already has files: generated files are overwritten and an existing `lib/vUX` is replaced (a copy loses any edits in it) |

`lib/vUX` is a relative symlink to the library by default, worked out from the real paths of both, so it resolves wherever the app is opened from. On Windows a symlink needs Developer Mode or an elevated shell; without either the tool stops before writing the app's files and suggests `--copy` (with `--force`, an existing `lib/vUX` has already been removed by then).

The dev server (`node server.js`) also answers `/site/version.json` with the time of the newest change under `display/`, so an edited fragment is fetched again on the next reload instead of coming from the engine's cache.
