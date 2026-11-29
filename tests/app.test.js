/* ───────────────────────────────────────────────────────────────
   AshaVani – App UI & Speech/Clipboard error-handling tests
   Runs app.js inside a lightweight Node vm sandbox with DOM/API stubs
   ─────────────────────────────────────────────────────────────── */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const PARSER_SRC    = fs.readFileSync(path.join(__dirname, "../app/parser.js"), "utf8");
const STORAGE_SRC   = fs.readFileSync(path.join(__dirname, "../app/storage.js"), "utf8");
const ASSISTANT_SRC = fs.readFileSync(path.join(__dirname, "../app/assistant.js"), "utf8");
const APP_SRC       = fs.readFileSync(path.join(__dirname, "../app/app.js"), "utf8");

function makeClassList(initial) {
  const set = new Set(initial || []);
  return {
    add: (...cls) => cls.forEach(c => set.add(c)),
    remove: (...cls) => cls.forEach(c => set.delete(c)),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
      if (force) set.add(c); else set.delete(c);
      return !!force;
    },
    contains: (c) => set.has(c)
  };
}

function makeEl(id, initialClasses) {
  let _text = "";
  let _html = "";
  return {
    id,
    get textContent() { return _text; },
    set textContent(v) {
      _text = v == null ? "" : String(v);
      _html = _text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = v == null ? "" : String(v); },
    value: "",
    placeholder: "",
    checked: false,
    style: {},
    dataset: {},
    className: "",
    classList: makeClassList(initialClasses),
    children: [],
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
    appendChild(c) { this.children.push(c); },
    addEventListener() {},
    querySelectorAll() { return []; },
    onclick: null,
    onchange: null
  };
}

function bootApp(overrides = {}) {
  const elements = new Map();
  const ids = [
    "error-banner", "error-text", "error-close",
    "noise-banner", "noise-text", "noise-close",
    "online-badge", "visits-heading", "visits-list", "drafts-list",
    "helper-text", "listening-text", "listening-label",
    "quick-input", "quick-input-row", "type-toggle", "quick-submit",
    "no-visits-text", "waveform", "mic-btn", "lang-select",
    "tab-visits-btn", "tab-drafts-btn", "tab-visits", "tab-drafts",
    "btn-confirm", "btn-reject", "review-overlay", "review-sheet",
    "review-fields", "review-risk-banner", "btn-review-sms",
    "btn-close-summary", "summary-overlay", "summary-drawer",
    "summary-title", "summary-stats", "btn-export-csv", "btn-export-fhir",
    "manual-close", "manual-modal-bg", "manual-modal", "btn-manual-save",
    "sms-close", "sms-modal-bg", "sms-modal", "sms-preview", "btn-sms-open", "btn-sms-copy",
    "btn-settings", "settings-close", "settings-modal-bg", "settings-modal", "sim-offline",
    "test-toggle", "test-buttons", "speaking-box", "speaking-text",
    "transcript-box", "transcript-text"
  ];
  for (const id of ids) {
    const cls = (id === "error-banner" || id === "noise-banner" || id === "test-buttons") ? ["hidden"] : [];
    elements.set(id, makeEl(id, cls));
  }
  elements.get("lang-select").value = "hinglish";

  const mockStoreData = {};
  const mockLocalStorage = {
    getItem: (k) => (k in mockStoreData ? mockStoreData[k] : null),
    setItem: (k, v) => { mockStoreData[k] = String(v); },
    removeItem: (k) => { delete mockStoreData[k]; }
  };

  const timers = [];
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    Date, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Promise, encodeURIComponent,
    localStorage: mockLocalStorage,
    navigator: { onLine: true, ...(overrides.navigator || {}) },
    document: {
      readyState: "complete",
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, makeEl(id));
        return elements.get(id);
      },
      createElement(tag) { return makeEl(tag); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {}
    },
    addEventListener() {}
  };
  sandbox.window = sandbox;
  Object.assign(sandbox, overrides.window || {});

  vm.createContext(sandbox);
  vm.runInContext(PARSER_SRC, sandbox);
  vm.runInContext(STORAGE_SRC, sandbox);
  vm.runInContext(ASSISTANT_SRC, sandbox);
  vm.runInContext(APP_SRC, sandbox);

  return { sandbox, elements, timers };
}

describe("error handling — SpeechRecognition, TTS, Clipboard, Export UI", function () {

  it("shows error banner and quick text input when SpeechRecognition is unsupported", function () {
    const { elements } = bootApp();
    elements.get("mic-btn").onclick();

    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.match(elements.get("error-text").textContent, /supported/i);
    assert.equal(elements.get("type-toggle").style.display, "none");
    assert.equal(elements.get("quick-input-row").style.display, "");
  });

  it("shows error banner and quick text input when microphone permission is denied", async function () {
    function FakeRec() {}
    const denied = Object.assign(new Error("Permission denied"), { name: "NotAllowedError" });
    const { elements } = bootApp({
      window: { SpeechRecognition: FakeRec },
      navigator: {
        mediaDevices: { getUserMedia: () => Promise.reject(denied) }
      }
    });

    elements.get("mic-btn").onclick();
    await new Promise(r => setTimeout(r, 10));

    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.match(elements.get("error-text").textContent, /permission was denied/i);
    assert.equal(elements.get("quick-input-row").style.display, "");
  });

  it("handles SpeechRecognition network error and resets mic UI", async function () {
    let recInstance = null;
    function FakeRec() {
      recInstance = this;
      this.start = () => {};
      this.stop = () => {};
    }
    const { elements } = bootApp({
      window: { SpeechRecognition: FakeRec },
      navigator: {
        mediaDevices: { getUserMedia: () => Promise.resolve({ getTracks: () => [] }) }
      }
    });

    elements.get("mic-btn").onclick();
    await new Promise(r => setTimeout(r, 10));
    assert.ok(recInstance, "SpeechRecognition should be instantiated");
    assert.equal(elements.get("mic-btn").className, "mic-btn recording");

    recInstance.onerror({ error: "network" });
    assert.equal(elements.get("mic-btn").className, "mic-btn idle");
    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.match(elements.get("error-text").textContent, /network/i);
    assert.equal(elements.get("quick-input-row").style.display, "");
  });

  it("recovers cleanly when SpeechSynthesis throws or triggers onerror", async function () {
    let lastUtter = null;
    function FakeUtterance(text) { this.text = text; }
    const { elements } = bootApp({
      window: {
        SpeechSynthesisUtterance: FakeUtterance,
        speechSynthesis: {
          cancel() {},
          getVoices() { return []; },
          speak(u) {
            lastUtter = u;
            if (typeof u.onerror === "function") u.onerror({ error: "synthesis-failed" });
          }
        }
      }
    });

    // Trigger readback via Scenario 1
    const btn = makeEl("test-1");
    btn.dataset = { scenario: "1" };
    // Directly invoke quick-input to trigger processTranscript -> speak
    elements.get("quick-input").value = "Sunita Devi, Ward 4, 7 mahina. BP 120 by 80.";
    elements.get("quick-submit").onclick();
    await new Promise(r => setTimeout(r, 10));

    assert.ok(lastUtter, "speak should create an utterance");
    assert.equal(elements.get("speaking-box").style.display, "none");
  });

  it("shows error banner when SMS copy fails and keeps SMS modal open", async function () {
    const { elements } = bootApp({
      navigator: {
        clipboard: { writeText: () => Promise.reject(new Error("Denied")) }
      }
    });

    elements.get("sms-modal").classList.add("open");
    elements.get("btn-sms-copy").onclick();
    await new Promise(r => setTimeout(r, 10));

    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.match(elements.get("error-text").textContent, /copy sms/i);
    assert.equal(elements.get("sms-modal").classList.contains("open"), true);
  });

  it("shows error banner when exporting CSV or FHIR with no recorded visits", function () {
    const { elements } = bootApp();

    elements.get("btn-export-csv").onclick();
    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.match(elements.get("error-text").textContent, /visits/i);

    elements.get("error-close").onclick();
    assert.equal(elements.get("error-banner").classList.contains("hidden"), true);

    elements.get("btn-export-fhir").onclick();
    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.match(elements.get("error-text").textContent, /visits/i);
  });

  it("handles language switching safely even when #no-visits-text is not in the DOM", function () {
    const { sandbox, elements } = bootApp();
    const origGetById = sandbox.document.getElementById.bind(sandbox.document);
    sandbox.document.getElementById = (id) => (id === "no-visits-text" ? null : origGetById(id));

    const langEl = elements.get("lang-select");
    langEl.value = "tenglish";
    assert.doesNotThrow(() => langEl.onchange.call(langEl));
    assert.equal(elements.get("helper-text").textContent, "Maatladi save cheyyandi");
  });

  it("switches cleanly across the three supported languages and updates UI and error strings", function () {
    const { elements } = bootApp();
    const langEl = elements.get("lang-select");
    const langs = [
      ["hinglish", "Bol kar darj karein", /supported nahi/i],
      ["tenglish", "Maatladi save cheyyandi", /support ledu/i],
      ["english", "Speak to record", /not supported/i]
    ];
    for (const [code, expectedHelper, expectedErr] of langs) {
      langEl.value = code;
      assert.doesNotThrow(() => langEl.onchange.call(langEl));
      assert.equal(elements.get("helper-text").textContent, expectedHelper);

      elements.get("mic-btn").onclick();
      assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
      assert.match(elements.get("error-text").textContent, expectedErr);
      elements.get("error-close").onclick();
    }
  });

  it("processes and saves the plain English sample visit end to end", function () {
    const { elements } = bootApp();
    const langEl = elements.get("lang-select");
    langEl.value = "english";
    langEl.onchange.call(langEl);

    elements.get("quick-input").value =
      "Sunita Devi, Ward 4, seven months pregnant, BP 140 over 90, swelling in both feet, iron tablets given, next visit Friday.";
    elements.get("quick-submit").onclick();

    assert.equal(elements.get("review-sheet").classList.contains("open"), true);
    assert.ok(elements.get("review-fields").innerHTML.includes("Sunita Devi"));
    assert.ok(elements.get("review-fields").innerHTML.includes("7 months"));
    assert.ok(elements.get("review-fields").innerHTML.includes("140 / 90"));
    assert.ok(elements.get("review-risk-banner").innerHTML.includes("High BP + Swelling"));

    elements.get("btn-confirm").onclick();
    assert.ok(elements.get("visits-list").innerHTML.includes("Sunita Devi"));
    assert.ok(elements.get("visits-list").innerHTML.includes("7 months"));
  });

  it("lists strictly three options in index.html #lang-select", function () {
    const html = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");
    const selectMatch = html.match(/<select[^>]*id="lang-select"[^>]*>([\s\S]*?)<\/select>/);
    assert.ok(selectMatch, "#lang-select should exist in index.html");
    const values = [...selectMatch[1].matchAll(/<option\s+value="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(values, ["hinglish", "tenglish", "english"]);
  });

  it("places secondary components in #sidebar and keeps #mic-btn + heading on home, with working sidebar toggle", function () {
    const html = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");
    const sidebarStart = html.indexOf('<aside id="sidebar"');
    const sidebarEnd = html.indexOf("</aside>");
    assert.ok(sidebarStart !== -1 && sidebarEnd !== -1, "#sidebar aside should exist");
    const sidebarHtml = html.slice(sidebarStart, sidebarEnd);
    const mainHtml = html.slice(html.indexOf('<main class="home-main"'), html.indexOf("</main>"));

    assert.ok(mainHtml.includes('id="mic-btn"'), "home main should include #mic-btn");
    assert.ok(mainHtml.includes('<h1 class="hero-title">AshaVani</h1>'), "home main should include big hero heading");
    assert.ok(sidebarHtml.includes('id="lang-select"'), "sidebar should include #lang-select");
    assert.ok(sidebarHtml.includes('id="visits-list"'), "sidebar should include #visits-list");
    assert.ok(sidebarHtml.includes('id="drafts-list"'), "sidebar should include #drafts-list");
    assert.ok(sidebarHtml.includes('id="test-bar"'), "sidebar should include #test-bar");

    const { elements } = bootApp();
    elements.get("sidebar-toggle").onclick();
    assert.equal(elements.get("sidebar").classList.contains("open"), true);
    elements.get("sidebar-close").onclick();
    assert.equal(elements.get("sidebar").classList.contains("open"), false);
  });

  it("lets worker edit wrong values via #btn-reject and save updated review", function () {
    const { elements } = bootApp();
    elements.get("quick-input").value = "Anjali Devi, Ward 2, 5 months, BP 120-80";
    elements.get("quick-submit").onclick();

    assert.equal(elements.get("review-sheet").classList.contains("open"), true);
    assert.ok(elements.get("review-fields").innerHTML.includes("Anjali Devi"));
    assert.ok(elements.get("review-fields").innerHTML.includes("120 / 80"));

    elements.get("btn-reject").onclick();
    assert.equal(elements.get("manual-modal").classList.contains("open"), true);
    elements.get("m-sys").value = "165";
    elements.get("m-dia").value = "100";
    elements.get("btn-manual-save").onclick();

    assert.equal(elements.get("manual-modal").classList.contains("open"), false);
    assert.equal(elements.get("review-sheet").classList.contains("open"), true);
    assert.ok(elements.get("review-fields").innerHTML.includes("165 / 100"));
    assert.ok(elements.get("review-risk-banner").innerHTML.includes("Severely Elevated"));
  });

  it("shows review + guidance instead of failing silently when speech is unclear", function () {
    const { elements } = bootApp();
    elements.get("quick-input").value = "hello checking something";
    elements.get("quick-submit").onclick();

    assert.equal(elements.get("review-sheet").classList.contains("open"), true);
    assert.equal(elements.get("error-banner").classList.contains("hidden"), false);
    assert.ok(elements.get("review-transcript-box").innerHTML.includes("hello checking something"));
  });

  it("supports opening saved visit details, full recorded script, SMS recipient, and Personal AI Assistant", function () {
    const { sandbox, elements } = bootApp();
    elements.get("phc-phone").value = "+919876543210";
    elements.get("phc-phone").onchange.call(elements.get("phc-phone"));

    const raw = "Pooja Sharma, Ward 3, 7 months, BP 145/92, swelling";
    elements.get("quick-input").value = raw;
    elements.get("quick-submit").onclick();
    elements.get("btn-confirm").onclick();
    elements.get("sms-close").onclick();

    assert.ok(elements.get("visits-list").innerHTML.includes("btn-view-visit"));
    assert.ok(elements.get("visits-list").innerHTML.includes("btn-visit-sms"));

    const reply = sandbox.askPersonalAssistant("Pooja Sharma", {
      visits: sandbox.Storage.loadVisits(),
      drafts: [],
      language: "english"
    });
    assert.ok(reply.text.includes("Pooja Sharma"));
    assert.ok(reply.text.includes("145/92"));
    assert.ok(reply.actions.some(a => a.type === "OPEN_SMS"));

    elements.get("btn-open-ai").onclick();
    assert.equal(elements.get("ai-modal").classList.contains("open"), true);
    elements.get("ai-close").onclick();
    assert.equal(elements.get("ai-modal").classList.contains("open"), false);

    elements.get("home-ai-btn").onclick();
    assert.equal(elements.get("ai-modal").classList.contains("open"), true);
    elements.get("ai-input").value = "High-risk patients";
    elements.get("ai-send").onclick();
    assert.ok(elements.get("ai-messages").children.length >= 3);
  });

  it("satisfies submission config requirements (Docker, .env.example, no .env, all app assets present)", function () {
    const root = path.join(__dirname, "..");
    const compose = fs.readFileSync(path.join(root, "docker-compose.yml"), "utf8");
    const dockerfile = fs.readFileSync(path.join(root, "Dockerfile"), "utf8");
    const nginxConf = fs.readFileSync(path.join(root, "nginx/default.conf"), "utf8");
    const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");

    assert.match(compose, /ports:\s*\n\s*-\s*["']?8080:80["']?/);
    assert.doesNotMatch(compose, /env_file/i);
    assert.match(dockerfile, /COPY\s+nginx\/default\.conf\s+\/etc\/nginx\/conf\.d\/default\.conf/);
    assert.match(dockerfile, /COPY\s+app\/\s+\/usr\/share\/nginx\/html\//);
    assert.match(nginxConf, /index\s+index\.html;/);
    assert.ok(envExample.includes("VITE_SARVAM_API_KEY") && envExample.includes("VITE_BHASHINI_API_KEY"));
    assert.equal(fs.existsSync(path.join(root, ".env")), false);

    for (const asset of ["index.html", "style.css", "parser.js", "storage.js", "assistant.js", "app.js", "sw.js", "manifest.json", "icon.svg"]) {
      assert.equal(fs.existsSync(path.join(root, "app", asset)), true, `Missing app/${asset}`);
    }
  });
});
