// The page is complete without this file. It adds the theme button,
// the typed line in the hero, the project filter and the scroll motion.

const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Theme button: follows the device until the visitor chooses.
const themeButton = document.querySelector("#theme");
const deviceDark = window.matchMedia("(prefers-color-scheme: dark)");

function isDark() {
  return root.dataset.theme ? root.dataset.theme === "dark" : deviceDark.matches;
}

function labelThemeButton() {
  themeButton.textContent = isDark() ? "Light" : "Dark";
  themeButton.setAttribute("aria-label", isDark() ? "Light mode" : "Dark mode");
}

themeButton.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
  labelThemeButton();
});

deviceDark.addEventListener("change", labelThemeButton);
themeButton.hidden = false;
labelThemeButton();

// Typed line: runs through the phrases once, then rests on the last one.
const typed = document.querySelector("#typed");
const phrases = [
  "REST APIs and microservices.",
  "chatbots that hand off to people.",
  "RAG assistants that cite sources.",
];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function typePhrases() {
  typed.classList.add("typing");
  for (const [index, phrase] of phrases.entries()) {
    for (let length = 0; length <= phrase.length; length += 1) {
      typed.textContent = phrase.slice(0, length);
      await wait(42);
    }
    if (index === phrases.length - 1) break;
    await wait(1100);
    for (let length = phrase.length; length >= 0; length -= 1) {
      typed.textContent = phrase.slice(0, length);
      await wait(16);
    }
  }
  typed.classList.remove("typing");
}

if (!reduceMotion) typePhrases();

// Project filter.
const filters = document.querySelector("#filters");
const projects = [...document.querySelectorAll(".project")];
const filterStatus = document.querySelector("#filter-status");

filters.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const skill = button.dataset.skill;
  for (const other of filters.querySelectorAll("button")) {
    other.setAttribute("aria-pressed", String(other === button));
  }

  let shown = 0;
  for (const project of projects) {
    const matches = skill === "all" || project.dataset.skills.split(",").includes(skill);
    project.hidden = !matches;
    if (matches) shown += 1;
  }
  filterStatus.textContent =
    skill === "all"
      ? `Showing all ${shown} projects`
      : `Showing ${shown} of ${projects.length} projects that use ${skill}`;
});
filters.hidden = false;

// Scroll motion: only sections still below the screen are moved.
if (!reduceMotion && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("waiting");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  for (const element of document.querySelectorAll("[data-reveal]")) {
    if (element.getBoundingClientRect().top < window.innerHeight) continue;
    element.classList.add("waiting");
    observer.observe(element);
  }
}
