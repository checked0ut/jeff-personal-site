const select = (selector) => document.querySelector(selector);
const all = (selector) => Array.from(document.querySelectorAll(selector));
const projects = all("[data-demo]");
function showProject() {
  const hash = location.hash.slice(1);
  const current = projects.find((panel) => panel.id === hash);
  if (current || !hash || hash === "main") {
    const active = current || projects[0];
    projects.forEach((panel) => (panel.hidden = panel !== active));
    all("[data-switch]").forEach((link) => {
      if (link.hash === "#" + active.id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    if (current) {
      document.body.classList.remove("minimised");
      select("#main").scrollIntoView({ block: "start" });
    }
  }
  if (["inspiration", "content"].includes(hash)) document.getElementById(hash).open = true;
}
window.addEventListener("hashchange", showProject);
all("[data-switch]").forEach((link) =>
  link.addEventListener("click", () => {
    if (link.hash === location.hash) showProject();
  }),
);
showProject();

// A finite catalogue makes the service constraint visible without a live account.
const titles = ["Red Ridge", "Night Shift", "Low Tide", "Last Light", "Neon City"];

let next = 0,
  timer;
const deck = select(".deck");
const undo = select("#undo");
function deal() {
  deck.replaceChildren();
  for (const offset of [2, 1, 0]) {
    const index = (next + offset) % titles.length;
    const card = document.createElement("div");
    card.className = "film";
    card.style.backgroundImage = 'url("assets/art/' + index + '.webp")';
    card.setAttribute("aria-hidden", offset ? "true" : "false");
    card.innerHTML = "<small>STAN</small><b>" + titles[index] + "</b>";
    deck.append(card);
  }
}
function swipe(watched) {
  if (next === titles.length) {
    next = 0;
    select("#result").textContent = "Sample deck restarted.";
  } else {
    select("#result").textContent =
      titles[next] +
      (watched ? " watched." : " skipped.") +
      (next === titles.length - 1 ? " End of sample." : "");
    next++;
  }
  clearTimeout(timer);
  undo.disabled = !next;
  timer = setTimeout(() => {
    undo.disabled = true;
  }, 4000);
  refresh();
  if (next && next < titles.length && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    deck.lastChild.animate(
      [{ transform: "translateX(" + (watched ? "-" : "") + "24px) rotate(-6deg)" }, { transform: "none" }],
      { duration: 280, easing: "ease-out" },
    );
}
function refresh() {
  const end = next === titles.length;
  select("#skip").textContent = end ? "Start again" : "Skip";
  select("#watched").disabled = end;
  deck.hidden = end;
  select("#finished").hidden = !end;
  if (!end) deal();
}
select("#skip").onclick = () => swipe(false);
select("#watched").onclick = () => swipe(true);
undo.onclick = () => {
  clearTimeout(timer);
  next--;
  undo.disabled = true;
  select("#result").textContent = titles[next] + " restored.";
  refresh();
};
let start;
deck.onpointerdown = (e) => {
  start = e.clientX;
  deck.setPointerCapture(e.pointerId);
};
deck.onpointermove = (e) => {
  if (start === undefined) return;
  const x = Math.max(-100, Math.min(100, e.clientX - start));
  deck.lastChild.style.transform = "translateX(" + x + "px) rotate(" + x / 7 + "deg)";
};
deck.onpointercancel = () => {
  start = undefined;
  deck.lastChild.style.transform = "";
};
deck.onpointerup = (e) => {
  if (start === undefined) return;
  const delta = e.clientX - start;
  deck.onpointercancel();
  if (Math.abs(delta) > 40) swipe(delta > 0);
};
deal();

// Draw a ribbon within each event. Its endpoints mark the start and end.
for (const svg of all(".event svg")) {
  for (let n = 0; n < 32; n++) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const y = 2 + n * 3;
    path.setAttribute(
      "d",
      "M0 50 C35 " +
        y +
        " 38 " +
        (100 - y) +
        " 60 50 S102 " +
        (y - 45) +
        " 120 50 S160 " +
        (145 - y) +
        " 180 50 S210 " +
        y +
        " 240 50",
    );
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("opacity", ".74");
    svg.append(path);
  }
}
// Minutes from 8 am. The chart displays the six hours from 9 to 3.
// A meeting ending at the other start is safe.
const time = (m) => String(8 + Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const slider = select("#meeting");
function scan() {
  const t = Number(slider.value),
    from = Math.max(t, 180),
    to = Math.min(t + 90, 300);
  const clash = to > from;
  const chart = select(".chart");
  chart.style.setProperty("--start", (t - 60) / 3.6 + "%");
  chart.style.setProperty("--from", (from - 60) / 3.6 + "%");
  chart.style.setProperty("--length", Math.max(0, to - from) / 3.6 + "%");
  chart.classList.toggle("clear", !clash);
  select("#interval").textContent = time(t) + " – " + time(t + 90);
  slider.setAttribute("aria-valuetext", time(t));
  select("#duration").textContent = clash ? to - from + " min overlap" : "No overlap";
  select("#advice").textContent = clash
    ? time(from) + " to " + time(to) + " needs cover. Move the meeting or arrange care."
    : "At least one parent is free throughout both events.";
}
slider.oninput = scan;
select("#reset").onclick = () => {
  slider.value = 135;
  scan();
};
scan();

// Illustrative prompts, not model output or quotes from real people.
const prompts = [
  [
    "How many customers try to change plans, then abandon the flow to contact support?",
    "Would recovered upgrades cover the extra billing exceptions? Count refunds too.",
    "Start with one plan. What happens to a pending invoice if the customer changes halfway through the month?",
  ],
  [
    "When did someone last export a spreadsheet just to see this number?",
    "Which renewal depends on this report? Ask the account team to name one.",
    "Send a manual report twice. Does anyone notice if the third one is late?",
  ],
  [
    "Which question keeps coming up with a different answer each time?",
    "How much time will a wrong answer cost the support team to unwind?",
    "Start in draft mode. Which replies would a human have stopped from reaching a customer?",
  ],
];
const decision = select("#decision");
const lenses = all("[data-lens]");
function ask(active) {
  lenses.forEach((btn, i) => btn.setAttribute("aria-pressed", i === active ? "true" : "false"));
  select("#prompt").textContent = prompts[decision.selectedIndex][active];
}
lenses.forEach((btn, i) => (btn.onclick = () => ask(i)));
decision.onchange = () => ask(lenses.findIndex((btn) => btn.getAttribute("aria-pressed") === "true"));
ask(0);

function clock() {
  const now = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Melbourne",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
  select("#clock").textContent = "Melbourne, " + now;
}
clock();
setInterval(clock, 30000);
select("#close").onclick = () => {
  document.body.classList.add("minimised");
  select("#restore").focus({ preventScroll: true });
};
select("#restore").onclick = () => {
  document.body.classList.remove("minimised");
  select("#close").focus({ preventScroll: true });
};
