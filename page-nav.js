const pageMenuToggle = document.querySelector(".menu-toggle");
const pageMainNav = document.querySelector(".main-nav");

pageMenuToggle.addEventListener("click", () => {
  const expanded = pageMenuToggle.getAttribute("aria-expanded") !== "true";
  pageMenuToggle.setAttribute("aria-expanded", String(expanded));
  pageMainNav.classList.toggle("open", expanded);
});

pageMainNav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    pageMainNav.classList.remove("open");
    pageMenuToggle.setAttribute("aria-expanded", "false");
  });
});
