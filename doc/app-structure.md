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
  lib/vUX/                           JavaScript libraries the app imports
  frameworks/<name>/                 CSS and font kits the app only links (an icon font, a form stylesheet kit)
```

| Part | Holds | Read by |
|---|---|---|
| `display/index.html` | The shell: empty mount points and one `<script type="module">` with `data-id="vUX"` and `data-library-root` | The browser, for every URL (the server's SPA fallback) |
| `display/sections/` | Block sections: HTML mounted once per page load, whatever the route | The engine, from `blockSections` |
| `display/pages/<page>/contents/` | The route's content, swapped into the content node on navigation | The engine, from the route's `target` |
| `display/pages/<page>/sections/` | Page sections: HTML mounted with that route only, usually its `<link>` tags | The engine, from the route's `pageSections` |
| `assets/css/global/` | Stylesheets for every route; responsive ones as separate files behind a `media` attribute on the link | The head section's `<link>` tags |
| `assets/css/pages/<page>/` | One route's own stylesheets | The route's page section |
| `assets/js/src/main.js` | The entry module | The shell's script tag |
| `assets/js/pages/<page>/` | Page controllers | `main.js`, which attaches their functions to the routes by name |
| `site/routes.json` | `blockSections` and `routes`, as plain JSON | `main.js`, before the engine starts |
| `site/version.json` | The release id | `main.js`, given to the engine as `config.cacheVersion` |
| `lib/<name>/` | JavaScript libraries the app imports, `lib/vUX/` first | The shell's `data-library-root` and the modules' `import`s |
| `frameworks/<name>/` | CSS and font kits the app only links | `<link>` tags in the head section |

## Libraries and frameworks

External code is mounted in two folders, by how the app uses it, each at its own name:

- **`lib/<name>/`** holds JavaScript libraries the app imports: `lib/vUX/`, booted with `data-library-root="/lib/vUX/"`.
- **`frameworks/<name>/`** holds CSS and font kits the app only links: an icon font (`frameworks/vicon/style.css`), a form stylesheet kit.

A kit that ships both goes by its main use: if pages import its JavaScript, it belongs in `lib/`; if they only link its stylesheets or fonts, in `frameworks/`. Each mount is a relative symlink to the library's checkout (one source of truth) or a copy of the files the browser loads. A build that stages the app for deploy keeps both folders, so the paths in the code (`/lib/vUX/`, `/frameworks/vicon/`) are the paths on the server.

## The shell

`display/index.html` is the only HTML page. It holds the mount points and nothing the engine fills, plus the critical style it needs before any stylesheet arrives (the engine hides the page while it mounts, but the shell can paint before `main.js` runs):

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
    <noscript><p>This app needs JavaScript.</p></noscript>
</body>
</html>
```

## The routes: `site/routes.json`

The routes are the engine's `routeConfigs` object written as JSON: `blockSections` for the sections every route shares, and `routes`, one entry per route, with every [route property](spa-engine.md#route-properties) except the callbacks. A route without a page section of its own lists that mount point in `flush`, so the previous route's links go:

```json
{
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
            "flush": []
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
            ]
        }
    }
}
```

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
    document.body.textContent = "The app could not be loaded. Reload the page to try again.";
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

## Serving the app

The first rule is required; the other three are what to aim for, and the generated dev server applies all four:

1. **The SPA fallback (required).** Any path that is not a file gets `display/index.html` (or `index.html` at the root), so a reload or a shared link on `/about` boots the app.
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
| `--copy` | Copy the library's browser files instead of linking it |
| `--port 8080` | The dev server's port (`PORT` overrides it when the server starts) |
| `--force` | Write into a folder that already has files: generated files are overwritten and an existing `lib/vUX` is replaced (a copy loses any edits in it) |

`lib/vUX` is a relative symlink to the library by default, worked out from the real paths of both, so it resolves wherever the app is opened from. On Windows a symlink needs Developer Mode or an elevated shell; without either the tool stops before writing the app's files and suggests `--copy` (with `--force`, an existing `lib/vUX` has already been removed by then).

The dev server (`node server.js`) also answers `/site/version.json` with the time of the newest change under `display/`, so an edited fragment is fetched again on the next reload instead of coming from the engine's cache.
