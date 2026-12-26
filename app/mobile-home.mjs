const categories = ["all", "trips", "flats", "settled"];
const mobile = () => matchMedia("(max-width: 768px)").matches;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function updateMobileHome(buildHome) {
  const home = document.querySelector(".mobile-home");
  if (!mobile() || location.pathname !== "/" || !home) return false;
  const nav = home.querySelector(".mobile-view-switcher"), results = home.querySelector(".mobile-group-results");
  if (!nav || !results) return false;
  const index = Math.max(0, categories.indexOf(new URLSearchParams(location.search).get("view") || "all"));
  const previous = Number(nav.dataset.index || 0);
  const template = document.createElement("template");
  template.innerHTML = buildHome();
  const incoming = template.content.querySelector(".mobile-group-results");
  if (!incoming) return false;
  nav.dataset.index = String(index);
  nav.style.setProperty("--mobile-tab-index", index);
  for (const [i, link] of [...nav.querySelectorAll("a")].entries()) {
    link.classList.toggle("active", i === index);
    if (i === index) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
  }
  const active = nav.querySelector("a.active");
  if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
  results.getAnimations().forEach(animation => animation.cancel());
  results.innerHTML = incoming.innerHTML;
  results.dataset.direction = index > previous ? "left" : index < previous ? "right" : "none";
  if (index !== previous && !reduced()) results.animate([
    { opacity: 0, transform: `translateX(${index > previous ? 20 : -20}px)` },
    { opacity: 1, transform: "translateX(0)" },
  ], { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  return true;
}

export function initMobileHome(navigate) {
  let gesture = null, suppressClickUntil = 0;
  document.addEventListener("pointerdown", event => {
    if (!mobile() || event.pointerType !== "touch" || !event.isPrimary || !event.target.closest(".mobile-group-results") || event.target.closest("button,input,select,textarea")) return;
    gesture = { x: event.clientX, y: event.clientY, at: performance.now(), id: event.pointerId };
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
