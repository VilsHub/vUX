# vUX Documentation

vUX is a dependency-free, vanilla ES6 UI/UX component library (v4.3.0). There is no build step and no package manager; modules are imported directly by the browser.

Every component follows the same lifecycle:

1. Import the component module (importing any component boots the vUX core and its global helpers automatically).
2. Instantiate with `new`.
3. Configure by setting properties on the instance's `.config` object.
4. Activate with `.initialize()`.

## Loading the library

A consuming page declares a single module script and tells vUX where the library lives:

```html
<script type="module" src="/assets/js/main.js" data-id="vUX" data-library-root="/lib/vUX/"></script>
```

- `data-id="vUX"` marks the script tag vUX bootstraps itself from.
- `data-library-root` is the path (absolute or relative) to the root of the vUX library. All CSS and other assets are resolved from `<library-root>/assets/`, and `assets/css/core.css` is injected automatically.

## Usage guides

| Guide | Module | Description |
|---|---|---|
| [Core utilities](core.md) | `vUX-core.js` | `$$` and the `$$.sm()` manipulators: selection, classes, slides, flips, tweens, filters, delegated events, countdowns, breakpoints, the global helpers and built-in extensions |
| [App structure](app-structure.md) | (all SPAs) | The standard layout of a vUX single-page app: the shell, sections and contents in `display/`, assets, the routes as data in `site/routes.json`, `lib/` and `frameworks/`, full pages and the sitemap for search engines, the serving rules, and the `create-spa` generator |
| [SPA Engine, setup & routing](spa-engine.md) | `vUX-spaEngine.js` | Build a single-page application: routes, dynamic route parameters, sections, caching, history |
| [Progress Indicator](progress-indicator.md) | `vUX-progressIndicator.js` | Linear, circular and grid loading indicators; pairing with SPA navigation |
| [Skeleton](skeleton.md) | `vUX-skeleton.js` | Placeholder screens derived from your own template, with timing that never flashes on a fast load or flickers on a slow one |
| [FontSplash](font-splash.md) | `vUX-fontSplash.js` | A splash screen whose loader is a word in your font: gradient fill, fading letters, font loading handled, full-screen or over one element, with a progress mode |
| [Component](component.md) | `vUX-component.js` | Your own reusable component from your own markup: template instancing, bindings, keyed lists, nesting and teardown |
| [Store](store.md) | `vUX-store.js` | Shared state for the parts of a page that show the same data: declared and computed fields, field-level subscriptions, batching, and bindings that keep Components and DataViews in step |
| [Data View](data-view.md) | `vUX-dataView.js` | Keyed data-to-DOM binding for tables/dashboards with frequent fine-grained updates |
| [MessageBox](message-box.md) | `vUX-messageBox.js` | Notification messages that drop in from the top or slide in from an edge, aligned left, centre or right, with a display time that pauses while read |
| [Prompt](prompt.md) | `vUX-prompt.js` | Promise-based alert, confirm and input dialogs: themable, top-layer, destructive-action styling, sync or async input validation |
| [Modal Displayer](modal-displayer.md) | `vUX-modalDisplayer.js` | Trigger-driven modal dialogs with open/close effects, responsive widths and scroll locking |
| [Form Components](form-components.md) | `vUX-formComponents.js` | Custom select, radio, checkbox, date picker, slide switch and file input built over the hidden native controls |
| [Auto Writer](auto-writer.md) | `vUX-autoWriter.js` | Typewriter text effect with an embedded directive syntax for line breaks, pauses and backspacing |
| [Resizer](resizer.md) | `vUX-resizer.js` | Drag-to-resize handles on any element, on either axis, clamped to bounds you set |
| [Carousel](carousel.md) | `vUX-carousel.js` | Autoplaying slideshow with dot navigation, hover pause and swipe, reconfigurable while running |
| [TimeLineList](timeline-list.md) | `vUX-timeLineList.js` | Plain lists drawn as vertical timelines, each list styled by its own data attributes, stacking on narrow windows |
| [Marquee](marquee.md) | `vUX-marquee.js` | An endless, seamless scrolling strip from items written once: cloned to fit any width, pause on hover and focus, edge fade, reduced motion respected |
| [ListScroller](list-scroller.md) | `vUX-listScroller.js` | A list as one horizontal row, moved a step at a time by your own two buttons, with their inactive state kept true to the scroll position |
| [SketchPad](sketch-pad.md) | `vUX-sketchPad.js` | A drawing surface in any element: shapes, bound and curved connectors, ink, text, images, undo, pan/zoom and export, with a scene that saves as JSON; or, constrained, a single box over an image |
| [FormValidator](form-validator.md) | `vUX-formValidator.js` | Rule-based field validation with messages beside or under each field, a submit helper with a loader and a feedback box, server error logging and input formatters |
| [ToolTip](tool-tip.md) | `vUX-toolTip.js` | Styled tooltips from your elements' own title attributes: kept inside the window, keyboard accessible, plain text by default |
| [CShapes](c-shapes.md) | `vUX-cShapes.js` | Canvas shapes: a dashed border, a marching-ants border and an animated progress ring, all sharp on high-density screens |

A guide for the remaining module (`TouchHandler`) is coming next.

## Tearing a component down

Every component exposes `destroy()`, which detaches the listeners, timers and animations it started and removes the DOM it injected. It matters most under the [SPA engine](spa-engine.md), where a route change tears content out of a live document and anything bound to `window` or `document` would otherwise outlive it. Call it before the markup a component was built over is discarded.

## Other references

- [SPA example app](../examples/spa/README.md): runnable example combining `SPAEngine` and `ProgressIndicator`. **Run it with its own `python3 server.py`**, not from the repository root: a SPA needs a history fallback.
- [Modal example](../examples/modal/README.md): runnable example exercising all seven modal effects.
- [Form example](../examples/form/README.md): runnable example exercising all six form component builders.
- [AutoWriter example](../examples/autowriter/README.md): runnable example of the typewriter effect, its directives and its validation.
- [Resizer example](../examples/resizer/README.md): runnable example covering both axes, all four edges, a consumer-supplied handle and teardown.
- [Carousel example](../examples/carousel/README.md): runnable example with a live playground over every config property, per-instance dot styles, swipe and the validation errors.
- [TimeLineList example](../examples/timelinelist/README.md): runnable example with a live playground over every data attribute, per-list styling, `refresh()` for late lists and the validation errors.
- [FormValidator example](../examples/formvalidator/README.md): runnable example of live validation, message placement, theming, submission feedback, the formatters and the validation errors.
- [ToolTip example](../examples/tooltip/README.md): runnable example of tip placement at the window edges, styling, on()/off()/refresh(), keyboard focus and the validation errors.
- [CShapes example](../examples/cshapes/README.md): runnable example with a playground for each of the three shapes and the validation errors.
- [ListScroller example](../examples/listscroller/README.md): runnable example with a live playground over every config property, button state following swipes, resizes and new items, a buttonless row and the validation errors.
- [Skeleton example](../examples/skeleton/README.md), runnable example of a skeleton derived from a template: a feed reloading at three speeds, a playground over every config property, the timing comparison, mask mode and the validation errors.
- [FontSplash example](../examples/fontsplash/README.md), runnable example that opens with a full-screen splash: a wordmark hero, a playground over every config property, progress mode, four kinds of font, every animation and exit, the page-splash recipe and the validation errors.
- [Component example](../examples/component/README.md), runnable example of building your own component: every binding under live control, keyed lists keeping their nodes, nesting and teardown.
- [SketchPad example](../examples/sketchpad/README.md): runnable example of a whiteboard with every config property under live control, the scene as editable JSON, PNG export, a constrained one-box pad over a card, SVG stamps and the validation errors.
- [Marquee example](../examples/marquee/README.md): runnable example with two opposing hero rows, a live playground over every config property, a strip of linked cards showing how clones stay out of the tab order, and the validation errors.
- [MessageBox example](../examples/messagebox/README.md), runnable example opening with a dropped-in message: the typed shorthands, a playground over every config property with an `onShow`/`onClose` log, every effect at each alignment, a sticky message closed through its handle, element content with Undo, and the validation errors.
- [ProgressIndicator example](../examples/progressindicator/README.md): runnable example opening with a request bar loading pages on a loop, a playground over every progress type and style key, one instance per card for a save, a preview and a sync, the space resolution through the data attribute, teardown and the validation errors.
- [Prompt example](../examples/prompt/README.md): runnable example with each dialog one click away, a playground over every config property with a log of each answer, a guarded delete, an async-validated rename, two instances sharing the queue, and the validation errors.
- [Core example](../examples/core/README.md), runnable example of every core utility: a selection board, slides, a flip card, an easing lab, filters, overlays, delegated events, a countdown, the built-in extensions evaluated live, the validation errors, and the calls repaired in this release.
- [README](../README.md): installation and the public feature list per release.
- [ChangeLog](../ChangeLog.md): API renames and changes between releases.
- `window.vUxModules`: type this in the browser console to print the importable module list at runtime.
