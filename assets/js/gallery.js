"use strict";

const viewer = document.querySelector(".viewer");
if (viewer.showModal) {
  const links = [...document.querySelectorAll(".photos a")];
  const photo = new Image();
  const status = viewer.querySelector("[aria-live]");
  const [closeButton, previous, next] = viewer.querySelectorAll("button");
  let index = 0;

  function show(position) {
    index = (position + links.length) % links.length;
    const link = links[index];
    photo.alt = link.querySelector("img").alt;
    photo.src = link.href;
    status.textContent = `Photo ${index + 1} of ${links.length}`;
  }

  links.forEach((link, position) => {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(position);
      viewer.querySelector(".viewer-controls").before(photo);
      viewer.showModal();
    });
  });
  closeButton.onclick = () => viewer.close();
  previous.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });
  viewer.addEventListener("click", event => {
    if (event.target === viewer) viewer.close();
  });
  let start;
  photo.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  });
  photo.addEventListener("touchend", event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(50, Math.abs(end.clientY - start.clientY))) {
      show(index + (dx < 0 ? 1 : -1));
    }
    start = null;
  });
}
