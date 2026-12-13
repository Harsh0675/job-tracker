const STATUSES = ["Wishlist", "Applied", "Interview", "Offer", "Rejected"];
const FIELDS = ["company", "role", "status", "applied", "followUp", "link", "salary", "notes"];
const KEY = "job-tracker-v1";

const $ = (id) => document.getElementById(id);
const form = $("form");
const dialog = $("dialog");
let editingId = null;
let jobs = load();

// Keeps only known fields, so a hand-edited or imported file cannot break the board.
function clean(raw) {
  if (!raw || typeof raw !== "object") return null;
  const job = { id: typeof raw.id === "string" ? raw.id : newId() };
  for (const f of FIELDS) job[f] = typeof raw[f] === "string" ? raw[f].trim() : "";
  if (!job.company || !job.role) return null;
  if (!STATUSES.includes(job.status)) job.status = STATUSES[0];
  return job;
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]").map(clean).filter(Boolean);
  } catch {
    // Keep the unreadable data aside instead of overwriting it on the next save.
    localStorage.setItem(KEY + "-backup", localStorage.getItem(KEY));
    return [];
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(jobs));
}

// Local date as YYYY-MM-DD, shifted by a number of days.
function today(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isDue(job) {
  return job.followUp !== "" && job.followUp <= today() && job.status !== "Rejected";
}

// Made-up entries. Dates are relative to today so one follow-up always shows as due.
function sampleJobs() {
  return [
    { company: "Northwind Labs", role: "Frontend Developer Intern", status: "Wishlist", notes: "Applications close soon." },
    { company: "Bluepeak Systems", role: "Software Engineer", status: "Applied", applied: today(-10), followUp: today(-1) },
    { company: "Cedar Analytics", role: "Data Analyst Intern", status: "Applied", applied: today(-3), followUp: today(4) },
    { company: "Lumen Works", role: "Full Stack Developer", status: "Interview", applied: today(-18), followUp: today(2), notes: "Technical round next." },
    { company: "Harbor Cloud", role: "Backend Developer", status: "Offer", applied: today(-35), salary: "8 LPA" },
    { company: "Quartz Digital", role: "Web Developer", status: "Rejected", applied: today(-25) },
  ].map((job, i) => clean({ ...job, id: `sample-${i}` }));
}

const isSample = (job) => job.id.startsWith("sample-");

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function move(id, status) {
  const job = jobs.find((j) => j.id === id);
  if (!job || job.status === status) return;
  job.status = status;
  if (status === "Applied" && !job.applied) job.applied = today();
  save();
  render();
}

function card(job) {
  const node = el("article", { className: "card", draggable: true },
    el("strong", { textContent: job.company }),
    el("div", { textContent: job.role }));

  if (job.salary) node.append(el("div", { className: "meta", textContent: job.salary }));
  if (job.applied) node.append(el("div", { className: "meta", textContent: `Applied ${job.applied}` }));
  if (job.followUp) {
    const due = isDue(job);
    node.append(el("div", {
      className: due ? "meta due" : "meta",
      textContent: due ? `Follow-up due ${job.followUp}` : `Follow up ${job.followUp}`,
    }));
  }

  const select = el("select", { ariaLabel: `Status for ${job.company}` },
    ...STATUSES.map((s) => el("option", { textContent: s })));
  select.value = job.status;
  select.addEventListener("change", () => move(job.id, select.value));

  const edit = el("button", { type: "button", textContent: "Edit" });
  edit.addEventListener("click", () => openForm(job));

  const controls = el("div", { className: "controls" }, select, edit);
  if (/^https?:\/\//i.test(job.link)) {
    controls.append(el("a", { href: job.link, target: "_blank", rel: "noopener noreferrer", textContent: "Posting" }));
  }
  node.append(controls);

  node.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", job.id));
  return node;
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const shown = jobs.filter((j) => `${j.company} ${j.role} ${j.notes}`.toLowerCase().includes(q));

  $("board").replaceChildren(...STATUSES.map((status) => {
    const list = shown
      .filter((j) => j.status === status)
      .sort((a, b) => (a.followUp || "9999").localeCompare(b.followUp || "9999"));
    const column = el("section", { className: "column" },
      el("h3", {}, el("span", { textContent: status }), el("span", { textContent: list.length })),
      ...list.map(card));
    column.addEventListener("dragover", (e) => { e.preventDefault(); column.classList.add("over"); });
    column.addEventListener("dragleave", (e) => {
      if (!column.contains(e.relatedTarget)) column.classList.remove("over");
    });
    column.addEventListener("drop", (e) => {
      e.preventDefault();
      column.classList.remove("over");
      move(e.dataTransfer.getData("text/plain"), status);
    });
    return column;
  }));

  const due = jobs.filter(isDue).length;
  $("summary").textContent = jobs.length
    ? `${jobs.length} application${jobs.length === 1 ? "" : "s"}, ${due} follow-up${due === 1 ? "" : "s"} due`
    : "No applications yet. Select “Add application” to start.";
  $("sample").hidden = jobs.length > 0;
  $("clear-sample").hidden = !jobs.some(isSample);
}

function openForm(job) {
  editingId = job ? job.id : null;
  form.reset();
  if (job) for (const f of FIELDS) form.elements[f].value = job[f];
  $("dialog-title").textContent = job ? "Edit application" : "Add application";
  $("delete").hidden = !job;
  dialog.showModal();
}

form.elements.status.append(...STATUSES.map((s) => el("option", { textContent: s })));

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const job = clean({ ...Object.fromEntries(new FormData(form)), id: editingId ?? newId() });
  if (!job) return alert("Company and role cannot be blank.");
  const index = jobs.findIndex((j) => j.id === job.id);
  if (index < 0) jobs.push(job);
  else jobs[index] = job;
  save();
  dialog.close();
  render();
});

$("add").addEventListener("click", () => openForm(null));
$("cancel").addEventListener("click", () => dialog.close());
$("search").addEventListener("input", render);

$("sample").addEventListener("click", () => {
  jobs = sampleJobs();
  save();
  render();
});

$("clear-sample").addEventListener("click", () => {
  if (!confirm("Remove all sample entries, including any you edited?")) return;
  jobs = jobs.filter((j) => !isSample(j));
  save();
  render();
});

$("delete").addEventListener("click", () => {
  if (!confirm("Delete this application?")) return;
  jobs = jobs.filter((j) => j.id !== editingId);
  save();
  dialog.close();
  render();
});

$("export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(jobs, null, 2)], { type: "application/json" });
  const link = el("a", { href: URL.createObjectURL(blob), download: `job-applications-${today()}.json` });
  link.click();
  URL.revokeObjectURL(link.href);
});

$("import").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const incoming = JSON.parse(await file.text()).map(clean).filter(Boolean);
    // Merge by id: imported entries update matches and nothing else is removed.
    const merged = new Map(jobs.map((j) => [j.id, j]));
    for (const job of incoming) merged.set(job.id, job);
    jobs = [...merged.values()];
    save();
    render();
    alert(`Imported ${incoming.length} application(s).`);
  } catch {
    alert("That file is not a valid export.");
  }
});

render();
