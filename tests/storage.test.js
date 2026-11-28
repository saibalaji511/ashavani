/* ───────────────────────────────────────────────────────────────
   AshaVani – Storage / draft safety tests
   Covers: reload persistence, corrupt localStorage, draft delete
   ─────────────────────────────────────────────────────────────── */

const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const Storage = require("../app/storage.js");

/* ── Mock localStorage ───────────────────────────────────────── */

function createMockStorage() {
  const data = {};
  return {
    getItem(key)        { return data[key] !== undefined ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    removeItem(key)     { delete data[key]; },
    clear()             { for (const k in data) delete data[k]; },
    _raw: data
  };
}

/* ══════════════════════════════════════════════════════════════ */

describe("draft safety — current draft persistence", function () {

  beforeEach(function () {
    Storage._store = createMockStorage();
  });

  it("draft survives a simulated reload (save → load)", function () {
    const draft = { name: "Sunita Devi", ward: 4, bp_systolic: 130, bp_diastolic: 85 };
    Storage.saveCurrentDraft(draft);

    // Simulate reload: create a fresh reference and load
    const loaded = Storage.loadCurrentDraft();
    assert.deepEqual(loaded, draft);
  });

  it("clearCurrentDraft removes the draft", function () {
    Storage.saveCurrentDraft({ name: "Test" });
    Storage.clearCurrentDraft();
    assert.equal(Storage.loadCurrentDraft(), null);
  });

  it("loading with no draft returns null", function () {
    assert.equal(Storage.loadCurrentDraft(), null);
  });
});

describe("draft safety — corrupt localStorage", function () {

  beforeEach(function () {
    Storage._store = createMockStorage();
  });

  it("corrupt visits JSON returns empty array and cleans up", function () {
    Storage._store.setItem("ashavani_visits", "{{{BROKEN JSON");
    const visits = Storage.loadVisits();
    assert.deepEqual(visits, []);
    // key should be removed
    assert.equal(Storage._store.getItem("ashavani_visits"), null);
  });

  it("corrupt drafts JSON returns empty array and cleans up", function () {
    Storage._store.setItem("ashavani_drafts", "NOT_JSON!!!");
    const drafts = Storage.loadDrafts();
    assert.deepEqual(drafts, []);
    assert.equal(Storage._store.getItem("ashavani_drafts"), null);
  });

  it("corrupt current draft returns null and cleans up", function () {
    Storage._store.setItem("ashavani_current_draft", "<<<BROKEN>>>");
    const draft = Storage.loadCurrentDraft();
    assert.equal(draft, null);
    assert.equal(Storage._store.getItem("ashavani_current_draft"), null);
  });

  it("non-array visits value returns empty array and cleans up", function () {
    Storage._store.setItem("ashavani_visits", '"just a string"');
    const visits = Storage.loadVisits();
    assert.deepEqual(visits, []);
    assert.equal(Storage._store.getItem("ashavani_visits"), null);
  });

  it("non-array drafts value returns empty array and cleans up", function () {
    Storage._store.setItem("ashavani_drafts", '{"not":"array"}');
    const drafts = Storage.loadDrafts();
    assert.deepEqual(drafts, []);
    assert.equal(Storage._store.getItem("ashavani_drafts"), null);
  });
});

describe("draft safety — draft delete", function () {

  beforeEach(function () {
    Storage._store = createMockStorage();
  });

  it("deleteDraft removes a draft by index", function () {
    const drafts = [
      { name: "Sunita Devi" },
      { name: "Kavita Yadav" },
      { name: "Lakshmi Bai" }
    ];
    Storage.saveDrafts(drafts);

    const result = Storage.deleteDraft(drafts, 1);
    assert.equal(result.length, 2);
    assert.equal(result[0].name, "Sunita Devi");
    assert.equal(result[1].name, "Lakshmi Bai");

    // verify persisted
    const loaded = Storage.loadDrafts();
    assert.equal(loaded.length, 2);
    assert.equal(loaded[1].name, "Lakshmi Bai");
  });

  it("deleteDraft on last draft leaves empty list", function () {
    const drafts = [{ name: "Only Draft" }];
    Storage.saveDrafts(drafts);
    Storage.deleteDraft(drafts, 0);
    assert.equal(drafts.length, 0);
    assert.deepEqual(Storage.loadDrafts(), []);
  });
});

describe("draft safety — visit persistence", function () {

  beforeEach(function () {
    Storage._store = createMockStorage();
  });

  it("addVisit persists and survives simulated reload", function () {
    const visits = [];
    const id = Storage.addVisit(visits, { name: "Sunita Devi", bp_systolic: 130 }, true);
    assert.ok(id > 0);
    assert.equal(visits.length, 1);
    assert.equal(visits[0].sync_status, "synced");

    // Simulate reload
    const loaded = Storage.loadVisits();
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].name, "Sunita Devi");
    assert.equal(loaded[0].sync_status, "synced");
  });

  it("addVisit offline sets sync_status to offline_pending", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "Radha Devi" }, false);
    assert.equal(visits[0].sync_status, "offline_pending");
  });
});

/* ══════════════════════════════════════════════════════════════
   Task 4 — Offline behaviour
   ══════════════════════════════════════════════════════════════ */

describe("offline behaviour — sync lifecycle", function () {

  beforeEach(function () {
    Storage._store = createMockStorage();
  });

  it("offline visit shows 'offline_pending' status", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "Sunita Devi", bp_systolic: 140 }, false);
    assert.equal(visits[0].sync_status, "offline_pending");
    assert.equal(Storage.getOfflinePending(visits).length, 1);
  });

  it("syncOffline flips all pending records to 'synced'", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "Sunita Devi" }, false);
    Storage.addVisit(visits, { name: "Kavita Yadav" }, false);
    Storage.addVisit(visits, { name: "Lakshmi Bai" }, true); // already synced

    assert.equal(Storage.getOfflinePending(visits).length, 2);

    const changed = Storage.syncOffline(visits);
    assert.equal(changed, 2);
    assert.equal(Storage.getOfflinePending(visits).length, 0);
    assert.ok(visits.every(v => v.sync_status === "synced"));
  });

  it("syncOffline persists updated status to storage", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "Radha Devi" }, false);
    Storage.syncOffline(visits);

    // Simulate reload
    const loaded = Storage.loadVisits();
    assert.equal(loaded[0].sync_status, "synced");
  });

  it("syncOffline returns 0 when nothing is pending", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "Sunita Devi" }, true);
    const changed = Storage.syncOffline(visits);
    assert.equal(changed, 0);
  });

  it("offline record survives reload before sync", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "Kavita Yadav", bp_systolic: 150 }, false);

    // Simulate full reload — load from storage fresh
    const loaded = Storage.loadVisits();
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].name, "Kavita Yadav");
    assert.equal(loaded[0].sync_status, "offline_pending");
  });

  it("mixed online/offline visits sync correctly", function () {
    const visits = [];
    Storage.addVisit(visits, { name: "A" }, true);
    Storage.addVisit(visits, { name: "B" }, false);
    Storage.addVisit(visits, { name: "C" }, true);
    Storage.addVisit(visits, { name: "D" }, false);

    assert.equal(Storage.getOfflinePending(visits).length, 2);
    Storage.syncOffline(visits);
    assert.equal(Storage.getOfflinePending(visits).length, 0);

    const loaded = Storage.loadVisits();
    assert.equal(loaded.length, 4);
    assert.ok(loaded.every(v => v.sync_status === "synced"));
  });
});

/* ══════════════════════════════════════════════════════════════
   Task 6 — Error handling (quota / write failure / corruption alerts)
   ══════════════════════════════════════════════════════════════ */

describe("error handling — storage guards", function () {

  it("handles write quota errors gracefully and calls onError", function () {
    let errorMsg = null;
    Storage.onError = (msg) => { errorMsg = msg; };
    Storage._store = {
      getItem() { return null; },
      setItem() { throw new Error("QuotaExceededError"); },
      removeItem() {}
    };

    const okVisits = Storage.saveVisits([{ name: "Test" }]);
    const okDrafts = Storage.saveDrafts([{ name: "Test" }]);
    const okDraft  = Storage.saveCurrentDraft({ name: "Test" });

    assert.equal(okVisits, false);
    assert.equal(okDrafts, false);
    assert.equal(okDraft, false);
    assert.ok(errorMsg && errorMsg.includes("Could not save"));
    Storage.onError = null;
  });

  it("notifies user when corrupt storage is reset", function () {
    const errors = [];
    Storage.onError = (msg) => errors.push(msg);
    Storage._store = createMockStorage();
    Storage._store.setItem("ashavani_visits", "{bad");
    Storage._store.setItem("ashavani_drafts", "[1,2");
    Storage._store.setItem("ashavani_current_draft", "[]");

    assert.deepEqual(Storage.loadVisits(), []);
    assert.deepEqual(Storage.loadDrafts(), []);
    assert.equal(Storage.loadCurrentDraft(), null);
    assert.equal(errors.length, 3);
    Storage.onError = null;
  });

  it("returns safe defaults when storage is null", function () {
    Storage._store = null;
    assert.deepEqual(Storage.loadVisits(), []);
    assert.deepEqual(Storage.loadDrafts(), []);
    assert.equal(Storage.loadCurrentDraft(), null);
    assert.equal(Storage.saveVisits([]), false);
  });
});
