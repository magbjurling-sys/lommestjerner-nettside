(() => {
  const header = document.querySelector("header");
  const button = document.getElementById("ofh-burger");
  const menu = document.getElementById("ofh-nav");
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
  window.matchMedia("(max-width: 70rem)").addEventListener("change", close);
  // Without scripting the navigation wraps in the page and all links remain reachable.
  header.classList.add("ofh-ready");

  const progress = document.getElementById("ofh-prog");
  const updateProgress = () => {
    const { scrollHeight, clientHeight, scrollTop } = document.documentElement;
    const fraction = scrollTop / Math.max(1, scrollHeight - clientHeight);
    progress.style.width = Math.min(100, Math.max(0, fraction * 100)) + "%";
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  // The 3.9 media files are part of the hosted site only. Leave the local
  // examples and video links intact when the media are unavailable.
  if (!["lommestjerner.no", "www.lommestjerner.no", "ourfamilyhub.no", "www.ourfamilyhub.no"].includes(location.hostname)) return;
  for (const example of document.querySelectorAll("[data-photo]")) {
    const image = new Image();
    image.alt = example.dataset.alt;
    image.addEventListener("load", () => example.replaceWith(image));
    image.src = example.dataset.photo;
  }
  const template = document.getElementById("ofh-video");
  const video = template.content.querySelector("video");
  video.addEventListener("error", () => video.remove());
  template.replaceWith(video);
})();
