/* ───────────────────────────────────────────────────────────────
   AshaVani – Parser unit tests  (Node ≥ 18 test runner)
   ─────────────────────────────────────────────────────────────── */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseVisitTranscript,
  applyCorrectionTranscript,
  evaluateRisk,
  detectIntent,
  generateReadback,
  generatePHCSMS,
  getLangTexts,
  LANG_TEXTS,
  DICT,
  exportPoshanCSV,
  exportABDMFHIR,
  SEED_PATIENTS
} = require("../app/parser.js");

/* ── Helper ─────────────────────────────────────────────────── */

function parse(text, lang) {
  const { fields } = parseVisitTranscript(text, lang || "hinglish");
  const risk = evaluateRisk(fields);
  fields.high_risk_flag = risk.high_risk_flag;
  fields.alert_reason  = risk.alert_reason;
  return fields;
}

/* ══════════════════════════════════════════════════════════════
   Test suite
   ══════════════════════════════════════════════════════════════ */

describe("parseVisitTranscript", function () {

  /* ── Hinglish sentences ──────────────────────────────────── */

  it("parses a full Hinglish sentence (Sunita Devi)", function () {
    const f = parse("Sunita Devi, Ward 4, saatwan mahina. BP 140 by 90, pair mein sujan hai. Iron tablets de di, next visit Friday.");
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.ok(f.actions.some(a => a.includes("iron")));
    assert.ok(f.next_visit); // a valid date
    assert.equal(f.high_risk_flag, true);
  });

  it("parses a Hinglish sentence with spoken BP numbers", function () {
    const f = parse("Radha Devi, Ward 4, nau mahina. BP ek sau bees by assi, iron tablets de di.");
    assert.equal(f.name, "Radha Devi");
    assert.equal(f.bp_systolic, 120);
    assert.equal(f.bp_diastolic, 80);
    assert.equal(f.high_risk_flag, false);
  });

  it("extracts bleeding as a high-risk symptom", function () {
    const f = parse("Lakshmi Bai, Ward 4, 6 mahina. BP 110 by 70, khoon aa raha hai.");
    assert.equal(f.name, "Lakshmi Bai");
    assert.ok(f.symptoms.some(s => s.includes("bleeding")));
    assert.equal(f.high_risk_flag, true);
  });

  /* ── Tenglish sentences ──────────────────────────────────── */

  it("parses a full Tenglish sentence (Kavita Yadav)", function () {
    const f = parse("Kavita Yadav, Ward 4, enimidi nelalu. BP 150 by 95, kaallu vaapu undi. Iron ichanu, tarvata visit somavaram.", "tenglish");
    assert.equal(f.name, "Kavita Yadav");
    assert.equal(f.gestation_months, 8);
    assert.equal(f.bp_systolic, 150);
    assert.equal(f.bp_diastolic, 95);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.equal(f.high_risk_flag, true);
  });

  /* ── Edge cases ──────────────────────────────────────────── */

  it("returns empty fields and low confidence for empty input", function () {
    const { fields, confidence } = parseVisitTranscript("", "hinglish");
    assert.equal(confidence, 0);
    assert.equal(fields.name, undefined);
  });

  it("handles severely elevated BP (>= 160)", function () {
    const f = parse("Sunita Devi, Ward 4, 7 month. BP 170 by 100.");
    assert.equal(f.high_risk_flag, true);
    assert.ok(f.alert_reason.includes("Severely Elevated"));
  });

  it("flags blurred vision as high risk", function () {
    const f = parse("Radha Devi, Ward 4, 9 month. BP 130 by 85, dhundhla dikhai de raha hai.");
    assert.ok(f.symptoms.some(s => s.includes("blurred vision")));
    assert.equal(f.high_risk_flag, true);
  });

  it("generates valid readback text", function () {
    const f = parse("Sunita Devi, Ward 4, 7 mahina. BP 140 by 90, pair mein sujan.");
    const rb = generateReadback(f, "hinglish");
    assert.ok(rb.includes("Sunita Devi"));
    assert.ok(rb.includes("140"));
    assert.ok(rb.includes("Sahi hai?"));
  });

  it("generates PHC SMS text", function () {
    const f = parse("Sunita Devi, Ward 4, 7 mahina. BP 140 by 90, pair mein sujan.");
    const sms = generatePHCSMS(f);
    assert.ok(sms.includes("[AshaVani Alert]"));
    assert.ok(sms.includes("Sunita Devi"));
  });
});

/* ── Intent detection ────────────────────────────────────────── */

describe("detectIntent", function () {

  it("detects CONFIRM intent (haan)", function () {
    assert.equal(detectIntent("haan").type, "CONFIRM");
    assert.equal(detectIntent("yes").type, "CONFIRM");
    assert.equal(detectIntent("sahi hai").type, "CONFIRM");
    assert.equal(detectIntent("avunu").type, "CONFIRM");
  });

  it("detects REJECT intent (nahi)", function () {
    assert.equal(detectIntent("nahi").type, "REJECT");
    assert.equal(detectIntent("no").type, "REJECT");
  });

  it("detects EDIT_FIELD with BP correction", function () {
    const intent = detectIntent("nahi, BP 120 by 80 hai");
    assert.equal(intent.type, "EDIT_FIELD");
    assert.equal(intent.field, "bp");
    assert.equal(intent.value.systolic, 120);
    assert.equal(intent.value.diastolic, 80);
  });

  it("detects DAILY_SUMMARY intent", function () {
    assert.equal(detectIntent("aaj ka summary batao").type, "DAILY_SUMMARY");
    assert.equal(detectIntent("today summary").type, "DAILY_SUMMARY");
  });

  it("returns null for unrecognised input", function () {
    assert.equal(detectIntent("random words here"), null);
  });
});

/* ── Risk evaluation ─────────────────────────────────────────── */

describe("evaluateRisk", function () {

  it("flags BP >= 160 as severely elevated", function () {
    const r = evaluateRisk({ bp_systolic:170, bp_diastolic:100, symptoms:[] });
    assert.equal(r.high_risk_flag, true);
    assert.ok(r.alert_reason.includes("Severely Elevated"));
  });

  it("flags high BP + swelling", function () {
    const r = evaluateRisk({ bp_systolic:145, bp_diastolic:92, symptoms:["swelling"] });
    assert.equal(r.high_risk_flag, true);
    assert.ok(r.alert_reason.includes("Swelling"));
  });

  it("does not flag normal readings", function () {
    const r = evaluateRisk({ bp_systolic:120, bp_diastolic:80, symptoms:[] });
    assert.equal(r.high_risk_flag, false);
  });

  it("flags bleeding as high risk", function () {
    const r = evaluateRisk({ bp_systolic:110, bp_diastolic:70, symptoms:["bleeding"] });
    assert.equal(r.high_risk_flag, true);
  });
});

/* ── Seed patients ───────────────────────────────────────────── */

describe("SEED_PATIENTS", function () {

  it("has 4 ward-4 beneficiaries", function () {
    assert.equal(SEED_PATIENTS.length, 4);
    SEED_PATIENTS.forEach(function (p) {
      assert.equal(p.ward, 4);
      assert.ok(p.name);
    });
  });
});

/* ── Name must NOT swallow medical words ─────────────────────── */

describe("name vs medical words", function () {

  it("does not swallow 'mahina' into the name", function () {
    const f = parse("Sunita Devi saatwan mahina BP 130 by 85");
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.gestation_months, 7);
  });

  it("does not swallow 'BP' into the name", function () {
    const f = parse("Radha Devi BP 120 by 80");
    assert.equal(f.name, "Radha Devi");
    assert.equal(f.bp_systolic, 120);
  });
});

/* ══════════════════════════════════════════════════════════════
   Task 2 — Real-voice robustness (10 new sentences)
   Covers: misspelled words, filler words, spoken numbers,
   missing ward/month, name boundary protection
   ══════════════════════════════════════════════════════════════ */

describe("real-voice Hinglish (5 sentences)", function () {

  it("H1: filler words (uh, matlab) don't break parsing", function () {
    const f = parse("uh Sunita Devi matlab Ward 4 saatwan mahina BP 130 by 85 pair mein sujan hai iron tablets de di");
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 130);
    assert.equal(f.bp_diastolic, 85);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.ok(f.actions.some(a => a.includes("iron")));
  });

  it("H2: spoken BP numbers with no comma separators", function () {
    const f = parse("Kavita Yadav Ward 4 aath mahina BP ek sau chalis by nabbe sujan hai");
    assert.equal(f.name, "Kavita Yadav");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 8);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.equal(f.high_risk_flag, true);
  });

  it("H3: missing ward — still extracts other fields", function () {
    const f = parse("Lakshmi Bai chhah mahina BP 120 by 80 iron ki goli de di next visit shukravaar");
    assert.equal(f.name, "Lakshmi Bai");
    assert.equal(f.ward, null);
    assert.equal(f.gestation_months, 6);
    assert.equal(f.bp_systolic, 120);
    assert.equal(f.bp_diastolic, 80);
    assert.ok(f.actions.some(a => a.includes("iron")));
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, false);
  });

  it("H4: missing month — still extracts other fields", function () {
    const f = parse("Radha Devi Ward 4 BP 160 by 100 bukhar hai calcium goli diya");
    assert.equal(f.name, "Radha Devi");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, null);
    assert.equal(f.bp_systolic, 160);
    assert.equal(f.bp_diastolic, 100);
    assert.ok(f.symptoms.some(s => s.includes("fever")));
    assert.ok(f.actions.some(a => a.includes("calcium")));
    assert.equal(f.high_risk_flag, true);
    assert.ok(f.alert_reason.includes("Severely Elevated"));
  });

  it("H5: misspelled 'soojan' and 'paer' still match swelling", function () {
    const f = parse("Sunita Devi Ward 4 saat mahina BP 145 by 92 paer mein soojan hai");
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.bp_systolic, 145);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.equal(f.high_risk_flag, true);
  });
});

describe("real-voice Tenglish (5 sentences)", function () {

  it("T1: filler words in Telugu don't break parsing", function () {
    const f = parse("uh Sunita Devi Ward 4 edu nelalu BP 130 by 85 kaallu vaapu undi iron ichanu", "tenglish");
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 130);
    assert.equal(f.bp_diastolic, 85);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
  });

  it("T2: spoken Telugu BP numbers (nuta nalabhai by tombhai)", function () {
    const f = parse("Kavita Yadav Ward 4 enimidi nelalu BP nuta nalabhai by tombhai kaallu vaapu undi", "tenglish");
    assert.equal(f.name, "Kavita Yadav");
    assert.equal(f.gestation_months, 8);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.equal(f.high_risk_flag, true);
  });

  it("T3: missing ward in Telugu — still extracts other fields", function () {
    const f = parse("Lakshmi Bai aaru nelalu BP 115 by 75 iron ichanu tarvata visit sukravaram", "tenglish");
    assert.equal(f.name, "Lakshmi Bai");
    assert.equal(f.ward, null);
    assert.equal(f.gestation_months, 6);
    assert.equal(f.bp_systolic, 115);
    assert.equal(f.bp_diastolic, 75);
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, false);
  });

  it("T4: Telugu bleeding report with misspelled 'raktam'", function () {
    const f = parse("Radha Devi Ward 4 tommidi nelalu BP 125 by 80 raktam vasthundi", "tenglish");
    assert.equal(f.name, "Radha Devi");
    assert.equal(f.gestation_months, 9);
    assert.equal(f.bp_systolic, 125);
    assert.ok(f.symptoms.some(s => s.includes("bleeding")));
    assert.equal(f.high_risk_flag, true);
  });

  it("T5: missing month in Telugu — BP severely elevated", function () {
    const f = parse("Sunita Devi Ward 4 BP 170 by 105 talanopu undi", "tenglish");
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, null);
    assert.equal(f.bp_systolic, 170);
    assert.ok(f.symptoms.some(s => s.includes("headache")));
    assert.equal(f.high_risk_flag, true);
    assert.ok(f.alert_reason.includes("Severely Elevated"));
  });
});

/* ══════════════════════════════════════════════════════════════
   Task 6 — Export error handling
   ══════════════════════════════════════════════════════════════ */

describe("error handling — CSV & FHIR exports", function () {

  it("returns { ok: false, error } instead of throwing when browser DOM/Blob is missing", function () {
    const csvRes = exportPoshanCSV([{ name: "Sunita Devi", bp_systolic: 140, bp_diastolic: 90 }]);
    const fhirRes = exportABDMFHIR([{ name: "Sunita Devi", bp_systolic: 140, bp_diastolic: 90 }]);
    assert.equal(csvRes.ok, false);
    assert.ok(typeof csvRes.error === "string" && csvRes.error.length > 0);
    assert.equal(fhirRes.ok, false);
    assert.ok(typeof fhirRes.error === "string" && fhirRes.error.length > 0);
  });

  it("returns { ok: true } when Blob, URL, and document are available", function () {
    const origBlob = global.Blob;
    const origURL = global.URL;
    const origDoc = global.document;
    try {
      let clicked = false;
      global.Blob = function (parts, opts) { this.parts = parts; this.type = opts.type; };
      global.URL = { createObjectURL: () => "blob:mock", revokeObjectURL: () => {} };
      global.document = {
        createElement: () => ({ click: () => { clicked = true; } }),
        body: { appendChild: () => {}, removeChild: () => {} }
      };
      const csvRes = exportPoshanCSV([{ name: "Sunita Devi", bp_systolic: 140, bp_diastolic: 90 }]);
      const fhirRes = exportABDMFHIR([{ name: "Sunita Devi", bp_systolic: 140, bp_diastolic: 90 }]);
      assert.equal(csvRes.ok, true);
      assert.equal(fhirRes.ok, true);
      assert.equal(clicked, true);
    } finally {
      global.Blob = origBlob;
      global.URL = origURL;
      global.document = origDoc;
    }
  });
});

/* ══════════════════════════════════════════════════════════════
   Three-language scope (Hinglish, Tenglish, English)
   ══════════════════════════════════════════════════════════════ */

describe("three-language scope and completeness", function () {

  const SUPPORTED = ["hinglish", "tenglish", "english"];

  it("limits LANG_TEXTS, spoken_numbers, and weekdays strictly to the three languages", function () {
    assert.deepEqual(Object.keys(LANG_TEXTS).sort(), ["english", "hinglish", "tenglish"]);
    assert.deepEqual(Object.keys(DICT.spoken_numbers).sort(), ["english", "hindi", "telugu"]);
    assert.deepEqual(Object.keys(DICT.weekdays).sort(), ["english", "hindi", "telugu"]);
  });

  it("defines every spoken reply, button label, status word, and error message in all three languages", function () {
    const stringKeys = [
      "gestUnit", "confirmQ", "nextVisit", "riskSuffix", "saveConfirm",
      "smsDecline", "alertRemoved", "saveQ", "noiseWarn", "offlineSave",
      "confirmBtn", "editBtn", "helperText", "listeningText", "todayVisits",
      "noVisits", "typePrompt", "typeBtn", "goBtn", "saveBtn", "closeBtn",
      "summaryTitle", "totalVisitsLabel", "highRiskAlertsLabel", "offlinePendingLabel",
      "exportCsvBtn", "exportFhirBtn", "smsOpenBtn", "smsCopyBtn", "reviewTitle",
      "reviewSmsBtn", "routineBanner", "manualTitle", "smsTitle", "settingsTitle",
      "voiceProviderTitle", "simOfflineLabel", "visitsTab", "draftsTab",
      "draftsTitle", "noDrafts", "resumeDraftBtn", "onlineStatus", "offlineStatus",
      "badgeHighRisk", "badgeRoutine", "badgeDraft", "syncSynced", "syncOffline",
      "smsSentBadge", "govAppLabel", "copyBtn", "copiedBtn", "transcriptLabel",
      "disclaimer"
    ];
    const fnKeys = [
      ["smsConfirm", ["Sunita"]],
      ["bpUpdate", [120, 80]],
      ["summary", [3, 1]]
    ];
    const fieldLabelKeys = ["name", "ward", "gestation", "bp", "symptoms", "actions", "nextVisit"];
    const errorKeys = [
      "clipboardUnsupported", "clipboardFailed", "speechUnsupported", "micUnavailable",
      "micDenied", "micNotFound", "micError", "recInitFailed", "recPermissionDenied",
      "recNoMic", "recNetwork", "recNoSpeech", "recStartFailed", "processFailed",
      "smsOpenBlocked", "smsOpenFailed", "smsCopyFailed", "noVisitsExport",
      "storageWriteFailed", "storageCorrupt", "storageBlocked"
    ];
    const errorFnKeys = [
      ["recStopped", ["aborted"]],
      ["csvFailed", ["disk full"]],
      ["fhirFailed", ["disk full"]]
    ];

    for (const lang of SUPPORTED) {
      const t = getLangTexts(lang);
      for (const k of stringKeys) {
        assert.ok(typeof t[k] === "string" && t[k].length > 0, `Missing string ${k} in ${lang}`);
      }
      for (const [fk, args] of fnKeys) {
        assert.equal(typeof t[fk], "function", `Missing fn ${fk} in ${lang}`);
        assert.ok(t[fk](...args).length > 0, `Empty fn output ${fk} in ${lang}`);
      }
      for (const flk of fieldLabelKeys) {
        assert.ok(t.fieldLabels && typeof t.fieldLabels[flk] === "string" && t.fieldLabels[flk].length > 0,
          `Missing fieldLabels.${flk} in ${lang}`);
      }
      for (const ek of errorKeys) {
        assert.ok(t.errors && typeof t.errors[ek] === "string" && t.errors[ek].length > 0,
          `Missing errors.${ek} in ${lang}`);
      }
      for (const [efk, args] of errorFnKeys) {
        assert.equal(typeof t.errors[efk], "function", `Missing errors.${efk} in ${lang}`);
        assert.ok(t.errors[efk](...args).length > 0, `Empty errors.${efk} in ${lang}`);
      }
    }
  });
});

describe("plain English end-to-end", function () {

  it("parses the sample English visit note end to end", function () {
    const f = parse(
      "Sunita Devi, Ward 4, seven months pregnant, BP 140 over 90, swelling in both feet, iron tablets given, next visit Friday.",
      "english"
    );
    assert.equal(f.name, "Sunita Devi");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.ok(f.actions.some(a => a === "Given iron tablets"));
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, true);
    assert.ok(f.alert_reason.includes("High BP + Swelling"));

    const rb = generateReadback(f, "english");
    assert.ok(rb.includes("Sunita Devi"));
    assert.ok(rb.includes("7 months"));
    assert.ok(rb.includes("140 over 90"));
    assert.ok(rb.includes("Is this correct?"));

    const sms = generatePHCSMS(f);
    assert.ok(sms.includes("Sunita Devi"));
    assert.ok(sms.includes("140/90 mmHg"));
  });

  it("handles spoken English ward, ordinal month, spoken BP, and swollen feet", function () {
    const f = parse(
      "Kavita Yadav, ward four, eighth month pregnant, blood pressure one hundred forty over ninety, both feet swollen, calcium tablets given, next visit Monday.",
      "english"
    );
    assert.equal(f.name, "Kavita Yadav");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 8);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.ok(f.actions.some(a => a === "Given calcium tablets"));
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, true);
  });

  it("handles 7th month, spoken BP >= 160, and advised action in plain English", function () {
    const f = parse(
      "Meena Sharma, Ward 2, 7th month, BP one sixty over one hundred, blurred vision, folic acid advised, next visit in 5 days.",
      "english"
    );
    assert.equal(f.name, "Meena Sharma");
    assert.equal(f.ward, 2);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 160);
    assert.equal(f.bp_diastolic, 100);
    assert.ok(f.symptoms.some(s => s.includes("blurred vision")));
    assert.ok(f.actions.some(a => a === "Advised folic acid"));
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, true);
  });

  it("handles routine English visit and English voice intents", function () {
    const f = parse(
      "Lakshmi Bai, Ward 3, six months, BP 120 over 80, fever, ORS given, next visit Tuesday.",
      "english"
    );
    assert.equal(f.gestation_months, 6);
    assert.equal(f.bp_systolic, 120);
    assert.equal(f.bp_diastolic, 80);
    assert.equal(f.high_risk_flag, false);

    assert.equal(detectIntent("yes please").type, "CONFIRM");
    const edit = detectIntent("no, BP is 120 over 80");
    assert.equal(edit.type, "EDIT_FIELD");
    assert.equal(edit.value.systolic, 120);
    assert.equal(edit.value.diastolic, 80);
    assert.equal(detectIntent("today's summary").type, "DAILY_SUMMARY");
  });

  it("handles lowercase spoken names, hyphenated BP, and multi-field corrections", function () {
    const f = parse("patient name anjali verma ward 5 saatwa mahina bp: 140-90 swelling");
    assert.equal(f.name, "Anjali Verma");
    assert.equal(f.ward, 5);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.equal(f.high_risk_flag, true);

    const updated = applyCorrectionTranscript(f, "nahi ward 6, BP 118/78", "hinglish");
    assert.ok(updated.includes("ward"));
    assert.ok(updated.includes("bp"));
    assert.equal(f.ward, 6);
    assert.equal(f.bp_systolic, 118);
    assert.equal(f.bp_diastolic, 78);
    assert.equal(f.high_risk_flag, false);
  });

  it("parses native Hindi (Devanagari) SpeechRecognition output accurately", function () {
    const f = parse(
      "सुनीता देवी, वार्ड 4, सातवाँ महीना, बीपी 140 बटा 90, पैर में सूजन है, आयरन की गोली दे दी, अगला विजिट शुक्रवार।",
      "hinglish"
    );
    assert.equal(f.name, "सुनीता देवी");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 140);
    assert.equal(f.bp_diastolic, 90);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.ok(f.actions.some(a => a === "Given iron tablets"));
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, true);

    const fSpoken = parse("अंजलि वर्मा वार्ड पांच सात महीने बीपी एक सौ चालीस बटा नब्बे बुखार है", "hinglish");
    assert.equal(fSpoken.name, "अंजलि वर्मा");
    assert.equal(fSpoken.ward, 5);
    assert.equal(fSpoken.gestation_months, 7);
    assert.equal(fSpoken.bp_systolic, 140);
    assert.equal(fSpoken.bp_diastolic, 90);
    assert.ok(fSpoken.symptoms.some(s => s.includes("fever")));
    assert.equal(detectIntent("हाँ").type, "CONFIRM");
    assert.equal(detectIntent("नहीं, बीपी 120 बटा 80").type, "EDIT_FIELD");
  });

  it("parses native Telugu (తెలుగు) SpeechRecognition output accurately", function () {
    const f = parse(
      "కవిత యాదవ్, వార్డ్ 4, ఏడో నెల, బీపీ 150 బై 95, కాళ్ళు వాపు ఉంది, ఐరన్ మాత్రలు ఇచ్చాను, తర్వాత విజిట్ శుక్రవారం.",
      "tenglish"
    );
    assert.equal(f.name, "కవిత యాదవ్");
    assert.equal(f.ward, 4);
    assert.equal(f.gestation_months, 7);
    assert.equal(f.bp_systolic, 150);
    assert.equal(f.bp_diastolic, 95);
    assert.ok(f.symptoms.some(s => s.includes("swelling")));
    assert.ok(f.actions.some(a => a === "Given iron tablets"));
    assert.ok(f.next_visit);
    assert.equal(f.high_risk_flag, true);

    const fSpoken = parse("పద్మ దేవి వార్డ్ నాలుగు ఎనిమిది నెలలు బీపీ నూట నలభై బై తొంభై రక్తం వస్తుంది", "tenglish");
    assert.equal(fSpoken.name, "పద్మ దేవి");
    assert.equal(fSpoken.ward, 4);
    assert.equal(fSpoken.gestation_months, 8);
    assert.equal(fSpoken.bp_systolic, 140);
    assert.equal(fSpoken.bp_diastolic, 90);
    assert.ok(fSpoken.symptoms.some(s => s.includes("bleeding")));
    assert.equal(fSpoken.high_risk_flag, true);
    assert.equal(detectIntent("అవును").type, "CONFIRM");
    assert.equal(detectIntent("కాదు, బీపీ 120 బై 80").type, "EDIT_FIELD");
  });
});
