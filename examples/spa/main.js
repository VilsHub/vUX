import {SPAEngine} from "/lib/vUX/vUX-spaEngine.js";
import {ProgressIndicator} from "/lib/vUX/vUX-progressIndicator.js";
import {FontSplash} from "/lib/vUX/vUX-fontSplash.js";
import {TablePage} from "/pages/table.js";

function demoLog(msg){
    var box = document.querySelector("#log");
    box.textContent += msg + "\n";
    box.scrollTop = box.scrollHeight;
}

// Highlight the nav by the CURRENT URL. "User 8" sets data-add-to-history="false",
// so it loads its content without moving the URL, and the highlight correctly
// stays where it was, which is the opt-out doing exactly what it claims.
function markNav(){
    document.querySelectorAll("nav a").forEach(function(link){
        link.classList.toggle("here", link.getAttribute("href") === location.pathname);
    });
    document.querySelector("#urlPath").textContent = location.pathname;
}

// The engine restores scroll on back/forward and reload, but never scrolls on a link click: where a
// new route opens is the app's call. This page opens it at the top, like a fresh page would, so the
// restore in section 03 has somewhere to come back from.
function openAtTop(){
    window.scrollTo({ top: 0, behavior: "instant" });
}

// A real document load increments this; a SPA navigation never does. If the counter
// stays put while the address bar above it changes, nothing was re-fetched, which is
// the whole claim the component makes. Reloading the page bumps it, on purpose.
function showLoadCount(){
    var loads = 1;
    try {
        loads = Number(sessionStorage.getItem("vuxSpaLoads") || 0) + 1;
        sessionStorage.setItem("vuxSpaLoads", loads);
    } catch (e) {
        //private mode, or storage blocked: the counter is a nicety, not a dependency
        document.querySelector("#loadCount").textContent = "n/a";
        return;
    }
    document.querySelector("#loadCount").textContent = loads;
}

// The routes: /site/routes.json, the engine's routeConfigs as data. no-store, so an edited file is
// read on the next load. Returns null when it is missing or not JSON.
async function fetchRoutes(){
    try {
        var res = await fetch("/site/routes.json", { cache: "no-store" });
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        return null;
    }
}

// The build id of the release the server is currently serving (/site/version.json). no-store skips the HTTP
// cache: a cached copy of the file that announces new releases would announce nothing.
// Returns null when the file is missing or not JSON (e.g. the SPA fallback served
// index.html instead), so a broken check never blocks boot.
async function fetchBuild(){
    try {
        var res = await fetch("/site/version.json", { cache: "no-store" });
        return (await res.json()).build;
    } catch (e) {
        return null;
    }
}

// The engine's four cache keys, read straight from sessionStorage so the table shows
// what is really stored rather than what the page believes is stored.
var CACHE_KEYS = ["linkContents", "pageContents", "pageSections", "blockSections"];
var lastCounts = {};

function renderCacheTable(){
    var rows = CACHE_KEYS.map(function(key){
        var stored = {};
        try { stored = JSON.parse(sessionStorage.getItem(key)) || {}; } catch (e) {}
        var names = Object.keys(stored);
        return { key: key, count: names.length, holds: names.join(", ") || "-" };
    });
    rows.push({ key: "spaCacheVersion", count: "", holds: sessionStorage.getItem("spaCacheVersion") || "-" });
    rows.push({ key: "vuxSpaLoads", count: "", holds: sessionStorage.getItem("vuxSpaLoads") || "-" });

    var body = document.querySelector("#cacheTable tbody");
    body.innerHTML = "";
    rows.forEach(function(row){
        var tr = document.createElement("tr");
        // flash a row whose entry count just dropped: that is a clear happening
        if (typeof row.count == "number" && lastCounts[row.key] > row.count) tr.className = "flash";
        lastCounts[row.key] = row.count;
        [row.key, row.count, row.holds].forEach(function(text){
            var td = document.createElement("td");
            td.textContent = text;
            tr.appendChild(td);
        });
        body.appendChild(tr);
    });
}

function setReleaseStatus(text, kind){
    var status = document.querySelector("#relStatus");
    status.className = "status" + (kind ? " " + kind : "");
    status.lastElementChild.textContent = text;
}

async function run(){
    // main.js is running, so the engine can load: the served-wrong notice is not for us
    var notice = document.querySelector("#bootNotice");
    if (notice != null) notice.remove();
    showLoadCount();

    var spa = new SPAEngine($$.ss("#contentBoundary"));
    var tablePage = new TablePage(demoLog);

    // Progress indicator: shown while a route fetch is in flight, completed on mount
    var progressSpace = $$.ss("#progressSpace");
    var progress = new ProgressIndicator(progressSpace);
    progress.config.progressType = "linear";
    progress.config.progressStyle = {
        //palette matched to the page: a light track would draw a white line across a dark header
        linear: { progressColor: "#5ccfe6", trackColor: "#1f2a3a", location: "top", style: 3 }
    };
    progress.initialize();

    function showLoadProgress(){
        progress.showProgress();
        demoLog("[progress] shown");
    }
    function completeLoadProgress(){
        if (progressSpace.querySelector(".vProgressItem") != null){ // cache hits never showed a bar
            progress.hideProgress();
            demoLog("[progress] completed");
        }
    }

    // The default route loader, for every route with useLoader: true. A FontSplash has show() and
    // hide(), which is all the engine asks for. Its delay keeps a cached route from flashing it.
    var splash = new FontSplash();
    splash.config.text = "vUX";
    splash.config.background = "#0a0f18";
    splash.config.delay = 120;
    splash.initialize();

    // A loader of our own, for one route only: any object with show() and hide(). It sits BESIDE
    // #contentBoundary, not in it, because the engine empties the content node on every mount.
    var veil = null;
    var reportLoader = {
        show: function(routeName, params){
            veil = document.createElement("div");
            veil.className = "route-veil";
            veil.setAttribute("role", "status");
            veil.textContent = "Preparing the " + routeName;
            document.querySelector("#contentBoundary").parentNode.appendChild(veil);
            demoLog("[loader] the report's own loader shown");
        },
        hide: function(){
            veil.remove();
            demoLog("[loader] the report's own loader hidden");
        }
    };

    // Log everything a callback receives, and render the route param on the user page
    function reportParamRecovery(context, element, routeName, callbackKey, params){
        demoLog("=== " + context + " ===");
        demoLog("routeName arg        : " + routeName);
        demoLog("callbackKey arg      : " + callbackKey);
        demoLog("params arg           : " + JSON.stringify(params));
        demoLog("element arg          : " + (element ? "#" + element.id : element));
        demoLog("location.pathname    : " + location.pathname);

        var uid = document.querySelector("#uid");
        if (uid && params) uid.textContent = params.id;
    }

    // The routes are data in /site/routes.json, the standard vUX SPA layout (see doc/app-structure.md): "user" has a dynamic pattern (named param "id", validated by regex) and
    // "broken" a target that does not exist, to show config.errorCallback. JSON holds no functions,
    // so the callbacks are attached below by route name.
    var routeConfigs = await fetchRoutes();
    if (routeConfigs == null){
        demoLog("[boot] /site/routes.json could not be loaded: the engine was not started");
        return;
    }

    var routeCallbacks = {
        user: {
            clickLoadCallbacks: {
                showUser: function(element, routeName, callbackKey, params){
                    completeLoadProgress();
                    markNav();
                    openAtTop();
                    reportParamRecovery("clickLoadCallback 'showUser'", element, routeName, callbackKey, params);
                }
            },
            historyCallbacks: {}
        },
        broken: {
            clickLoadCallbacks: {},
            historyCallbacks: {}
        },
        report: {
            useLoader: reportLoader,    // instead of config.loader
            clickLoadCallbacks: {},
            historyCallbacks: {}
        },
        table: {                        // "useLoader": true is in routes.json: it is plain data
            clickLoadCallbacks: {
                showTable: function(element, routeName, callbackKey, params){
                    completeLoadProgress();
                    markNav();
                    openAtTop();
                    tablePage.mount();
                }
            },
            historyCallbacks: {},
            // exit hook: fired before this route's content is replaced by another route
            exitCallback: function(routeName, params){
                demoLog("[exit] leaving route '" + routeName + "'");
                tablePage.destroy();
            }
        }
    };
    for (var name in routeCallbacks){
        if (routeConfigs.routes[name] != undefined) Object.assign(routeConfigs.routes[name], routeCallbacks[name]);
    }

    spa.config.classes = { spaLink: "spa-link" };
    spa.config.dataAttributeNames = {
        clickLoadCallback: "click-callback",
        historyCallback: "history-callback",
        cache: "cache",
        addToHistory: "add-to-history"
    };
    spa.config.preClickCallback = function(element){
        showLoadProgress();
    };
    spa.config.clickLoadCallback = function(element, routeName, callbackKey, params){
        // fallback for links with no dedicated click-callback (e.g. the Home link)
        completeLoadProgress();
        markNav();
        openAtTop();
    };
    spa.config.errorCallback = function(element, routeName, message){
        // the content could not be loaded: what is on screen, the URL and the title stay as they
        // were. A real app might fall back to a full page load of the link here (but never at boot,
        // where element is null and the page already is a full load).
        completeLoadProgress();
        demoLog("[error] route '" + routeName + "': " + message.split("\n")[0] + " (the page stays where it was)");
    };
    spa.config.exitCallback = function(routeName, params){
        // fallback for routes with no dedicated exitCallback
        demoLog("[exit] leaving route '" + routeName + "'");
    };
    spa.config.bootCallback = function(routeName, params){
        demoLog("=== bootCallback ===");
        demoLog("arguments received   : " + JSON.stringify([routeName, params]));
        reportParamRecovery("bootCallback", null, routeName, undefined, params);
        markNav();
        if (routeName === "table") tablePage.mount(); // direct load of /table
    };
    spa.config.loader = splash;
    spa.config.routeConfigs = routeConfigs;

    // Tie the cache to the release BEFORE initialize(): initialize() mounts the entry
    // route from the cache, so a version set afterwards would clear only after one stale
    // render. A cache built under a different (or no) version is emptied right here.
    // config.restoreScroll is applied at initialize() (setting it later throws), so the section 03
    // toggle reloads the page with ?restoreScroll=0 and the value is read here, before initialize()
    if (new URLSearchParams(location.search).get("restoreScroll") === "0") spa.config.restoreScroll = false;

    var build = await fetchBuild();
    if (build != null) spa.config.cacheVersion = build;
    spa.initialize();

    window.demoSpa = spa;
    markNav();

    // ---- release controls
    function showVersion(){
        document.querySelector("#verLive").textContent = spa.config.cacheVersion || "unset";
        renderCacheTable();
    }
    document.querySelector("#verInput").value = build || "";
    setReleaseStatus(build != null ? "booted on release " + build : "no /site/version.json, cacheVersion unset", build != null ? "run" : "err");
    showVersion();

    // Setting cacheVersion on a running engine is how an open tab picks up a release:
    // a different value empties the cache at once; the same value is a no-op.
    function applyVersion(value, source){
        var before = spa.config.cacheVersion;
        try {
            spa.config.cacheVersion = value;
        } catch (error) {
            setReleaseStatus(error.message, "err");
            return;
        }
        var changed = before !== spa.config.cacheVersion;
        setReleaseStatus(source + ": " + spa.config.cacheVersion + (changed ? ", new release, cache emptied" : ", unchanged, cache kept"), "run");
        demoLog("[release] " + source + " → cacheVersion " + spa.config.cacheVersion + (changed ? " (cache cleared)" : " (no change)"));
        showVersion();
    }
    document.querySelector("#btnSetVer").addEventListener("click", function(){
        applyVersion(document.querySelector("#verInput").value, "set by hand");
    });
    document.querySelector("#btnCheck").addEventListener("click", async function(){
        var latest = await fetchBuild();
        if (latest == null) { setReleaseStatus("could not read /site/version.json", "err"); return; }
        document.querySelector("#verInput").value = latest;
        applyVersion(latest, "/site/version.json");
    });
    document.querySelector("#btnClear").addEventListener("click", function(){
        spa.clearCache();
        setReleaseStatus("clearCache(): every route will be fetched again", "run");
        demoLog("[release] clearCache()");
        showVersion();
    });

    // The engine writes to sessionStorage after each fetch resolves, not on the click, so
    // the table polls rather than hooking navigation. Reading four small keys is cheap.
    setInterval(renderCacheTable, 400);

    document.querySelector("#clearLog").addEventListener("click", function(){
        document.querySelector("#log").textContent = "";
    });

    // ---- scroll state: what the engine keeps for back/forward and reload
    // The engine stores each entry's position as a scrollY field of its history state (a JSON
    // string). This panel only READS it: writing history.state would compete with the engine.
    function savedScrollOf(state){
        try { return typeof state == "string" ? JSON.parse(state).scrollY : undefined; } catch (e) { return undefined; }
    }
    function renderScrollState(){
        var saved = savedScrollOf(history.state);
        document.querySelector("#ssNow").textContent = Math.round(window.scrollY);
        document.querySelector("#ssSaved").textContent = saved == null ? "unset" : saved;
        document.querySelector("#ssLength").textContent = history.length;
        document.querySelector("#ssEnabled").textContent = String(spa.config.restoreScroll);
    }
    // The engine scrolls right after it mounts the entry (and again after a history callback,
    // which runs ~200ms later), so the landing spot is read once that has settled.
    function reportRestore(kind, saved){
        setTimeout(function(){
            var landed = Math.round(window.scrollY);
            var row = document.querySelector("#ssLastRow");
            document.querySelector("#ssLast").textContent = saved == null ? "nothing saved" : saved + " → " + landed;
            document.querySelector("#ssLastNote").textContent = saved == null
                ? kind + ": this entry had no position, so the page stays where the browser put it"
                : kind + ": saved " + saved + ", landed at " + landed + (Math.abs(saved - landed) <= 1 ? " (restored)" : " (the page is shorter now, so the browser stopped at its end)");
            row.classList.remove("flash"); void row.offsetWidth; row.classList.add("flash");
            demoLog("[scroll] " + kind + " → saved " + saved + ", landed at " + landed);
            renderScrollState();
        }, 450);
    }
    addEventListener("popstate", function(e){ reportRestore("back/forward", savedScrollOf(e.state)); });
    // a reload keeps the entry's state: report the restore the boot just did
    if (performance.getEntriesByType("navigation")[0]?.type === "reload") reportRestore("reload", savedScrollOf(history.state));

    var scrollPaint = 0;
    addEventListener("scroll", function(){
        if (scrollPaint) return;
        scrollPaint = requestAnimationFrame(function(){ scrollPaint = 0; renderScrollState(); });
    }, { passive: true });
    // history.state.scrollY is written ~100ms after scrolling stops, so it is polled, like the cache table
    setInterval(renderScrollState, 250);
    renderScrollState();

    var restoreToggle = document.querySelector("#restoreToggle");
    restoreToggle.checked = spa.config.restoreScroll;
    restoreToggle.addEventListener("change", function(){
        var params = new URLSearchParams(location.search);
        if (restoreToggle.checked) params.delete("restoreScroll"); else params.set("restoreScroll", "0");
        var query = params.toString();
        location.assign(location.pathname + (query ? "?" + query : "") + location.hash);
    });

    // Clicking the SPA link from code keeps the current scroll position, which is the point: the
    // entry being left records exactly where this button was when you pressed it.
    document.querySelector("#btnLeaveHere").addEventListener("click", function(){
        document.querySelector("#userLink").click();
    });

    // ---- validation: each button builds a THROWAWAY engine, so the live one is
    // untouched. Both initialize() guards run before the engine attaches anything.
    var BAD = {
        noLink:   function(){ new SPAEngine().initialize(); },
        noRoutes: function(){
            var e = new SPAEngine();
            e.config.classes = { spaLink: "spa-link" };
            e.initialize();
        },
        badAttr:  function(){ new SPAEngine().config.dataAttributeNames = { nope: "x" }; },
        badClass: function(){ new SPAEngine().config.classes = { nope: "x" }; },
        badNode:  function(){ new SPAEngine("#contentBoundary"); },
        badVersion: function(){ new SPAEngine().config.cacheVersion = ""; },
        badLoader: function(){ new SPAEngine().config.loader = { show: function(){} }; },
        noLoader: function(){
            var e = new SPAEngine();
            e.config.classes = { spaLink: "spa-link" };
            e.config.routeConfigs = { routes: { default: { pattern: "/", useLoader: true } } };
            e.initialize();
        }
    };
    document.querySelectorAll("[data-bad]").forEach(function(button){
        button.addEventListener("click", function(){
            try {
                BAD[button.dataset.bad]();
                document.querySelector("#errOut").textContent = "No error thrown: that should not happen.";
            } catch (error) {
                document.querySelector("#errOut").textContent = error.constructor.name + ": " + error.message;
            }
        });
    });

    // ?autorun clicks through the links automatically: used for headless testing
    if (location.pathname === "/" && new URLSearchParams(location.search).has("autorun")) {
        function auto(delay, label, selector){
            setTimeout(function(){
                demoLog("[auto] " + label);
                document.querySelector(selector).click();
            }, delay);
        }
        auto(800,  "clicking /user/7", "#userLink");
        auto(3000, "clicking /user/8 (addToHistory=false, cache=false)", "#user8Link");
        auto(5200, "clicking /table", "#tableLink");
        auto(7200, "sort by price", "#btnSortPrice");
        auto(7600, "filter price > 500", "#btnFilter");
        auto(8000, "start ticker", "#btnTicker");
        auto(8400, "benchmark", "#btnBench");
        auto(9500, "clicking / (should fire the table exit hook)", "#homeLink");
    }
}

run();
