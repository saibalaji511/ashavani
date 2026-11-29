/* ───────────────────────────────────────────────────────────────
   AshaVani – Visit Parser + Risk Rules  (plain JS, no deps)
   Local mixed-language extractor using rule-based regex +
   phonetic dictionary.  Zero API keys required.
   ─────────────────────────────────────────────────────────────── */

/* ── Phonetic dictionary (inlined to avoid a fetch) ──────────── */

const DICT = {
  bp_aliases: [
    "bee-pee","bee pee","b p","bp","blood pressure","pressure",
    "raktachap","rakta chap","bipi","raktadaab","raktada oottam",
    "बी.पी.","बी पी","बीपी","ब्लड प्रेशर","रक्तचाप","प्रेशर",
    "బీ.పీ.","బీ పీ","బీపీ","బ్లడ్ ప్రెషర్","రక్తపోటు","ప్రెషర్"
  ],
  symptoms: {
    swelling: [
      "swelling in both feet","swelling in feet","both feet swelling","both feet swollen",
      "swollen feet","swollen ankles","ankle swelling","foot swelling","pedal edema",
      "puffy feet","swelling","edema","sujan","sujan hai","pair mein sujan",
      "paer mein sujan","pairon ki sujan","paer sujan","paav sujan","soojan",
      "soojh","sooj","vaapu","kaallu vaapu",
      "पैर में सूजन","पैरों में सूजन","पांव में सूजन","चेहरे पर सूजन","हाथ पैर में सूजन","सूजन है","सूजन",
      "కాళ్ళు వాపు","కాళ్ళ వాపు","పాదాల వాపు","ముఖం వాపు","వాపు ఉంది","వాపు"
    ],
    bleeding: [
      "vaginal bleeding","heavy bleeding","bleeding","spotting","blood",
      "khoon","khoon aa raha","raktasrav","rakta strav","raktam","raktasravam",
      "खून आ रहा","खून बहना","रक्तस्राव","ब्लीडिंग","खून",
      "రక్తస్రావం","రక్తం వస్తుంది","బ్లీడింగ్","రక్తం"
    ],
    fits: [
      "fits","fit","seizure","seizures","convulsion","convulsions",
      "mirgi","jhatkay","jhatka","dauraa","fitsu",
      "मिर्गी","झटके","झटका","दौरा","फि‍ट्स","फिट्स",
      "ఫిట్స్","మూర్ఛ"
    ],
    blurred_vision: [
      "blurred vision","blurry vision","blurring of vision","vision blurred","dim vision",
      "dhundhla","dhundhla dikhai","aankhon mein dhundh","nazar kamzor","nazar dhundla",
      "chuppu teliyadam ledu","kanapaddam",
      "धुंधला दिखना","धुंधला दिखाई","आंखों में धुंधलापन","धुंधला",
      "చూపు మసక","కళ్ళు మసక","మసకగా","సరిగ్గా కనిపించడం లేదు"
    ],
    headache: [
      "severe headache","headache","head pain","sar dard","sir dard","sir mein dard",
      "talanopu",
      "तेज सिर दर्द","सिर में दर्द","सिर दर्द","सर दर्द",
      "తీవ్రమైన తలనొప్పి","తలనొప్పి"
    ],
    fever: [
      "high fever","fever","temperature","bukhar","bukhaar","jvaram","tapam",
      "तेज बुखार","बुखार","ज्वर",
      "జ్వరం","తాపం"
    ],
    weakness: [
      "weakness","fatigue","tiredness","kamzori","balam ledu","balaheenam",
      "कमजोरी","थकान",
      "బలహీనత","నీరసం","బలం లేదు"
    ],
    nausea: [
      "nausea","vomiting","throwing up","morning sickness","ulti","matli","vanti",
      "उल्टी","मतली","जी मिचलाना",
      "వాంతులు","వాంతి","వికారం"
    ],
    pain: [
      "abdominal pain","stomach pain","back pain","pain","dard","takleef","noppi",
      "पेट दर्द","कमर दर्द","दर्द","तकलीफ",
      "కడుపు నొప్పి","నడుము నొప్పి","నొప్పి"
    ],
    dizziness: [
      "dizziness","dizzy","giddiness","lightheaded","chakkar","chakkar aa raha",
      "sir ghoomna","tala tirugudu",
      "चक्कर आ रहा","सिर घूमना","चक्कर",
      "తల తిరుగుడు","కళ్ళు తిరగడం"
    ],
    breathing_difficulty: [
      "breathing difficulty","difficulty breathing","shortness of breath","breathlessness",
      "saans phoolna","saans ki taklif","saans","dam ghutna","upiribaddakam",
      "सांस फूलना","सांस की तकलीफ","दम घुटता",
      "ఊపిరి ఆడకపోవడం","ఆయాసం"
    ]
  },
  medicines: {
    "iron tablets": [
      "iron tablets","iron tablet","iron tab","iron pills","iron supplement",
      "iron ki goli","iron goli","laal goli","ferrous","iron ichanu",
      "आयरन की गोली","आयरन गोली","आयरन टैबलेट","लाल गोली","आयरन",
      "ఐరన్ మాత్రలు","ఐరన్ గోలీ","ఐరన్ టాబ్లెట్","ఐరన్"
    ],
    "calcium tablets": [
      "calcium tablets","calcium tablet","calcium tab","calcium",
      "calcium ki goli","calcium goli","safed goli","calcium ichanu",
      "कैल्शियम की गोली","कैल्शियम गोली","सफेद गोली","कैल्शियम",
      "కాల్షియం మాత్రలు","క్యాల్షియం మాత్రలు","కాల్షియం","క్యాల్షియం"
    ],
    "folic acid": [
      "folic acid tablets","folic acid tablet","folic acid","folic ki goli","folic",
      "फोलिक एसिड","फोलिक गोली",
      "ఫోలిక్ యాసిడ్","ఫోలిక్ మాత్రలు"
    ],
    "IFA tablets": [
      "ifa tablets","ifa tablet","ifa tab","ifa goli","ifa ki goli","ifa",
      "आईएफए","आई एफ ए","ఐఎఫ్ఏ"
    ],
    "deworming": [
      "deworming","albendazole","pait ke keede","pet ki goli","krimi nashak","purugu mandu",
      "पेट के कीड़े","एल्बेंडाजोल","పురుగు మందు","నులిపురుగుల మందు"
    ],
    "TT injection": [
      "tt injection","tt shot","tetanus toxoid","tetanus","tt ka teeka","tt sui",
      "टीटी का टीका","टीटी","टिटनेस","టీటీ ఇంజక్షన్","టీటీ","టీకా"
    ],
    "ORS": [
      "ors packet","oral rehydration","ors","nimbu paani","jeevan amrit",
      "ओआरएस","ओ आर एस","ఓఆర్ఎస్"
    ]
  },
  spoken_numbers: {
    hindi: {
      "ek":1,"do":2,"teen":3,"char":4,"paanch":5,"chhah":6,"saat":7,
      "aath":8,"nau":9,"das":10,"gyarah":11,"barah":12,"terah":13,
      "chaudah":14,"pandrah":15,"solah":16,"satrah":17,"athrah":18,
      "unees":19,"bees":20,"tees":30,"chalis":40,"pachaas":50,"saath":60,
      "sattar":70,"assi":80,"nabbe":90,"sau":100,
      "ek sau":100,"ek sau duss":110,"ek sau bees":120,"ek sau tees":130,
      "ek sau chalis":140,"ek sau pachaas":150,"ek sau saath":160,
      "ek sau sattar":170,"ek sau assi":180,"ek sau nabbe":190,"do sau":200,
      "pehla":1,"doosra":2,"teesra":3,"chautha":4,"paanchwa":5,
      "chhathwa":6,"saatwan":7,"aathwan":8,"nauwan":9,
      "paanchvi":5,"chhatha":6,"saatwa":7,"aathwa":8,"nauwa":9,
      "एक":1,"दो":2,"तीन":3,"चार":4,"पांच":5,"पाँच":5,"छह":6,"छः":6,"सात":7,
      "आठ":8,"नौ":9,"दस":10,"ग्यारह":11,"बारह":12,"बीस":20,"तीस":30,
      "चालीस":40,"पचास":50,"साठ":60,"सत्तर":70,"अस्सी":80,"नब्बे":90,"सौ":100,
      "एक सौ":100,"एक सौ दस":110,"एक सौ बीस":120,"एक सौ तीस":130,
      "एक सौ चालीस":140,"एक सौ पचास":150,"एक सौ साठ":160,"एक सौ सत्तर":170,
      "एक सौ अस्सी":180,"एक सौ नब्बे":190,"दो सौ":200,
      "पहला":1,"दूसरा":2,"तीसरा":3,"चौथा":4,"पांचवा":5,"पाँचवाँ":5,"छठा":6,"छठवां":6,
      "सातवा":7,"सातवां":7,"सातवाँ":7,"आठवा":8,"आठवां":8,"आठवाँ":8,"नौवा":9,"नौवां":9,"नौवाँ":9
    },
    telugu: {
      "okati":1,"rendu":2,"moodu":3,"naalugu":4,"aidu":5,"aaru":6,
      "edu":7,"enimidi":8,"tommidi":9,"padi":10,"padakondu":11,
      "pannendu":12,"iruvai":20,"mupphai":30,"nalabhai":40,"yabhai":50,
      "aravai":60,"debbhai":70,"enabhai":80,"tombhai":90,"nuta":100,
      "nuta padi":110,"nuta iruvai":120,"nuta mupphai":130,
      "nuta nalabhai":140,"nuta yabhai":150,"nuta aravai":160,
      "nuta debbhai":170,"nuta enabhai":180,"nuta tombhai":190,
      "ఒకటి":1,"ఒకటో":1,"రెండు":2,"రెండో":2,"మూడు":3,"మూడో":3,"నాలుగు":4,"నాలుగో":4,
      "ఐదు":5,"ఐదో":5,"ఆరు":6,"ఆరో":6,"ఏడు":7,"ఏడో":7,"ఎనిమిది":8,"ఎనిమిదో":8,
      "తొమ్మిది":9,"తొమ్మిదో":9,"పది":10,"పదకొండు":11,"పన్నెండు":12,
      "ఇరవై":20,"ముప్పై":30,"నలభై":40,"యాభై":50,"అరవై":60,"డెబ్బై":70,"ఎనభై":80,"తొంభై":90,
      "నూట":100,"వంద":100,"నూట పది":110,"నూట ఇరవై":120,"నూట ముప్పై":130,
      "నూట నలభై":140,"నూట యాభై":150,"నూట అరవై":160,"నూట డెబ్బై":170,
      "నూట ఎనభై":180,"నూట తొంభై":190,"రెండు వందలు":200
    },
    english: {
      "one":1,"two":2,"three":3,"four":4,"five":5,"six":6,"seven":7,
      "eight":8,"nine":9,"ten":10,"eleven":11,"twelve":12,
      "first":1,"second":2,"third":3,"fourth":4,"fifth":5,"sixth":6,
      "seventh":7,"eighth":8,"ninth":9,"tenth":10,
      "twenty":20,"thirty":30,"forty":40,"fifty":50,"sixty":60,
      "seventy":70,"eighty":80,"eighty five":85,"ninety":90,"ninety five":95,
      "hundred":100,"one hundred":100,
      "one ten":110,"one twenty":120,"one thirty":130,"one forty":140,
      "one forty five":145,"one fifty":150,"one sixty":160,"one seventy":170,
      "one eighty":180,"one ninety":190,
      "one hundred ten":110,"one hundred twenty":120,"one hundred thirty":130,
      "one hundred forty":140,"one hundred forty five":145,"one hundred fifty":150,
      "one hundred sixty":160,"one hundred seventy":170,"one hundred eighty":180,
      "one hundred ninety":190,"two hundred":200
    }
  },
  weekdays: {
    hindi: {
      somvaar:"Monday",mangalvaar:"Tuesday",budhvaar:"Wednesday",guruvaar:"Thursday",shukravaar:"Friday",shanivaar:"Saturday",ravivaar:"Sunday",
      "सोमवार":"Monday","मंगलवार":"Tuesday","बुधवार":"Wednesday","गुरुवार":"Thursday","बृहस्पतिवार":"Thursday","शुक्रवार":"Friday","शनिवार":"Saturday","रविवार":"Sunday","इतवार":"Sunday"
    },
    telugu: {
      somavaram:"Monday",mangalavaram:"Tuesday",budhavaram:"Wednesday",guruvaram:"Thursday",sukravaram:"Friday",sanivaram:"Saturday",adivaram:"Sunday",
      "సోమవారం":"Monday","మంగళవారం":"Tuesday","బుధవారం":"Wednesday","గురువారం":"Thursday","శుక్రవారం":"Friday","శనివారం":"Saturday","ఆదివారం":"Sunday"
    },
    english: { monday:"Monday",tuesday:"Tuesday",wednesday:"Wednesday",thursday:"Thursday",friday:"Friday",saturday:"Saturday",sunday:"Sunday" }
  },
  gestation_aliases: [
    "months","month","mahina","mahine","maah","nelalu","weeks","week","hafta","hafte","vaaraalu",
    "महीना","महीने","माह","सप्ताह","हफ्ते","हफ्ता",
    "నెలలు","నెలల","నెల","వారాలు","వారం"
  ],
  filler_words: [
    "uh","um","matlab","toh","na","like","actually","basically",
    "arey","dekho","suno","haan","hmm","ok","okay","so","well",
    "मतलब","तो","अरे","देखो","सुनो","అంటే","అది","చూడు"
  ]
};

/* ── Multi-language UI strings ──────────────────────────────── */

const LANG_TEXTS = {
  hinglish: {
    gestUnit:"mahina", confirmQ:"Sahi hai?", nextVisit:"agla visit",
    riskSuffix:"ke karan high-risk alert laga diya hai.",
    saveConfirm:"Record save ho gaya. PHC doctor ko SMS bhejun?",
    smsConfirm:n=>`PHC doctor ko ${n} ka high-risk SMS bhej diya.`,
    smsDecline:"Theek hai, record high-risk list mein save hai.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kiya.`,
    alertRemoved:"Alert hata diya hai.", saveQ:"Save karu?",
    noiseWarn:"Aas-paas shor zyada hai. Phone paas laakar sirf naam aur BP dubara boliye.",
    offlineSave:"Network nahi hai, record phone mein surakshit hai.",
    summary:(t,h)=>`Aaj ${t} visits darj hui, ${h} high-risk alert hai.`,
    confirmBtn:'Confirm ("Haan")', editBtn:'Edit ("Badlo")',
    helperText:"Bol kar darj karein", listeningText:"Sun rahi hoon…",
    todayVisits:"Aaj Ki Visits", noVisits:"Abhi tak koi visit record nahi hui",
    typePrompt:"Type karein…", typeBtn:"⌨️ Type karein", goBtn:"Bhejo",
    saveBtn:"Save Karein", closeBtn:"Band Karein",
    summaryTitle:"Aaj Ka Summary", totalVisitsLabel:"Aaj Ki Kul Visits",
    highRiskAlertsLabel:"High-Risk Alerts", offlinePendingLabel:"Offline Pending (Demo)",
    exportCsvBtn:"📊 CSV (Demo)", exportFhirBtn:"🏥 FHIR JSON (Demo)",
    smsOpenBtn:"SMS App Mein Kholein", smsCopyBtn:"Copy & Mark Bheja",
    reviewTitle:"Visit Check Karein", reviewSmsBtn:"📱 PHC Doctor ko SMS",
    routineBanner:"✓ Routine — Koi alert nahi",
    manualTitle:"Haath Se Darj Karein", smsTitle:"PHC Doctor SMS (Demo)",
    settingsTitle:"Settings", voiceProviderTitle:"Voice Provider",
    simOfflineLabel:"Offline Mode Test Karein",
    visitsTab:"Visits", draftsTab:"Drafts", draftsTitle:"Drafts",
    noDrafts:"Abhi koi draft save nahi hai", resumeDraftBtn:"Aage Badho & Edit Karein",
    onlineStatus:"Online", offlineStatus:"Offline",
    badgeHighRisk:"High-Risk", badgeRoutine:"Routine", badgeDraft:"Draft",
    syncSynced:"✓ Synced (Demo)", syncOffline:"⏳ Sync Baki (Demo)",
    smsSentBadge:"SMS Bheja", govAppLabel:"Gov App",
    copyBtn:"📋 Copy", copiedBtn:"✓ Copied",
    transcriptLabel:"Jo Suna Gaya",
    disclaimer:"Sirf PHC doctor review ke liye record aur alert. Yeh medical diagnosis nahi hai.",
    fieldLabels:{ name:"Naam", ward:"Ward", gestation:"Mahina", bp:"BP", symptoms:"Lakshan", actions:"Ilaj / Goli", nextVisit:"Agla Visit" },
    errors:{
      clipboardUnsupported:"Is browser mein copy support nahi hai. Text khud select karke copy karein.",
      clipboardFailed:"Visit text copy nahi ho paya. Browser permission check karein.",
      speechUnsupported:"Voice recognition is browser mein supported nahi hai. Neeche visit note type karein.",
      micUnavailable:"Yahan microphone available nahi hai. Neeche visit note type karein.",
      micDenied:"Microphone permission was denied. Browser settings mein allow karein ya neeche type karein.",
      micNotFound:"Is device par koi microphone nahi mila. Neeche visit note type karein.",
      micError:"Microphone shuru nahi ho paya. Neeche visit note type karein.",
      recInitFailed:"Speech recognition shuru nahi ho payi. Neeche visit note type karein.",
      recPermissionDenied:"Microphone permission denied ho gayi. Mic allow karein ya neeche type karein.",
      recNoMic:"Koi microphone nahi mila. Device check karein ya neeche type karein.",
      recNetwork:"Voice recognition ke liye network chahiye. Neeche note type karein.",
      recNoSpeech:"Koi aawaz nahi sunai di. Mic dabakar saaf bolein ya neeche type karein.",
      recStopped:code=>`Voice capture ruk gaya (${code}). Dubara koshish karein ya neeche type karein.`,
      recStartFailed:"Sunna shuru nahi ho paya. Dubara koshish karein ya neeche type karein.",
      processFailed:"Note samajh nahi aaya. Manual entry se darj karein.",
      smsOpenBlocked:"SMS app apne aap nahi khul paya. Copy & Mark Bheja button use karein.",
      smsOpenFailed:"Is browser mein SMS app nahi khula. SMS text copy karein.",
      smsCopyFailed:"Copy SMS apne aap nahi ho paya. Preview box se copy karein.",
      noVisitsExport:"Export karne ke liye abhi koi visits record nahi hain.",
      csvFailed:err=>`CSV file download nahi ho payi: ${err}`,
      fhirFailed:err=>`FHIR JSON file download nahi ho payi: ${err}`,
      storageWriteFailed:"Phone storage mein data save nahi ho paya. Visits export karein ya space khaali karein.",
      storageCorrupt:"Purana storage data kharab tha, isliye reset kar diya gaya hai.",
      storageBlocked:"Browser settings ne phone storage block kar rakha hai."
    }
  },
  tenglish: {
    gestUnit:"nelalu", confirmQ:"Sarigga undi na?", nextVisit:"tarvata visit",
    riskSuffix:"valla high-risk alert pettanu.",
    saveConfirm:"Record save ayyindi. PHC doctor ki SMS pampalaa?",
    smsConfirm:n=>`PHC doctor ki ${n} gari high-risk SMS pampanu.`,
    smsDecline:"Sare, record high-risk list lo save chesanu.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update chesanu.`,
    alertRemoved:"Alert teesivesanu.", saveQ:"Save cheyyala?",
    noiseWarn:"Chuttupakkala shaddham ekkuva undi. Phone daggara petti peru mariyu BP malli cheppandi.",
    offlineSave:"Network ledu, record phone lo surakshitam ga save ayyindi.",
    summary:(t,h)=>`Ee roju ${t} visits record ayyayi, ${h} high-risk alerts unnay.`,
    confirmBtn:'Confirm ("Avunu")', editBtn:'Edit ("Maarpu")',
    helperText:"Maatladi save cheyyandi", listeningText:"Vintunna…",
    todayVisits:"Ee Roju Visits", noVisits:"Visits inkaa record avvaledu",
    typePrompt:"Type cheyyandi…", typeBtn:"⌨️ Type cheyyandi", goBtn:"Pampu",
    saveBtn:"Save Cheyyandi", closeBtn:"Mooyandi",
    summaryTitle:"Ee Roju Summary", totalVisitsLabel:"Ee Roju Mottham Visits",
    highRiskAlertsLabel:"High-Risk Alerts", offlinePendingLabel:"Offline Pending (Demo)",
    exportCsvBtn:"📊 CSV (Demo)", exportFhirBtn:"🏥 FHIR JSON (Demo)",
    smsOpenBtn:"SMS App lo Open Cheyyandi", smsCopyBtn:"Copy & Mark Sent",
    reviewTitle:"Visit Check Cheyyandi", reviewSmsBtn:"📱 PHC Doctor ki SMS",
    routineBanner:"✓ Routine — Alert ledu",
    manualTitle:"Chethitho Save Cheyyandi", smsTitle:"PHC Doctor SMS (Demo)",
    settingsTitle:"Settings", voiceProviderTitle:"Voice Provider",
    simOfflineLabel:"Offline Mode Test Cheyyandi",
    visitsTab:"Visits", draftsTab:"Drafts", draftsTitle:"Drafts",
    noDrafts:"Drafts emi levu", resumeDraftBtn:"Malli Open & Edit Cheyyandi",
    onlineStatus:"Online", offlineStatus:"Offline",
    badgeHighRisk:"High-Risk", badgeRoutine:"Routine", badgeDraft:"Draft",
    syncSynced:"✓ Synced (Demo)", syncOffline:"⏳ Sync Kosam Aagindi (Demo)",
    smsSentBadge:"SMS Pampindi", govAppLabel:"Gov App",
    copyBtn:"📋 Copy", copiedBtn:"✓ Copied",
    transcriptLabel:"Vinabadina Maata",
    disclaimer:"PHC doctor review kosam matrame record mariyu alert. Idi medical diagnosis kaadu.",
    fieldLabels:{ name:"Peru", ward:"Ward", gestation:"Nelalu", bp:"BP", symptoms:"Lakshanalu", actions:"Mandulu / Charya", nextVisit:"Tarvata Visit" },
    errors:{
      clipboardUnsupported:"Ee browser lo copy support ledu. Text nu select chesi copy cheyyandi.",
      clipboardFailed:"Visit text copy kaaledu. Browser permissions check cheyyandi.",
      speechUnsupported:"Ee browser lo voice recognition support ledu. Kindha type cheyyandi.",
      micUnavailable:"Ikkada microphone available ledu. Kindha visit note type cheyyandi.",
      micDenied:"Microphone permission deny ayyindi. Browser settings lo allow chesi leda kindha type cheyyandi.",
      micNotFound:"Ee device lo microphone kanipinchaledu. Kindha type cheyyandi.",
      micError:"Microphone access kaaledu. Kindha visit note type cheyyandi.",
      recInitFailed:"Speech recognition start kaaledu. Kindha type cheyyandi.",
      recPermissionDenied:"Microphone permission ledu. Mic allow cheyyandi leda kindha type cheyyandi.",
      recNoMic:"Microphone dorakaledu. Device check cheyyandi leda kindha type cheyyandi.",
      recNetwork:"Voice recognition kosam network kavali. Kindha note type cheyyandi.",
      recNoSpeech:"Maata vinipinchaledu. Mic nokki spastamga cheppandi leda kindha type cheyyandi.",
      recStopped:code=>`Voice capture aagipoyindi (${code}). Malli try cheyyandi leda kindha type cheyyandi.`,
      recStartFailed:"Vinadam start kaaledu. Malli try cheyyandi leda kindha type cheyyandi.",
      processFailed:"Note ardham kaaledu. Manual entry lo save cheyyandi.",
      smsOpenBlocked:"SMS app automatic ga open kaaledu. Copy & Mark Sent vadandi.",
      smsOpenFailed:"Ee browser lo SMS app open kaaledu. SMS text copy cheyyandi.",
      smsCopyFailed:"SMS copy kaaledu. Preview box nundi copy cheyyandi.",
      noVisitsExport:"Export cheyyadaniki visits inkaa record kaaledu.",
      csvFailed:err=>`CSV file download kaaledu: ${err}`,
      fhirFailed:err=>`FHIR JSON file download kaaledu: ${err}`,
      storageWriteFailed:"Phone storage lo data save kaaledu. Visits export chesi space khali cheyyandi.",
      storageCorrupt:"Paatha storage data chedipoyindi, anduke reset chesamu.",
      storageBlocked:"Browser settings phone storage ni block chesayi."
    }
  },
  english: {
    gestUnit:"months", confirmQ:"Is this correct?", nextVisit:"next visit",
    riskSuffix:"high-risk alert has been flagged.",
    saveConfirm:"Record saved. Send SMS to PHC doctor?",
    smsConfirm:n=>`High-risk SMS for ${n} sent to PHC doctor.`,
    smsDecline:"OK, record saved in high-risk list.",
    bpUpdate:(s,d)=>`BP updated to ${s} over ${d}.`,
    alertRemoved:"Alert removed.", saveQ:"Save it?",
    noiseWarn:"Too much noise. Bring phone closer and repeat name and BP.",
    offlineSave:"No network, record safely saved on phone.",
    summary:(t,h)=>`Today ${t} visits recorded, ${h} high-risk alerts.`,
    confirmBtn:'Confirm ("Yes")', editBtn:'Edit ("Change")',
    helperText:"Speak to record", listeningText:"Listening…",
    todayVisits:"Today's Visits", noVisits:"No visits recorded yet",
    typePrompt:"Type here…", typeBtn:"⌨️ Type instead", goBtn:"Go",
    saveBtn:"Save", closeBtn:"Close",
    summaryTitle:"Today's Summary", totalVisitsLabel:"Total Visits Today",
    highRiskAlertsLabel:"High-Risk Alerts", offlinePendingLabel:"Offline Pending (Demo)",
    exportCsvBtn:"📊 CSV (Demo)", exportFhirBtn:"🏥 FHIR JSON (Demo)",
    smsOpenBtn:"Open in SMS App", smsCopyBtn:"Copy & Mark Sent",
    reviewTitle:"Review Visit", reviewSmsBtn:"📱 SMS to PHC Doctor",
    routineBanner:"✓ Routine — No alerts",
    manualTitle:"Manual Entry", smsTitle:"PHC Doctor SMS (Demo)",
    settingsTitle:"Settings", voiceProviderTitle:"Voice Provider",
    simOfflineLabel:"Simulate Offline",
    visitsTab:"Visits", draftsTab:"Drafts", draftsTitle:"Drafts",
    noDrafts:"No drafts saved", resumeDraftBtn:"Resume & Edit",
    onlineStatus:"Online", offlineStatus:"Offline",
    badgeHighRisk:"High-Risk", badgeRoutine:"Routine", badgeDraft:"Draft",
    syncSynced:"✓ Synced (Demo)", syncOffline:"⏳ Waiting to sync (Demo)",
    smsSentBadge:"SMS Sent", govAppLabel:"Gov App",
    copyBtn:"📋 Copy", copiedBtn:"✓ Copied",
    transcriptLabel:"Transcript",
    disclaimer:"Records & flags for PHC doctor review only. Not a medical diagnosis.",
    fieldLabels:{ name:"Name", ward:"Ward", gestation:"Gestation", bp:"BP", symptoms:"Symptoms", actions:"Actions", nextVisit:"Next Visit" },
    errors:{
      clipboardUnsupported:"Copy not supported on this browser. Please select text manually.",
      clipboardFailed:"Could not copy visit text. Please check browser permissions.",
      speechUnsupported:"Voice recognition is not supported in this browser. Type your visit note below.",
      micUnavailable:"Microphone access is unavailable here. Please type your visit note below.",
      micDenied:"Microphone permission was denied. Please enable it in browser settings or type below.",
      micNotFound:"No microphone detected on this device. Please type your visit note below.",
      micError:"Could not access microphone. Please type your visit note below.",
      recInitFailed:"Could not initialize speech recognition. Please type your visit note.",
      recPermissionDenied:"Microphone permission denied. Please allow mic access or type below.",
      recNoMic:"No microphone found. Please check your device or type below.",
      recNetwork:"Speech recognition needs network on this device. Please type your note below.",
      recNoSpeech:"No speech detected. Tap the mic and speak clearly, or type below.",
      recStopped:code=>`Voice capture stopped (${code}). You can try again or type below.`,
      recStartFailed:"Could not start listening. Please try again or type below.",
      processFailed:"Could not process note. Please try manual entry.",
      smsOpenBlocked:"Could not open SMS app automatically. Use Copy & Mark Sent instead.",
      smsOpenFailed:"Could not launch SMS app on this browser. Please copy the SMS text instead.",
      smsCopyFailed:"Could not copy SMS automatically. Please copy from the preview box.",
      noVisitsExport:"No visits recorded yet to export.",
      csvFailed:err=>`Could not download CSV file: ${err}`,
      fhirFailed:err=>`Could not download FHIR JSON file: ${err}`,
      storageWriteFailed:"Could not save data to phone storage. Please export visits or free space.",
      storageCorrupt:"Saved data was unreadable and has been reset.",
      storageBlocked:"Phone storage is blocked by browser settings."
    }
  }
};

function getLangTexts(lang) { return LANG_TEXTS[lang] || LANG_TEXTS.hinglish; }

/* ── Seed patients ──────────────────────────────────────────── */

const SEED_PATIENTS = [
  { name:"Sunita Devi",  ward:4, gestation_months:7 },
  { name:"Kavita Yadav", ward:4, gestation_months:8 },
  { name:"Lakshmi Bai",  ward:4, gestation_months:6 },
  { name:"Radha Devi",   ward:4, gestation_months:9 }
];

/* ── Indic digit & punctuation normalization ────────────────── */

function normalizeIndicText(text) {
  if (!text) return "";
  var out = String(text).replace(/।/g, ".");
  var dev = "०१२३४५६७८९";
  var tel = "౦౧౨౩౪౫౬౭౮౯";
  for (var i = 0; i < 10; i++) {
    out = out.split(dev[i]).join(String(i)).split(tel[i]).join(String(i));
  }
  return out;
}

/* ── Number parsing ─────────────────────────────────────────── */

function parseSpokenNumber(text, language) {
  if (!text) return null;
  var lower = normalizeIndicText(text).toLowerCase().trim()
    .replace(/\bhundred\s+and\b/g, "hundred")
    .replace(/-/g, " ")
    .replace(/\s{2,}/g, " ");
  var direct = parseInt(lower, 10);
  if (!isNaN(direct) && /^\d+$/.test(lower)) return direct;

  /* search the active-language dict first, then the rest */
  var langKeyMap = {
    hinglish:"hindi", tenglish:"telugu", english:"english"
  };
  var primary = langKeyMap[language];
  var dicts = [];
  if (primary && DICT.spoken_numbers[primary]) dicts.push(DICT.spoken_numbers[primary]);
  for (var k in DICT.spoken_numbers) { if (k !== primary) dicts.push(DICT.spoken_numbers[k]); }

  for (var d = 0; d < dicts.length; d++) {
    if (dicts[d][lower] !== undefined) return dicts[d][lower];
  }
  /* compound phrases — longest first */
  for (var d2 = 0; d2 < dicts.length; d2++) {
    var entries = Object.entries(dicts[d2]).sort(function(a,b){ return b[0].length - a[0].length; });
    for (var e = 0; e < entries.length; e++) {
      if (lower.includes(entries[e][0])) return entries[e][1];
    }
  }
  return null;
}

/* ── Name extraction ────────────────────────────────────────── */

/* Words that must NOT be swallowed into a name */
var NAME_STOP_WORDS = [
  "mahina","mahine","maah","month","months","nelalu","bp","blood","pressure",
  "ward","vard","varad","sujan","vaapu","iron","calcium","folic","ifa",
  "deworming","tt","ors","next","visit","agla","tarvata","pregnant",
  "pair","paer","feet","both","swelling","khoon","bleeding","fits","bukhar","fever",
  "seven","eight","nine","ten","six","five","four","three","two","one","over",
  "saat","aath","nau","das","teen","char","paanch","given","advised",
  "saatwan","aathwan","nauwan","pehla","doosra","monday","tuesday","wednesday",
  "thursday","friday","saturday","sunday",
  "वार्ड","महीना","महीने","माह","बीपी","ब्लड","रक्तचाप","सूजन","खून","बुखार","दर्द","आयरन","गोली","अगला","विजिट","गर्भवती",
  "వార్డ్","వార్డు","నెల","నెలలు","నెలల","బీపీ","బ్లడ్","వాపు","రక్తం","జ్వరం","నొప్పి","ఐరన్","తర్వాత","విజిట్","గర్భిణి"
];

function extractName(text) {
  text = normalizeIndicText(text);
  /* try known seed names first */
  var lower = text.toLowerCase();
  for (var i = 0; i < SEED_PATIENTS.length; i++) {
    if (lower.includes(SEED_PATIENTS[i].name.toLowerCase())) {
      return SEED_PATIENTS[i].name;
    }
  }

  /* well-known Indian female names (Latin + Devanagari + Telugu) */
  var knownFirst = "Sunita|Kavita|Lakshmi|Laxmi|Radha|Sita|Geeta|Geetha|Savitri|Parvati|Meena|Rani|Kamla|Pushpa|Anita|Rekha|Shanti|Mala|Nirmala|Saroj|Usha|Sudha|Padma|Padmavathi|Vimala|Sarita|Rita|Neelam|Kusum|Kiran|Bimla|Asha|Durga|Renu|Priya|Deepa|Suman|Anjali|Pooja|Mamta|Divya|Sneha|Bhavani|Swathi|Sridevi|Nagalakshmi|Latha|Seema|Kalyani|Archana|Jyoti|Manju|Vandana|Neha|Shobha|Chitra|Hema|Uma|Sushma|Kaveri|Roshni|Ananya|Nandini|Aarti|Bharti|Komal|Preeti|Sangeeta|Lalita|Sumitra|Gayatri|" +
    "सुनीता|कविता|लक्ष्मी|राधा|सीता|गीता|सावित्री|पार्वती|मीना|रानी|कमला|पुष्पा|अनीता|रेखा|शांति|माला|निर्मला|सरोज|उषा|सुधा|पद्मा|विमला|सरिता|रीता|नीलम|कुसुम|किरण|आशा|दुर्गा|रेणु|प्रिया|दीपा|सुमन|अंजलि|पूजा|ममता|दिव्या|स्नेहा|लता|सीमा|ज्योति|मंजू|नेहा|उमा|गायत्री|" +
    "సునీత|కవిత|లక్ష్మీ|రాధ|సీత|గీత|సావిత్రి|పార్వతి|మీనా|రాణి|కమల|పుష్ప|అనిత|రేఖ|శాంతి|మాల|నిర్మల|సరోజ|ఉష|సుధ|పద్మ|పద్మావతి|విమల|సరిత|రీటా|నీలం|కుసుమ|కిరణ్|ఆశ|దుర్గ|రేణు|ప్రియ|దీప|సుమన్|అంజలి|పూజ|మమత|దివ్య|స్నేహ|భవాని|స్వాతి|శ్రీదేవి|నాగలక్ష్మి|లత|సీమ|కళ్యాణి|అర్చన|జ్యోతి|మంజు|నేహ|శోభ|చిత్ర|హేమ|ఉమ|గాయత్రి";
  var surnames = "Devi|Bai|Yadav|Kumari|Singh|Sharma|Gupta|Verma|Patel|Reddy|Rao|Naidu|Begum|Khatun|Bibi|Kaur|Joshi|Mishra|Patil|Das|Nair|" +
    "देवी|बाई|यादव|कुमारी|सिंह|शर्मा|गुप्ता|वर्मा|पटेल|बेगम|खातून|" +
    "దేవి|బాయి|యాదవ్|కుమారి|సింగ్|శర్మ|గుప్త|వర్మ|పటేల్|రెడ్డి|రావు|నాయుడు|బేగం";
  var re = new RegExp("(?:^|\\s|,)((?:" + knownFirst + ")(?:\\s+(?:" + surnames + "))?)(?=\\s|,|\\.|$)", "i");
  var m = text.match(re);
  if (m) {
    var raw = (m[1] || m[0]).trim();
    return titleCase(raw);
  }

  /* Explicit name cue: "patient name ...", "naam ...", "పేరు ..." */
  var wordPat = "[a-z\\u0900-\\u097F\\u0C00-\\u0C7F]+";
  var cueMatch = text.match(new RegExp("(?:patient\\s*name|mother\\s*name|patient|mother|naam|peru|name|नाम|పేరు)\\s*(?:is|hai|:)?\\s+(" + wordPat + "(?:\\s+" + wordPat + ")?)", "i"));
  if (cueMatch) {
    var candidateWords = cueMatch[1].trim().split(/\s+/).filter(function(w) {
      return !NAME_STOP_WORDS.includes(w.toLowerCase());
    });
    if (candidateWords.length > 0) {
      return titleCase(candidateWords.slice(0, 2).join(" "));
    }
  }

  /* Fallback: first two Title-Case Latin words that aren't stop-words */
  var words = text.split(/[,.\s]+/).filter(Boolean);
  if (words.length >= 2 && /^[A-Z]/.test(words[0]) && /^[A-Z]/.test(words[1])) {
    if (!NAME_STOP_WORDS.includes(words[1].toLowerCase())) {
      return words[0] + " " + words[1];
    }
  }

  /* Spoken Unicode / lowercase fallback: 1-2 words right before comma, ward, BP, or digit */
  var beforeCue = text.match(new RegExp("^\\s*(" + wordPat + "(?:\\s+" + wordPat + ")?)\\s*(?:,|\\b(?:ward|varad|vard|bp)\\b|(?:वार्ड|వార్డ్|వార్డు|बीपी|బీపీ|\\d))", "i"));
  if (beforeCue) {
    var bw = beforeCue[1].trim().split(/\s+/).filter(function(w) {
      return w.length >= 2 && !NAME_STOP_WORDS.includes(w.toLowerCase()) && !parseSpokenNumber(w);
    });
    if (bw.length >= 1 && bw.length <= 2) {
      return titleCase(bw.join(" "));
    }
  }
  return null;
}

function titleCase(s) {
  return s.split(/\s+/).map(function(w){ return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase(); }).join(" ");
}

/* ── Ward extraction ────────────────────────────────────────── */

function extractWard(text, language) {
  text = normalizeIndicText(text);
  var wardWord = "(?:ward|varad|vard|वार्ड|वार्ड\\s*नंबर|వార్డ్|వార్డు|వార్డ్\\s*నంబర్)";
  var m = text.match(new RegExp(wardWord + "\\s*(?:number|no\\.?|నంబర్|नंबर)?\\s*(\\d+)", "i"));
  if (m) return parseInt(m[1],10);
  var m2 = text.match(new RegExp(wardWord + "\\s*(?:number|no\\.?|నంబర్|नंबर)?\\s*([a-z\\u0900-\\u097F\\u0C00-\\u0C7F]+)", "i"));
  if (m2) {
    var n = parseSpokenNumber(m2[1], language);
    if (n && n >= 1 && n <= 50) return n;
  }
  return null;
}

/* ── Gestation extraction ───────────────────────────────────── */

function extractGestation(text, language) {
  text = normalizeIndicText(text);
  var ga = DICT.gestation_aliases.join("|");
  var r1 = new RegExp("(\\d+)(?:st|nd|rd|th|వ|वां|वाँ|वा)?\\s*(?:"+ga+")", "i");
  var r2 = new RegExp("(?:"+ga+")\\s*(\\d+)", "i");
  var m;
  if ((m = text.match(r1))) return parseInt(m[1],10);
  if ((m = text.match(r2))) return parseInt(m[1],10);

  /* spoken number immediately before gestation word (1 word first, then 2 words) */
  var w = "[a-z\\u0900-\\u097F\\u0C00-\\u0C7F]+";
  var r3a = new RegExp("(" + w + "\\s+" + w + ")\\s+(?:"+ga+")", "i");
  var r3b = new RegExp("(" + w + ")\\s+(?:"+ga+")", "i");
  for (var ri = 0; ri < 2; ri++) {
    m = text.match(ri === 0 ? r3b : r3a);
    if (m) {
      var n = parseSpokenNumber(m[1], language);
      if (n && n >= 1 && n <= 10) return n;
    }
  }
  /* e.g. "saatwan mahina" — ordinal suffix */
  var r4 = /([a-z]+(?:wan|wa|waan))\s*(?:mahina|mahine|month|months)/i;
  m = text.match(r4);
  if (m) {
    var n2 = parseSpokenNumber(m[1], language);
    if (n2 && n2 >= 1 && n2 <= 10) return n2;
  }
  return null;
}

/* ── BP extraction ──────────────────────────────────────────── */

function extractBP(text, language) {
  var normalized = normalizeIndicText(text).toLowerCase();
  DICT.bp_aliases.forEach(function(a){
    normalized = normalized.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"), "bp");
  });

  var sep = "(?:by|\\/|over|upon|per|on|to|and|aur|mariyu|बटा|बाई|बाइ|भागे|ओवर|बाय|और|బై|ఓవర్|మరియు|పై|-)";
  var pats = [
    new RegExp("bp\\s*(?:hai|is|reading|of|undi|है|ఉంది|:|=)?\\s*(\\d{2,3})\\s*" + sep + "\\s*(\\d{2,3})", "i"),
    new RegExp("(\\d{2,3})\\s*" + sep + "\\s*(\\d{2,3})\\s*(?:bp|pressure|mmhg)?", "i"),
    new RegExp("blood\\s*pressure\\s*(?:is|of|:|=)?\\s*(\\d{2,3})\\s*" + sep + "\\s*(\\d{2,3})", "i"),
    /bp\s*(?:is|hai|है|ఉంది|:|=)?\s*(\d{2,3})\s+(\d{2,3})/i
  ];
  for (var i = 0; i < pats.length; i++) {
    var m = normalized.match(pats[i]);
    if (m) {
      var s = parseInt(m[1],10), d = parseInt(m[2],10);
      if (s >= 60 && s <= 250 && d >= 30 && d <= 150) return {systolic:s, diastolic:d};
    }
  }

  /* spoken numbers for BP (supports Latin + Devanagari + Telugu words) */
  var tok = "[a-z0-9\\u0900-\\u097F\\u0C00-\\u0C7F\\s-]+?";
  var spkSep = "(?:\\s*\\/\\s*|\\s+(?:by|over|upon|aur|mariyu|बटा|बाई|बाइ|भागे|ओवर|और|బై|ఓవర్|మరియు|పై)\\s+)";
  var spkEnd = "(?:\\s*[,.]|\\s+(?:aur|and|or|with|symptoms|pair|paer|sujan|swelling|vaapu|iron|calcium|folic|given|advised|next|bleeding|headache|fever|pain|dizziness|nausea|weakness|vomiting|blurred|पैर|सूजन|खून|बुखार|आयरन|अगला|కాళ్ళు|వాపు|రక్తం|జ్వరం|ఐరన్|తర్వాత)|$)";
  var spk = new RegExp("bp\\s*(?:hai|is|reading|of|undi|है|ఉంది)?\\s*(" + tok + ")" + spkSep + "(" + tok + ")" + spkEnd, "i");
  var m2 = normalized.match(spk);
  if (m2) {
    var sv = parseSpokenNumber(m2[1].trim(), language);
    var dv = parseSpokenNumber(m2[2].trim(), language);
    if (sv && dv && sv >= 60 && sv <= 250 && dv >= 30 && dv <= 150) return {systolic:sv, diastolic:dv};
  }
  return null;
}

/* ── Symptoms extraction ────────────────────────────────────── */

function extractSymptoms(text) {
  var found = [], lower = normalizeIndicText(text).toLowerCase();
  for (var key in DICT.symptoms) {
    var aliases = DICT.symptoms[key];
    for (var i = 0; i < aliases.length; i++) {
      if (lower.includes(aliases[i].toLowerCase())) {
        var display = key.replace(/_/g," ");
        if (found.indexOf(display) === -1) found.push(display);
        break;
      }
    }
  }
  return found;
}

/* ── Actions / medicines extraction ─────────────────────────── */

function extractActions(text) {
  var found = [], lower = normalizeIndicText(text).toLowerCase();
  var gaveWords = [
    "de di","di di","diya","diye","de diya",
    "given","gave","administered","provided","handed",
    "ichanu","ichindi","icharu",
    "दे दी","दे दिया","दिया","दिए","दी","दिलाई",
    "ఇచ్చాను","ఇచ్చింది","ఇచ్చారు","ఇచ్చాము","వేశాను"
  ];
  for (var med in DICT.medicines) {
    var aliases = DICT.medicines[med];
    for (var i = 0; i < aliases.length; i++) {
      if (lower.includes(aliases[i].toLowerCase())) {
        var verb = gaveWords.some(function(p){ return lower.includes(p); }) ? "Given" : "Advised";
        var action = verb + " " + med;
        if (found.indexOf(action) === -1) found.push(action);
        break;
      }
    }
  }
  return found;
}

/* ── Next-visit extraction ──────────────────────────────────── */

function getNextDateForWeekday(day) {
  var map = {Sunday:0,Monday:1,Tuesday:2,Wednesday:3,Thursday:4,Friday:5,Saturday:6};
  var target = map[day];
  if (target === undefined) return null;
  var today = new Date(), diff = target - today.getDay();
  if (diff <= 0) diff += 7;
  var d = new Date(today); d.setDate(today.getDate() + diff);
  return d.toISOString().slice(0,10);
}

function extractNextVisit(text) {
  text = normalizeIndicText(text);
  var lower = text.toLowerCase();
  /* all weekday dictionaries */
  for (var lang in DICT.weekdays) {
    for (var spoken in DICT.weekdays[lang]) {
      if (lower.includes(spoken.toLowerCase())) return getNextDateForWeekday(DICT.weekdays[lang][spoken]);
    }
  }
  /* "X din baad" / "in X days" / Hindi & Telugu */
  var dm = lower.match(/(\d+)\s*(?:din|days?|दिन|రోజులు|రోజుల)\s*(?:baad|later|mein|after|बाद|में|తర్వాత)/i) ||
           lower.match(/(?:next|agla|agle|tarvata|in|after|अगले|अगला|తర్వాత)\s*(\d+)\s*(?:din|days?|दिन|రోజు|రోజుల్లో|రోజుల)/i);
  if (dm) {
    var days = parseInt(dm[1],10);
    if (days > 0 && days < 365) {
      var d2 = new Date(); d2.setDate(d2.getDate()+days); return d2.toISOString().slice(0,10);
    }
  }
  /* "kal" / "कल" / "రేపు" / "tomorrow" */
  if (/(?:^|\s)(?:tomorrow|kal|कल|రేపు)(?=\s|[,.]|$)/i.test(lower)) {
    var d3 = new Date(); d3.setDate(d3.getDate()+1); return d3.toISOString().slice(0,10);
  }
  /* ISO date */
  var iso = text.match(/(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  return null;
}

/* ── Risk evaluation ────────────────────────────────────────── */

var HIGH_RISK_SYMPTOM_KEYS = ["bleeding","fits","blurred_vision"];
var RISK_SYMPTOM_ALIASES = {
  bleeding:  DICT.symptoms.bleeding,
  fits:      DICT.symptoms.fits,
  blurred_vision: DICT.symptoms.blurred_vision,
  swelling:  DICT.symptoms.swelling
};

function evaluateRisk(visit) {
  var result = { high_risk_flag:false, alert_reason:"" };
  var symptoms = (visit.symptoms || []).map(function(s){ return s.toLowerCase().trim(); });

  /* Rule 1: BP >= 160 systolic */
  if (visit.bp_systolic >= 160) {
    result.high_risk_flag = true;
    result.alert_reason = "Severely Elevated BP — PHC Doctor Review Needed";
    return result;
  }
  /* Rule 2: High BP + swelling */
  var hasHighBP = visit.bp_systolic >= 140 || visit.bp_diastolic >= 90;
  var hasSwelling = symptoms.some(function(s){
    return RISK_SYMPTOM_ALIASES.swelling.some(function(t){ return s.includes(t); });
  });
  if (hasHighBP && hasSwelling) {
    result.high_risk_flag = true;
    result.alert_reason = "High BP + Swelling — PHC Doctor Review Needed";
    return result;
  }
  /* Rule 3: dangerous symptoms */
  for (var i = 0; i < HIGH_RISK_SYMPTOM_KEYS.length; i++) {
    var key = HIGH_RISK_SYMPTOM_KEYS[i];
    var hit = symptoms.some(function(s){
      return RISK_SYMPTOM_ALIASES[key].some(function(t){ return s.includes(t); });
    });
    if (hit) {
      var label = key.replace(/_/g," ");
      result.high_risk_flag = true;
      result.alert_reason = label.charAt(0).toUpperCase()+label.slice(1)+" detected — PHC Doctor Review Needed";
      return result;
    }
  }
  return result;
}

/* ── Voice-command intent detection ─────────────────────────── */

function detectIntent(text) {
  if (!text) return null;
  var lower = normalizeIndicText(text).toLowerCase().trim();

  /* Confirm */
  if (/^(haan|haa|ha|yes|theek|correct|sahi|confirm|save|sarigga|avunu|ok|ji|achha|हाँ|हां|जी हाँ|सही है|ठीक है|सेव|అవును|సరిగ్గా ఉంది|సరే)(\s|$|,|\.)/i.test(lower) ||
      ["haan","yes","yes please","confirm","sahi hai","sarigga undi","sari","avunu","ji haan","ha ji","हाँ","हां","जी हाँ","सही है","అవును","సరిగ్గా ఉంది"].indexOf(lower) >= 0) {
    return { type:"CONFIRM" };
  }

  /* Reject / correction */
  if (/^(nahi|nhi|no|galat|wrong|reject|kaadu|ledu|नहीं|नही|गलत|కాదు|లేదు)([\s,]|$)/i.test(lower) ||
      ["nahi","no","kaadu","ledu","नहीं","नही","కాదు","లేదు"].indexOf(lower) >= 0) {
    var bp = extractBP(text);
    if (bp) return { type:"EDIT_FIELD", field:"bp", value:bp };
    return { type:"REJECT" };
  }

  /* Edit field */
  if (/(?:badlo|change|update|correct|edit|modify|maarpu|theek karo|बदलो|सुधारो|ठीक करो|మార్చు)/i.test(lower)) {
    var bp2 = extractBP(text);
    if (bp2) return { type:"EDIT_FIELD", field:"bp", value:bp2 };
    return { type:"EDIT_VOICE" };
  }

  /* PHC SMS */
  if (/(?:sms|bhej|send|phc|doctor.*sms|message|pampu|एसएमएस|भेजो|मेसेज|పంపు|మెసేజ్)/i.test(lower)) {
    if (/(?:haan|yes|bhejo|send|ok|pampu|avunu|हाँ|भेजो|అవును|పంపు)/i.test(lower)) return { type:"PHC_SMS_CONFIRM" };
    return { type:"PHC_SMS" };
  }

  /* Daily summary */
  if (/(?:summary|sammari|aaj\s*ka|today|kitne|count|batao|report|ee\s*roju|सारांश|समरी|आज का|ఈరోజు|సారాంశం)/i.test(lower)) {
    return { type:"DAILY_SUMMARY" };
  }
  return null;
}

/* ── Main parse entry-point ─────────────────────────────────── */

function parseVisitTranscript(transcript, language) {
  language = language || "hinglish";
  if (!transcript || transcript.trim().length === 0) {
    return { fields:{}, missing:["name","bp"], confidence:0 };
  }

  /* strip filler words for cleaner parsing */
  var cleaned = normalizeIndicText(transcript).trim();
  DICT.filler_words.forEach(function(fw){
    if (/^[a-z]+$/i.test(fw)) {
      cleaned = cleaned.replace(new RegExp("\\b" + fw + "\\b","gi"), " ");
    } else {
      cleaned = cleaned.replace(new RegExp("(?:^|\\s)" + fw.replace(/[.*+?^${}()|[\]\\]/g,"\\$&") + "(?=\\s|[,.]|$)","gi"), " ");
    }
  });
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
  var text = cleaned || normalizeIndicText(transcript).trim();

  var name = extractName(text);
  var ward = extractWard(text, language);
  var gestation = extractGestation(text, language);
  var bp = extractBP(text, language);
  var symptoms = extractSymptoms(text);
  var actions = extractActions(text);
  var nextVisit = extractNextVisit(text);

  var fields = {
    name: name,
    ward: ward,
    gestation_months: gestation,
    bp_systolic:  bp ? bp.systolic : null,
    bp_diastolic: bp ? bp.diastolic : null,
    symptoms: symptoms,
    actions: actions,
    next_visit: nextVisit,
    raw_transcript: transcript,
    language_mode: language
  };

  var missing = [];
  if (!name) missing.push("name");
  if (!bp)   missing.push("bp");

  var filled = 0;
  if (name) filled++;
  if (ward) filled++;
  if (gestation) filled++;
  if (bp) filled++;
  if (symptoms.length > 0) filled++;
  if (actions.length > 0) filled++;
  if (nextVisit) filled++;

  return { fields:fields, missing:missing, confidence: filled / 7 };
}

/* ── Partial correction helper when review is open ─────────── */

function applyCorrectionTranscript(fields, text, language) {
  if (!fields || !text) return [];
  var updated = [];
  var parsed = parseVisitTranscript(text, language);
  var pf = parsed.fields || {};
  if (pf.name) { fields.name = pf.name; updated.push("name"); }
  if (pf.ward) { fields.ward = pf.ward; updated.push("ward"); }
  if (pf.gestation_months) { fields.gestation_months = pf.gestation_months; updated.push("gestation"); }
  if (pf.bp_systolic && pf.bp_diastolic) {
    fields.bp_systolic = pf.bp_systolic;
    fields.bp_diastolic = pf.bp_diastolic;
    updated.push("bp");
  }
  if (pf.symptoms && pf.symptoms.length) { fields.symptoms = pf.symptoms; updated.push("symptoms"); }
  if (pf.actions && pf.actions.length) { fields.actions = pf.actions; updated.push("actions"); }
  if (pf.next_visit) { fields.next_visit = pf.next_visit; updated.push("next_visit"); }
  if (updated.length > 0) {
    fields.raw_transcript = (fields.raw_transcript ? fields.raw_transcript + " | Correction: " : "") + text;
    var risk = evaluateRisk(fields);
    fields.high_risk_flag = risk.high_risk_flag;
    fields.alert_reason = risk.alert_reason;
  }
  return updated;
}

/* ── Readback / confirmation generators ─────────────────────── */

function generateReadback(fields, language) {
  var t = getLangTexts(language), parts = [];
  if (fields.name) parts.push(fields.name);
  if (fields.ward) parts.push("Ward " + fields.ward);
  if (fields.gestation_months) parts.push(fields.gestation_months + " " + t.gestUnit);
  if (fields.bp_systolic && fields.bp_diastolic) {
    parts.push("BP " + fields.bp_systolic + (language === "english" ? " over " : " by ") + fields.bp_diastolic);
  }
  if (fields.symptoms && fields.symptoms.length) parts.push(fields.symptoms.join(", "));
  if (fields.actions && fields.actions.length) parts.push(fields.actions.join(", "));
  if (fields.next_visit) parts.push(t.nextVisit + " " + fields.next_visit);
  var rb = parts.join(", ") + ".";
  if (fields.high_risk_flag) rb += " " + (fields.alert_reason || "") + ". ";
  rb += " " + t.confirmQ;
  return rb;
}

function generatePHCSMS(fields) {
  var isHighRisk = !!(fields && fields.high_risk_flag);
  var header = isHighRisk ? "[AshaVani Alert] HIGH-RISK ANC Visit" : "[AshaVani] ANC Visit Summary";
  var lines = [
    header,
    "Name: " + (fields.name || "N/A"),
    "Ward: " + (fields.ward || "N/A"),
    "Gestation: " + (fields.gestation_months || "N/A") + " months",
    "BP: " + (fields.bp_systolic || "?") + "/" + (fields.bp_diastolic || "?") + " mmHg",
    "Symptoms: " + ((fields.symptoms || []).join(", ") || "None")
  ];
  if (isHighRisk || fields.alert_reason) {
    lines.push("Alert: " + (fields.alert_reason || "N/A"));
  }
  lines.push("Actions: " + ((fields.actions || []).join(", ") || "None"));
  lines.push("Next Visit: " + (fields.next_visit || "TBD"));
  lines.push("Time: " + new Date().toLocaleString("en-IN"));
  lines.push("— Sent via AshaVani (PHC Review Only)");
  return lines.join("\n");
}

/* ── CSV exporter (Poshan Tracker format) ───────────────────── */

function escapeCSV(val) {
  if (val == null) return "";
  var s = String(val);
  if (s.indexOf(",") >= 0 || s.indexOf('"') >= 0 || s.indexOf("\n") >= 0) return '"' + s.replace(/"/g,'""') + '"';
  return s;
}

function exportPoshanCSV(visits) {
  try {
    var hdr = ["ID","Name","Ward","Gestation (Months)","BP Systolic","BP Diastolic",
      "Symptoms","Actions Taken","Next Visit","High Risk","Alert Reason",
      "PHC SMS Sent (Demo)","Gov App Entered (Demo)","Language","Timestamp"];
    var rows = (visits || []).map(function(v){
      return [v.id, v.name, v.ward, v.gestation_months, v.bp_systolic, v.bp_diastolic,
        (v.symptoms||[]).join("; "), (v.actions||[]).join("; "), v.next_visit,
        v.high_risk_flag?"YES":"NO", v.alert_reason,
        v.phc_sms_sent?"YES":"NO", v.gov_app_entered?"YES":"NO",
        v.language_mode, v.timestamp].map(escapeCSV).join(",");
    });
    var csv = "\uFEFF" + hdr.map(escapeCSV).join(",") + "\r\n" + rows.join("\r\n");
    return download(csv, "ashavani_poshan_tracker_" + todayISO() + ".csv", "text/csv;charset=utf-8;");
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : "CSV export failed" };
  }
}

/* ── FHIR JSON bundle exporter ──────────────────────────────── */

function exportABDMFHIR(visits) {
  try {
    var bundle = {
      resourceType:"Bundle", type:"collection",
      timestamp: new Date().toISOString(),
      meta:{ profile:["https://nrces.in/ndhm/fhir/r4/StructureDefinition/DocumentBundle"] },
      entry: (visits || []).map(function(v,idx){
        return {
          fullUrl:"urn:uuid:visit-"+(v.id||idx),
          resource:{
            resourceType:"Observation", id:"visit-"+(v.id||idx), status:"final",
            category:[{coding:[{system:"http://terminology.hl7.org/CodeSystem/observation-category",code:"vital-signs",display:"Vital Signs"}]}],
            code:{coding:[{system:"http://loinc.org",code:"85354-9",display:"Blood pressure panel"}],text:"ANC Visit Record"},
            subject:{display:v.name||"Unknown"},
            effectiveDateTime:v.timestamp,
            component:[
              {code:{coding:[{system:"http://loinc.org",code:"8480-6",display:"Systolic blood pressure"}]},valueQuantity:{value:v.bp_systolic,unit:"mmHg"}},
              {code:{coding:[{system:"http://loinc.org",code:"8462-4",display:"Diastolic blood pressure"}]},valueQuantity:{value:v.bp_diastolic,unit:"mmHg"}}
            ],
            note:[
              {text:"Ward: "+(v.ward||"")},{text:"Gestation: "+(v.gestation_months||"")+" months"},
              {text:"Symptoms: "+(v.symptoms||[]).join(", ")},{text:"Actions: "+(v.actions||[]).join(", ")},
              {text:"Next Visit: "+(v.next_visit||"")}
            ].concat(v.high_risk_flag?[{text:"ALERT: "+v.alert_reason}]:[])
          }
        };
      })
    };
    return download(JSON.stringify(bundle,null,2), "ashavani_abdm_fhir_"+todayISO()+".json", "application/json");
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : "FHIR export failed" };
  }
}

/* ── Helpers ────────────────────────────────────────────────── */

function todayISO() { return new Date().toISOString().slice(0,10); }

function download(content, filename, mime) {
  try {
    var blob = new Blob([content], {type:mime});
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(e){} }, 1000);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : "File download failed" };
  }
}

/* ── Node.js / test export ──────────────────────────────────── */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseVisitTranscript: parseVisitTranscript,
    applyCorrectionTranscript: applyCorrectionTranscript,
    evaluateRisk: evaluateRisk,
    detectIntent: detectIntent,
    generateReadback: generateReadback,
    generatePHCSMS: generatePHCSMS,
    getLangTexts: getLangTexts,
    LANG_TEXTS: LANG_TEXTS,
    exportPoshanCSV: exportPoshanCSV,
    exportABDMFHIR: exportABDMFHIR,
    SEED_PATIENTS: SEED_PATIENTS,
    DICT: DICT
  };
}
