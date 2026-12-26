const categories = ["all", "trips", "flats", "settled"];
const mobile = () => matchMedia("(max-width: 768px)").matches;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const easing = "cubic-bezier(0.22, 1, 0.36, 1)";
const transitions = new WeakMap();
let observedNav, observer;

function positionPill(nav, reveal = false) {
  if (!mobile() || !nav?.clientWidth) return;
  const active = nav.querySelector("a.active"), pill = nav.querySelector(".mobile-tab-indicator");
  if (!active || !pill) return;
  const linkBox = active.getBoundingClientRect(), navBox = nav.getBoundingClientRect();
  const left = linkBox.left - navBox.left - nav.clientLeft + nav.scrollLeft;
  pill.style.width = linkBox.width + "px";
  pill.style.transform = `translateX(${left - 4}px)`;
  if (reveal && nav.scrollWidth > nav.clientWidth)
    nav.scrollTo({ left: Math.max(0, left - (nav.clientWidth - linkBox.width) / 2), behavior: reduced() ? "auto" : "smooth" });
}

export function layoutMobileHome() {
  const nav = mobile() && document.querySelector(".mobile-view-switcher");
  if (observedNav !== nav) {
    observer?.disconnect();
    observedNav = nav || null;
    if (nav && typeof ResizeObserver === "function") {
      observer ||= new ResizeObserver(() => positionPill(observedNav, true));
      observer.observe(nav);
    }
  }
  if (nav) positionPill(nav, true);
}

function cancelTransition(results) {
  const previous = transitions.get(results);
  if (!previous) return;
  transitions.delete(results);
  previous.animations.forEach(animation => animation.cancel());
  previous.outgoing.remove();
  results.style.removeProperty("height");
}

function replaceResults(results, incoming, direction, animate) {
  const current = results.querySelector(".mobile-group-content:not([data-outgoing])");
  if (!current) { results.replaceChildren(incoming); return; }
  // An unchanged background sync must not restart a swipe or fade.
  if (!direction && current.innerHTML === incoming.innerHTML) return;
  const height = results.getBoundingClientRect().height;
  const oldStyle = getComputedStyle(current);
  const opacity = oldStyle.opacity, transform = oldStyle.transform;
  cancelTransition(results);
  if (!animate || !direction || reduced()) { results.replaceChildren(incoming); return; }
  current.dataset.outgoing = "true";
  current.inert = true;
  current.setAttribute("aria-hidden", "true");
  results.style.height = height + "px";
  results.append(incoming);
  const nextHeight = incoming.getBoundingClientRect().height;
  const options = { duration: 280, easing, fill: "both" };
  const animations = [
    current.animate([{ opacity, transform }, { opacity: 0, transform: `translateX(${-direction * 24}px)` }], options),
    incoming.animate([{ opacity: 0, transform: `translateX(${direction * 24}px)` }, { opacity: 1, transform: "translateX(0)" }], options),
    results.animate([{ height: height + "px" }, { height: nextHeight + "px" }], options),
  ];
  const state = { animations, outgoing: current };
  transitions.set(results, state);
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (transitions.get(results) !== state) return;
    transitions.delete(results);
    current.remove();
    results.style.removeProperty("height");
    animations.forEach(animation => animation.cancel());
  });
}

export function updateMobileHome(buildHome, { animate = true } = {}) {
  const home = document.querySelector(".mobile-home");
  if (!mobile() || location.pathname !== "/" || !home) return false;
  const nav = home.querySelector(".mobile-view-switcher"), results = home.querySelector(".mobile-group-results");
  if (!nav || !results) return false;
  const index = Math.max(0, categories.indexOf(new URLSearchParams(location.search).get("view") || "all"));
  const previous = Number(nav.dataset.index || 0);
  const template = document.createElement("template");
  template.innerHTML = buildHome();
  const incoming = template.content.querySelector(".mobile-group-content");
  const summary = home.querySelector(".mobile-balance-card"), nextSummary = template.content.querySelector(".mobile-balance-card");
  if (!incoming || !!summary !== !!nextSummary) return false;
  if (summary && summary.innerHTML !== nextSummary.innerHTML) summary.innerHTML = nextSummary.innerHTML;
  const greeting = home.querySelector(".mobile-greeting p"), nextGreeting = template.content.querySelector(".mobile-greeting p");
  if (greeting && nextGreeting && greeting.textContent !== nextGreeting.textContent) greeting.textContent = nextGreeting.textContent;
  nav.dataset.index = String(index);
  nav.style.setProperty("--mobile-tab-index", index);
  for (const [i, link] of [...nav.querySelectorAll("a")].entries()) {
    link.classList.toggle("active", i === index);
    if (i === index) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
  }
  positionPill(nav, true);
  const direction = Math.sign(index - previous);
  results.dataset.direction = direction > 0 ? "left" : direction < 0 ? "right" : "none";
  replaceResults(results, incoming, direction, animate && !!summary);
  return true;
}

export function initMobileHome(navigate) {
  let gesture = null, suppressClickUntil = 0;
  window.addEventListener("resize", layoutMobileHome);
  document.fonts?.ready.then(layoutMobileHome);
  document.addEventListener("pointerdown", event => {
    const owner = event.target.closest(".mobile-group-results");
    if (!mobile() || event.pointerType !== "touch" || !event.isPrimary || !owner || event.target.closest("button,input,select,textarea")) return;
    gesture = { x: event.clientX, y: event.clientY, at: performance.now(), id: event.pointerId, owner };
  });
  document.addEventListener("pointermove", event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX - gesture.x), dy = Math.abs(event.clientY - gesture.y);
    if (dy > 12 && dy > dx * 1.2) { gesture = null; return; }
    if (dx > 12 && dx > dy * 1.4) {
      try { gesture.owner.setPointerCapture(event.pointerId); } catch {}
    }
  });
  document.addEventListener("pointercancel", () => { gesture = null; });
  document.addEventListener("pointerup", event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const start = gesture; gesture = null;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (performance.now() - start.at > 900 || Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const nav = document.querySelector(".mobile-view-switcher");
    if (!nav || !mobile()) return;
    const current = Number(nav.dataset.index || 0), next = Math.min(3, Math.max(0, current + (dx < 0 ? 1 : -1)));
    suppressClickUntil = performance.now() + 400;
    if (next !== current) navigate("/?view=" + categories[next]);
  });
  document.addEventListener("click", event => {
    if (performance.now() < suppressClickUntil && event.target.closest(".mobile-group-results")) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, true);
}
