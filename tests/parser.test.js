/* ───────────────────────────────────────────────────────────────
   AshaVani – Parser unit tests  (Node ≥ 18 test runner)
   ─────────────────────────────────────────────────────────────── */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseVisitTranscript,
  evaluateRisk,
  detectIntent,
  generateReadback,
  generatePHCSMS,
  getLangTexts,
  LANG_TEXTS,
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
   Multi-language support — 14 common Indian languages
   ══════════════════════════════════════════════════════════════ */

describe("multi-language Indian support", function () {

  const EXPECTED_LANGS = [
    "hinglish", "banglish", "minglish", "tenglish", "tanglish",
    "ginglish", "urdish", "kanglish", "odinglish", "manglish",
    "punglish", "axomish", "nepali", "english"
  ];

  const REQUIRED_KEYS = [
    "gestUnit", "confirmQ", "nextVisit", "riskSuffix", "saveConfirm",
    "smsConfirm", "smsDecline", "bpUpdate", "alertRemoved", "saveQ",
    "noiseWarn", "offlineSave", "summary", "confirmBtn", "editBtn",
    "helperText", "listeningText", "todayVisits", "noVisits",
    "typePrompt", "saveBtn", "summaryTitle", "smsOpenBtn", "smsCopyBtn"
  ];

  it("provides complete LANG_TEXTS for all 14 Indian languages", function () {
    for (const lang of EXPECTED_LANGS) {
      const t = getLangTexts(lang);
      assert.equal(t, LANG_TEXTS[lang], `Expected dedicated LANG_TEXTS for ${lang}`);
      for (const k of REQUIRED_KEYS) {
        assert.ok(t[k] !== undefined, `Missing key ${k} in ${lang}`);
      }
      assert.ok(t.summary(2, 1).length > 0);
      assert.ok(t.smsConfirm("Sunita").includes("Sunita"));
      assert.ok(t.bpUpdate(120, 80).includes("120"));
    }
  });

  it("parses spoken visits in Tamil, Bengali, Marathi, Kannada, Urdu, Assamese, and Nepali", function () {
    const ta = parse("Lakshmi Bai, Ward 4, ezhu maatham, BP nooru naarpadhu by 90, veekam, velli", "tanglish");
    assert.equal(ta.gestation_months, 7);
    assert.equal(ta.bp_systolic, 140);
    assert.ok(ta.symptoms.some(s => s.includes("swelling")));
    assert.equal(ta.high_risk_flag, true);

    const bn = parse("Sunita Devi, Ward 4, saat mash, BP eksho chollish by 90, pa phula, shukrobar", "banglish");
    assert.equal(bn.gestation_months, 7);
    assert.equal(bn.bp_systolic, 140);
    assert.ok(bn.symptoms.some(s => s.includes("swelling")));
    assert.equal(bn.high_risk_flag, true);

    const mr = parse("Kavita Yadav, Ward 4, aath mahina, BP shambhar chaalis by 90, sujan, shukravaar", "minglish");
    assert.equal(mr.gestation_months, 8);
    assert.equal(mr.bp_systolic, 140);
    assert.equal(mr.high_risk_flag, true);

    const kn = parse("Radha Devi, Ward 4, eelu maasa, BP nooru nalvattu by 90, kaalu ooppu", "kanglish");
    assert.equal(kn.gestation_months, 7);
    assert.equal(kn.bp_systolic, 140);
    assert.ok(kn.symptoms.some(s => s.includes("swelling")));
    assert.equal(kn.high_risk_flag, true);

    const ur = parse("Sita Devi, Ward 4, saat mahina, BP ek sau chaalis by nawwe, sujan, jumma", "urdish");
    assert.equal(ur.bp_systolic, 140);
    assert.equal(ur.bp_diastolic, 90);
    assert.ok(ur.next_visit);

    const as = parse("Anita Devi, Ward 4, haat maah, BP ek xaa sollis by 90, sujan, xukrobar", "axomish");
    assert.equal(as.gestation_months, 7);
    assert.equal(as.bp_systolic, 140);
    assert.ok(as.next_visit);

    const ne = parse("Meena Devi, Ward 4, saat mahina, BP ek saya chalis by 90, sujan, shukrabar", "nepali");
    assert.equal(ne.gestation_months, 7);
    assert.equal(ne.bp_systolic, 140);
    assert.ok(ne.next_visit);
  });
});
