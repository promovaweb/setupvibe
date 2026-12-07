/**
 * DOM for the component tests of the web (spec 0033, DEC-005).
 *
 * The happy-dom globals are registered when this module is first imported
 * and stay for the rest of the process: React DOM keeps the `window` it
 * found when it loaded, so a second registration would leave it listening to
 * a document nobody renders into.
 *
 * The other test files of the repository run in the same process, before or
 * after these. happy-dom also replaces what Bun already has (`fetch`,
 * `Blob`, `Response`, the timers, the streams), and Bun APIs such as
 * `Bun.spawn` refuse the replaced classes. So only the DOM stays registered:
 * everything in `RUNTIME` goes back to the Bun implementation right after
 * the registration.
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";

export const TEST_ORIGIN = "http://127.0.0.1:7373";

/** Globals that stay with Bun: network, binary data, streams, timers and the console. */
const RUNTIME = [
  "fetch", "Request", "Response", "Headers", "Blob", "File", "FormData", "URL", "URLSearchParams", "AbortController", "AbortSignal",
  "ReadableStream", "WritableStream", "TransformStream", "TextEncoder", "TextDecoder", "WebSocket", "BroadcastChannel", "MessageChannel", "MessagePort",
  "setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "queueMicrotask", "structuredClone",
  "performance", "crypto", "console", "atob", "btoa",
] as const;

if (!GlobalRegistrator.isRegistered) {
  const scope = globalThis as unknown as Record<string, unknown>;
  const native = RUNTIME.filter((name) => name in scope).map((name) => [name, scope[name]] as const);
  GlobalRegistrator.register({ url: `${TEST_ORIGIN}/`, width: 1440, height: 900 });
  for (const [name, value] of native) scope[name] = value;
}

// happy-dom plays Web Animations but rejects their `finished` promise when a
// test tears the tree down, and the rejection surfaces inside the motion
// library, out of reach. The screens already take their final state at once
// without `Element.animate` (spec 0041), so the tests run them that way.
if (typeof Element !== "undefined") Reflect.deleteProperty(Element.prototype, "animate");
