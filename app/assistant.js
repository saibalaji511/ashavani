/* ───────────────────────────────────────────────────────────────
   AshaVani – Personal AI Assistant ("Asha Sakhi")
   Offline-first, zero-key assistant for ASHA field support:
   - Patient & visit Q&A over saved records
   - High-risk & follow-up summaries
   - Non-diagnostic ANC danger-sign & IFA/calcium guidance
   - Quick SMS drafting & inline visit parsing
   ─────────────────────────────────────────────────────────────── */

(function (root) {
  "use strict";

  function formatVisitSummaryLine(v, lang) {
    var unit = lang === "hinglish" ? "mahina" : (lang === "tenglish" ? "nelalu" : "months");
    var bp = (v.bp_systolic && v.bp_diastolic) ? (v.bp_systolic + "/" + v.bp_diastolic) : "?/?";
    var sym = (v.symptoms && v.symptoms.length) ? " • " + v.symptoms.join(", ") : "";
    var risk = v.high_risk_flag ? " ⚠️ HIGH-RISK" : " ✓ Routine";
    return (v.name || "Unknown") + " (Ward " + (v.ward || "?") + ", " +
      (v.gestation_months || "?") + " " + unit + ", BP " + bp + sym + ")" + risk;
  }

  function safetyNote(lang) {
    if (lang === "hinglish") {
      return "\n\nNote: Yeh sirf ASHA field guidance hai — medical diagnosis nahi. High-risk mein PHC doctor review zaroori hai.";
    }
    if (lang === "tenglish") {
      return "\n\nNote: Idi ASHA sahayam kosam matrame — medical diagnosis kaadu. High-risk lo PHC doctor review avasaram.";
    }
    return "\n\nNote: For ASHA field support only — not a medical diagnosis. Escalate high-risk findings for PHC doctor review.";
  }

  function findMatchingVisit(lower, visits) {
    if (!visits || !visits.length) return null;
    for (var i = visits.length - 1; i >= 0; i--) {
      var v = visits[i];
      if (!v || !v.name) continue;
      var full = v.name.toLowerCase();
      var first = full.split(/\s+/)[0];
      if (lower.includes(full) || (first && first.length >= 2 && new RegExp("(?:^|\\s|[,?.!])" + first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=\\s|[,?.!]|$)", "i").test(lower))) {
        return v;
      }
    }
    return null;
  }

  function askPersonalAssistant(query, ctx) {
    ctx = ctx || {};
    var visits = Array.isArray(ctx.visits) ? ctx.visits : [];
    var drafts = Array.isArray(ctx.drafts) ? ctx.drafts : [];
    var lang = ctx.language || "hinglish";
    var q = String(query || "").trim();
    var lower = q.toLowerCase();

    if (!q) {
      return {
        text: lang === "hinglish"
          ? "Namaste! Main Asha Sakhi hoon. Aaj ki visits, high-risk mothers, danger signs, ya SMS bhejne ke baare mein poochiye."
          : lang === "tenglish"
          ? "Namaskaram! Nenu Asha Sakhi ni. Ee roju visits, high-risk cases, danger signs, leda PHC SMS gurinchi adagandi."
          : "Hello! I'm Asha Sakhi, your offline ASHA assistant. Ask about saved visits, high-risk alerts, follow-ups, or ANC danger signs.",
        actions: []
      };
    }

    var todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    var todayISO = todayStart.toISOString();
    var todayVisits = visits.filter(function (v) { return v.timestamp && v.timestamp >= todayISO; });
    var activeVisits = todayVisits.length ? todayVisits : visits;

    /* 1. Greetings & capabilities */
    if (/^(hi|hello|hey|namaste|namaskaram|help|sahayata|madad|what can you do|kya kar)\b/i.test(lower)) {
      var intro = lang === "hinglish"
        ? "Namaste! Main aapki Asha Sakhi hoon (offline AI assistant). Main yeh madad kar sakti hoon:\n• Aaj ki visits aur high-risk mothers dikhana\n• Kisi bhi patient (jaise Sunita Devi) ka BP/history batana\n• PHC Doctor SMS taiyaar karna\n• ANC danger signs aur iron/calcium guide dena"
        : lang === "tenglish"
        ? "Namaskaram! Nenu mee Asha Sakhi (offline AI assistant). Nenu ee sahayam cheyagalanu:\n• Ee roju visits mariyu high-risk list chupinchadam\n• Patient peru tho BP/vivaralu cheppadam\n• PHC Doctor SMS ready cheyadam\n• ANC danger signs mariyu iron/calcium guide ivvadam"
        : "Hello! I'm Asha Sakhi, your offline assistant. I can help you:\n• Check today's saved visits & high-risk alerts\n• Look up any mother's BP, symptoms, or next visit\n• Prepare and share PHC Doctor SMS alerts\n• Review ANC danger signs & IFA/calcium counseling";
      return { text: intro, actions: [] };
    }

    /* 2. SMS / share intent for a patient */
    var matchedForSms = findMatchingVisit(lower, visits);
    if (/(sms|message|share|bhej|send|pampu)/i.test(lower) && matchedForSms) {
      return {
        text: (lang === "hinglish"
          ? matchedForSms.name + " ka PHC SMS ready hai. Neeche button se SMS app mein kholein ya copy karein."
          : lang === "tenglish"
          ? matchedForSms.name + " gari PHC SMS ready ga undi. Kindha button tho SMS app lo open cheyyandi."
          : "PHC SMS for " + matchedForSms.name + " is ready. Tap below to open in your SMS app or copy it."),
        actions: [
          { type: "OPEN_SMS", visitId: matchedForSms.id, label: "📱 SMS: " + matchedForSms.name },
          { type: "OPEN_VISIT", visitId: matchedForSms.id, label: "👁 View Record" }
        ]
      };
    }

    /* 3. High-risk visits */
    if (/(high.?risk|alert|danger\s*list|urgent|critical|khatr|doctor\s*review|phc\s*list)/i.test(lower) && !/(sign|symptom|kya|what|when|kb|kab|guide)/i.test(lower)) {
      var risky = activeVisits.filter(function (v) { return v.high_risk_flag; });
      if (risky.length === 0) {
        return {
          text: lang === "hinglish"
            ? "Abhi tak koi high-risk visit record nahi hui hai."
            : lang === "tenglish"
            ? "Ippati varaku high-risk visits emi record kaaledu."
            : "No high-risk visits recorded yet.",
          actions: []
        };
      }
      var lines = risky.map(function (v, idx) {
        return (idx + 1) + ". " + formatVisitSummaryLine(v, lang) + (v.alert_reason ? "\n   → " + v.alert_reason : "");
      });
      var actions = risky.slice(0, 3).map(function (v) {
        return { type: "OPEN_SMS", visitId: v.id, label: "📱 SMS: " + (v.name || "Visit") };
      });
      return {
        text: (lang === "hinglish"
          ? "High-risk visits (" + risky.length + "):\n"
          : lang === "tenglish"
          ? "High-risk visits (" + risky.length + "):\n"
          : "High-risk visits (" + risky.length + "):\n") + lines.join("\n"),
        actions: actions
      };
    }

    /* 4. Daily summary / workload */
    if (/(summary|sammari|how many|kitn|mottham|total|count|today|aaj|ee roju|sync|pending|draft)/i.test(lower)) {
      var hr = todayVisits.filter(function (v) { return v.high_risk_flag; }).length;
      var pend = visits.filter(function (v) { return v.sync_status === "offline_pending"; }).length;
      var sumMsg = lang === "hinglish"
        ? "Aaj ki kul visits: " + todayVisits.length + "\nHigh-risk alerts: " + hr + "\nSync baki: " + pend + "\nSaved drafts: " + drafts.length
        : lang === "tenglish"
        ? "Ee roju mottham visits: " + todayVisits.length + "\nHigh-risk alerts: " + hr + "\nSync pending: " + pend + "\nSaved drafts: " + drafts.length
        : "Today's visits: " + todayVisits.length + "\nHigh-risk alerts: " + hr + "\nPending offline sync: " + pend + "\nSaved drafts: " + drafts.length;
      return { text: sumMsg, actions: [{ type: "OPEN_SUMMARY", label: "📊 " + (lang === "hinglish" ? "Summary Kholein" : lang === "tenglish" ? "Summary Open Cheyyandi" : "Open Summary") }] };
    }

    /* 5. Follow-up / next visits */
    if (/(next\s*visit|follow.?up|schedule|due|kab\s*jana|agla|tarvata)/i.test(lower)) {
      var scheduled = visits.filter(function (v) { return v.next_visit; });
      if (!scheduled.length) {
        return {
          text: lang === "hinglish"
            ? "Abhi kisi visit mein next visit date set nahi hai."
            : lang === "tenglish"
            ? "Inkaa ye visit lo next visit date ledu."
            : "No follow-up visit dates are scheduled yet.",
          actions: []
        };
      }
      var flines = scheduled.slice(-5).reverse().map(function (v) {
        return "• " + (v.name || "Unknown") + " — " + v.next_visit + (v.high_risk_flag ? " (High-Risk)" : "");
      });
      return {
        text: (lang === "hinglish" ? "Aane wali follow-up visits:\n" : lang === "tenglish" ? "Tarvata follow-up visits:\n" : "Upcoming follow-up visits:\n") + flines.join("\n"),
        actions: []
      };
    }

    /* 6. Patient-specific lookup */
    var patient = findMatchingVisit(lower, visits);
    if (patient) {
      var details = formatVisitSummaryLine(patient, lang) +
        "\nActions: " + ((patient.actions && patient.actions.length) ? patient.actions.join(", ") : "None") +
        "\nNext Visit: " + (patient.next_visit || "TBD") +
        (patient.alert_reason ? "\nAlert: " + patient.alert_reason : "") +
        (patient.raw_transcript ? "\nScript: \"" + patient.raw_transcript + "\"" : "");
      return {
        text: details,
        actions: [
          { type: "OPEN_VISIT", visitId: patient.id, label: "👁 View Full Record" },
          { type: "OPEN_SMS", visitId: patient.id, label: "📱 Share via SMS" }
        ]
      };
    }

    /* 7. ANC clinical guidance (non-diagnostic field support) */
    if (/(danger|warning|blood pressure|\bbp\b|140|150|160|sujan|swelling|vaapu|bleed|khoon|raktam|fits|seizure|blurred|dhundhla|headache|talanopu)/i.test(lower)) {
      var guide = lang === "hinglish"
        ? "ANC Danger Signs Checklist:\n1. BP >= 140/90 ke saath pair/chehre par sujan, tez sar dard, ya dhundhla dikhna → Turant PHC doctor review & SMS bhejein.\n2. BP >= 160 systolic → Urgent PHC referral.\n3. Bleeding (khoon), fits/jhatkay → Turant PHC / FRU le jayein."
        : lang === "tenglish"
        ? "ANC Danger Signs Checklist:\n1. BP >= 140/90 tho kaallu/mukham vaapu, talanopu, leda kanapaddam lo ibbandi → Ventane PHC doctor review & SMS pampandi.\n2. BP >= 160 systolic → Urgent PHC referral.\n3. Raktasravam (bleeding) leda fits → Ventane PHC ki teeskellandi."
        : "ANC Danger Signs Checklist:\n1. BP >= 140/90 with swelling, severe headache, or blurred vision → Urgent PHC doctor review & send PHC SMS.\n2. BP >= 160 systolic → Immediate PHC referral.\n3. Vaginal bleeding or fits/convulsions → Immediate transport to PHC / FRU.";
      return { text: guide + safetyNote(lang), actions: [] };
    }

    if (/(iron|ifa|calcium|folic|anemia|tablet|goli|nutrition|diet|khana)/i.test(lower)) {
      var medGuide = lang === "hinglish"
        ? "IFA & Calcium Field Counseling:\n• Iron-Folic Acid (IFA) aur Calcium goliyan alag samay par lene ki salah dein (calcium iron ke absorption ko kam karta hai).\n• Vitamin-C (neebu/amla) aur hari sabziyan sahayak hain.\n• Chakkar, saans phoolna, ya zyada kamzori ho toh PHC checkup karwayein."
        : lang === "tenglish"
        ? "IFA & Calcium Field Counseling:\n• Iron (IFA) mariyu Calcium tablets veru veru samayallo vesukommani cheppandi (calcium iron absorption nu taggistundi).\n• Aakukooralu, nimmakaya/amla manchidi.\n• Balam lekapovadam leda upiribaddakam unte PHC doctor daggara chupinchandi."
        : "IFA & Calcium Field Tips:\n• Advise taking Iron-Folic Acid (IFA) and Calcium tablets at separate times of day so calcium doesn't block iron absorption.\n• Encourage leafy greens, pulses, and vitamin-C foods (lemon/amla).\n• Refer to PHC if severe pallor, dizziness, or breathlessness is seen.";
      return { text: medGuide + safetyNote(lang), actions: [] };
    }

    /* 8. If the user typed/spoke a visit note inside the assistant, try parsing it */
    if (typeof root.parseVisitTranscript === "function") {
      var parsed = root.parseVisitTranscript(q, lang);
      if (parsed && parsed.fields && (parsed.fields.bp_systolic || (parsed.fields.name && parsed.fields.ward))) {
        return {
          text: (lang === "hinglish"
            ? "Yeh visit note jaisa lag raha hai: " + formatVisitSummaryLine(parsed.fields, lang) + ". Review karke save karein?"
            : lang === "tenglish"
            ? "Idi visit note laaga undi: " + formatVisitSummaryLine(parsed.fields, lang) + ". Review chesi save cheyyala?"
            : "This looks like a visit note: " + formatVisitSummaryLine(parsed.fields, lang) + ". Open Review to save?"),
          actions: [{ type: "PARSE_TO_REVIEW", transcript: q, label: "✅ Review & Save Visit" }]
        };
      }
    }

    /* Fallback helpful answer */
    return {
      text: (lang === "hinglish"
        ? "Main aapki visits aur ANC guidelines ke baare mein madad kar sakti hoon. Try karein: \"High-risk patients\", \"Today's summary\", \"Danger signs\", ya kisi patient ka naam poochein."
        : lang === "tenglish"
        ? "Nenu mee visits mariyu ANC guidelines gurinchi cheppagalanu. Ivi try cheyyandi: \"High-risk patients\", \"Today's summary\", \"Danger signs\", leda patient peru adagandi."
        : "I can help with your saved visits, patient lookups, PHC SMS sharing, and ANC guidelines. Try asking: \"High-risk patients\", \"Today's summary\", \"Danger signs\", or ask about a mother by name."),
      actions: []
    };
  }

  root.askPersonalAssistant = askPersonalAssistant;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { askPersonalAssistant: askPersonalAssistant };
  }
})(typeof window !== "undefined" ? window : globalThis);
