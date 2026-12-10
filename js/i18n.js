/* i18n.js — every word on screen in English, Hindi and Telugu.
   t("key", {name: value}) picks the current language and fills in {name}.
   A missing Hindi/Telugu line falls back to English, so the app never shows a blank. */

(function (root) {
  "use strict";

  var packs = {
    en: {
      skip: "Skip to content", language: "Language",
      navHome: "Today", navLog: "Log", navHistory: "History", navCoach: "Coach", navMe: "Me",
      gMorning: "Good morning", gAfternoon: "Good afternoon", gEvening: "Good evening", gNight: "Late-night grind",
      lvl: "Lv", xp: "XP", todayTarget: "/ {n} min today", todayNoGoal: "min today",
      nextTitle: "Smart plan · next best session", logInstead: "Log it instead",
      nextEmpty: "Log your first session", nextEmptyWhy: "Add one session and Tenketsu plans your next one from your own data.",
      whyNeglect: "You haven't touched {s} for {d} days. Revising now stops it slipping away.",
      whyWeak: "{s} is your lowest-confidence subject ({a}/5). Short, focused sessions fix that fastest.",
      whyBalance: "{s} has had the least time this week. This keeps your week balanced.",
      topicTry: "Start with: {t}", startFocus: "Start {n} min focus",
      alertNeglect: "No <b>{s}</b> for {d} days — time to revise!",
      alertGoal: "You're <b>{h} hours</b> short of this week's target.",
      alertDone: "Weekly goal smashed — <b>{h} h</b> this week. Legend.",
      weekTitle: "This week", weekOf: "/ {g} h goal", weekNoGoal: "h · no goal yet",
      goalLine: "{p}% of your weekly goal", goalSet: "Set a weekly goal to track progress and get goal alerts.",
      goalLabel: "Weekly goal (hours)", save: "Save", goalSaved: "Goal saved.",
      "goal-blank": "Enter a number of hours.", "goal-invalid": "Use a number above 0, like 8 or 7.5.", "goal-big": "That's more than a week has. Try 80 or less.",
      bySubject: "Hours by subject", chartEmpty: "Your subjects show up here after you log.",
      weakTitle: "Weakest subject", weakLine: "Average confidence {a}/5 · {m} studied",
      weakOnly: "Only one subject so far — log another to compare.", weakNone: "No sessions yet.",
      questsTitle: "Daily quests", questsReset: "reset at midnight",
      q_study30: "Study 30 minutes", q_twoSubjects: "Study 2 different subjects", q_reviseWeak: "Revise {s}", q_reviseWeakNone: "Revise your weakest subject",
      questDone: "Quest done! +{xp} XP",
      subjectsTitle: "Subject health", subjectsHint: "confidence trend · last studied",
      tUp: "↑ rising", tDown: "↓ falling", tFlat: "→ steady", lastToday: "studied today", lastOne: "1 day ago", lastDays: "{d} days ago",
      subjEmpty: "Each subject gets a confidence graph once you log it.",
      logEyebrow: "Add a session", logTitle: "What did you study?",
      quickTitle: "Type it like a message", fill: "Fill",
      quickHint: "Tenketsu reads it and fills the form for you. Check, then save.",
      quickFilled: "Filled {f}. Check it and tap Save.", quickNone: "Couldn't read that. Try: 30 min physics optics 3/5",
      fDate: "Date", fSubject: "Subject", fTopic: "Topic", fMinutes: "Minutes", fConfidence: "How confident do you feel?",
      c1: "lost", c2: "shaky", c3: "okay", c4: "good", c5: "nailed it",
      saveSession: "Save session", saveChanges: "Save changes", cancelEdit: "Cancel edit",
      "date-blank": "Pick a date.", "date-real": "That date doesn't exist.", "date-future": "You can't log a future day.",
      "subject-blank": "Add a subject.", "subject-long": "Keep the subject under 40 letters.",
      "topic-blank": "Add a topic, e.g. \"Fractions\".", "topic-long": "Keep the topic under 80 letters.",
      "minutes-blank": "How many minutes?", "minutes-invalid": "Minutes must be a whole number from 1 to 1440.",
      "confidence-invalid": "Pick how confident you feel (1–5).",
      quizJunk: "That doesn't look like a real question or answer.",
      saved: "Saved! +{xp} XP", updated: "Changes saved.", storageFull: "Couldn't save — this browser's storage is full.",
      editing: "Editing a session — change it and tap Save changes.",
      focusTitle: "Focus timer", focusHint: "Pick a length, no distractions. It logs itself when it ends.", focusOpen: "Open focus mode",
      start: "Start", pause: "Pause", resume: "Resume", finishEarly: "Finish & log", howWasIt: "Nice work. How confident do you feel now?",
      focusNeedSubject: "Add a subject and topic first.", focusLogged: "Logged {n} min of {s}!", focusTooShort: "Under a minute — nothing logged.",
      historyTitle: "History", countN: "{n} sessions saved", searchPh: "Search subject or topic", from: "From", to: "To", clear: "Clear",
      allSubjects: "All subjects", filterSummary: "Showing {n} of {t} · {h} total",
      emptyHistory: "No sessions yet. Log your first one and it shows up here.", emptyFilter: "Nothing matches these filters.",
      edit: "Edit", del: "Delete", deleted: "Session deleted.", undo: "Undo",
      coachEyebrow: "On-device AI · nothing leaves your phone", coachTitle: "Your study coach",
      insightsTitle: "Insights from your data", instant: "instant",
      inLong: "Your 40+ min sessions end at <b>{a}/5</b> confidence vs {b}/5 for short ones. Go longer.",
      inShort: "Your short sessions end at <b>{a}/5</b> vs {b}/5 for long ones. Short bursts work for you.",
      inShare: "<b>{s}</b> takes {p}% of all your time. Spread it out a little.",
      inUp: "<b>{s}</b> confidence is rising — what you're doing works.",
      inDown: "<b>{s}</b> confidence is falling. Go back to the basics this week.",
      inDays: "You studied on <b>{n} of the last 7</b> days.",
      inPace: "You average <b>{have} min/day</b>; your goal needs {need}.",
      inPaceOk: "You average <b>{have} min/day</b> — ahead of the {need} you need.",
      inEmpty: "Log a couple of sessions and insights appear here.",
      reviewTitle: "Review cards", dueN: "{n} due",
      reviewEmpty: "No cards due. Add one below, or get some from Quiz me.",
      flipHint: "tap to flip", gotIt: "Got it", missed: "Missed it", nextReview: "Next time: in {d} days", nextReview1: "Next time: tomorrow",
      addCard: "+ Add your own card", cardQ: "Question", cardA: "Answer", addCardBtn: "Add card",
      cardNeed: "Write both a question and an answer.", cardAdded: "Card added.",
      chatTitle: "Ask the coach",
      wakeHint: "Runs Tenketsu-Learn-125M — our own study-coach model, trained from scratch and fine-tuned on 5,000 study tips. About 145 MB, downloaded once, then it works offline on any phone or laptop. Optional — everything else works without it.",
      aiTip: "Tip for my weakest", levelLabel: "Your level", examLabel: "Exam date (optional)", tkModel: "Tenketsu-Learn-125M · our own model",
      bigWake: "Add the big brain", bigHint: "Quizzes and explanations need a bigger general model (Qwen2.5 0.5B, about 400 MB, needs WebGPU — Chrome on a laptop).", needBig: "That needs the big brain — tap \"Add the big brain\" below. Our own model is built for study tips: type a subject or chapter.",
      wake: "Wake up the coach", aiPlan: "Plan my week", aiQuiz: "Quiz me", aiExplain: "Explain simply",
      aiPh: "Type a subject or chapter — e.g. Physics optics", send: "Send", aiNote: "Small AI — it can make mistakes. Check facts with your textbook.",
      aiOff: "asleep", aiOn: "on device", aiLite: "lite mode",
      meEyebrow: "Progress", meTitle: "You", sTotal: "hours total", sSessions: "sessions", sFreeze: "streak freezes",
      badgesTitle: "Badges", dataTitle: "Your data", dataHint: "Saved only in this browser. No account, no server.",
      loadSample: "Load sample week", export: "Download backup", reset: "Delete everything",
      muteOn: "Sounds: on", muteOff: "Sounds: off",
      sampleConfirm: "Replace your sessions with a sample week?", sampleLoaded: "Sample week loaded.",
      resetConfirm: "Delete all sessions, your goal and cards? This can't be undone.", resetDone: "Everything deleted.",
      levelUp: "Level up!", nice: "Let's go", badgeNew: "Badge unlocked: {b}",
      b_first: "First step", b_first_d: "Log 1 session", b_streak3: "On fire", b_streak3_d: "3-day streak",
      b_streak7: "Unstoppable", b_streak7_d: "7-day streak", b_fivehours: "Five alive", b_fivehours_d: "5 h in a week",
      b_confident: "Nailed it", b_confident_d: "Confidence 5/5", b_goal: "Goal getter", b_goal_d: "Hit the weekly goal",
      b_ten: "Ten strong", b_ten_d: "10 sessions", b_deep: "Deep work", b_deep_d: "25+ min session"
    },

    hi: {
      skip: "सामग्री पर जाएँ", language: "भाषा",
      navHome: "आज", navLog: "जोड़ें", navHistory: "इतिहास", navCoach: "कोच", navMe: "मैं",
      gMorning: "सुप्रभात", gAfternoon: "नमस्ते", gEvening: "शुभ संध्या", gNight: "रात की पढ़ाई",
      lvl: "स्तर", xp: "XP", todayTarget: "/ {n} मिनट आज", todayNoGoal: "मिनट आज",
      nextTitle: "स्मार्ट प्लान · अगला सबसे अच्छा सत्र", logInstead: "सीधे जोड़ें",
      nextEmpty: "अपना पहला सत्र जोड़ें", nextEmptyWhy: "एक सत्र जोड़ें, फिर Tenketsu आपके डेटा से अगला प्लान बनाएगा।",
      whyNeglect: "{s} को {d} दिन से नहीं पढ़ा। अभी दोहराएँ ताकि भूलें नहीं।",
      whyWeak: "{s} में आपका भरोसा सबसे कम है ({a}/5)। छोटे, ध्यान वाले सत्र सबसे जल्दी मदद करते हैं।",
      whyBalance: "इस हफ्ते {s} को सबसे कम समय मिला। इससे हफ्ता संतुलित रहेगा।",
      topicTry: "शुरू करें: {t}", startFocus: "{n} मिनट फोकस शुरू करें",
      alertNeglect: "<b>{s}</b> {d} दिन से नहीं पढ़ा — दोहराने का समय!",
      alertGoal: "इस हफ्ते के लक्ष्य से आप <b>{h} घंटे</b> पीछे हैं।",
      alertDone: "हफ्ते का लक्ष्य पूरा — इस हफ्ते <b>{h} घंटे</b>। शानदार!",
      weekTitle: "यह हफ्ता", weekOf: "/ {g} घंटे लक्ष्य", weekNoGoal: "घंटे · अभी लक्ष्य नहीं",
      goalLine: "हफ्ते के लक्ष्य का {p}%", goalSet: "प्रगति और अलर्ट के लिए हफ्ते का लक्ष्य रखें।",
      goalLabel: "हफ्ते का लक्ष्य (घंटे)", save: "सहेजें", goalSaved: "लक्ष्य सहेजा गया।",
      "goal-blank": "घंटों की संख्या लिखें।", "goal-invalid": "0 से बड़ी संख्या लिखें, जैसे 8 या 7.5।", "goal-big": "यह एक हफ्ते से ज़्यादा है। 80 या कम रखें।",
      bySubject: "विषय के हिसाब से घंटे", chartEmpty: "सत्र जोड़ने के बाद विषय यहाँ दिखेंगे।",
      weakTitle: "सबसे कमज़ोर विषय", weakLine: "औसत भरोसा {a}/5 · {m} पढ़ा",
      weakOnly: "अभी एक ही विषय है — तुलना के लिए दूसरा जोड़ें।", weakNone: "अभी कोई सत्र नहीं।",
      questsTitle: "आज के क्वेस्ट", questsReset: "आधी रात को नए",
      q_study30: "30 मिनट पढ़ें", q_twoSubjects: "2 अलग विषय पढ़ें", q_reviseWeak: "{s} दोहराएँ", q_reviseWeakNone: "सबसे कमज़ोर विषय दोहराएँ",
      questDone: "क्वेस्ट पूरा! +{xp} XP",
      subjectsTitle: "विषयों की सेहत", subjectsHint: "भरोसे का रुझान · आखिरी बार",
      tUp: "↑ बढ़ रहा", tDown: "↓ घट रहा", tFlat: "→ स्थिर", lastToday: "आज पढ़ा", lastOne: "1 दिन पहले", lastDays: "{d} दिन पहले",
      subjEmpty: "सत्र जोड़ने पर हर विषय का भरोसा-ग्राफ बनेगा।",
      logEyebrow: "सत्र जोड़ें", logTitle: "आपने क्या पढ़ा?",
      quickTitle: "मैसेज की तरह लिखें", fill: "भरें",
      quickHint: "Tenketsu इसे पढ़कर फॉर्म भर देगा। जाँचें, फिर सहेजें।",
      quickFilled: "{f} भरा गया। जाँचकर सहेजें।", quickNone: "समझ नहीं आया। ऐसे लिखें: 30 min physics optics 3/5",
      fDate: "तारीख", fSubject: "विषय", fTopic: "टॉपिक", fMinutes: "मिनट", fConfidence: "आपको कितना भरोसा है?",
      c1: "खोया", c2: "डगमग", c3: "ठीक", c4: "अच्छा", c5: "पक्का",
      saveSession: "सत्र सहेजें", saveChanges: "बदलाव सहेजें", cancelEdit: "रद्द करें",
      "date-blank": "तारीख चुनें।", "date-real": "यह तारीख मौजूद नहीं है।", "date-future": "आगे की तारीख नहीं जोड़ सकते।",
      "subject-blank": "विषय लिखें।", "subject-long": "विषय 40 अक्षरों से कम रखें।",
      "topic-blank": "टॉपिक लिखें, जैसे \"भिन्न\"।", "topic-long": "टॉपिक 80 अक्षरों से कम रखें।",
      "minutes-blank": "कितने मिनट?", "minutes-invalid": "मिनट 1 से 1440 तक की पूरी संख्या हों।",
      "confidence-invalid": "भरोसा चुनें (1–5)।",
      quizJunk: "यह असली सवाल या जवाब नहीं लगता।",
      saved: "सहेजा गया! +{xp} XP", updated: "बदलाव सहेजे गए।", storageFull: "सहेज नहीं सका — ब्राउज़र की जगह भर गई है।",
      editing: "सत्र बदल रहे हैं — बदलें और सहेजें।",
      focusTitle: "फोकस टाइमर", focusHint: "समय चुनें, ध्यान भटकाए बिना। खत्म होने पर अपने-आप जुड़ जाएगा।", focusOpen: "फोकस मोड खोलें",
      start: "शुरू", pause: "रोकें", resume: "जारी रखें", finishEarly: "खत्म करें और जोड़ें", howWasIt: "बढ़िया! अब कितना भरोसा है?",
      focusNeedSubject: "पहले विषय और टॉपिक लिखें।", focusLogged: "{s} के {n} मिनट जुड़ गए!", focusTooShort: "एक मिनट से कम — कुछ नहीं जुड़ा।",
      historyTitle: "इतिहास", countN: "{n} सत्र सहेजे गए", searchPh: "विषय या टॉपिक खोजें", from: "से", to: "तक", clear: "साफ़ करें",
      allSubjects: "सभी विषय", filterSummary: "{t} में से {n} · कुल {h}",
      emptyHistory: "अभी कोई सत्र नहीं। पहला जोड़ें, यहाँ दिखेगा।", emptyFilter: "इन फ़िल्टर से कुछ नहीं मिला।",
      edit: "बदलें", del: "हटाएँ", deleted: "सत्र हटाया गया।", undo: "वापस लाएँ",
      coachEyebrow: "डिवाइस पर AI · कुछ भी फ़ोन से बाहर नहीं जाता", coachTitle: "आपका स्टडी कोच",
      insightsTitle: "आपके डेटा से बातें", instant: "तुरंत",
      inLong: "40+ मिनट के सत्रों में भरोसा <b>{a}/5</b>, छोटे में {b}/5। लंबा पढ़ें।",
      inShort: "छोटे सत्रों में भरोसा <b>{a}/5</b>, लंबे में {b}/5। छोटे सत्र आपके लिए अच्छे हैं।",
      inShare: "<b>{s}</b> को आपका {p}% समय मिलता है। थोड़ा बाँटें।",
      inUp: "<b>{s}</b> में भरोसा बढ़ रहा है — तरीका काम कर रहा है।",
      inDown: "<b>{s}</b> में भरोसा घट रहा है। इस हफ्ते बेसिक्स दोहराएँ।",
      inDays: "पिछले 7 में से <b>{n} दिन</b> पढ़ाई की।",
      inPace: "आप औसतन <b>{have} मिनट/दिन</b> पढ़ते हैं; लक्ष्य के लिए {need} चाहिए।",
      inPaceOk: "आप औसतन <b>{have} मिनट/दिन</b> पढ़ते हैं — ज़रूरी {need} से आगे।",
      inEmpty: "दो-तीन सत्र जोड़ें, बातें यहाँ दिखेंगी।",
      reviewTitle: "दोहराने वाले कार्ड", dueN: "{n} बाकी",
      reviewEmpty: "कोई कार्ड बाकी नहीं। नीचे जोड़ें या क्विज़ से पाएँ।",
      flipHint: "पलटने के लिए छुएँ", gotIt: "आ गया", missed: "नहीं आया", nextReview: "अगली बार: {d} दिन में", nextReview1: "अगली बार: कल",
      addCard: "+ अपना कार्ड जोड़ें", cardQ: "सवाल", cardA: "जवाब", addCardBtn: "कार्ड जोड़ें",
      cardNeed: "सवाल और जवाब दोनों लिखें।", cardAdded: "कार्ड जुड़ गया।",
      chatTitle: "कोच से पूछें",
      wakeHint: "Tenketsu-Learn-125M चलाता है — हमारा अपना स्टडी-कोच मॉडल, शुरू से ट्रेन किया और 5,000 स्टडी टिप्स पर फ़ाइन-ट्यून किया। लगभग 145 MB, एक बार आता है, फिर किसी भी फ़ोन या लैपटॉप पर बिना इंटरनेट चलता है। ज़रूरी नहीं।",
      aiTip: "कमज़ोर विषय के लिए टिप", levelLabel: "आपकी कक्षा", examLabel: "परीक्षा की तारीख (वैकल्पिक)", tkModel: "Tenketsu-Learn-125M · हमारा अपना मॉडल",
      bigWake: "बड़ा दिमाग़ जोड़ें", bigHint: "क्विज़ और समझाने के लिए बड़ा मॉडल चाहिए (Qwen2.5 0.5B, लगभग 400 MB, WebGPU ज़रूरी — लैपटॉप पर Chrome)।", needBig: "इसके लिए बड़ा दिमाग़ चाहिए — नीचे \"बड़ा दिमाग़ जोड़ें\" दबाएँ। हमारा मॉडल स्टडी टिप्स के लिए है: कोई विषय या अध्याय लिखें।",
      wake: "कोच को जगाएँ", aiPlan: "हफ्ते का प्लान", aiQuiz: "क्विज़ लो", aiExplain: "आसान भाषा में समझाओ",
      aiPh: "कोई विषय या अध्याय लिखें — जैसे Physics optics", send: "भेजें", aiNote: "छोटा AI — गलती कर सकता है। किताब से जाँचें।",
      aiOff: "सो रहा", aiOn: "डिवाइस पर", aiLite: "हल्का मोड",
      meEyebrow: "प्रगति", meTitle: "आप", sTotal: "कुल घंटे", sSessions: "सत्र", sFreeze: "स्ट्रीक फ्रीज़",
      badgesTitle: "बैज", dataTitle: "आपका डेटा", dataHint: "सिर्फ़ इसी ब्राउज़र में। कोई अकाउंट, कोई सर्वर नहीं।",
      loadSample: "नमूना हफ्ता लोड करें", export: "बैकअप डाउनलोड करें", reset: "सब हटाएँ",
      muteOn: "आवाज़: चालू", muteOff: "आवाज़: बंद",
      sampleConfirm: "अपने सत्र नमूना हफ्ते से बदलें?", sampleLoaded: "नमूना हफ्ता लोड हुआ।",
      resetConfirm: "सारे सत्र, लक्ष्य और कार्ड हटाएँ? यह वापस नहीं होगा।", resetDone: "सब हटा दिया गया।",
      levelUp: "लेवल अप!", nice: "चलो", badgeNew: "नया बैज: {b}",
      b_first: "पहला कदम", b_first_d: "1 सत्र जोड़ें", b_streak3: "जोश में", b_streak3_d: "3 दिन की स्ट्रीक",
      b_streak7: "रुकना नहीं", b_streak7_d: "7 दिन की स्ट्रीक", b_fivehours: "पाँच घंटे", b_fivehours_d: "हफ्ते में 5 घंटे",
      b_confident: "पक्का", b_confident_d: "भरोसा 5/5", b_goal: "लक्ष्य पूरा", b_goal_d: "हफ्ते का लक्ष्य पूरा",
      b_ten: "दस का दम", b_ten_d: "10 सत्र", b_deep: "गहरी पढ़ाई", b_deep_d: "25+ मिनट का सत्र"
    },

    te: {
      skip: "విషయానికి వెళ్ళండి", language: "భాష",
      navHome: "ఈరోజు", navLog: "జోడించు", navHistory: "చరిత్ర", navCoach: "కోచ్", navMe: "నేను",
      gMorning: "శుభోదయం", gAfternoon: "నమస్కారం", gEvening: "శుభ సాయంత్రం", gNight: "రాత్రి చదువు",
      lvl: "స్థాయి", xp: "XP", todayTarget: "/ {n} నిమి ఈరోజు", todayNoGoal: "నిమి ఈరోజు",
      nextTitle: "స్మార్ట్ ప్లాన్ · తర్వాతి మంచి సెషన్", logInstead: "నేరుగా జోడించు",
      nextEmpty: "మీ మొదటి సెషన్ జోడించండి", nextEmptyWhy: "ఒక సెషన్ జోడిస్తే, Tenketsu మీ డేటాతో తర్వాతి ప్లాన్ చేస్తుంది.",
      whyNeglect: "{s} ని {d} రోజులుగా చదవలేదు. ఇప్పుడే రివైజ్ చేస్తే మర్చిపోరు.",
      whyWeak: "{s} లో మీ నమ్మకం అతి తక్కువ ({a}/5). చిన్న, ఫోకస్ సెషన్లు త్వరగా సహాయపడతాయి.",
      whyBalance: "ఈ వారం {s} కి అతి తక్కువ సమయం ఇచ్చారు. దీంతో వారం బ్యాలెన్స్ అవుతుంది.",
      topicTry: "మొదలుపెట్టండి: {t}", startFocus: "{n} నిమి ఫోకస్ మొదలుపెట్టు",
      alertNeglect: "<b>{s}</b> {d} రోజులుగా లేదు — రివైజ్ చేసే సమయం!",
      alertGoal: "ఈ వారం లక్ష్యానికి <b>{h} గంటలు</b> తక్కువ ఉన్నారు.",
      alertDone: "వారపు లక్ష్యం పూర్తి — ఈ వారం <b>{h} గం</b>. అదుర్స్!",
      weekTitle: "ఈ వారం", weekOf: "/ {g} గం లక్ష్యం", weekNoGoal: "గం · ఇంకా లక్ష్యం లేదు",
      goalLine: "వారపు లక్ష్యంలో {p}%", goalSet: "ప్రోగ్రెస్ మరియు అలర్ట్స్ కోసం వారపు లక్ష్యం పెట్టండి.",
      goalLabel: "వారపు లక్ష్యం (గంటలు)", save: "సేవ్", goalSaved: "లక్ష్యం సేవ్ అయింది.",
      "goal-blank": "గంటల సంఖ్య రాయండి.", "goal-invalid": "0 కంటే ఎక్కువ సంఖ్య, ఉదా. 8 లేదా 7.5.", "goal-big": "అది ఒక వారం కంటే ఎక్కువ. 80 లేదా తక్కువ పెట్టండి.",
      bySubject: "సబ్జెక్ట్ వారీగా గంటలు", chartEmpty: "సెషన్లు జోడించాక సబ్జెక్టులు ఇక్కడ కనిపిస్తాయి.",
      weakTitle: "బలహీనమైన సబ్జెక్ట్", weakLine: "సగటు నమ్మకం {a}/5 · {m} చదివారు",
      weakOnly: "ఇంకా ఒకే సబ్జెక్ట్ — పోల్చడానికి మరొకటి జోడించండి.", weakNone: "ఇంకా సెషన్లు లేవు.",
      questsTitle: "ఈరోజు క్వెస్ట్‌లు", questsReset: "అర్ధరాత్రి కొత్తవి",
      q_study30: "30 నిమిషాలు చదవండి", q_twoSubjects: "2 వేర్వేరు సబ్జెక్టులు చదవండి", q_reviseWeak: "{s} రివైజ్ చేయండి", q_reviseWeakNone: "బలహీనమైన సబ్జెక్ట్ రివైజ్ చేయండి",
      questDone: "క్వెస్ట్ పూర్తి! +{xp} XP",
      subjectsTitle: "సబ్జెక్టుల ఆరోగ్యం", subjectsHint: "నమ్మకం ట్రెండ్ · చివరిసారి",
      tUp: "↑ పెరుగుతోంది", tDown: "↓ తగ్గుతోంది", tFlat: "→ స్థిరం", lastToday: "ఈరోజు చదివారు", lastOne: "1 రోజు క్రితం", lastDays: "{d} రోజుల క్రితం",
      subjEmpty: "సెషన్ జోడిస్తే ప్రతి సబ్జెక్టుకు నమ్మకం గ్రాఫ్ వస్తుంది.",
      logEyebrow: "సెషన్ జోడించండి", logTitle: "ఏం చదివారు?",
      quickTitle: "మెసేజ్ లాగా రాయండి", fill: "నింపు",
      quickHint: "Tenketsu చదివి ఫారం నింపుతుంది. చెక్ చేసి సేవ్ చేయండి.",
      quickFilled: "{f} నింపాం. చెక్ చేసి సేవ్ చేయండి.", quickNone: "అర్థం కాలేదు. ఇలా రాయండి: 30 min physics optics 3/5",
      fDate: "తేదీ", fSubject: "సబ్జెక్ట్", fTopic: "టాపిక్", fMinutes: "నిమిషాలు", fConfidence: "మీకు ఎంత నమ్మకం ఉంది?",
      c1: "అర్థం కాలేదు", c2: "కొంచెం", c3: "పర్లేదు", c4: "బాగుంది", c5: "పక్కా",
      saveSession: "సెషన్ సేవ్ చేయి", saveChanges: "మార్పులు సేవ్ చేయి", cancelEdit: "రద్దు",
      "date-blank": "తేదీ ఎంచుకోండి.", "date-real": "ఆ తేదీ లేదు.", "date-future": "భవిష్యత్ తేదీ జోడించలేరు.",
      "subject-blank": "సబ్జెక్ట్ రాయండి.", "subject-long": "సబ్జెక్ట్ 40 అక్షరాల లోపు ఉంచండి.",
      "topic-blank": "టాపిక్ రాయండి, ఉదా. \"భిన్నాలు\".", "topic-long": "టాపిక్ 80 అక్షరాల లోపు ఉంచండి.",
      "minutes-blank": "ఎన్ని నిమిషాలు?", "minutes-invalid": "నిమిషాలు 1 నుండి 1440 వరకు పూర్తి సంఖ్య కావాలి.",
      "confidence-invalid": "నమ్మకం ఎంచుకోండి (1–5).",
      quizJunk: "ఇది నిజమైన ప్రశ్న లేదా జవాబు లాగా లేదు.",
      saved: "సేవ్ అయింది! +{xp} XP", updated: "మార్పులు సేవ్ అయ్యాయి.", storageFull: "సేవ్ కాలేదు — బ్రౌజర్ స్టోరేజ్ నిండిపోయింది.",
      editing: "సెషన్ మారుస్తున్నారు — మార్చి సేవ్ చేయండి.",
      focusTitle: "ఫోకస్ టైమర్", focusHint: "సమయం ఎంచుకోండి, డిస్ట్రాక్షన్ లేకుండా. అయిపోయాక తానే జోడిస్తుంది.", focusOpen: "ఫోకస్ మోడ్ తెరువు",
      start: "మొదలు", pause: "ఆపు", resume: "కొనసాగించు", finishEarly: "ముగించి జోడించు", howWasIt: "బాగా చేశారు! ఇప్పుడు ఎంత నమ్మకం?",
      focusNeedSubject: "ముందు సబ్జెక్ట్, టాపిక్ రాయండి.", focusLogged: "{s} {n} నిమి జోడించాం!", focusTooShort: "ఒక నిమిషం కంటే తక్కువ — ఏమీ జోడించలేదు.",
      historyTitle: "చరిత్ర", countN: "{n} సెషన్లు సేవ్", searchPh: "సబ్జెక్ట్ లేదా టాపిక్ వెతకండి", from: "నుండి", to: "వరకు", clear: "క్లియర్",
      allSubjects: "అన్ని సబ్జెక్టులు", filterSummary: "{t} లో {n} · మొత్తం {h}",
      emptyHistory: "ఇంకా సెషన్లు లేవు. మొదటిది జోడించండి.", emptyFilter: "ఈ ఫిల్టర్లకు ఏమీ దొరకలేదు.",
      edit: "మార్చు", del: "తొలగించు", deleted: "సెషన్ తొలగించాం.", undo: "వెనక్కి",
      coachEyebrow: "డివైస్‌లోనే AI · ఏదీ ఫోన్ బయటకు వెళ్ళదు", coachTitle: "మీ స్టడీ కోచ్",
      insightsTitle: "మీ డేటా నుండి విషయాలు", instant: "వెంటనే",
      inLong: "40+ నిమి సెషన్లలో నమ్మకం <b>{a}/5</b>, చిన్న వాటిలో {b}/5. ఎక్కువసేపు చదవండి.",
      inShort: "చిన్న సెషన్లలో నమ్మకం <b>{a}/5</b>, పెద్ద వాటిలో {b}/5. చిన్న సెషన్లు మీకు బాగా పనిచేస్తాయి.",
      inShare: "<b>{s}</b> కి మీ సమయంలో {p}% వెళ్తోంది. కొంచెం పంచండి.",
      inUp: "<b>{s}</b> లో నమ్మకం పెరుగుతోంది — మీ పద్ధతి పనిచేస్తోంది.",
      inDown: "<b>{s}</b> లో నమ్మకం తగ్గుతోంది. ఈ వారం బేసిక్స్ మళ్ళీ చూడండి.",
      inDays: "గత 7 లో <b>{n} రోజులు</b> చదివారు.",
      inPace: "మీ సగటు <b>{have} నిమి/రోజు</b>; లక్ష్యానికి {need} కావాలి.",
      inPaceOk: "మీ సగటు <b>{have} నిమి/రోజు</b> — కావలసిన {need} కంటే ముందున్నారు.",
      inEmpty: "రెండు మూడు సెషన్లు జోడిస్తే విషయాలు ఇక్కడ వస్తాయి.",
      reviewTitle: "రివ్యూ కార్డులు", dueN: "{n} మిగిలాయి",
      reviewEmpty: "కార్డులు ఏవీ లేవు. కింద జోడించండి లేదా క్విజ్ నుండి పొందండి.",
      flipHint: "తిప్పడానికి తాకండి", gotIt: "వచ్చింది", missed: "రాలేదు", nextReview: "తర్వాత: {d} రోజుల్లో", nextReview1: "తర్వాత: రేపు",
      addCard: "+ మీ కార్డు జోడించండి", cardQ: "ప్రశ్న", cardA: "జవాబు", addCardBtn: "కార్డు జోడించు",
      cardNeed: "ప్రశ్న మరియు జవాబు రెండూ రాయండి.", cardAdded: "కార్డు జోడించాం.",
      chatTitle: "కోచ్‌ని అడగండి",
      wakeHint: "Tenketsu-Learn-125M నడుస్తుంది — మా సొంత స్టడీ-కోచ్ మోడల్, మొదటి నుండి ట్రైన్ చేసి 5,000 స్టడీ టిప్స్‌పై ఫైన్-ట్యూన్ చేశాం. సుమారు 145 MB, ఒక్కసారి వస్తుంది, తర్వాత ఏ ఫోన్ లేదా ల్యాప్‌టాప్‌లోనైనా ఇంటర్నెట్ లేకుండా నడుస్తుంది. తప్పనిసరి కాదు.",
      aiTip: "బలహీన సబ్జెక్ట్‌కి టిప్", levelLabel: "మీ తరగతి", examLabel: "పరీక్ష తేదీ (ఐచ్ఛికం)", tkModel: "Tenketsu-Learn-125M · మా సొంత మోడల్",
      bigWake: "పెద్ద మెదడు జోడించు", bigHint: "క్విజ్‌లు, వివరణలకు పెద్ద మోడల్ కావాలి (Qwen2.5 0.5B, సుమారు 400 MB, WebGPU అవసరం — ల్యాప్‌టాప్‌లో Chrome).", needBig: "దీనికి పెద్ద మెదడు కావాలి — కింద \"పెద్ద మెదడు జోడించు\" నొక్కండి. మా మోడల్ స్టడీ టిప్స్ కోసం: ఒక సబ్జెక్ట్ లేదా అధ్యాయం టైప్ చేయండి.",
      wake: "కోచ్‌ని లేపు", aiPlan: "వారం ప్లాన్", aiQuiz: "క్విజ్ పెట్టు", aiExplain: "సులభంగా చెప్పు",
      aiPh: "సబ్జెక్ట్ లేదా అధ్యాయం టైప్ చేయండి — ఉదా. Physics optics", send: "పంపు", aiNote: "చిన్న AI — తప్పులు చేయొచ్చు. పుస్తకంతో చెక్ చేయండి.",
      aiOff: "నిద్రలో", aiOn: "డివైస్‌లో", aiLite: "లైట్ మోడ్",
      meEyebrow: "ప్రోగ్రెస్", meTitle: "మీరు", sTotal: "మొత్తం గంటలు", sSessions: "సెషన్లు", sFreeze: "స్ట్రీక్ ఫ్రీజ్‌లు",
      badgesTitle: "బ్యాడ్జ్‌లు", dataTitle: "మీ డేటా", dataHint: "ఈ బ్రౌజర్‌లో మాత్రమే. అకౌంట్ లేదు, సర్వర్ లేదు.",
      loadSample: "నమూనా వారం లోడ్ చేయి", export: "బ్యాకప్ డౌన్‌లోడ్", reset: "అన్నీ తొలగించు",
      muteOn: "సౌండ్: ఆన్", muteOff: "సౌండ్: ఆఫ్",
      sampleConfirm: "మీ సెషన్లను నమూనా వారంతో మార్చాలా?", sampleLoaded: "నమూనా వారం లోడ్ అయింది.",
      resetConfirm: "అన్ని సెషన్లు, లక్ష్యం, కార్డులు తొలగించాలా? ఇది వెనక్కి రాదు.", resetDone: "అన్నీ తొలగించాం.",
      levelUp: "లెవల్ అప్!", nice: "పదండి", badgeNew: "కొత్త బ్యాడ్జ్: {b}",
      b_first: "మొదటి అడుగు", b_first_d: "1 సెషన్", b_streak3: "జోరు మీద", b_streak3_d: "3 రోజుల స్ట్రీక్",
      b_streak7: "ఆగేది లేదు", b_streak7_d: "7 రోజుల స్ట్రీక్", b_fivehours: "ఐదు గంటలు", b_fivehours_d: "వారంలో 5 గం",
      b_confident: "పక్కా", b_confident_d: "నమ్మకం 5/5", b_goal: "లక్ష్య సాధకుడు", b_goal_d: "వారపు లక్ష్యం పూర్తి",
      b_ten: "పది సెషన్లు", b_ten_d: "10 సెషన్లు", b_deep: "లోతైన చదువు", b_deep_d: "25+ నిమి సెషన్"
    }
  };

  var current = "en";

  function setLang(next) { current = packs[next] ? next : "en"; }

  function t(key, vars) {
    var table = packs[current] || packs.en;
    var text = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : packs.en[key];
    if (text === undefined) text = key;
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        text = text.split("{" + name + "}").join(String(vars[name]));
      });
    }
    return text;
  }

  function duration(totalMinutes) {
    var hours = Math.floor(totalMinutes / 60);
    var minutes = totalMinutes % 60;
    var bits = [];
    if (current === "hi") {
      if (hours) bits.push(hours + (hours === 1 ? " घंटा" : " घंटे"));
      if (minutes) bits.push(minutes + " मिनट");
      return bits.join(" ") || "0 मिनट";
    }
    if (current === "te") {
      if (hours) bits.push(hours + " గం");
      if (minutes) bits.push(minutes + " నిమి");
      return bits.join(" ") || "0 నిమి";
    }
    if (hours) bits.push(hours + " h");
    if (minutes) bits.push(minutes + " min");
    return bits.join(" ") || "0 min";
  }

  function dateLocale() {
    if (current === "hi") return "hi-IN";
    if (current === "te") return "te-IN";
    return "en-IN";
  }

  root.TenketsuI18n = {
    t: t, setLang: setLang, current: function () { return current; },
    duration: duration, dateLocale: dateLocale, packs: packs
  };
})(typeof window !== "undefined" ? window : globalThis);
