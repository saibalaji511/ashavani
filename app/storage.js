/* ───────────────────────────────────────────────────────────────
   AshaVani – Storage module  (localStorage with corruption guard)
   Extracted so it can be tested from Node with a mock localStorage.
   ─────────────────────────────────────────────────────────────── */

var VISITS_KEY = "ashavani_visits";
var DRAFTS_KEY = "ashavani_drafts";
var DRAFT_KEY  = "ashavani_current_draft";

/* ── Detect storage backend ──────────────────────────────────── */

function getStore() {
  /* In Node tests a mock is injected via Storage._store */
  if (typeof localStorage !== "undefined") return localStorage;
  if (typeof Storage !== "undefined" && Storage._store) return Storage._store;
  return null;
}

/* ── Visits ──────────────────────────────────────────────────── */

function loadVisits() {
  var store = getStore();
  if (!store) return [];
  try {
    var raw = store.getItem(VISITS_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) { store.removeItem(VISITS_KEY); return []; }
    return arr;
  } catch (e) {
    store.removeItem(VISITS_KEY);
    return [];
  }
}

function saveVisits(visits) {
  var store = getStore();
  if (store) store.setItem(VISITS_KEY, JSON.stringify(visits));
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
    if (!Array.isArray(arr)) { store.removeItem(DRAFTS_KEY); return []; }
    return arr;
  } catch (e) {
    store.removeItem(DRAFTS_KEY);
    return [];
  }
}

function saveDrafts(drafts) {
  var store = getStore();
  if (store) store.setItem(DRAFTS_KEY, JSON.stringify(drafts));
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
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    store.removeItem(DRAFT_KEY);
    return null;
  }
}

function saveCurrentDraft(fields) {
  var store = getStore();
  if (store) store.setItem(DRAFT_KEY, JSON.stringify(fields));
}

function clearCurrentDraft() {
  var store = getStore();
  if (store) store.removeItem(DRAFT_KEY);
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
  _store: null   /* inject mock in tests */
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = Storage;
}
