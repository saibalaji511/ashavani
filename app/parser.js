/* ───────────────────────────────────────────────────────────────
   AshaVani – Visit Parser + Risk Rules  (plain JS, no deps)
   Local mixed-language extractor using rule-based regex +
   phonetic dictionary.  Zero API keys required.
   ─────────────────────────────────────────────────────────────── */

/* ── Phonetic dictionary (inlined to avoid a fetch) ──────────── */

const DICT = {
  bp_aliases: ["bee-pee","bee pee","b p","bp","blood pressure","pressure",
    "raktachap","rakta chap","bipi","raktadaab","raktada oottam",
    "rakta ottadam","rakt dab","rakto chap","bp reading"],
  symptoms: {
    swelling: ["swelling","sujan","sujan hai","pair mein sujan","paer mein sujan",
      "soojh","sooj","vaapu","kaallu vaapu","foot swelling","edema","paav sujan",
      "soojan","veekam","kaalu ooppu","phula","pa phula","suj","sooja","phulav",
      "pairon ki sujan","paer sujan"],
    bleeding: ["bleeding","blood","khoon","khoon aa raha","raktasrav","rakta strav",
      "raktam","ratham","raktasravam","rakt srav","rokto","rakta bahuchhi","lahoo"],
    fits: ["fits","seizure","mirgi","jhatkay","convulsion","fitsu","valippu",
      "marchu","akdi","kheecha","murchha","kheench","jhatka","dauraa"],
    blurred_vision: ["dhundhla","dhundhla dikhai","aankhon mein dhundh",
      "nazar kamzor","blurred vision","chuppu teliyadam ledu","kanapaddam",
      "paarvai mayangu","kan munde","kazhcha maranjittu","chokh dhundhla",
      "aankho dhundhlu","nazar dhundla","drishti kamjor"],
    headache: ["sar dard","sir dard","headache","talaivali","talanopu",
      "thala vali","tale noovu","thala veddana","matha byatha","doke dukhte",
      "sir mein dard"],
    fever: ["bukhar","fever","jvaram","tapam","kaichal","jwara","pani","jor",
      "jwar","taap","jwor","bukhaar","tap"],
    weakness: ["kamzori","weakness","balam ledu","balaheenam","durbalata",
      "asakthi","shakti illai","durbol","nadupu"],
    nausea: ["ulti","matli","nausea","vomiting","vanti","vaandhi","bomi",
      "okkardham"],
    pain: ["dard","noppi","pain","peeda","vali","vedana","novu","byatha",
      "dukh","betha","takleef"],
    dizziness: ["chakkar","chakkar aa raha","giddiness","dizziness",
      "talai suzharchchi","tala tirugudu","sir ghoomna"],
    breathing_difficulty: ["saans","saans phoolna","breathlessness",
      "saans ki taklif","moochu irakku","upiribaddakam","dam ghutna"]
  },
  medicines: {
    "iron tablets": ["iron tablets","iron ki goli","iron goli","laal goli",
      "ferrous","iron ichanu","iron tablet","iron tab","irumbu maathirai",
      "iron maathra","loha goli"],
    "calcium tablets": ["calcium","calcium ki goli","calcium goli",
      "safed goli","calcium ichanu","calcium tab","calcium maathirai"],
    "folic acid": ["folic acid","folic","folic ki goli","folic acid tablet"],
    "IFA tablets": ["IFA","ifa goli","ifa tablets","ifa ki goli","ifa tab"],
    "deworming": ["deworming","pait ke keede","pet ki goli","krimi nashak",
      "puzhu marunnu","purugu mandu","hulu matra"],
    "TT injection": ["TT injection","TT ka teeka","tetanus","TT sui",
      "tt oosi"],
    "ORS": ["ORS","oral rehydration","nimbu paani","jeevan amrit",
      "ors packet"]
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
      "chhathwa":6,"saatwan":7,"aathwan":8,"nauwan":9
    },
    telugu: {
      "okati":1,"rendu":2,"moodu":3,"naalugu":4,"aidu":5,"aaru":6,
      "edu":7,"enimidi":8,"tommidi":9,"padi":10,"padakondu":11,
      "pannendu":12,"iruvai":20,"mupphai":30,"nalabhai":40,"yabhai":50,
      "aravai":60,"debbhai":70,"enabhai":80,"tombhai":90,"nuta":100,
      "nuta padi":110,"nuta iruvai":120,"nuta mupphai":130,
      "nuta nalabhai":140,"nuta yabhai":150,"nuta aravai":160,
      "nuta debbhai":170,"nuta enabhai":180,"nuta tombhai":190
    },
    tamil: {
      "onru":1,"irandu":2,"moondru":3,"naangu":4,"ainthu":5,"aaru":6,
      "ezhu":7,"ettu":8,"onbadhu":9,"patthu":10,"irupadhu":20,
      "muppadhu":30,"naarpadhu":40,"aimpadhu":50,"nooru":100,
      "nooru patthu":110,"nooru irupadhu":120,"nooru muppadhu":130,
      "nooru naarpadhu":140,"nooru aimpadhu":150,"nooru arupadhu":160
    },
    kannada: {
      "ondu":1,"eradu":2,"mooru":3,"naalku":4,"aidu":5,"aaru":6,
      "eelu":7,"entu":8,"ombattu":9,"hattu":10,"ippattu":20,
      "moovattu":30,"nalvattu":40,"aivattu":50,"nooru":100,
      "nooru hattu":110,"nooru ippattu":120,"nooru moovattu":130,
      "nooru nalvattu":140,"nooru aivattu":150,"nooru aravattu":160
    },
    malayalam: {
      "onnu":1,"randu":2,"moonnu":3,"naalu":4,"anchu":5,"aaru":6,
      "ezhu":7,"ettu":8,"onpathu":9,"pathu":10,"irupathu":20,
      "muppathu":30,"naalpathu":40,"ampathu":50,"nooru":100,
      "nooru pathu":110,"nooru irupathu":120,"nooru muppathu":130,
      "nooru naalpathu":140,"nooru ampathu":150,"nooru arupathu":160
    },
    bengali: {
      "ek":1,"dui":2,"tin":3,"char":4,"paanch":5,"chhoy":6,"saat":7,
      "aat":8,"noy":9,"dosh":10,"kuri":20,"tirish":30,"chollish":40,
      "ponchash":50,"eksho":100,"eksho dosh":110,"eksho kuri":120,
      "eksho tirish":130,"eksho chollish":140,"eksho ponchash":150,
      "eksho shaath":160
    },
    marathi: {
      "ek":1,"don":2,"teen":3,"chaar":4,"paach":5,"sahaa":6,"saat":7,
      "aath":8,"nau":9,"dahaa":10,"vees":20,"tees":30,"chaalis":40,
      "pannaas":50,"shambhar":100,"shambhar dahaa":110,"shambhar vees":120,
      "shambhar tees":130,"shambhar chaalis":140,"shambhar pannaas":150,
      "shambhar saath":160
    },
    gujarati: {
      "ek":1,"be":2,"tran":3,"chaar":4,"paanch":5,"chhah":6,"saat":7,
      "aath":8,"nav":9,"das":10,"vees":20,"tris":30,"chaalis":40,
      "pachaas":50,"so":100,"ek so das":110,"ek so vees":120,
      "ek so tris":130,"ek so chaalis":140,"ek so pachaas":150,
      "ek so saaith":160
    },
    punjabi: {
      "ikk":1,"do":2,"tinn":3,"chaar":4,"panj":5,"chheh":6,"satt":7,
      "atth":8,"nau":9,"das":10,"vee":20,"tee":30,"chaali":40,
      "panjah":50,"sau":100
    },
    odia: {
      "eka":1,"dui":2,"tini":3,"chari":4,"pancha":5,"chha":6,"saata":7,
      "aatha":8,"naa":9,"dasa":10,"kodie":20,"tirisa":30,"chalisa":40,
      "panchaasa":50,"saha":100
    },
    urdu: {
      "ek":1,"do":2,"teen":3,"chaar":4,"paanch":5,"chhe":6,"saat":7,
      "aath":8,"nau":9,"das":10,"bees":20,"tees":30,"chaalis":40,
      "pachaas":50,"saath":60,"sattar":70,"assi":80,"nawwe":90,"sau":100,
      "ek sau das":110,"ek sau bees":120,"ek sau tees":130,
      "ek sau chaalis":140,"ek sau pachaas":150,"ek sau saath":160
    },
    assamese: {
      "ek":1,"dui":2,"tini":3,"sari":4,"paas":5,"soy":6,"haat":7,
      "aath":8,"no":9,"doh":10,"kuri":20,"tiris":30,"sollis":40,
      "ponchas":50,"xaa":100,"ek xaa doh":110,"ek xaa kuri":120,
      "ek xaa tiris":130,"ek xaa sollis":140,"ek xaa ponchas":150,
      "ek xaa xathi":160
    },
    nepali: {
      "ek":1,"dui":2,"tin":3,"char":4,"panch":5,"chha":6,"saat":7,
      "aath":8,"nau":9,"das":10,"bis":20,"tis":30,"chalis":40,
      "pachas":50,"saya":100,"ek saya das":110,"ek saya bis":120,
      "ek saya tis":130,"ek saya chalis":140,"ek saya pachas":150,
      "ek saya sathi":160
    }
  },
  weekdays: {
    hindi:    { somvaar:"Monday",mangalvaar:"Tuesday",budhvaar:"Wednesday",guruvaar:"Thursday",shukravaar:"Friday",shanivaar:"Saturday",ravivaar:"Sunday" },
    telugu:   { somavaram:"Monday",mangalavaram:"Tuesday",budhavaram:"Wednesday",guruvaram:"Thursday",sukravaram:"Friday",sanivaram:"Saturday",adivaram:"Sunday" },
    tamil:    { thingal:"Monday",chevvai:"Tuesday",budhan:"Wednesday",viyazhan:"Thursday",velli:"Friday",sani:"Saturday",nyaayiru:"Sunday" },
    kannada:  { somavaara:"Monday",mangalavaara:"Tuesday",budhavaara:"Wednesday",guruvaara:"Thursday",shukravaara:"Friday",shanivaara:"Saturday",bhanuvaara:"Sunday" },
    malayalam:{ thingal:"Monday",chovva:"Tuesday",budhan:"Wednesday",vyaazham:"Thursday",velli:"Friday",shani:"Saturday",njayar:"Sunday" },
    bengali:  { shombar:"Monday",mongolbar:"Tuesday",budhbar:"Wednesday",brihoshpotibar:"Thursday",shukrobar:"Friday",shonibar:"Saturday",robibar:"Sunday" },
    marathi:  { somvaar:"Monday",mangalvaar:"Tuesday",budhvaar:"Wednesday",guruvaar:"Thursday",shukravaar:"Friday",shanivaar:"Saturday",ravivaar:"Sunday" },
    gujarati: { somvaar:"Monday",mangalvaar:"Tuesday",budhvaar:"Wednesday",guruvaar:"Thursday",shukravaar:"Friday",shanivaar:"Saturday",ravivaar:"Sunday" },
    punjabi:  { somvaar:"Monday",mangalvaar:"Tuesday",budhvaar:"Wednesday",veervaar:"Thursday",shukarvaar:"Friday",shanivaar:"Saturday",etvaar:"Sunday" },
    odia:     { sombaar:"Monday",mangalbaar:"Tuesday",budhbaar:"Wednesday",gurubaar:"Thursday",shukrabaar:"Friday",shanibaar:"Saturday",rabibaar:"Sunday" },
    urdu:     { peer:"Monday",mangal:"Tuesday",budh:"Wednesday",jumeraat:"Thursday",jumma:"Friday",hafta:"Saturday",itwaar:"Sunday" },
    assamese: { xombar:"Monday",mongolbar:"Tuesday",budhbar:"Wednesday",brihospotibar:"Thursday",xukrobar:"Friday",xonibar:"Saturday",deobar:"Sunday" },
    nepali:   { sombar:"Monday",mangalbar:"Tuesday",budhbar:"Wednesday",bihibar:"Thursday",shukrabar:"Friday",shanibar:"Saturday",aitabar:"Sunday" },
    english:  { monday:"Monday",tuesday:"Tuesday",wednesday:"Wednesday",thursday:"Thursday",friday:"Friday",saturday:"Saturday",sunday:"Sunday" }
  },
  gestation_aliases: [
    "month","mahina","mahine","maah","masam","nelalu","week","hafta",
    "hafte","vaaraalu","maatham","thingal","maasa","maasam","mash","maas","mahino"
  ],
  filler_words: [
    "uh","um","matlab","toh","na","like","actually","basically",
    "arey","dekho","suno","haan","hmm","ok","okay","so","well"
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
    typePrompt:"Type karein…", saveBtn:"Save Karein",
    summaryTitle:"Aaj Ka Summary", smsOpenBtn:"SMS App Mein Kholein",
    smsCopyBtn:'Copy & Mark Bheja'
  },
  tenglish: {
    gestUnit:"nelalu", confirmQ:"Sarigga undi na?", nextVisit:"tarvata visit",
    riskSuffix:"valla high-risk alert pettanu.",
    saveConfirm:"Record save ayyindi. PHC doctor ki SMS pampalaa?",
    smsConfirm:n=>`PHC doctor ki ${n} gari high-risk SMS pampanu.`,
    smsDecline:"Sare, record high-risk list lo save chesanu.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update chesanu.`,
    alertRemoved:"Alert teesivesanu.", saveQ:"Save cheyyala?",
    noiseWarn:"Chuttupakkala shaddham ekkuva undi.",
    offlineSave:"Network ledu, record phone lo surakshitam ga save ayyindi.",
    summary:(t,h)=>`Ee roju ${t} visits record ayyayi, ${h} high-risk alerts unnay.`,
    confirmBtn:'Confirm ("Avunu")', editBtn:'Edit ("Maarpu")',
    helperText:"Maatladi save cheyyandi", listeningText:"Vintunna…",
    todayVisits:"Ee Roju Visits", noVisits:"Visits inkaa record avvaledu",
    typePrompt:"Type cheyyandi…", saveBtn:"Save Cheyyandi",
    summaryTitle:"Ee Roju Summary", smsOpenBtn:"SMS App lo Open Cheyyandi",
    smsCopyBtn:'Copy & Mark Sent'
  },
  banglish: {
    gestUnit:"maas", confirmQ:"Thik ache?", nextVisit:"porer visit",
    riskSuffix:"karone high-risk alert dewa hoyeche.",
    saveConfirm:"Record save hoyeche. PHC doctor ke SMS pathabo?",
    smsConfirm:n=>`PHC doctor ke ${n}-er high-risk SMS pathano hoyeche.`,
    smsDecline:"Thik ache, record high-risk list-e save ache.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kora hoyeche.`,
    alertRemoved:"Alert shorano hoyeche.", saveQ:"Save korbo?",
    noiseWarn:"Aash-paash khub shobdo. Phone kache ene naam ar BP abar bolun.",
    offlineSave:"Network nei, record phone-e surakshit save ache.",
    summary:(t,h)=>`Aaj ${t} visits record hoyeche, ${h} high-risk alert ache.`,
    confirmBtn:'Confirm ("Haan")', editBtn:'Edit ("Badlao")',
    helperText:"Bole record korun", listeningText:"Shunchi…",
    todayVisits:"Aajker Visits", noVisits:"Ekhono kono visit record hoyni",
    typePrompt:"Type korun…", saveBtn:"Save Korun",
    summaryTitle:"Aajker Summary", smsOpenBtn:"SMS App-e Khulun",
    smsCopyBtn:'Copy & Mark Sent'
  },
  minglish: {
    gestUnit:"mahina", confirmQ:"Barobar ahe ka?", nextVisit:"pudhil visit",
    riskSuffix:"mule high-risk alert lavla ahe.",
    saveConfirm:"Record save jhala. PHC doctor na SMS pathvu ka?",
    smsConfirm:n=>`PHC doctor na ${n} cha high-risk SMS pathavla.`,
    smsDecline:"Theek ahe, record high-risk yadit save ahe.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kela.`,
    alertRemoved:"Alert kadhla ahe.", saveQ:"Save karu ka?",
    noiseWarn:"Aaspaas khup awaj ahe. Phone javal aanun naav ani BP punha sanga.",
    offlineSave:"Network nahi, record phone madhe surakshit ahe.",
    summary:(t,h)=>`Aaj ${t} visits nondalya, ${h} high-risk alert ahet.`,
    confirmBtn:'Confirm ("Ho")', editBtn:'Edit ("Badla")',
    helperText:"Bolun nond kara", listeningText:"Aikat ahe…",
    todayVisits:"Aajchya Visits", noVisits:"Ajun ekahi visit nondli nahi",
    typePrompt:"Type kara…", saveBtn:"Save Kara",
    summaryTitle:"Aajcha Summary", smsOpenBtn:"SMS App Madhe Ughada",
    smsCopyBtn:'Copy & Mark Sent'
  },
  tanglish: {
    gestUnit:"maatham", confirmQ:"Sariyaa irukkaa?", nextVisit:"adutha visit",
    riskSuffix:"kaaranamaaga high-risk alert podappattullathu.",
    saveConfirm:"Record save aayiduchu. PHC doctor-kku SMS anuppava?",
    smsConfirm:n=>`PHC doctor-kku ${n} high-risk SMS anuppappattathu.`,
    smsDecline:"Sari, record high-risk pattiyalil save ullathu.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update seyyappattathu.`,
    alertRemoved:"Alert neekkappattathu.", saveQ:"Save seyyava?",
    noiseWarn:"Sutrilum sattham athigam. Phone arugil kondu vandhu peyar matrum BP meendum sollungal.",
    offlineSave:"Network illai, record phone-il paathukaappaaga ullathu.",
    summary:(t,h)=>`Inru ${t} visits pathivu seyyappattana, ${h} high-risk alert ullathu.`,
    confirmBtn:'Confirm ("Aama")', editBtn:'Edit ("Maatru")',
    helperText:"Pesi pathivu seyyungal", listeningText:"Ketkiren…",
    todayVisits:"Inraiya Visits", noVisits:"Innum visit pathivu aagavillai",
    typePrompt:"Type seyyungal…", saveBtn:"Save Seyyungal",
    summaryTitle:"Inraiya Summary", smsOpenBtn:"SMS App-il Thira",
    smsCopyBtn:'Copy & Mark Sent'
  },
  ginglish: {
    gestUnit:"mahino", confirmQ:"Barabar chhe?", nextVisit:"aagal ni visit",
    riskSuffix:"karane high-risk alert mukyo chhe.",
    saveConfirm:"Record save thayo chhe. PHC doctor ne SMS moklu?",
    smsConfirm:n=>`PHC doctor ne ${n} no high-risk SMS mokalyo.`,
    smsDecline:"Theek chhe, record high-risk list ma save chhe.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update karyu.`,
    alertRemoved:"Alert hatavyu chhe.", saveQ:"Save karu?",
    noiseWarn:"Aaspaas avaj vadhare chhe. Phone najik lavine naam ane BP fari bolo.",
    offlineSave:"Network nathi, record phone ma surakshit chhe.",
    summary:(t,h)=>`Aaje ${t} visits nondhai chhe, ${h} high-risk alert chhe.`,
    confirmBtn:'Confirm ("Ha")', editBtn:'Edit ("Badlo")',
    helperText:"Boline nondh karo", listeningText:"Sambhlu chhu…",
    todayVisits:"Aaj Ni Visits", noVisits:"Haju koi visit record nathi thai",
    typePrompt:"Type karo…", saveBtn:"Save Karo",
    summaryTitle:"Aaj No Summary", smsOpenBtn:"SMS App Ma Kholo",
    smsCopyBtn:'Copy & Mark Sent'
  },
  urdish: {
    gestUnit:"mahina", confirmQ:"Sahih hai?", nextVisit:"agla visit",
    riskSuffix:"ki wajah se high-risk alert laga diya gaya hai.",
    saveConfirm:"Record mehfooz ho gaya. PHC doctor ko SMS bhejein?",
    smsConfirm:n=>`PHC doctor ko ${n} ka high-risk SMS bhej diya gaya.`,
    smsDecline:"Theek hai, record high-risk fehrist mein mehfooz hai.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kar diya gaya.`,
    alertRemoved:"Alert hata diya gaya hai.", saveQ:"Mehfooz karein?",
    noiseWarn:"Aas-paas shor zyada hai. Phone qareeb laakar naam aur BP dobara bolein.",
    offlineSave:"Network nahi hai, record phone mein mehfooz hai.",
    summary:(t,h)=>`Aaj ${t} visits darj hui, ${h} high-risk alert hain.`,
    confirmBtn:'Confirm ("Ji Haan")', editBtn:'Edit ("Tabdeel")',
    helperText:"Bol kar darj karein", listeningText:"Sun rahi hoon…",
    todayVisits:"Aaj Ki Visits", noVisits:"Abhi tak koi visit darj nahi hui",
    typePrompt:"Type karein…", saveBtn:"Mehfooz Karein",
    summaryTitle:"Aaj Ka Summary", smsOpenBtn:"SMS App Mein Kholein",
    smsCopyBtn:'Copy & Mark Sent'
  },
  kanglish: {
    gestUnit:"tingalu", confirmQ:"Sari idya?", nextVisit:"mundina visit",
    riskSuffix:"kaarana high-risk alert haakide.",
    saveConfirm:"Record save aagide. PHC doctor ge SMS kalisala?",
    smsConfirm:n=>`PHC doctor ge ${n} avara high-risk SMS kaliside.`,
    smsDecline:"Sari, record high-risk list nalli save aagide.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update maadide.`,
    alertRemoved:"Alert tegeyalaagide.", saveQ:"Save maadala?",
    noiseWarn:"Suttamutta shabda jaasti ide. Phone hattira tandu hesaru mattu BP matte heli.",
    offlineSave:"Network illa, record phone nalli surakshitavaagide.",
    summary:(t,h)=>`Ivattu ${t} visits daakhalaagive, ${h} high-risk alert ive.`,
    confirmBtn:'Confirm ("Howdu")', editBtn:'Edit ("Badalisu")',
    helperText:"Maatanaadi daakhalisi", listeningText:"Keluttiddene…",
    todayVisits:"Ivattina Visits", noVisits:"Innu yaava visit daakhalagilla",
    typePrompt:"Type maadi…", saveBtn:"Save Maadi",
    summaryTitle:"Ivattina Summary", smsOpenBtn:"SMS App Nalli Tereyiri",
    smsCopyBtn:'Copy & Mark Sent'
  },
  odinglish: {
    gestUnit:"maasa", confirmQ:"Thik achhi ki?", nextVisit:"parabarti visit",
    riskSuffix:"pain high-risk alert diya jaichhi.",
    saveConfirm:"Record save hoichhi. PHC doctor nku SMS pathaibu ki?",
    smsConfirm:n=>`PHC doctor nku ${n} nka high-risk SMS patha jaichhi.`,
    smsDecline:"Thik achhi, record high-risk list re save achhi.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kara jaichhi.`,
    alertRemoved:"Alert hata jaichhi.", saveQ:"Save karibu ki?",
    noiseWarn:"Chari-pakhare shabda adhika achhi. Phone pakhaku ani naama o BP puni kuhantu.",
    offlineSave:"Network nahin, record phone re surakshita achhi.",
    summary:(t,h)=>`Aaji ${t} visits record hoichhi, ${h} high-risk alert achhi.`,
    confirmBtn:'Confirm ("Han")', editBtn:'Edit ("Badalantu")',
    helperText:"Kahi record karantu", listeningText:"Shunuchhi…",
    todayVisits:"Aajira Visits", noVisits:"Ebe suddha kichi visit record hoi nahin",
    typePrompt:"Type karantu…", saveBtn:"Save Karantu",
    summaryTitle:"Aajira Summary", smsOpenBtn:"SMS App Re Kholantu",
    smsCopyBtn:'Copy & Mark Sent'
  },
  manglish: {
    gestUnit:"maasam", confirmQ:"Shariyano?", nextVisit:"adutha visit",
    riskSuffix:"kaaranam high-risk alert nalkiyittundu.",
    saveConfirm:"Record save aayi. PHC doctor-kku SMS ayakkamo?",
    smsConfirm:n=>`PHC doctor-kku ${n}-nte high-risk SMS ayachu.`,
    smsDecline:"Shari, record high-risk list-il save aanu.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update cheythu.`,
    alertRemoved:"Alert neekki.", saveQ:"Save cheyyamo?",
    noiseWarn:"Chuttum shabdam kooduthalaanu. Phone aduthu konduvannu perum BP-yum veendum parayu.",
    offlineSave:"Network illa, record phone-il surakshitamaanu.",
    summary:(t,h)=>`Innu ${t} visits rekhappeduthi, ${h} high-risk alert undu.`,
    confirmBtn:'Confirm ("Athe")', editBtn:'Edit ("Maattuka")',
    helperText:"Samsaarichu rekhappeduthuka", listeningText:"Kelkkunnu…",
    todayVisits:"Innathe Visits", noVisits:"Ithuvarayum visit rekhappeduthiyittilla",
    typePrompt:"Type cheyyuka…", saveBtn:"Save Cheyyuka",
    summaryTitle:"Innathe Summary", smsOpenBtn:"SMS App-il Thurakkuka",
    smsCopyBtn:'Copy & Mark Sent'
  },
  punglish: {
    gestUnit:"mahina", confirmQ:"Theek hai?", nextVisit:"agli visit",
    riskSuffix:"karke high-risk alert lagaya gaya hai.",
    saveConfirm:"Record save ho gaya. PHC doctor nu SMS bheja?",
    smsConfirm:n=>`PHC doctor nu ${n} da high-risk SMS bhej ditta.`,
    smsDecline:"Theek hai, record high-risk list vich save hai.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kita.`,
    alertRemoved:"Alert hata ditta hai.", saveQ:"Save kara?",
    noiseWarn:"Aas-paas shor zyada hai. Phone nede laa ke naa te BP dobara bolo.",
    offlineSave:"Network nahi hai, record phone vich surakshit hai.",
    summary:(t,h)=>`Ajj ${t} visits darj hoiyan, ${h} high-risk alert han.`,
    confirmBtn:'Confirm ("Haan")', editBtn:'Edit ("Badlo")',
    helperText:"Bol ke darj karo", listeningText:"Sun rahi haan…",
    todayVisits:"Ajj Diyan Visits", noVisits:"Haje koi visit record nahi hoi",
    typePrompt:"Type karo…", saveBtn:"Save Karo",
    summaryTitle:"Ajj Da Summary", smsOpenBtn:"SMS App Vich Kholo",
    smsCopyBtn:'Copy & Mark Sent'
  },
  axomish: {
    gestUnit:"maah", confirmQ:"Thik ne?", nextVisit:"poroborti visit",
    riskSuffix:"karone high-risk alert diya hoise.",
    saveConfirm:"Record save hol. PHC doctor-ok SMS pothiam ne?",
    smsConfirm:n=>`PHC doctor-ok ${n}-or high-risk SMS pothowa hol.`,
    smsDecline:"Thik ase, record high-risk list-ot save ase.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update kora hol.`,
    alertRemoved:"Alert atora hoise.", saveQ:"Save korim ne?",
    noiseWarn:"Chariufale shobdo besi. Phone usorot ani naam aru BP akou kouk.",
    offlineSave:"Network nai, record phone-ot xurokshito ase.",
    summary:(t,h)=>`Aji ${t} visits record hoise, ${h} high-risk alert ase.`,
    confirmBtn:'Confirm ("Hoy")', editBtn:'Edit ("Xoloni")',
    helperText:"Koi record korok", listeningText:"Xuni asu…",
    todayVisits:"Ajir Visits", noVisits:"Etiao kunu visit record hua nai",
    typePrompt:"Type korok…", saveBtn:"Save Korok",
    summaryTitle:"Ajir Summary", smsOpenBtn:"SMS App-ot Kholok",
    smsCopyBtn:'Copy & Mark Sent'
  },
  nepali: {
    gestUnit:"mahina", confirmQ:"Thik chha?", nextVisit:"arko visit",
    riskSuffix:"karan high-risk alert rakhiyeko chha.",
    saveConfirm:"Record save bhayo. PHC doctor lai SMS pathaun?",
    smsConfirm:n=>`PHC doctor lai ${n} ko high-risk SMS pathaiyo.`,
    smsDecline:"Thik chha, record high-risk suchi ma save chha.",
    bpUpdate:(s,d)=>`BP ${s} by ${d} update gariyo.`,
    alertRemoved:"Alert hataiyeko chha.", saveQ:"Save garun?",
    noiseWarn:"Aaspaas halla badhi chha. Phone najik lyayera naam ra BP feri bhannuhos.",
    offlineSave:"Network chhaina, record phone ma surakshit chha.",
    summary:(t,h)=>`Aaja ${t} visits darta bhaye, ${h} high-risk alert chhan.`,
    confirmBtn:'Confirm ("Ho")', editBtn:'Edit ("Badalnu")',
    helperText:"Bolera darta garnuhos", listeningText:"Sundainchhu…",
    todayVisits:"Aaja Ko Visits", noVisits:"Ahile samma kunai visit darta bhayeko chhaina",
    typePrompt:"Type garnuhos…", saveBtn:"Save Garnuhos",
    summaryTitle:"Aaja Ko Summary", smsOpenBtn:"SMS App Ma Kholnuhos",
    smsCopyBtn:'Copy & Mark Sent'
  },
  english: {
    gestUnit:"months", confirmQ:"Is this correct?", nextVisit:"next visit",
    riskSuffix:"high-risk alert has been flagged.",
    saveConfirm:"Record saved. Send SMS to PHC doctor?",
    smsConfirm:n=>`High-risk SMS for ${n} sent to PHC doctor.`,
    smsDecline:"OK, record saved in high-risk list.",
    bpUpdate:(s,d)=>`BP updated to ${s} by ${d}.`,
    alertRemoved:"Alert removed.", saveQ:"Save it?",
    noiseWarn:"Too much noise. Bring phone closer and repeat name and BP.",
    offlineSave:"No network, record safely saved on phone.",
    summary:(t,h)=>`Today ${t} visits recorded, ${h} high-risk alerts.`,
    confirmBtn:'Confirm ("Yes")', editBtn:'Edit ("Change")',
    helperText:"Speak to record", listeningText:"Listening…",
    todayVisits:"Today's Visits", noVisits:"No visits recorded yet",
    typePrompt:"Type here…", saveBtn:"Save",
    summaryTitle:"Today's Summary", smsOpenBtn:"Open in SMS App",
    smsCopyBtn:'Copy & Mark Sent'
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

/* ── Number parsing ─────────────────────────────────────────── */

function parseSpokenNumber(text, language) {
  if (!text) return null;
  var lower = text.toLowerCase().trim();
  var direct = parseInt(lower, 10);
  if (!isNaN(direct)) return direct;

  /* search the active-language dict first, then the rest */
  var langKeyMap = {
    hinglish:"hindi", tenglish:"telugu", tanglish:"tamil",
    kanglish:"kannada", manglish:"malayalam", banglish:"bengali",
    minglish:"marathi", ginglish:"gujarati", punglish:"punjabi",
    odinglish:"odia", urdish:"urdu", axomish:"assamese",
    nepali:"nepali"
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
  "mahina","mahine","maah","month","months","bp","blood","pressure",
  "ward","vard","varad","sujan","iron","calcium","folic","ifa",
  "deworming","tt","ors","next","visit","agla","tarvata",
  "pair","paer","khoon","bleeding","fits","bukhar","fever",
  "saat","aath","nau","das","teen","char","paanch",
  "saatwan","aathwan","nauwan","pehla","doosra"
];

function extractName(text) {
  /* try known seed names first */
  var lower = text.toLowerCase();
  for (var i = 0; i < SEED_PATIENTS.length; i++) {
    if (lower.includes(SEED_PATIENTS[i].name.toLowerCase())) {
      return SEED_PATIENTS[i].name;
    }
  }

  /* well-known Indian female names */
  var knownFirst = "Sunita|Kavita|Lakshmi|Radha|Sita|Geeta|Savitri|Parvati|Meena|Rani|Kamla|Pushpa|Anita|Rekha|Shanti|Mala|Nirmala|Saroj|Usha|Sudha|Padma|Vimala|Sarita|Rita|Neelam|Kusum|Kiran|Bimla|Asha|Durga|Renu|Priya|Deepa|Suman";
  var surnames = "Devi|Bai|Yadav|Kumari|Singh|Sharma|Gupta|Verma|Patel|Reddy|Rao|Naidu|Begum|Khatun|Bibi";
  var re = new RegExp("(?:^|\\s)((?:" + knownFirst + ")\\s*(?:" + surnames + ")?)", "i");
  var m = text.match(re);
  if (m) {
    var raw = (m[1] || m[0]).trim();
    return titleCase(raw);
  }

  /* Fallback: first two Title-Case words that aren't stop-words */
  var words = text.split(/[,.\s]+/).filter(Boolean);
  if (words.length >= 2 && /^[A-Z]/.test(words[0]) && /^[A-Z]/.test(words[1])) {
    if (!NAME_STOP_WORDS.includes(words[1].toLowerCase())) {
      return words[0] + " " + words[1];
    }
  }
  return null;
}

function titleCase(s) {
  return s.split(/\s+/).map(function(w){ return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase(); }).join(" ");
}

/* ── Ward extraction ────────────────────────────────────────── */

function extractWard(text) {
  var m = text.match(/(?:ward|varad|vard)\s*(?:number|no\.?)?\s*(\d+)/i);
  return m ? parseInt(m[1],10) : null;
}

/* ── Gestation extraction ───────────────────────────────────── */

function extractGestation(text, language) {
  var ga = DICT.gestation_aliases.join("|");
  var r1 = new RegExp("(\\d+)\\s*(?:"+ga+")", "i");
  var r2 = new RegExp("(?:"+ga+")\\s*(\\d+)", "i");
  var m;
  if ((m = text.match(r1))) return parseInt(m[1],10);
  if ((m = text.match(r2))) return parseInt(m[1],10);

  /* spoken number before gestation word — try two-word then one-word,
     skipping bare digits (those are caught by r1 above) */
  var r3a = new RegExp("([a-z]+\\s+[a-z]+)\\s+(?:"+ga+")", "i");
  var r3b = new RegExp("([a-z]+)\\s+(?:"+ga+")", "i");
  for (var ri = 0; ri < 2; ri++) {
    m = text.match(ri === 0 ? r3a : r3b);
    if (m) {
      var n = parseSpokenNumber(m[1], language);
      if (n && n >= 1 && n <= 10) return n;
    }
  }
  /* e.g. "saatwan mahina" — ordinal suffix */
  var r4 = /([a-z]+(?:wan|wa|waan))\s*(?:mahina|mahine|month)/i;
  m = text.match(r4);
  if (m) {
    var n2 = parseSpokenNumber(m[1], language);
    if (n2 && n2 >= 1 && n2 <= 10) return n2;
  }
  return null;
}

/* ── BP extraction ──────────────────────────────────────────── */

function extractBP(text, language) {
  var normalized = text.toLowerCase();
  DICT.bp_aliases.forEach(function(a){
    normalized = normalized.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"), "bp");
  });

  var pats = [
    /bp\s*(?:hai|is|reading|ahe|chhe|ache|undi|irukku|ide|undu)?\s*(\d{2,3})\s*(?:by|\/|over|upon|aur|or|te|ani|ane|ar|matrum|mattu|mariyu)\s*(\d{2,3})/i,
    /(\d{2,3})\s*(?:by|\/|over|upon)\s*(\d{2,3})\s*(?:bp|pressure)?/i,
    /blood\s*pressure\s*(\d{2,3})\s*(?:by|\/|over|upon|aur)\s*(\d{2,3})/i,
    /bp\s*(\d{2,3})\s+(\d{2,3})/i
  ];
  for (var i = 0; i < pats.length; i++) {
    var m = normalized.match(pats[i]);
    if (m) {
      var s = parseInt(m[1],10), d = parseInt(m[2],10);
      if (s >= 60 && s <= 250 && d >= 30 && d <= 150) return {systolic:s, diastolic:d};
    }
  }

  /* spoken numbers for BP */
  var spk = /bp\s*(?:hai|is|ahe|chhe|ache|undi|irukku|ide|undu)?\s*([\w\s]+?)(?:\s*\/\s*|\s+(?:by|over|upon|aur|te|ani|ane|ar|matrum|mattu|mariyu)\s+)([\w\s]+?)(?:\s*[,.]|\s+(?:aur|and|or|symptoms|pair|sujan|iron|next|bleeding|headache|veekam|vaapu|phula|ooppu)|$)/i;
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
  var found = [], lower = text.toLowerCase();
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
  var found = [], lower = text.toLowerCase();
  var gaveWords = [
    "de di","di di","diya","diye","given","gave","ichanu","ichindi",
    "administered","kuduthen","kotte","koduthu","diyechi","dilam",
    "aapi","ditti","deli","de diya"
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
  var lower = text.toLowerCase();
  /* all weekday dictionaries */
  for (var lang in DICT.weekdays) {
    for (var spoken in DICT.weekdays[lang]) {
      if (lower.includes(spoken.toLowerCase())) return getNextDateForWeekday(DICT.weekdays[lang][spoken]);
    }
  }
  /* "X din baad" */
  var dm = lower.match(/(\d+)\s*(?:din|days?)\s*(?:baad|later|mein|after)/i) ||
           lower.match(/(?:next|agla|agle|tarvata)\s*(\d+)\s*(?:din|days?)/i);
  if (dm) {
    var days = parseInt(dm[1],10);
    if (days > 0 && days < 365) {
      var d2 = new Date(); d2.setDate(d2.getDate()+days); return d2.toISOString().slice(0,10);
    }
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
  var lower = text.toLowerCase().trim();

  /* Confirm */
  if (/^(haan|haa|ha|yes|theek|correct|sahi|confirm|save|sarigga|avunu|ok|aama|howdu|athe|hoy|ji|achha|hau|ho|han|shari)(\s|$|,|\.)/i.test(lower) ||
      ["haan","yes","confirm","sahi hai","sarigga undi","sari","aama","howdu","athe","hoy","ji haan","ha ji","thik ache","barabar","hau","ji","thik chha"].indexOf(lower) >= 0) {
    return { type:"CONFIRM" };
  }

  /* Reject / correction */
  if (/^(nahi|nhi|no|galat|wrong|reject|illa|illaai|beda|alla|na|naa|nei|nako|nahin|nai|kharab|nohoi)[\s,]/i.test(lower) ||
      ["nahi","no","illa","beda","alla","nako","nei","nohoi"].indexOf(lower) >= 0) {
    var bp = extractBP(text);
    if (bp) return { type:"EDIT_FIELD", field:"bp", value:bp };
    return { type:"REJECT" };
  }

  /* Edit field */
  if (/(?:badlo|change|update|correct|edit|modify|maarthu|maarpu|maatru|badla|badlao|badalantu|badalisu|badalnu|xoloni|maattuka|tabdeel|sudhaaro|theek karo)/i.test(lower)) {
    var bp2 = extractBP(text);
    if (bp2) return { type:"EDIT_FIELD", field:"bp", value:bp2 };
    return { type:"EDIT_VOICE" };
  }

  /* PHC SMS */
  if (/(?:sms|bhej|send|phc|doctor.*sms|message|pampu|anuppu|kalisu|patha|pothia)/i.test(lower)) {
    if (/(?:haan|yes|bhejo|send|ok|pampu|anuppu|kalisu|hau|howdu|aama|hoy)/i.test(lower)) return { type:"PHC_SMS_CONFIRM" };
    return { type:"PHC_SMS" };
  }

  /* Daily summary */
  if (/(?:summary|sammari|aaj\s*ka|today|kitne|count|batao|report|innaiku|ee\s*roju|ivattu|innu|aajker|aajche|ajir|aajira|aaja)/i.test(lower)) {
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
  var cleaned = transcript.trim();
  DICT.filler_words.forEach(function(fw){
    cleaned = cleaned.replace(new RegExp("\\b" + fw + "\\b","gi"), " ");
  });
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
  var text = cleaned || transcript.trim();

  var name = extractName(text);
  var ward = extractWard(text);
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

/* ── Readback / confirmation generators ─────────────────────── */

function generateReadback(fields, language) {
  var t = getLangTexts(language), parts = [];
  if (fields.name) parts.push(fields.name);
  if (fields.ward) parts.push("Ward " + fields.ward);
  if (fields.gestation_months) parts.push(fields.gestation_months + " " + t.gestUnit);
  if (fields.bp_systolic && fields.bp_diastolic) parts.push("BP " + fields.bp_systolic + " by " + fields.bp_diastolic);
  if (fields.symptoms && fields.symptoms.length) parts.push(fields.symptoms.join(", "));
  if (fields.actions && fields.actions.length) parts.push(fields.actions.join(", "));
  if (fields.next_visit) parts.push(t.nextVisit + " " + fields.next_visit);
  var rb = parts.join(", ") + ".";
  if (fields.high_risk_flag) rb += " " + (fields.alert_reason || "") + ". ";
  rb += " " + t.confirmQ;
  return rb;
}

function generatePHCSMS(fields) {
  return "[AshaVani Alert] HIGH-RISK ANC Visit\n" +
    "Name: " + (fields.name || "N/A") + "\n" +
    "Ward: " + (fields.ward || "N/A") + "\n" +
    "Gestation: " + (fields.gestation_months || "N/A") + " months\n" +
    "BP: " + (fields.bp_systolic||"?") + "/" + (fields.bp_diastolic||"?") + " mmHg\n" +
    "Symptoms: " + ((fields.symptoms||[]).join(", ") || "None") + "\n" +
    "Alert: " + (fields.alert_reason || "N/A") + "\n" +
    "Actions: " + ((fields.actions||[]).join(", ") || "None") + "\n" +
    "Next Visit: " + (fields.next_visit || "TBD") + "\n" +
    "Time: " + new Date().toLocaleString("en-IN") + "\n" +
    "— Sent via AshaVani (PHC Review Only)";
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
