// Loads app.js against a minimal fake page, so its data handling can be tested without a browser.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

function fakeElement() {
  return {
    value: "",
    append() {},
    replaceChildren() {},
    addEventListener() {},
    elements: { status: { append() {} } },
  };
}

function loadApp(stored) {
  const data = new Map(Object.entries(stored || {}));
  const context = vm.createContext({
    document: { getElementById: fakeElement, createElement: fakeElement },
    localStorage: {
      getItem: (key) => (data.has(key) ? data.get(key) : null),
      setItem: (key, value) => data.set(key, String(value)),
    },
  });
  vm.runInContext(source, context);
  // Values are copied out as JSON so they compare cleanly across the sandbox boundary.
  const run = (code) => {
    const json = vm.runInContext(`JSON.stringify(${code})`, context);
    return json === undefined ? undefined : JSON.parse(json);
  };
  return { run, data };
}

test("clean() rejects entries without a company and role", () => {
  const { run } = loadApp();
  assert.strictEqual(run(`clean({ company: "Acme" })`), null);
  assert.strictEqual(run(`clean({ company: "  ", role: "Dev" })`), null);
  assert.strictEqual(run(`clean(null)`), null);
});

test("clean() trims text, drops unknown fields and fixes a bad status", () => {
  const { run } = loadApp();
  const job = run(`clean({ company: " Acme ", role: "Dev", status: "Nope", extra: 1, salary: 5 })`);
  assert.strictEqual(job.company, "Acme");
  assert.strictEqual(job.status, "Wishlist");
  assert.strictEqual(job.salary, "");
  assert.ok(!("extra" in job));
});

test("a follow-up is due from its date onwards, unless rejected", () => {
  const { run } = loadApp();
  assert.strictEqual(run(`isDue({ followUp: today(), status: "Applied" })`), true);
  assert.strictEqual(run(`isDue({ followUp: today(1), status: "Applied" })`), false);
  assert.strictEqual(run(`isDue({ followUp: today(-1), status: "Rejected" })`), false);
  assert.strictEqual(run(`isDue({ followUp: "", status: "Applied" })`), false);
});

test("moving a job to Applied records the date", () => {
  const stored = JSON.stringify([{ id: "a", company: "Acme", role: "Dev" }]);
  const { run, data } = loadApp({ "job-tracker-v1": stored });
  run(`move("a", "Applied")`);
  const [job] = JSON.parse(data.get("job-tracker-v1"));
  assert.strictEqual(job.status, "Applied");
  assert.strictEqual(job.applied, run(`today()`));
});

test("unreadable saved data is kept as a backup", () => {
  const { run, data } = loadApp({ "job-tracker-v1": "{broken" });
  assert.deepStrictEqual(run(`jobs`), []);
  assert.strictEqual(data.get("job-tracker-v1-backup"), "{broken");
});

test("sample data is valid and has one follow-up due", () => {
  const { run } = loadApp();
  assert.strictEqual(run(`sampleJobs().filter(Boolean).length`), 6);
  assert.strictEqual(run(`sampleJobs().filter(isDue).length`), 1);
});
