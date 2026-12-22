"use strict";

// Only collapse navigation after the enhancement is initialized. Without JS,
// every navigation link remains visible and every page is fully readable.
const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#site-nav");

if (menuButton && navigation) {
  const mobile = window.matchMedia("(max-width: 720px)");
  let navigationHadFocus = false;
  document.addEventListener("focusin", (event) => {
    // Browsers may blur a hidden link to <body> before dispatching a media-query
    // change. Retain its previous focus location until a real destination wins.
    if (event.target !== document.body) {
      navigationHadFocus = navigation.contains(event.target);
    }
  });
  const setMenu = (open, returnFocus = false) => {
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.querySelector("span").textContent = open ? "−" : "+";
    navigation.classList.toggle("is-open", open);
    if (returnFocus) menuButton.focus();
  };

  menuButton.hidden = false;
  document.documentElement.classList.add("menu-ready");
  menuButton.addEventListener("click", () => {
    setMenu(menuButton.getAttribute("aria-expanded") !== "true");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      setMenu(false, true);
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) {
      navigationHadFocus = false;
      setMenu(false);
    }
  });
  navigation.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || !mobile.matches) return;
    setMenu(false);
    // Preserve native anchor navigation and history, but move keyboard focus out
    // of the now-hidden menu to the destination section.
    const destination = new URL(link.href);
    if (destination.pathname === window.location.pathname && destination.hash) {
      const target = document.getElementById(destination.hash.slice(1));
      if (target) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }
  });
  mobile.addEventListener("change", () => {
    const wasInMenu = navigation.contains(document.activeElement) || navigationHadFocus;
    setMenu(false, mobile.matches && wasInMenu);
  });
}

document.querySelectorAll("[data-year]").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const search = document.querySelector("#paper-search");
if (search) {
  const controls = search.closest(".archive-search");
  const entries = Array.from(document.querySelectorAll(".publication-entry"));
  const clear = controls.querySelector("button");
  const normalize = value => value.toLowerCase().normalize("NFD")
    .replace(/\p{M}/gu, "").replace(/\p{Pd}/gu, "-")
    .replace(/https?:\/\/(?:dx\.)?doi\.org\//g, "");
  const searchable = entries.map(entry => normalize(entry.closest("section").querySelector("h2").textContent + " " + Array.from(entry.children)
    .filter(child => !child.classList.contains("citation-tools"))
    .map(child => child.textContent).join(" ")));
  const sections = document.querySelectorAll(".archive-section");
  const filter = () => {
    const terms = normalize(search.value).trim().split(/\s+/);
    let count = 0;
    for (const [index, entry] of entries.entries()) {
      entry.hidden = !terms.every(term => searchable[index].includes(term));
      if (!entry.hidden) count++;
    }
    for (const section of sections) {
      const matches = section.querySelectorAll(".publication-entry:not([hidden])").length;
      const link = document.querySelector(`.archive-nav a[href="#${section.id}"]`);
      section.hidden = link.hidden = !matches;
      link.querySelector("span").textContent = `(${matches})`;
    }
    document.querySelector(".archive-nav").hidden = !count;
    clear.hidden = !search.value;
    controls.querySelector("[role=status]").textContent = count
      ? `${count} of ${entries.length} records`
      : "No matches. Try fewer words or a different year.";
  };
  clear.addEventListener("click", () => {
    search.value = "";
    filter();
    search.focus();
  });
  controls.hidden = false;
  search.addEventListener("input", filter);
  window.addEventListener("hashchange", () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.hidden) {
      search.value = "";
      filter();
      target.scrollIntoView();
    }
  });
  filter();
}

if (navigator.clipboard?.writeText) {
  document.querySelectorAll(".bibtex").forEach(details => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Copy BibTeX";
    button.setAttribute("aria-live", "polite");
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(details.querySelector("pre").textContent);
        button.textContent = "Copied";
      } catch {
        details.open = true;
        button.textContent = "Select citation to copy manually";
      }
      setTimeout(() => { button.textContent = "Copy BibTeX"; }, 2500);
    });
    details.after(button);
  });
}
