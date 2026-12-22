// The narrow-screen menu on the pages that do not load landing.js: privacy, support, updates,
// the blog and the deletion pages. Same behaviour as the menu in landing.js.
// Without scripting the header never gets "ofh-ready", so the navigation wraps in the header
// and every link stays reachable.
(() => {
  const header = document.querySelector("header");
  const button = document.getElementById("ofh-burger");
  const menu = document.getElementById("ofh-nav");
  if (!header || !button || !menu) return;
  const isOpen = () => button.getAttribute("aria-expanded") === "true";
  const close = () => button.setAttribute("aria-expanded", "false");

  button.addEventListener("click", () => button.setAttribute("aria-expanded", String(!isOpen())));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && isOpen()) {
      close();
      button.focus();
    }
  });
  document.addEventListener("click", event => {
    if (isOpen() && !button.contains(event.target)) close();
  });
  document.addEventListener("focusin", event => {
    if (isOpen() && !button.contains(event.target) && !menu.contains(event.target)) close();
  });
  window.matchMedia("(max-width: 820px)").addEventListener("change", close);
  header.classList.add("ofh-ready");
})();
