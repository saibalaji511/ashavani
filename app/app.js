/* ───────────────────────────────────────────────────────────────
   AshaVani – Main Application  (plain JS, no deps)
   Screens, voice flow, storage (localStorage), draft persistence
   ─────────────────────────────────────────────────────────────── */

/* global parseVisitTranscript, applyCorrectionTranscript, evaluateRisk, detectIntent,
          generateReadback, generatePHCSMS, getLangTexts, exportPoshanCSV, exportABDMFHIR,
          SEED_PATIENTS, Storage, askPersonalAssistant */

(function () {
  "use strict";

  /* ── State ─────────────────────────────────────────────────── */

  var language = "hinglish";
  var visits = [];              // confirmed visits (today)
  var draft = null;             // current unsaved parsed fields
  var drafts = [];              // saved drafts (localStorage)
  var isListening = false;
  var recognition = null;
  var mediaStream = null;
  var audioCtx = null;
  var analyser = null;
  var animFrame = null;
  var failedAttempts = 0;
  var activeReviewFields = null;
  var editingContext = null;    // { mode: "new" | "review" | "visit", visitId?: number, raw_transcript?: string }
  var activeDetailVisitId = null;
  var phcPhone = "";
  var aiInitialized = false;
  var aiListening = false;
  var aiRecognition = null;
  var simulateOffline = false;
  var listenTimeout = null;
  var errorTimer = null;

  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  var LANG_MAP = {
    hinglish:"hi-IN",
    tenglish:"te-IN",
    english:"en-IN"
  };

  function errText() {
    var t = getLangTexts(language);
    return t.errors || {};
  }

  /* ── Friendly error banner ─────────────────────────────────── */

  function showError(msg) {
    var banner = document.getElementById("error-banner");
    var txt = document.getElementById("error-text");
    if (!banner || !txt) return;
    txt.textContent = msg;
    banner.classList.remove("hidden");
    if (errorTimer) clearTimeout(errorTimer);
    errorTimer = setTimeout(clearError, 7000);
  }

  function clearError() {
    var banner = document.getElementById("error-banner");
    if (banner) banner.classList.add("hidden");
    if (errorTimer) { clearTimeout(errorTimer); errorTimer = null; }
  }

  /* ── Storage helpers (backed by Storage module) ────────────── */

  Storage.onError = function (msg, code) {
    var e = errText();
    if (code === "write_failed" && e.storageWriteFailed) { showError(e.storageWriteFailed); return; }
    if (code === "corrupt" && e.storageCorrupt) { showError(e.storageCorrupt); return; }
    if (code === "blocked" && e.storageBlocked) { showError(e.storageBlocked); return; }
    showError(msg);
  };

  function loadVisits() { visits = Storage.loadVisits(); }
  function saveVisits() { return Storage.saveVisits(visits); }
  function addVisit(visit) { return Storage.addVisit(visits, visit, isEffectivelyOnline()); }

  function loadDrafts() { drafts = Storage.loadDrafts(); }
  function saveDrafts() { return Storage.saveDrafts(drafts); }

  function loadCurrentDraft() { draft = Storage.loadCurrentDraft(); return draft; }
  function saveCurrentDraft(fields) { draft = fields; return Storage.saveCurrentDraft(fields); }
  function clearCurrentDraft() { draft = null; Storage.clearCurrentDraft(); }

  /* ── Online helpers ────────────────────────────────────────── */

  function isEffectivelyOnline() { return navigator.onLine && !simulateOffline; }

  function updateOnlineBadge() {
    var badge = document.getElementById("online-badge");
    var t = getLangTexts(language);
    if (isEffectivelyOnline()) {
      badge.className = "online-badge";
      badge.textContent = t.onlineStatus || "Online";
    } else {
      badge.className = "offline-badge";
      badge.textContent = t.offlineStatus || "Offline";
    }
  }

  /* ── Render helpers ────────────────────────────────────────── */

  function renderVisits() {
    var t = getLangTexts(language);
    var heading = document.getElementById("visits-heading");
    var list = document.getElementById("visits-list");
    var badge = document.getElementById("sidebar-badge");

    /* filter to today's visits */
    var todayStart = new Date(); todayStart.setHours(0,0,0,0);
    var todayISO = todayStart.toISOString();
    var todayVisits = visits.filter(function(v){ return v.timestamp >= todayISO; });

    if (badge) {
      badge.textContent = String(todayVisits.length);
      badge.classList.toggle("hidden", todayVisits.length === 0);
    }

    heading.innerHTML = t.todayVisits + (todayVisits.length ? ' <span class="count">(' + todayVisits.length + ')</span>' : '');

    if (todayVisits.length === 0) {
      list.innerHTML = '<div class="empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 1a4 4 0 0 0-4 4v7a4 4 0 0 0 8 0V5a4 4 0 0 0-4-4z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg><p id="no-visits-text">' + esc(t.noVisits) + '</p></div>';
      return;
    }

    list.innerHTML = todayVisits.slice().reverse().map(function(v) {
      var cls = v.high_risk_flag ? "visit-card high-risk" : "visit-card routine";
      var badge = v.high_risk_flag
        ? '<span class="badge badge-highrisk">' + esc(t.badgeHighRisk || "High-Risk") + '</span>'
        : '<span class="badge badge-routine">' + esc(t.badgeRoutine || "Routine") + '</span>';
      var syncCls = v.sync_status === "synced" ? "sync-badge sync-synced" : "sync-badge sync-offline";
      var syncLabel = v.sync_status === "synced" ? (t.syncSynced || "✓ Synced (Demo)") : (t.syncOffline || "⏳ Waiting to sync (Demo)");
      var smsBadge = v.phc_sms_sent ? '<span class="sms-badge">' + esc(t.smsSentBadge || "SMS Sent") + '</span>' : '';
      var alertLine = v.alert_reason ? '<div class="alert-reason">⚠ ' + esc(v.alert_reason) + '</div>' : '';
      var sympLine = (v.symptoms && v.symptoms.length) ? '<div class="details">' + esc(v.symptoms.join(", ")) + '</div>' : '';
      var actLine = (v.actions && v.actions.length) ? '<div class="details">' + esc(v.actions.join(", ")) + '</div>' : '';
      var nextLine = v.next_visit ? '<div class="details">' + esc((t.fieldLabels && t.fieldLabels.nextVisit) || "Next Visit") + ': ' + esc(v.next_visit) + '</div>' : '';
      var scriptLine = (v.raw_transcript && v.raw_transcript !== "manual_entry")
        ? '<div class="visit-transcript-snippet">"' + esc(v.raw_transcript.length > 72 ? v.raw_transcript.slice(0, 72) + "…" : v.raw_transcript) + '"</div>'
        : '';

      return '<div class="' + cls + '" data-id="' + v.id + '">' +
        '<div class="name">' + esc(v.name || "Unknown") + ' ' + badge + '</div>' +
        '<div class="details">Ward ' + (v.ward||"?") + ' • ' + (v.gestation_months||"?") + ' ' + esc(t.gestUnit || "months") + ' • BP ' + (v.bp_systolic||"?") + '/' + (v.bp_diastolic||"?") + '</div>' +
        sympLine + actLine + nextLine + scriptLine + alertLine +
        '<div class="card-footer">' +
          '<div><span class="' + syncCls + '">' + esc(syncLabel) + '</span> ' + smsBadge + '</div>' +
          '<div class="card-actions">' +
            '<label><input type="checkbox" class="gov-check" data-id="' + v.id + '" aria-label="Mark entered in government app for ' + esc(v.name || "visit") + '" ' + (v.gov_app_entered ? "checked" : "") + '> ' + esc(t.govAppLabel || "Gov App") + '</label>' +
            '<button class="btn-visit-action btn-view-visit" data-id="' + v.id + '" aria-label="View saved script and details for ' + esc(v.name || "visit") + '">👁 Details</button>' +
            '<button class="btn-visit-action sms-btn-inline btn-visit-sms" data-id="' + v.id + '" aria-label="Share visit via SMS for ' + esc(v.name || "visit") + '">📱 SMS</button>' +
            '<button class="btn-copy" data-id="' + v.id + '" aria-label="Copy visit summary for ' + esc(v.name || "visit") + '">' + esc(t.copyBtn || "📋 Copy") + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join("");

    /* event delegation for view, sms, copy & gov checkbox */
    list.querySelectorAll(".btn-view-visit").forEach(function(btn) {
      btn.onclick = function() { openVisitDetail(parseInt(btn.dataset.id, 10)); };
    });
    list.querySelectorAll(".btn-visit-sms").forEach(function(btn) {
      btn.onclick = function() {
        var v = visits.find(function(x){ return x.id === parseInt(btn.dataset.id, 10); });
        if (v) openSmS(v);
      };
    });
    list.querySelectorAll(".btn-copy").forEach(function(btn) {
      btn.onclick = function() { copyVisit(parseInt(btn.dataset.id, 10)); };
    });
    list.querySelectorAll(".gov-check").forEach(function(cb) {
      cb.onchange = function() { toggleGovApp(parseInt(cb.dataset.id, 10), cb.checked); };
    });
  }

  function openVisitDetail(id) {
    var v = visits.find(function(x){ return x.id === id; });
    if (!v) return;
    activeDetailVisitId = id;
    var t = getLangTexts(language);
    var fl = t.fieldLabels || {};
    var heading = document.getElementById("detail-heading");
    if (heading) heading.textContent = v.name || "Saved Visit";

    var banner = document.getElementById("detail-risk-banner");
    if (banner) {
      banner.innerHTML = v.high_risk_flag
        ? '<div class="risk-banner high">⚠️ ' + esc(v.alert_reason || "High-Risk — PHC Doctor Review Needed") + '</div>'
        : '<div class="risk-banner ok">' + esc(t.routineBanner || "✓ Routine — No alerts") + '</div>';
    }

    var fieldsEl = document.getElementById("detail-fields");
    if (fieldsEl) {
      var timeStr = v.timestamp ? new Date(v.timestamp).toLocaleString("en-IN") : "—";
      fieldsEl.innerHTML = [
        row(fl.name || "Name", v.name),
        row(fl.ward || "Ward", v.ward),
        row(fl.gestation || "Gestation", v.gestation_months ? v.gestation_months + " " + t.gestUnit : null),
        row(fl.bp || "BP", v.bp_systolic ? v.bp_systolic + " / " + v.bp_diastolic : null),
        row(fl.symptoms || "Symptoms", v.symptoms && v.symptoms.length ? v.symptoms.join(", ") : null),
        row(fl.actions || "Actions", v.actions && v.actions.length ? v.actions.join(", ") : null),
        row(fl.nextVisit || "Next Visit", v.next_visit),
        row("Time Saved", timeStr)
      ].join("");
    }

    var scriptEl = document.getElementById("detail-transcript");
    if (scriptEl) {
      scriptEl.textContent = v.raw_transcript || "—";
    }
    var modal = document.getElementById("visit-detail-modal");
    if (modal) modal.classList.add("open");
  }

  function closeVisitDetail() {
    var modal = document.getElementById("visit-detail-modal");
    if (modal) modal.classList.remove("open");
  }

  function renderDrafts() {
    loadDrafts();
    var t = getLangTexts(language);
    var list = document.getElementById("drafts-list");
    if (drafts.length === 0) {
      list.innerHTML = '<div class="empty-state"><p id="no-drafts-text">' + esc(t.noDrafts || "No drafts saved") + '</p></div>';
      return;
    }
    list.innerHTML = drafts.map(function(d, idx) {
      var dName = esc(d.name || "Unknown");
      return '<div class="draft-card">' +
        '<span class="badge-draft">' + esc(t.badgeDraft || "Draft") + '</span>' +
        '<button class="btn-delete-draft" data-idx="' + idx + '" aria-label="Delete draft for ' + dName + '">✕</button>' +
        '<div class="details" style="margin-top:6px">' +
          dName + ' • Ward ' + (d.ward||"?") + ' • BP ' + (d.bp_systolic||"?") + '/' + (d.bp_diastolic||"?") +
        '</div>' +
        '<button class="btn-resume-draft" data-idx="' + idx + '" aria-label="Resume and edit draft for ' + dName + '">' + esc(t.resumeDraftBtn || "Resume & Edit") + '</button>' +
      '</div>';
    }).join("");

    list.querySelectorAll(".btn-delete-draft").forEach(function(btn) {
      btn.onclick = function() { deleteDraft(parseInt(btn.dataset.idx)); };
    });
    list.querySelectorAll(".btn-resume-draft").forEach(function(btn) {
      btn.onclick = function() { resumeDraft(parseInt(btn.dataset.idx)); };
    });
  }

  function deleteDraft(idx) {
    drafts.splice(idx, 1);
    saveDrafts();
    renderDrafts();
  }

  function resumeDraft(idx) {
    var d = drafts[idx];
    if (!d) return;
    openManualEntry(d);
    deleteDraft(idx);
  }

  function copyVisit(id) {
    var v = visits.find(function(x){ return x.id === id; });
    if (!v) return;
    var t = getLangTexts(language);
    var e = t.errors || {};
    var text = (v.name||"N/A") + " | Ward " + (v.ward||"?") + " | " + (v.gestation_months||"?") + "mo | BP " +
      (v.bp_systolic||"?") + "/" + (v.bp_diastolic||"?") + " | " + ((v.symptoms||[]).join(", ")||"None") +
      " | " + ((v.actions||[]).join(", ")||"None") + " | Next: " + (v.next_visit||"TBD") +
      (v.high_risk_flag ? " | ⚠️ " + v.alert_reason : "");
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      showError(e.clipboardUnsupported || "Copy not supported on this browser. Please select text manually.");
      return;
    }
    try {
      navigator.clipboard.writeText(text).then(function() {
        var btn = document.querySelector('.btn-copy[data-id="' + id + '"]');
        if (btn) { btn.textContent = t.copiedBtn || "✓ Copied"; setTimeout(function(){ btn.textContent = t.copyBtn || "📋 Copy"; }, 1500); }
      }).catch(function() {
        showError(e.clipboardFailed || "Could not copy visit text. Please check browser permissions.");
      });
    } catch (clipErr) {
      showError(e.clipboardUnsupported || "Could not copy visit text. Please select text manually.");
    }
  }

  function toggleGovApp(id, checked) {
    var v = visits.find(function(x){ return x.id === id; });
    if (v) { v.gov_app_entered = checked; saveVisits(); }
  }

  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  /* ── Voice: start / stop ───────────────────────────────────── */

  function startListening() {
    var e = errText();
    if (!SpeechRecognition) {
      showError(e.speechUnsupported || "Voice recognition is not supported in this browser. Type your visit note below.");
      showQuickInput();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showError(e.micUnavailable || "Microphone access is unavailable here. Please type your visit note below.");
      showQuickInput();
      return;
    }
    clearNoise();
    clearError();

    Promise.resolve().then(function() {
      return navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression:true, echoCancellation:true, autoGainControl:true }
      });
    }).then(function(stream) {
      mediaStream = stream;
      try {
        var AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) {
          audioCtx = new AudioCtor();
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.8;
          audioCtx.createMediaStreamSource(stream).connect(analyser);
          animateWaveform();
        }
      } catch (audioErr) {
        console.warn("Waveform audio context error:", audioErr);
      }

      try {
        recognition = new SpeechRecognition();
        recognition.lang = LANG_MAP[language] || "hi-IN";
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;
      } catch (recErr) {
        stopMedia();
        showError(errText().recInitFailed || "Could not initialize speech recognition. Please type your visit note.");
        showQuickInput();
        return;
      }

      var finalText = "";
      var bestConf = 0;

      recognition.onresult = function(ev) {
        try {
          var interim = "";
          for (var i = ev.resultIndex; i < ev.results.length; i++) {
            var r = ev.results[i];
            if (r.isFinal) { finalText += r[0].transcript + " "; bestConf = Math.max(bestConf, r[0].confidence || 0); }
            else { interim += r[0].transcript; }
          }
          showTranscript(finalText.trim(), interim);
        } catch (resErr) {
          console.warn("Speech result error:", resErr);
        }
      };

      recognition.onend = function() {
        if (listenTimeout) { clearTimeout(listenTimeout); listenTimeout = null; }
        isListening = false;
        updateMicUI();
        stopMedia();
        if (finalText.trim()) processTranscript(finalText.trim(), bestConf);
      };

      recognition.onerror = function(ev) {
        if (listenTimeout) { clearTimeout(listenTimeout); listenTimeout = null; }
        console.warn("SpeechRecognition error:", ev && ev.error);
        isListening = false;
        updateMicUI();
        stopMedia();
        var err = errText();
        var errCode = ev && ev.error ? ev.error : "unknown";
        if (errCode === "not-allowed" || errCode === "service-not-allowed") {
          showError(err.recPermissionDenied || "Microphone permission denied. Please allow mic access or type below.");
          showQuickInput();
        } else if (errCode === "audio-capture") {
          showError(err.recNoMic || "No microphone found. Please check your device or type below.");
          showQuickInput();
        } else if (errCode === "network") {
          showError(err.recNetwork || "Speech recognition needs network on this device. Please type your note below.");
          showQuickInput();
        } else if (errCode === "no-speech") {
          showError(err.recNoSpeech || "No speech detected. Tap the mic and speak clearly, or type below.");
        } else if (errCode !== "aborted") {
          showError(err.recStopped ? err.recStopped(errCode) : ("Voice capture stopped (" + errCode + "). You can try again or type below."));
        }
      };

      try {
        recognition.start();
        isListening = true;
        updateMicUI();
        listenTimeout = setTimeout(function(){ stopListening(); }, 30000);
      } catch (startErr) {
        if (listenTimeout) { clearTimeout(listenTimeout); listenTimeout = null; }
        isListening = false;
        updateMicUI();
        stopMedia();
        showError(errText().recStartFailed || "Could not start listening. Please try again or type below.");
        showQuickInput();
      }

    }).catch(function(err) {
      console.error("Mic error:", err);
      var errMsgs = errText();
      if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
        showError(errMsgs.micDenied || "Microphone permission was denied. Please enable it in browser settings or type below.");
      } else if (err && err.name === "NotFoundError") {
        showError(errMsgs.micNotFound || "No microphone detected on this device. Please type your visit note below.");
      } else {
        showError(errMsgs.micError || "Could not access microphone. Please type your visit note below.");
      }
      showQuickInput();
    });
  }

  function stopListening() {
    if (listenTimeout) { clearTimeout(listenTimeout); listenTimeout = null; }
    if (recognition) { try { recognition.stop(); } catch(e){ /* ignore */ } }
    isListening = false;
    updateMicUI();
    stopMedia();
  }

  function stopMedia() {
    if (animFrame) { try { cancelAnimationFrame(animFrame); } catch(e){} animFrame = null; }
    if (mediaStream) {
      try { mediaStream.getTracks().forEach(function(t){ try { t.stop(); } catch(e){} }); } catch(e){}
      mediaStream = null;
    }
    if (audioCtx && audioCtx.state !== "closed") {
      try { audioCtx.close(); } catch(e){}
      audioCtx = null;
    }
    analyser = null;
    resetWaveform();
  }

  function updateMicUI() {
    var btn = document.getElementById("mic-btn");
    var label = document.getElementById("listening-label");
    if (isListening) {
      btn.className = "mic-btn recording";
      btn.setAttribute("aria-label", "Stop recording");
      label.style.display = "";
    } else {
      btn.className = "mic-btn idle";
      btn.setAttribute("aria-label", "Start recording");
      label.style.display = "none";
    }
  }

  /* ── Waveform ──────────────────────────────────────────────── */

  function initWaveformBars() {
    var container = document.getElementById("waveform");
    container.innerHTML = "";
    for (var i = 0; i < 32; i++) {
      var bar = document.createElement("div");
      bar.className = "bar";
      bar.style.height = "4px";
      container.appendChild(bar);
    }
  }

  function animateWaveform() {
    if (!analyser) return;
    try {
      var data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
      var bars = document.querySelectorAll("#waveform .bar");
      var step = Math.max(1, Math.floor(data.length / 32));
      for (var i = 0; i < Math.min(32, bars.length); i++) {
        var val = data[i * step] || 0;
        bars[i].style.height = Math.max(4, (val / 255) * 64) + "px";
        bars[i].style.opacity = 0.4 + (val / 255) * 0.6;
      }
      animFrame = requestAnimationFrame(animateWaveform);
    } catch (e) {
      resetWaveform();
    }
  }

  function resetWaveform() {
    var bars = document.querySelectorAll("#waveform .bar");
    bars.forEach(function(b) { b.style.height = "4px"; b.style.opacity = "0.2"; });
  }

  /* ── Transcript display ────────────────────────────────────── */

  function showTranscript(final, interim) {
    var box = document.getElementById("transcript-box");
    var text = document.getElementById("transcript-text");
    box.style.display = "";
    text.innerHTML = esc(final) + (interim ? ' <span class="interim">' + esc(interim) + '</span>' : '');
  }

  function hideTranscript() {
    document.getElementById("transcript-box").style.display = "none";
    document.getElementById("transcript-text").innerHTML = "";
  }

  /* ── Speaking (TTS) ────────────────────────────────────────── */

  function speak(text) {
    return new Promise(function(resolve) {
      if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
        resolve();
        return;
      }
      var box = document.getElementById("speaking-box");
      var txt = document.getElementById("speaking-text");
      var done = false;
      var speakTimer = null;
      function finish() {
        if (done) return;
        done = true;
        if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
        if (box) box.style.display = "none";
        resolve();
      }
      try {
        window.speechSynthesis.cancel();
        if (box && txt) { box.style.display = ""; txt.textContent = text; }

        var utter = new SpeechSynthesisUtterance(text);
        utter.lang = LANG_MAP[language] || "hi-IN";
        utter.rate = 0.9;
        var voices = [];
        try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
        var v = voices.find(function(v2){ return v2.lang === utter.lang; }) ||
                voices.find(function(v2){ return v2.lang.startsWith(utter.lang.split("-")[0]); }) ||
                voices.find(function(v2){ return v2.lang.startsWith("en"); });
        if (v) utter.voice = v;

        utter.onend = finish;
        utter.onerror = function(ev) {
          if (ev && ev.error && ev.error !== "canceled" && ev.error !== "interrupted") {
            console.warn("Speech synthesis error:", ev.error);
          }
          finish();
        };
        speakTimer = setTimeout(finish, 12000);
        window.speechSynthesis.speak(utter);
      } catch (err) {
        console.warn("Speech synthesis failed:", err);
        finish();
      }
    });
  }

  /* ── Process transcript ────────────────────────────────────── */

  function processTranscript(text, confidence) {
    try {
      /* intent on existing review */
      if (activeReviewFields) {
        var intent = detectIntent(text);
        if (intent) {
          if (intent.type === "CONFIRM") { confirmReview(); return; }
          if (intent.type === "EDIT_FIELD" && intent.field === "bp" && intent.value) {
            activeReviewFields.bp_systolic = intent.value.systolic;
            activeReviewFields.bp_diastolic = intent.value.diastolic;
            activeReviewFields.raw_transcript = (activeReviewFields.raw_transcript ? activeReviewFields.raw_transcript + " | " : "") + text;
            var risk = evaluateRisk(activeReviewFields);
            activeReviewFields.high_risk_flag = risk.high_risk_flag;
            activeReviewFields.alert_reason = risk.alert_reason;
            saveCurrentDraft(activeReviewFields);
            showReview(activeReviewFields);
            var t = getLangTexts(language);
            speak(t.bpUpdate(intent.value.systolic, intent.value.diastolic));
            return;
          }
          if (intent.type === "DAILY_SUMMARY") { openSummary(); return; }
          if (intent.type === "PHC_SMS" || intent.type === "PHC_SMS_CONFIRM") { openSmS(activeReviewFields); return; }
        }
        /* Apply partial corrections (name, ward, months, symptoms, actions, next visit, BP) */
        if (typeof applyCorrectionTranscript === "function") {
          var updatedFields = applyCorrectionTranscript(activeReviewFields, text, language);
          if (updatedFields.length > 0) {
            saveCurrentDraft(activeReviewFields);
            showReview(activeReviewFields);
            speak(generateReadback(activeReviewFields, language));
            return;
          }
        }
        if (intent && (intent.type === "REJECT" || intent.type === "EDIT_VOICE")) {
          openManualEntry(activeReviewFields, { mode: "review" });
          return;
        }
      }

      /* daily summary */
      var intent2 = detectIntent(text);
      if (intent2 && intent2.type === "DAILY_SUMMARY") { openSummary(); return; }

      /* noise check */
      if (confidence < 0.70 && confidence > 0) {
        showNoise();
        failedAttempts++;
        var t2 = getLangTexts(language);
        speak(t2.noiseWarn);
        var partialNoisy = parseVisitTranscript(text, language);
        if (failedAttempts >= 2) {
          failedAttempts = 0;
          openManualEntry(partialNoisy.fields, { mode: "new" });
        } else {
          showReview(partialNoisy.fields);
        }
        return;
      }

      /* parse */
      var parsed = parseVisitTranscript(text, language);
      var fields = parsed.fields;
      var risk2 = evaluateRisk(fields);
      fields.high_risk_flag = risk2.high_risk_flag;
      fields.alert_reason = risk2.alert_reason;
      fields.language_mode = language;

      if (parsed.missing.length > 0 && parsed.confidence < 0.3) {
        failedAttempts++;
        saveCurrentDraft(fields);
        showReview(fields);
        showError(errText().processFailed || "Some details were not recognized. Tap Edit to adjust or speak again.");
        return;
      }

      failedAttempts = 0;
      saveCurrentDraft(fields);
      showReview(fields);
      var rb = generateReadback(fields, language);
      speak(rb);
    } catch (err) {
      console.error("Transcript processing error:", err);
      showError(errText().processFailed || "Could not process note. Please try manual entry.");
    }
  }

  /* ── Review sheet ──────────────────────────────────────────── */

  function showReview(fields) {
    activeReviewFields = fields;
    var container = document.getElementById("review-fields");
    var banner = document.getElementById("review-risk-banner");
    var smsBtn = document.getElementById("btn-review-sms");
    var transcriptBox = document.getElementById("review-transcript-box");
    var t = getLangTexts(language);
    var fl = t.fieldLabels || {};

    if (transcriptBox) {
      if (fields.raw_transcript && fields.raw_transcript !== "manual_entry") {
        transcriptBox.style.display = "";
        transcriptBox.innerHTML = '<strong>' + esc(t.transcriptLabel || "Transcript") + '</strong>' + esc(fields.raw_transcript);
      } else {
        transcriptBox.style.display = "none";
        transcriptBox.innerHTML = "";
      }
    }

    container.innerHTML = [
      row(fl.name || "Name", fields.name),
      row(fl.ward || "Ward", fields.ward),
      row(fl.gestation || "Gestation", fields.gestation_months ? fields.gestation_months + " " + t.gestUnit : null),
      row(fl.bp || "BP", fields.bp_systolic ? fields.bp_systolic + " / " + fields.bp_diastolic : null),
      row(fl.symptoms || "Symptoms", fields.symptoms && fields.symptoms.length ? fields.symptoms.join(", ") : null),
      row(fl.actions || "Actions", fields.actions && fields.actions.length ? fields.actions.join(", ") : null),
      row(fl.nextVisit || "Next Visit", fields.next_visit)
    ].join("");

    if (fields.high_risk_flag) {
      banner.innerHTML = '<div class="risk-banner high">⚠️ ' + esc(fields.alert_reason) + '</div>';
      smsBtn.style.display = "";
    } else {
      banner.innerHTML = '<div class="risk-banner ok">' + esc(t.routineBanner || "✓ Routine — No alerts") + '</div>';
      smsBtn.style.display = "none";
    }

    document.getElementById("btn-confirm").textContent = t.confirmBtn;
    document.getElementById("btn-reject").textContent = t.editBtn;

    document.getElementById("review-overlay").classList.add("open");
    document.getElementById("review-sheet").classList.add("open");
  }

  function row(label, value) {
    return '<div class="review-field"><span class="label">' + label + '</span><span class="value">' + esc(value != null ? String(value) : "—") + '</span></div>';
  }

  function closeReview() {
    document.getElementById("review-overlay").classList.remove("open");
    document.getElementById("review-sheet").classList.remove("open");
  }

  function confirmReview() {
    if (!activeReviewFields) return;
    var fields = activeReviewFields;
    addVisit(fields);
    clearCurrentDraft();
    closeReview();
    activeReviewFields = null;
    renderVisits();
    hideTranscript();

    var t = getLangTexts(language);
    if (!isEffectivelyOnline()) speak(t.offlineSave);
    speak(t.saveConfirm);
    if (fields.high_risk_flag) openSmS(fields);
  }

  /* ── Summary drawer ────────────────────────────────────────── */

  function openSummary() {
    var todayStart = new Date(); todayStart.setHours(0,0,0,0);
    var todayISO = todayStart.toISOString();
    var todayVisits = visits.filter(function(v){ return v.timestamp >= todayISO; });
    var highRisk = todayVisits.filter(function(v){ return v.high_risk_flag; });
    var offline = visits.filter(function(v){ return v.sync_status === "offline_pending"; });
    var t = getLangTexts(language);

    document.getElementById("summary-title").textContent = t.summaryTitle;
    document.getElementById("summary-stats").innerHTML =
      sumRow(t.totalVisitsLabel || "Total Visits Today", todayVisits.length) +
      sumRow(t.highRiskAlertsLabel || "High-Risk Alerts", highRisk.length) +
      sumRow(t.offlinePendingLabel || "Offline Pending (Demo)", offline.length);

    document.getElementById("summary-overlay").classList.add("open");
    document.getElementById("summary-drawer").classList.add("open");

    speak(t.summary(todayVisits.length, highRisk.length));
  }

  function sumRow(label, val) {
    return '<div class="summary-stat"><span class="label">' + label + '</span><span class="value">' + val + '</span></div>';
  }

  function closeSummary() {
    document.getElementById("summary-overlay").classList.remove("open");
    document.getElementById("summary-drawer").classList.remove("open");
  }

  /* ── Manual entry / Edit modal ─────────────────────────────── */

  function openManualEntry(prefill, ctx) {
    prefill = prefill || {};
    editingContext = ctx || { mode: "new", raw_transcript: prefill.raw_transcript || "manual_entry" };
    if (!editingContext.raw_transcript && prefill.raw_transcript) {
      editingContext.raw_transcript = prefill.raw_transcript;
    }
    document.getElementById("m-name").value = prefill.name || "";
    document.getElementById("m-ward").value = prefill.ward || "";
    document.getElementById("m-gest").value = prefill.gestation_months || "";
    document.getElementById("m-sys").value  = prefill.bp_systolic || "";
    document.getElementById("m-dia").value  = prefill.bp_diastolic || "";
    document.getElementById("m-symptoms").value = (prefill.symptoms || []).join(", ");
    document.getElementById("m-actions").value  = (prefill.actions || []).join(", ");
    document.getElementById("m-next").value = prefill.next_visit || "";
    document.getElementById("manual-modal").classList.add("open");
  }

  function closeManualEntry() {
    document.getElementById("manual-modal").classList.remove("open");
  }

  function saveManualEntry() {
    var fields = {
      name: document.getElementById("m-name").value.trim() || null,
      ward: parseInt(document.getElementById("m-ward").value, 10) || null,
      gestation_months: parseInt(document.getElementById("m-gest").value, 10) || null,
      bp_systolic:  parseInt(document.getElementById("m-sys").value, 10) || null,
      bp_diastolic: parseInt(document.getElementById("m-dia").value, 10) || null,
      symptoms: document.getElementById("m-symptoms").value.split(",").map(function(s){return s.trim();}).filter(Boolean),
      actions:  document.getElementById("m-actions").value.split(",").map(function(s){return s.trim();}).filter(Boolean),
      next_visit: document.getElementById("m-next").value || null,
      raw_transcript: (editingContext && editingContext.raw_transcript) ? editingContext.raw_transcript : "manual_entry",
      language_mode: language
    };
    var risk = evaluateRisk(fields);
    fields.high_risk_flag = risk.high_risk_flag;
    fields.alert_reason = risk.alert_reason;

    if (editingContext && editingContext.mode === "review") {
      activeReviewFields = Object.assign({}, activeReviewFields || {}, fields);
      saveCurrentDraft(activeReviewFields);
      closeManualEntry();
      showReview(activeReviewFields);
      editingContext = null;
      return;
    }

    if (editingContext && editingContext.mode === "visit" && editingContext.visitId) {
      var target = visits.find(function(x){ return x.id === editingContext.visitId; });
      if (target) {
        Object.assign(target, fields);
        saveVisits();
        renderVisits();
        closeManualEntry();
        openVisitDetail(target.id);
        editingContext = null;
        return;
      }
    }

    editingContext = null;
    addVisit(fields);
    closeManualEntry();
    renderVisits();
  }

  /* ── PHC SMS modal ─────────────────────────────────────────── */

  var smsFields = null;
  function getCleanPhcPhone() {
    return (phcPhone || "").replace(/[^\d+]/g, "");
  }

  function openSmS(fields) {
    smsFields = fields;
    document.getElementById("sms-preview").textContent = generatePHCSMS(fields);
    var note = document.getElementById("sms-recipient-note");
    if (note) {
      var clean = getCleanPhcPhone();
      note.textContent = clean
        ? ("Recipient: " + clean + " (change in Settings)")
        : "No PHC phone saved — your SMS app will prompt you to pick a contact (set in Settings).";
    }
    document.getElementById("sms-modal").classList.add("open");
  }

  function closeSmS() {
    document.getElementById("sms-modal").classList.remove("open");
  }

  function markVisitSmsSent() {
    if (smsFields && smsFields.id) {
      var v = visits.find(function(x){ return x.id === smsFields.id; });
      if (v) { v.phc_sms_sent = true; saveVisits(); renderVisits(); }
    }
  }

  function smsOpen() {
    var e = errText();
    try {
      var body = encodeURIComponent(generatePHCSMS(smsFields || {}));
      var recipient = getCleanPhcPhone();
      var smsUri = "sms:" + recipient + "?body=" + body;
      if (document.body && typeof document.createElement === "function") {
        var link = document.createElement("a");
        link.href = smsUri;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        markVisitSmsSent();
        return;
      }
      var win = window.open(smsUri, "_blank");
      if (!win) {
        showError(e.smsOpenBlocked || "Could not open SMS app automatically. Use Copy & Mark Sent instead.");
      } else {
        markVisitSmsSent();
      }
    } catch (err) {
      showError(e.smsOpenFailed || "Could not launch SMS app on this browser. Please copy the SMS text instead.");
    }
  }

  function smsShare() {
    var text = generatePHCSMS(smsFields || {});
    if (navigator.share) {
      navigator.share({
        title: "AshaVani Visit Alert",
        text: text
      }).then(function() {
        markVisitSmsSent();
      }).catch(function(err) {
        if (err && err.name !== "AbortError") {
          smsCopy();
        }
      });
      return;
    }
    smsCopy();
  }

  function smsCopy() {
    var e = errText();
    var text = generatePHCSMS(smsFields || {});
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      showError(e.clipboardUnsupported || "Copy not supported on this browser. Please copy from the preview box.");
      return;
    }
    try {
      navigator.clipboard.writeText(text).then(function() {
        markVisitSmsSent();
        closeSmS();
      }).catch(function() {
        showError(e.smsCopyFailed || "Could not copy SMS automatically. Please copy from the preview box.");
      });
    } catch (err) {
      showError(e.smsCopyFailed || "Could not copy SMS automatically. Please copy from the preview box.");
    }
  }

  /* ── Noise banner ──────────────────────────────────────────── */

  function showNoise() {
    var t = getLangTexts(language);
    document.getElementById("noise-text").textContent = t.noiseWarn;
    document.getElementById("noise-banner").classList.remove("hidden");
    setTimeout(clearNoise, 5000);
  }

  function clearNoise() { document.getElementById("noise-banner").classList.add("hidden"); }

  /* ── Sidebar drawer / collapse ─────────────────────────────── */

  function isDesktopSidebar() {
    return typeof window.innerWidth === "number" && window.innerWidth >= 960;
  }

  function openSidebar() {
    var sb = document.getElementById("sidebar");
    var ov = document.getElementById("sidebar-overlay");
    var tog = document.getElementById("sidebar-toggle");
    if (!sb) return;
    if (isDesktopSidebar()) {
      sb.classList.remove("collapsed");
      if (tog) tog.setAttribute("aria-expanded", "true");
    } else {
      sb.classList.add("open");
      if (ov) ov.classList.add("open");
      if (tog) tog.setAttribute("aria-expanded", "true");
    }
  }

  function closeSidebar() {
    var sb = document.getElementById("sidebar");
    var ov = document.getElementById("sidebar-overlay");
    var tog = document.getElementById("sidebar-toggle");
    if (!sb) return;
    if (isDesktopSidebar()) {
      sb.classList.add("collapsed");
    } else {
      sb.classList.remove("open");
      if (ov) ov.classList.remove("open");
    }
    if (tog) tog.setAttribute("aria-expanded", "false");
  }

  function syncSidebarAria() {
    var sb = document.getElementById("sidebar");
    var tog = document.getElementById("sidebar-toggle");
    if (!sb || !tog) return;
    var expanded = isDesktopSidebar() ? !sb.classList.contains("collapsed") : sb.classList.contains("open");
    tog.setAttribute("aria-expanded", expanded ? "true" : "false");
  }

  function toggleSidebar() {
    var sb = document.getElementById("sidebar");
    if (!sb) return;
    if (isDesktopSidebar()) {
      if (sb.classList.contains("collapsed")) openSidebar();
      else closeSidebar();
    } else {
      if (sb.classList.contains("open")) closeSidebar();
      else openSidebar();
    }
  }

  /* ── Quick text input ──────────────────────────────────────── */

  function showQuickInput() {
    document.getElementById("type-toggle").style.display = "none";
    document.getElementById("quick-input-row").style.display = "";
    openSidebar();
  }

  function submitQuickInput() {
    var val = document.getElementById("quick-input").value.trim();
    if (!val) return;
    document.getElementById("quick-input").value = "";
    processTranscript(val, 0.95);
  }

  /* ── Tabs ──────────────────────────────────────────────────── */

  function switchTab(name) {
    document.querySelectorAll(".tab-btn").forEach(function(b){
      var active = b.dataset.tab === name;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.getElementById("tab-visits").classList.toggle("active", name === "visits");
    document.getElementById("tab-drafts").classList.toggle("active", name === "drafts");
    if (name === "drafts") renderDrafts();
  }

  /* ── Settings modal ────────────────────────────────────────── */

  function loadPhcPhone() {
    try { phcPhone = (localStorage && localStorage.getItem("ashavani_phc_phone")) || ""; } catch (e) { phcPhone = ""; }
    var el = document.getElementById("phc-phone");
    if (el) el.value = phcPhone;
  }

  function savePhcPhone(val) {
    phcPhone = String(val || "").trim();
    try { if (localStorage) localStorage.setItem("ashavani_phc_phone", phcPhone); } catch (e) { /* ignore */ }
  }

  function openSettings() { loadPhcPhone(); document.getElementById("settings-modal").classList.add("open"); }
  function closeSettings() { document.getElementById("settings-modal").classList.remove("open"); }

  /* ── Personal AI Assistant ("Asha Sakhi") ──────────────────── */

  function openAssistant(initialQuery) {
    var modal = document.getElementById("ai-modal");
    if (!modal) return;
    modal.classList.add("open");
    if (!aiInitialized && typeof askPersonalAssistant === "function") {
      aiInitialized = true;
      var welcome = askPersonalAssistant("", { visits: visits, drafts: drafts, language: language });
      appendAiMessage("assistant", welcome.text, welcome.actions);
    }
    if (initialQuery) sendAssistantMessage(initialQuery);
  }

  function closeAssistant() {
    if (aiListening && aiRecognition) { try { aiRecognition.stop(); } catch (e) {} aiListening = false; }
    var mic = document.getElementById("ai-mic-btn");
    if (mic) mic.classList.remove("recording");
    var modal = document.getElementById("ai-modal");
    if (modal) modal.classList.remove("open");
  }

  function appendAiMessage(role, text, actions) {
    var box = document.getElementById("ai-messages");
    if (!box) return;
    var msg = document.createElement("div");
    msg.className = "ai-msg " + role;
    msg.textContent = text;
    if (actions && actions.length) {
      var actRow = document.createElement("div");
      actRow.className = "ai-msg-actions";
      actions.forEach(function (a) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ai-action-btn";
        btn.textContent = a.label;
        btn.onclick = function () {
          if (a.type === "OPEN_SMS" && a.visitId) {
            var v1 = visits.find(function (x) { return x.id === a.visitId; });
            if (v1) { closeAssistant(); openSmS(v1); }
          } else if (a.type === "OPEN_VISIT" && a.visitId) {
            closeAssistant();
            openVisitDetail(a.visitId);
          } else if (a.type === "OPEN_SUMMARY") {
            closeAssistant();
            openSummary();
          } else if (a.type === "PARSE_TO_REVIEW" && a.transcript) {
            closeAssistant();
            processTranscript(a.transcript, 0.95);
          }
        };
        actRow.appendChild(btn);
      });
      msg.appendChild(actRow);
    }
    box.appendChild(msg);
    box.scrollTop = box.scrollHeight;
  }

  function sendAssistantMessage(overrideText) {
    var input = document.getElementById("ai-input");
    var q = overrideText !== undefined ? String(overrideText).trim() : (input ? input.value.trim() : "");
    if (!q) return;
    if (overrideText === undefined && input) input.value = "";
    appendAiMessage("user", q);
    if (typeof askPersonalAssistant === "function") {
      var reply = askPersonalAssistant(q, { visits: visits, drafts: drafts, language: language });
      appendAiMessage("assistant", reply.text, reply.actions);
      speak(reply.text);
    }
  }

  function startAssistantVoice() {
    var e = errText();
    if (!SpeechRecognition) {
      showError(e.speechUnsupported || "Voice recognition is not supported in this browser. Type your question below.");
      return;
    }
    var mic = document.getElementById("ai-mic-btn");
    if (aiListening && aiRecognition) {
      try { aiRecognition.stop(); } catch (err) {}
      aiListening = false;
      if (mic) mic.classList.remove("recording");
      return;
    }
    try {
      aiRecognition = new SpeechRecognition();
      aiRecognition.lang = LANG_MAP[language] || "hi-IN";
      aiRecognition.continuous = false;
      aiRecognition.interimResults = false;
      aiRecognition.onresult = function (ev) {
        var spoken = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : "";
        if (spoken.trim()) sendAssistantMessage(spoken.trim());
      };
      aiRecognition.onend = function () {
        aiListening = false;
        if (mic) mic.classList.remove("recording");
      };
      aiRecognition.onerror = function () {
        aiListening = false;
        if (mic) mic.classList.remove("recording");
      };
      aiListening = true;
      if (mic) mic.classList.add("recording");
      aiRecognition.start();
    } catch (err) {
      aiListening = false;
      if (mic) mic.classList.remove("recording");
    }
  }

  /* ── Test scenarios ────────────────────────────────────────── */

  var SCENARIOS = {
    "1": { text:"Sunita Devi, Ward 4, saatwan mahina. BP 140 by 90, pair mein sujan hai. Iron tablets de di, next visit Friday.", confidence:0.92, language:"hinglish" },
    "2": { text:"Kavita Yadav, Ward 4, enimidi nelalu. BP 150 by 95, kaallu vaapu undi. Iron ichanu, tarvata visit somavaram.", confidence:0.89, language:"tenglish" },
    "3": { text:"uh Lakshmi something… BP… uh…", confidence:0.35, language:"hinglish" },
    "4": { text:"Nahi, BP 120 by 80 hai", confidence:0.95, language:"hinglish" },
    "5": { text:"Aaj ka summary batao", confidence:0.95, language:"hinglish" }
  };

  function runScenario(id) {
    var s = SCENARIOS[id]; if (!s) return;
    language = s.language || language;
    document.getElementById("lang-select").value = language;
    updateUIStrings();

    if (id === "5") { openSummary(); return; }
    if (id === "4" && activeReviewFields) {
      processTranscript(s.text, s.confidence);
      return;
    }
    if (s.confidence < 0.70) {
      processTranscript(s.text, s.confidence);
      return;
    }
    /* normal parse */
    var parsed = parseVisitTranscript(s.text, language);
    var fields = parsed.fields;
    var risk = evaluateRisk(fields);
    fields.high_risk_flag = risk.high_risk_flag;
    fields.alert_reason = risk.alert_reason;
    fields.language_mode = language;
    saveCurrentDraft(fields);
    showReview(fields);
    speak(generateReadback(fields, language));
  }

  /* ── Update UI strings on language change ──────────────────── */

  function setText(id, val) {
    if (!val) return;
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function updateUIStrings() {
    var t = getLangTexts(language);
    var fl = t.fieldLabels || {};
    setText("helper-text", t.helperText);
    setText("listening-text", t.listeningText);
    setText("type-toggle", t.typeBtn);
    setText("quick-submit", t.goBtn);
    setText("transcript-label", t.transcriptLabel);
    setText("tab-visits-btn", t.visitsTab);
    setText("tab-drafts-btn", t.draftsTab);
    setText("drafts-heading", t.draftsTitle);
    setText("no-drafts-text", t.noDrafts);
    setText("disclaimer-text", t.disclaimer);
    setText("review-heading", t.reviewTitle);
    setText("btn-confirm", t.confirmBtn);
    setText("btn-reject", t.editBtn);
    setText("btn-review-sms", t.reviewSmsBtn);
    setText("btn-export-csv", t.exportCsvBtn);
    setText("btn-export-fhir", t.exportFhirBtn);
    setText("btn-close-summary", t.closeBtn);
    setText("manual-heading", t.manualTitle);
    setText("open-summary-label", t.summaryTitle);
    setText("open-manual-label", t.manualTitle);
    var aiLabel = language === "hinglish" ? "Asha Sakhi AI Assistant" : (language === "tenglish" ? "Asha Sakhi AI Sahayam" : "Asha Sakhi AI Assistant");
    setText("open-ai-label", aiLabel);
    setText("m-name-label", fl.name);
    setText("m-ward-label", fl.ward);
    setText("m-gest-label", fl.gestation);
    setText("m-symptoms-label", fl.symptoms);
    setText("m-actions-label", fl.actions);
    setText("m-next-label", fl.nextVisit);
    setText("btn-manual-save", t.saveBtn);
    setText("sms-heading", t.smsTitle);
    if (t.smsOpenBtn) setText("btn-sms-open", "📱 " + t.smsOpenBtn);
    if (t.smsCopyBtn) setText("btn-sms-copy", "📋 " + t.smsCopyBtn);
    setText("settings-heading", t.settingsTitle);
    setText("settings-provider-heading", t.voiceProviderTitle);
    setText("sim-offline-text", t.simOfflineLabel);
    setText("no-visits-text", t.noVisits);
    var quickInput = document.getElementById("quick-input");
    if (quickInput && t.typePrompt) quickInput.placeholder = t.typePrompt;
    updateOnlineBadge();
    renderVisits();
    renderDrafts();
    if (activeReviewFields) showReview(activeReviewFields);
  }

  /* ── Sync offline records when back online ─────────────────── */

  function syncOffline() {
    visits.forEach(function(v) {
      if (v.sync_status === "offline_pending") v.sync_status = "synced";
    });
    saveVisits();
    renderVisits();
  }

  /* ── Init ──────────────────────────────────────────────────── */

  function init() {
    loadVisits();
    loadDrafts();
    loadCurrentDraft();
    loadPhcPhone();
    initWaveformBars();
    renderVisits();
    updateOnlineBadge();
    updateUIStrings();

    /* restore draft if it exists */
    if (draft && draft.name) {
      showReview(draft);
    }

    /* Register service worker */
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(function(e) {
        console.warn("SW registration failed:", e);
      });
    }

    /* Preload voices */
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = function() {
          try { window.speechSynthesis.getVoices(); } catch (e) { /* ignore */ }
        };
      } catch (e) { /* ignore */ }
    }

    /* Online / offline listeners */
    window.addEventListener("online", function() { updateOnlineBadge(); syncOffline(); });
    window.addEventListener("offline", function() { updateOnlineBadge(); });

    /* ── Event bindings ────────────────────────────────────── */

    document.getElementById("mic-btn").onclick = function() {
      isListening ? stopListening() : startListening();
    };

    document.getElementById("lang-select").onchange = function() {
      language = this.value;
      updateUIStrings();
    };

    document.getElementById("noise-close").onclick = clearNoise;
    document.getElementById("error-close").onclick = clearError;

    document.getElementById("type-toggle").onclick = showQuickInput;
    document.getElementById("quick-submit").onclick = submitQuickInput;
    document.getElementById("quick-input").addEventListener("keydown", function(e) {
      if (e.key === "Enter") submitQuickInput();
    });

    /* Tabs */
    document.getElementById("tab-visits-btn").onclick = function() { switchTab("visits"); };
    document.getElementById("tab-drafts-btn").onclick = function() { switchTab("drafts"); };

    /* Review sheet */
    document.getElementById("btn-confirm").onclick = confirmReview;
    document.getElementById("btn-reject").onclick = function() {
      if (activeReviewFields) openManualEntry(activeReviewFields, { mode: "review" });
    };
    document.getElementById("review-overlay").onclick = closeReview;
    document.getElementById("btn-review-sms").onclick = function() { if (activeReviewFields) openSmS(activeReviewFields); };

    /* Summary */
    document.getElementById("btn-close-summary").onclick = closeSummary;
    document.getElementById("summary-overlay").onclick = closeSummary;
    document.getElementById("btn-export-csv").onclick = function() {
      var e = errText();
      if (!visits.length) { showError(e.noVisitsExport || "No visits recorded yet to export."); return; }
      var res = exportPoshanCSV(visits);
      if (res && !res.ok) showError(e.csvFailed ? e.csvFailed(res.error) : ("Could not download CSV file: " + res.error));
    };
    document.getElementById("btn-export-fhir").onclick = function() {
      var e = errText();
      if (!visits.length) { showError(e.noVisitsExport || "No visits recorded yet to export."); return; }
      var res = exportABDMFHIR(visits);
      if (res && !res.ok) showError(e.fhirFailed ? e.fhirFailed(res.error) : ("Could not download FHIR JSON file: " + res.error));
    };

    /* Manual entry */
    document.getElementById("manual-close").onclick = closeManualEntry;
    document.getElementById("manual-modal-bg").onclick = closeManualEntry;
    document.getElementById("btn-manual-save").onclick = saveManualEntry;

    /* PHC SMS */
    document.getElementById("sms-close").onclick = closeSmS;
    document.getElementById("sms-modal-bg").onclick = closeSmS;
    document.getElementById("btn-sms-open").onclick = smsOpen;
    var smsShareBtn = document.getElementById("btn-sms-share");
    if (smsShareBtn) smsShareBtn.onclick = smsShare;
    document.getElementById("btn-sms-copy").onclick = smsCopy;

    /* Saved Visit Detail modal */
    var vdClose = document.getElementById("visit-detail-close");
    if (vdClose) vdClose.onclick = closeVisitDetail;
    var vdBg = document.getElementById("visit-detail-modal-bg");
    if (vdBg) vdBg.onclick = closeVisitDetail;
    var vdSms = document.getElementById("btn-detail-sms");
    if (vdSms) vdSms.onclick = function() {
      var v = visits.find(function(x){ return x.id === activeDetailVisitId; });
      if (v) { closeVisitDetail(); openSmS(v); }
    };
    var vdEdit = document.getElementById("btn-detail-edit");
    if (vdEdit) vdEdit.onclick = function() {
      var v = visits.find(function(x){ return x.id === activeDetailVisitId; });
      if (v) { closeVisitDetail(); openManualEntry(v, { mode: "visit", visitId: v.id }); }
    };
    var vdCopy = document.getElementById("btn-detail-copy");
    if (vdCopy) vdCopy.onclick = function() {
      if (activeDetailVisitId) copyVisit(activeDetailVisitId);
    };

    /* Personal AI Assistant */
    var aiOpenBtn = document.getElementById("btn-open-ai");
    if (aiOpenBtn) aiOpenBtn.onclick = function() { openAssistant(); };
    var homeAiBtn = document.getElementById("home-ai-btn");
    if (homeAiBtn) homeAiBtn.onclick = function() { openAssistant(); };
    var aiClose = document.getElementById("ai-close");
    if (aiClose) aiClose.onclick = closeAssistant;
    var aiBg = document.getElementById("ai-modal-bg");
    if (aiBg) aiBg.onclick = closeAssistant;
    var aiSend = document.getElementById("ai-send");
    if (aiSend) aiSend.onclick = function() { sendAssistantMessage(); };
    var aiInput = document.getElementById("ai-input");
    if (aiInput && aiInput.addEventListener) {
      aiInput.addEventListener("keydown", function(e) {
        if (e.key === "Enter") sendAssistantMessage();
      });
    }
    var aiMic = document.getElementById("ai-mic-btn");
    if (aiMic) aiMic.onclick = startAssistantVoice;
    document.querySelectorAll(".ai-chip").forEach(function(chip) {
      chip.onclick = function() { sendAssistantMessage(chip.dataset.query); };
    });

    /* Settings */
    document.getElementById("btn-settings").onclick = openSettings;
    document.getElementById("settings-close").onclick = closeSettings;
    document.getElementById("settings-modal-bg").onclick = closeSettings;
    var phcInput = document.getElementById("phc-phone");
    if (phcInput) {
      phcInput.onchange = function() { savePhcPhone(this.value); };
    }
    document.getElementById("sim-offline").onchange = function() {
      simulateOffline = this.checked;
      updateOnlineBadge();
      if (isEffectivelyOnline()) syncOffline();
    };

    /* Sidebar & quick actions */
    syncSidebarAria();
    window.addEventListener("resize", syncSidebarAria);
    var sbToggle = document.getElementById("sidebar-toggle");
    if (sbToggle) sbToggle.onclick = toggleSidebar;
    var sbClose = document.getElementById("sidebar-close");
    if (sbClose) sbClose.onclick = closeSidebar;
    var sbOverlay = document.getElementById("sidebar-overlay");
    if (sbOverlay) sbOverlay.onclick = closeSidebar;
    var openSumBtn = document.getElementById("btn-open-summary");
    if (openSumBtn) openSumBtn.onclick = openSummary;
    var openManBtn = document.getElementById("btn-open-manual");
    if (openManBtn) openManBtn.onclick = function() { openManualEntry(); };

    /* Test scenarios */
    document.getElementById("test-toggle").onclick = function() {
      var btns = document.getElementById("test-buttons");
      var hidden = btns.classList.toggle("hidden");
      this.setAttribute("aria-expanded", hidden ? "false" : "true");
    };
    document.querySelectorAll(".test-btn").forEach(function(btn) {
      btn.onclick = function() { runScenario(btn.dataset.scenario); };
    });
  }

  /* kick off when DOM is ready */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
