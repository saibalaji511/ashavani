/* ───────────────────────────────────────────────────────────────
   AshaVani – Storage module  (localStorage with corruption & quota guards)
   Extracted so it can be tested from Node with a mock localStorage.
   ─────────────────────────────────────────────────────────────── */

var VISITS_KEY = "ashavani_visits";
var DRAFTS_KEY = "ashavani_drafts";
var DRAFT_KEY  = "ashavani_current_draft";

/* ── Detect storage backend safely ───────────────────────────── */

function getStore() {
  /* In Node tests a mock is injected via Storage._store */
  if (typeof Storage !== "undefined" && Storage._store) return Storage._store;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (e) {
    notifyError("Phone storage is blocked by browser settings.");
  }
  return null;
}

function notifyError(msg, code) {
  if (typeof Storage !== "undefined") {
    Storage.lastError = code || msg;
    if (typeof Storage.onError === "function") {
      try { Storage.onError(msg, code); } catch (e) { /* ignore callback error */ }
    }
  }
}

function safeRemove(store, key) {
  try { store.removeItem(key); } catch (e) { /* ignore cleanup failure */ }
}

function safeSet(store, key, value) {
  try {
    store.setItem(key, value);
    return true;
  } catch (e) {
    notifyError("Could not save data to phone storage. Please export visits or free space.", "write_failed");
    return false;
  }
}

/* ── Visits ──────────────────────────────────────────────────── */

function loadVisits() {
  var store = getStore();
  if (!store) return [];
  try {
    var raw = store.getItem(VISITS_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) {
      safeRemove(store, VISITS_KEY);
      notifyError("Saved visits data was unreadable and has been reset.", "corrupt");
      return [];
    }
    return arr;
  } catch (e) {
    safeRemove(store, VISITS_KEY);
    notifyError("Saved visits data was unreadable and has been reset.", "corrupt");
    return [];
  }
}

function saveVisits(visits) {
  var store = getStore();
  if (!store) return false;
  return safeSet(store, VISITS_KEY, JSON.stringify(visits));
}

function addVisit(visits, visit, online) {
  visit.id = Date.now();
  visit.timestamp = new Date().toISOString();
  visit.sync_status = online ? "synced" : "offline_pending";
  visit.phc_sms_sent = false;
  visit.gov_app_entered = false;
  visits.push(visit);
  saveVisits(visits);
  return visit.id;
}

/* ── Drafts list ─────────────────────────────────────────────── */

function loadDrafts() {
  var store = getStore();
  if (!store) return [];
  try {
    var raw = store.getItem(DRAFTS_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) {
      safeRemove(store, DRAFTS_KEY);
      notifyError("Saved drafts data was unreadable and has been reset.", "corrupt");
      return [];
    }
    return arr;
  } catch (e) {
    safeRemove(store, DRAFTS_KEY);
    notifyError("Saved drafts data was unreadable and has been reset.", "corrupt");
    return [];
  }
}

function saveDrafts(drafts) {
  var store = getStore();
  if (!store) return false;
  return safeSet(store, DRAFTS_KEY, JSON.stringify(drafts));
}

function deleteDraft(drafts, idx) {
  drafts.splice(idx, 1);
  saveDrafts(drafts);
  return drafts;
}

/* ── Current draft (survives reload) ─────────────────────────── */

function loadCurrentDraft() {
  var store = getStore();
  if (!store) return null;
  try {
    var raw = store.getItem(DRAFT_KEY);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      safeRemove(store, DRAFT_KEY);
      notifyError("Saved draft was unreadable and has been cleared.", "corrupt");
      return null;
    }
    return parsed;
  } catch (e) {
    safeRemove(store, DRAFT_KEY);
    notifyError("Saved draft was unreadable and has been cleared.", "corrupt");
    return null;
  }
}

function saveCurrentDraft(fields) {
  var store = getStore();
  if (!store) return false;
  return safeSet(store, DRAFT_KEY, JSON.stringify(fields));
}

function clearCurrentDraft() {
  var store = getStore();
  if (store) safeRemove(store, DRAFT_KEY);
}

/* ── Offline sync ────────────────────────────────────────────── */

function syncOffline(visits) {
  var changed = 0;
  for (var i = 0; i < visits.length; i++) {
    if (visits[i].sync_status === "offline_pending") {
      visits[i].sync_status = "synced";
      changed++;
    }
  }
  if (changed > 0) saveVisits(visits);
  return changed;
}

function getOfflinePending(visits) {
  return visits.filter(function(v) { return v.sync_status === "offline_pending"; });
}

/* ── Exports ─────────────────────────────────────────────────── */

var Storage = {
  loadVisits: loadVisits,
  saveVisits: saveVisits,
  addVisit: addVisit,
  loadDrafts: loadDrafts,
  saveDrafts: saveDrafts,
  deleteDraft: deleteDraft,
  loadCurrentDraft: loadCurrentDraft,
  saveCurrentDraft: saveCurrentDraft,
  clearCurrentDraft: clearCurrentDraft,
  syncOffline: syncOffline,
  getOfflinePending: getOfflinePending,
  lastError: null,
  onError: null,
  _store: null   /* inject mock in tests */
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = Storage;
}
