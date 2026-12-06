const stage = document.querySelector("#stage");
const viewport = document.querySelector("#viewport");
const slides = [...stage.querySelectorAll(".slide")];
const notes = new Map((window.LAMB_NOTES ?? []).map(note => [note.id, note]));
const builds = slides.map(slide => {
  const items = [...slide.querySelectorAll("[data-step]")].map(element => ({
    element, step: Number(element.dataset.step),
  }));
  return { items, last: Math.max(0, ...items.map(item => item.step)) };
});

const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const counter = document.querySelector("#counter");
const stepCounter = document.querySelector("#step-counter");
const fullscreen = document.querySelector("#fullscreen");
const indexRoot = document.querySelector("#slide-index");
const indexPanel = document.querySelector("#index-panel");
const notesPanel = document.querySelector("#notes-panel");
const imagePanel = document.querySelector("#image-panel");
const trailerPanel = document.querySelector("#trailer-panel");
const playTrailer = document.querySelector("#play-trailer");
const videoSlot = document.querySelector("#video-slot");
const notePrevious = document.querySelector("#note-previous");
const noteNext = document.querySelector("#note-next");
const noteLanguages = [...document.querySelectorAll("[data-language]")];

const readingOrder = slides.map(slide => {
  const heading = slide.querySelector("h1").cloneNode(true);
  heading.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith(" "));
  return heading.textContent.trim();
});
readingOrder[0] = "Trailer";

let activeIndex = -1;
let activeStep = 0;
let noteLanguage = "en";

function fitStage() {
  const scale = Math.min(viewport.clientWidth / 1600, viewport.clientHeight / 900);
  stage.style.setProperty("--scale", scale);
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function updateNotes() {
  const note = notes.get(slides[activeIndex].id);
  const title = note?.title ?? readingOrder[activeIndex];
  const heading = document.querySelector("#note-heading");
  const meta = document.querySelector("#note-meta");
  const body = document.querySelector("#note-body");
  heading.textContent = title;
  meta.textContent = activeIndex === 0
    ? "3:00 trailer · Outside the timed presentation"
    : `Speaker ${note?.speaker ?? ""} · ${note?.seconds === 0 ? "Part transition" : formatTime(note?.seconds ?? 0)} · Slide ${activeIndex} of ${slides.length - 1}`;
  body.lang = noteLanguage === "zh" ? "zh-Hans" : "en";
  const lines = (note?.[noteLanguage] ?? "").split(/\n+/).filter(Boolean);
  body.replaceChildren(...lines.map(line => {
    const p = document.createElement("p");
    p.textContent = line;
    return p;
  }));
  noteLanguages.forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.language === noteLanguage));
  });
  notePrevious.disabled = activeIndex === 0;
  noteNext.disabled = activeIndex === slides.length - 1;
}

function showStep(step, animate = false) {
  const build = builds[activeIndex];
  activeStep = step;
  if (build.last) slides[activeIndex].dataset.buildStep = String(step);
  for (const item of build.items) {
    const revealed = item.step <= step;
    item.element.toggleAttribute("data-revealed", revealed);
    item.element.toggleAttribute("inert", !revealed);
    item.element.toggleAttribute("data-build-enter", animate && item.step === step);
  }

  stepCounter.hidden = build.last === 0;
  stepCounter.textContent = build.last ? `Step ${step + 1}/${build.last + 1}` : "";
  const nextLabel = step < build.last ? "Next step" : "Next slide";
  const previousLabel = step > 0 ? "Previous step" : "Previous slide";
  next.setAttribute("aria-label", nextLabel);
  previous.setAttribute("aria-label", previousLabel);
  next.title = `${nextLabel} (→)`;
  previous.title = `${previousLabel} (←)`;
  previous.disabled = activeIndex === 0 && step === 0;
  next.disabled = activeIndex === slides.length - 1 && step === build.last;
}

function renderSlide(index, step = builds[index].last) {
  activeIndex = index;
  showStep(step);
  slides.forEach((slide, position) => { slide.hidden = position !== activeIndex; });
  [...indexRoot.querySelectorAll("button")].forEach((button, position) => {
    button.setAttribute("aria-current", String(position === activeIndex));
  });
  counter.textContent = activeIndex === 0
    ? "Trailer"
    : `${String(activeIndex).padStart(2, "0")} / ${slides.length - 1}`;
  document.title = `${readingOrder[activeIndex]} · The Last Lamb`;
  updateNotes();
}

function followHash() {
  const key = location.hash.slice(1);
  const index = slides.findIndex(slide => slide.id === key);
  const resolved = index < 0 ? 0 : index;
  if (resolved === activeIndex) return;
  [imagePanel, trailerPanel].filter(panel => panel.open).forEach(panel => panel.close());
  renderSlide(resolved);
}

function go(index, step) {
  if (index < 0 || index >= slides.length || index === activeIndex) return;
  const hash = `#${slides[index].id}`;
  try {
    history.pushState(null, "", hash);
  } catch {
    location.hash = hash;
  }
  renderSlide(index, step);
}

function advance() {
  if (activeStep < builds[activeIndex].last) showStep(activeStep + 1, true);
  else go(activeIndex + 1, 0);
}

function retreat() {
  if (activeStep > 0) showStep(activeStep - 1);
  else go(activeIndex - 1);
}

function showPanel(panel) {
  if (!panel.open) panel.showModal();
}

function showImage(src, alt, caption) {
  const detail = document.querySelector("#detail-img");
  detail.src = src;
  detail.alt = alt;
  document.querySelector("#detail-caption").textContent = caption;
  showPanel(imagePanel);
}

function updatePresentationView() {
  fitStage();
  const native = Boolean(document.fullscreenElement);
  const fitted = document.body.classList.contains("presentation-mode");
  fullscreen.textContent = native ? "Exit fullscreen" : fitted ? "Exit view" : "Fullscreen";
  fullscreen.setAttribute("aria-label", native ? "Exit fullscreen" : fitted ? "Exit presentation view" : "Enter fullscreen");
}

async function toggleFullscreen() {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  if (document.body.classList.contains("presentation-mode")) {
    document.body.classList.remove("presentation-mode");
    updatePresentationView();
    return;
  }
  try {
    await document.body.requestFullscreen();
  } catch {
    document.body.classList.add("presentation-mode");
    updatePresentationView();
  }
}

function launchTrailer(event) {
  if (location.protocol === "file:" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const id = new URL(playTrailer.href).searchParams.get("v");
  const embed = new URL(`https://www.youtube.com/embed/${id}`);
  embed.search = new URLSearchParams({ autoplay: "1", rel: "0", origin: location.origin });
  const frame = document.createElement("iframe");
  frame.title = "The Last Lamb official trailer";
  frame.src = embed.href;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  videoSlot.replaceChildren(frame);
  showPanel(trailerPanel);
}

slides.forEach((slide, index) => {
  const li = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  const number = document.createElement("span");
  number.textContent = index === 0 ? "3:00" : String(index).padStart(2, "0");
  button.append(number, readingOrder[index]);
  button.addEventListener("click", () => {
    indexPanel.close();
    go(index);
  });
  li.append(button);
  indexRoot.append(li);
});

stage.querySelectorAll("img[data-zoom]").forEach(img => {
  const button = document.createElement("button");
  const figure = img.closest("figure");
  const caption = figure?.querySelector("figcaption")?.textContent.trim() || img.alt;
  button.type = "button";
  button.className = "zoom";
  button.setAttribute("aria-label", `Enlarge image: ${img.alt}`);
  img.replaceWith(button);
  button.append(img);
  button.addEventListener("click", () => showImage(img.currentSrc || img.src, img.alt, caption));
});

stage.querySelectorAll("[data-image]").forEach(button => {
  button.addEventListener("click", () => showImage(button.dataset.image, button.dataset.caption, button.dataset.caption));
});

previous.addEventListener("click", retreat);
next.addEventListener("click", advance);
notePrevious.addEventListener("click", () => go(activeIndex - 1));
noteNext.addEventListener("click", () => go(activeIndex + 1));
noteLanguages.forEach(button => {
  button.addEventListener("click", () => {
    noteLanguage = button.dataset.language;
    updateNotes();
  });
});
document.querySelector("#show-index").addEventListener("click", () => showPanel(indexPanel));
document.querySelector("#show-notes").addEventListener("click", () => showPanel(notesPanel));
playTrailer.addEventListener("click", launchTrailer);
document.querySelector("#finish-trailer").addEventListener("click", () => {
  trailerPanel.close();
  go(1);
});
trailerPanel.addEventListener("close", () => videoSlot.replaceChildren());
imagePanel.addEventListener("close", () => document.querySelector("#detail-img").removeAttribute("src"));
fullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", updatePresentationView);
document.addEventListener("keydown", event => {
  const target = event.target;
  const openPanel = document.querySelector("dialog[open]");
  if (openPanel || event.altKey || event.ctrlKey || event.metaKey ||
      (target instanceof HTMLElement && target.matches("input, textarea, select, [contenteditable='true']"))) return;

  const key = event.key.toLowerCase();
  const interactive = target instanceof HTMLElement && target.closest("button, a");
  if ((key === " " && !interactive) || key === "arrowright" || key === "pagedown") {
    if (!event.repeat) advance();
  } else if (key === "arrowleft" || key === "pageup") {
    if (!event.repeat) retreat();
  } else if (key === "home") {
    go(0);
  } else if (key === "end") {
    go(slides.length - 1);
  } else if (key === "f") {
    toggleFullscreen();
  } else if (key === "escape" && document.body.classList.contains("presentation-mode")) {
    document.body.classList.remove("presentation-mode");
    updatePresentationView();
  } else if (key === "n") {
    showPanel(notesPanel);
  } else if (key === "i") {
    showPanel(indexPanel);
  } else {
    return;
  }
  event.preventDefault();
});

new ResizeObserver(fitStage).observe(viewport);
window.addEventListener("hashchange", followHash);
window.addEventListener("popstate", followHash);
followHash();
fitStage();
