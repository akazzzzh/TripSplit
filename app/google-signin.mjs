import { toast } from "./ui.mjs";
let sdkPromise,
  configPromise,
  initialized = false;
function sdk() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return (sdkPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      sdkPromise = null;
      reject(
        Error(
          "Google sign-in could not load. Check your connection and retry.",
        ),
      );
    };
    document.head.append(script);
  }));
}
async function signIn({ credential }) {
  try {
    const response = await fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    localStorage.setItem("tripsplit-authenticated", "1");
    location.replace("/");
  } catch (error) {
    toast(error.message);
  }
}
async function prepare(frame) {
  if (frame.dataset.loading === "true" || frame.dataset.ready === "true")
    return;
  frame.dataset.loading = "true";
  try {
    delete frame.dataset.error;
    const config = await (configPromise ||= fetch("/api/auth/config", {
      cache: "no-store", signal: AbortSignal.timeout(10000),
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Sign-in configuration is temporarily unavailable. Please retry.");
      if (!result.googleEnabled || typeof result.googleClientId !== "string" || !result.googleClientId.trim())
        throw Error("Google sign-in is not configured on this deployment.");
      return result;
    }).catch((error) => {
      // Never keep a failed response for the lifetime of an open sign-in page.
      configPromise = null;
      throw error;
    }));
    await sdk();
    if (!frame.isConnected) return;
    if (!initialized) {
      window.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: signIn,
      });
      initialized = true;
    }
    const slot = frame.querySelector(".google-gis-button");
    const show = () => {
      if (!slot.querySelector("iframe,button,[role=button]")) return;
      const label = frame.querySelector("a");
      label.setAttribute("aria-hidden", "true");
      label.tabIndex = -1;
      frame.dataset.ready = "true";
      watcher.disconnect();
    };
    const watcher = new MutationObserver(show);
    watcher.observe(slot, { childList: true, subtree: true });
    const render = () => {
      slot.replaceChildren();
      const buttonWidth = Math.max(200, Math.min(400, Math.floor(frame.clientWidth)));
      slot.style.width = buttonWidth + "px";
      slot.style.setProperty("--google-hit-scale", frame.clientWidth / buttonWidth);
      window.google.accounts.id.renderButton(slot, {
        type: "standard", theme: "filled_black", size: "large",
        text: "continue_with", shape: "pill",
        width: buttonWidth,
      });
    };
    render();
    show();
    let width = frame.clientWidth;
    const resize = new ResizeObserver(() => {
      if (!frame.isConnected) { resize.disconnect(); return; }
      if (frame.clientWidth !== width) { width = frame.clientWidth; render(); }
    });
    resize.observe(frame);
  } catch (error) {
    frame.dataset.error = error.message;
  } finally {
    delete frame.dataset.loading;
  }
}
function enhance() {
  for (const anchor of document.querySelectorAll(
    'a[href="/api/auth/google"]',
  )) {
    if (anchor.closest(".google-signin-frame")) continue;
    const frame = document.createElement("div");
    frame.className = "google-signin-frame";
    anchor.before(frame);
    frame.append(anchor);
    const slot = document.createElement("div");
    slot.className = "google-gis-button";
    frame.append(slot);
    prepare(frame);
  }
}
document.addEventListener(
  "click",
  (event) => {
    const anchor = event.target.closest('a[href="/api/auth/google"]');
    if (!anchor) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const frame = anchor.closest(".google-signin-frame");
    if (frame.dataset.busy === "true") return;
    if (frame.dataset.ready !== "true") {
      toast(frame.dataset.error ? "Refreshing Google sign-in settings?" : "Google sign-in is loading. Please try again in a moment.");
      delete frame.dataset.error;
      prepare(frame).then(() => { if (frame.dataset.error) toast(frame.dataset.error); });
      return;
    }

  },
  true,
);
new MutationObserver(enhance).observe(document.body, {
  childList: true,
  subtree: true,
});
enhance();
