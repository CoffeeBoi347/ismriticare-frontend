// Content of the four assessment tools. Scoring happens on the server (services/assessments.py);
// the bands here are only for labels and advice. Hindi needs a review by the clinical lead before release.

// ------------------------------------------------------------------ ADL (Katz-based, caregiver rated)
export const ADL_LEVELS = [
  { v: 2, en: 'Independent', hi: 'खुद कर लेते हैं' },
  { v: 1, en: 'Needs cues or some help', hi: 'याद दिलाना या थोड़ी मदद' },
  { v: 0, en: 'Needs a lot of help', hi: 'बहुत मदद / कोई और करता है' },
]

export const ADL_ITEMS = [
  {
    en: 'Bathing / showering', hi: 'नहाना',
    d: [['Washes whole body alone, no reminders. Safe getting in and out.', 'बिना याद दिलाए पूरा शरीर खुद धोते हैं। अंदर-बाहर आना-जाना सुरक्षित।'],
      ['Needs reminders, setup (water, soap), or help with back, hair, or getting in/out.', 'याद दिलाना, तैयारी (पानी, साबुन), या पीठ, बाल या अंदर-बाहर आने में मदद चाहिए।'],
      ['Needs hands-on help for most of the wash, or someone does it all.', 'ज़्यादातर नहलाने में हाथ से मदद चाहिए, या कोई और पूरा करता है।']],
    tip: ['Count it as help if you must run the water, check the temperature, stay close for safety, or remind them to wash.', 'अगर आपको पानी चलाना, तापमान देखना, सुरक्षा के लिए पास रहना या नहाने की याद दिलानी पड़े, तो इसे मदद गिनें।'],
  },
  {
    en: 'Dressing', hi: 'कपड़े पहनना',
    d: [['Picks suitable clothes and dresses fully alone, including buttons and shoes.', 'सही कपड़े चुनकर बटन और जूते समेत पूरे कपड़े खुद पहनते हैं।'],
      ['Needs clothes laid out, reminders of order, or help with buttons, zips, shoes.', 'कपड़े निकालकर रखने, क्रम याद दिलाने, या बटन, ज़िप, जूतों में मदद चाहिए।'],
      ['Someone dresses them, or they stay partly undressed or in unsuitable clothes.', 'कोई और कपड़े पहनाता है, या वे आधे-अधूरे या अनुचित कपड़ों में रहते हैं।']],
    tip: ['Watch for wrong order (shirt over coat), wearing the same clothes daily, or wrong clothes for the weather. Those mean “needs help.”', 'गलत क्रम (कोट के ऊपर कमीज़), रोज़ वही कपड़े, या मौसम के हिसाब से गलत कपड़े — इनका मतलब है “मदद चाहिए”।'],
  },
  {
    en: 'Grooming (teeth, hair, shaving)', hi: 'साफ़-सफ़ाई (दाँत, बाल, दाढ़ी)',
    d: [['Does all of it alone and regularly.', 'सब कुछ खुद और नियमित रूप से करते हैं।'],
      ['Needs reminders or setup (toothpaste on brush), or does it poorly.', 'याद दिलाना या तैयारी (ब्रश पर पेस्ट) चाहिए, या ठीक से नहीं कर पाते।'],
      ['Someone else does it, or it is not done even when prompted.', 'कोई और करता है, या कहने पर भी नहीं होता।']],
    tip: ['Check the result, not only the effort: are teeth clean, hair combed, face washed?', 'सिर्फ़ कोशिश नहीं, नतीजा देखें: दाँत साफ़ हैं, बाल सँवरे हैं, चेहरा धुला है?'],
  },
  {
    en: 'Toileting', hi: 'शौचालय का उपयोग',
    d: [['Finds the toilet, uses it, cleans up, and dresses alone.', 'शौचालय ढूँढकर, इस्तेमाल करके, सफ़ाई करके और कपड़े ठीक करके खुद आते हैं।'],
      ['Needs reminders, directions to the toilet, or help with clothing or cleaning. Occasional accidents from not reaching in time.', 'याद दिलाना, रास्ता बताना, या कपड़ों या सफ़ाई में मदद चाहिए। समय पर न पहुँच पाने से कभी-कभी चूक।'],
      ['Needs full help, or uses a commode or bed pan with assistance.', 'पूरी मदद चाहिए, या मदद से कमोड या बेडपैन इस्तेमाल करते हैं।']],
    tip: ['Notice if they wander looking for the toilet, or use wrong places. Put a clear sign on the bathroom door and ask about it, kindly.', 'ध्यान दें कि क्या वे शौचालय ढूँढते भटकते हैं या गलत जगह इस्तेमाल करते हैं। बाथरूम के दरवाज़े पर साफ़ निशान लगाएँ और प्यार से पूछें।'],
  },
  {
    en: 'Bladder and bowel control', hi: 'पेशाब और मल पर नियंत्रण',
    d: [['Fully in control. No accidents.', 'पूरा नियंत्रण। कोई चूक नहीं।'],
      ['Occasional accidents (less than once a week), or uses pads but manages them alone.', 'कभी-कभी चूक (हफ़्ते में एक बार से कम), या पैड इस्तेमाल करते हैं पर खुद संभाल लेते हैं।'],
      ['Frequent accidents, or has a catheter or needs pads changed for them.', 'बार-बार चूक, या कैथेटर है, या पैड किसी और को बदलने पड़ते हैं।']],
    tip: ['Accidents are common in dementia and are nobody’s fault. A sudden change can mean a urine infection, so tell the doctor.', 'डिमेंशिया में चूक होना आम है और इसमें किसी का दोष नहीं। अचानक बदलाव पेशाब के संक्रमण का संकेत हो सकता है, डॉक्टर को बताएँ।'],
  },
  {
    en: 'Transferring and walking', hi: 'उठना-बैठना और चलना',
    d: [['Gets in and out of bed or chair and walks around safely alone.', 'बिस्तर या कुर्सी से खुद सुरक्षित उठते-बैठते और चलते हैं।'],
      ['Needs a stick or walker, reminders, or someone nearby, or is unsteady.', 'छड़ी या वॉकर, याद दिलाना, या किसी का पास रहना चाहिए, या लड़खड़ाते हैं।'],
      ['Needs a person to lift or support, or is bed or chair bound.', 'उठाने या सहारा देने के लिए किसी व्यक्ति की ज़रूरत, या बिस्तर/कुर्सी तक सीमित।']],
    tip: ['Count falls or near-falls in the last 2 weeks as a sign they need more help than before.', 'पिछले 2 हफ़्तों में गिरना या गिरते-गिरते बचना इस बात का संकेत है कि पहले से ज़्यादा मदद चाहिए।'],
  },
  {
    en: 'Eating', hi: 'खाना',
    d: [['Feeds self neatly, uses cutlery, chews and swallows well.', 'खुद साफ़-सुथरे ढंग से खाते हैं, चम्मच आदि इस्तेमाल करते हैं, ठीक से चबाते और निगलते हैं।'],
      ['Needs food cut, reminders to eat or drink, or encouragement. Messy or slow eating.', 'खाना काटकर देना, खाने-पीने की याद दिलाना या प्रोत्साहन चाहिए। खाना गिराते हैं या धीरे खाते हैं।'],
      ['Needs to be fed, or has trouble chewing or swallowing, or coughs while eating.', 'खिलाना पड़ता है, या चबाने-निगलने में दिक्कत है, या खाते समय खाँसी आती है।']],
    tip: ['Forgetting to eat or drink counts as needing help. Coughing, choking, or weight loss: tell the doctor.', 'खाना-पीना भूल जाना भी मदद की ज़रूरत गिनी जाती है। खाँसी, गला अटकना या वज़न घटना: डॉक्टर को बताएँ।'],
  },
]

export const ADL_BANDS = {
  independent: { en: 'Independent', hi: 'स्वतंत्र', tone: 'good', advice: ['Little or no help needed with daily activities. Keep routines steady and re-check in 3 months.', 'रोज़मर्रा के कामों में बहुत कम या कोई मदद नहीं चाहिए। दिनचर्या स्थिर रखें और 3 महीने बाद फिर जाँचें।'] },
  mild_help: { en: 'Mild help needed', hi: 'थोड़ी मदद चाहिए', tone: 'mid', advice: ['Some cues or help are needed. Simple routines, labels, and reminders can help. Discuss with the doctor.', 'कुछ याद दिलाने या मदद की ज़रूरत है। आसान दिनचर्या, लेबल और रिमाइंडर मदद करते हैं। डॉक्टर से बात करें।'] },
  moderate_help: { en: 'Moderate help needed', hi: 'मध्यम मदद चाहिए', tone: 'warn', advice: ['Regular hands-on help is needed. Ask about home safety checks, home-care help, and respite support.', 'नियमित रूप से हाथ से मदद चाहिए। घर की सुरक्षा जाँच, घर पर देखभाल सहायता और कुछ समय की राहत (respite) के बारे में पूछें।'] },
  heavy_help: { en: 'Heavy help needed', hi: 'बहुत मदद चाहिए', tone: 'bad', advice: ['Most daily tasks need someone else. Talk to the care team about full-time support, safety, and caregiver relief.', 'ज़्यादातर रोज़ के काम किसी और को करने पड़ते हैं। पूरे समय की सहायता, सुरक्षा और देखभालकर्ता की राहत के बारे में देखभाल टीम से बात करें।'] },
}

// ------------------------------------------------------------------ cognitive screen (original, NOT the MoCA)
// English only for now: the word lists and sound cues need a Hindi adaptation reviewed by the clinical lead.
const CH = 'Offer three choices, one of them correct.'
export const COG_SECTIONS = [
  { key: 'orientation', en: 'Orientation', hi: 'समय-स्थान का बोध', hint: 'Ask each question. No hints at first.', items: [
    ['What year is it?', 'Tell me which year we are in right now.', CH],
    ['What month is it?', 'Which month is it right now?', CH],
    ['What is today’s date (day of month)?', 'What number day of the month is today?', CH],
    ['What day of the week is it?', 'Today is which day of the week?', CH],
    ['What place are we in (building or home)?', 'Where are we right now?', 'Is this a hospital, a home or a shop? (include the correct one)'],
    ['What town or city are we in?', 'Which town or city is this?', CH]] },
  { key: 'memory', en: 'Memory: delayed recall', hi: 'याददाश्त: बाद में याद करना', hint: 'Say 5 words: LAKE, CANDLE, CHAIR, VIOLIN, GARDEN. Repeat once if needed (not scored). Ask again after the other tasks, about 5 minutes later. For these items the alternates are cues.', items: [
    ['Recalls LAKE', 'Cue: “One word was a body of water.”', 'Choice: “Was it lake, road or hat?”'],
    ['Recalls CANDLE', 'Cue: “One word was something that gives light.”', 'Choice: “Was it candle, spoon or door?”'],
    ['Recalls CHAIR', 'Cue: “One word was a piece of furniture.”', 'Choice: “Was it chair, apple or river?”'],
    ['Recalls VIOLIN', 'Cue: “One word was a musical instrument.”', 'Choice: “Was it violin, shoe or cloud?”'],
    ['Recalls GARDEN', 'Cue: “One word was an outdoor place with plants.”', 'Choice: “Was it garden, window or coin?”']] },
  { key: 'attention', en: 'Attention', hi: 'ध्यान', hint: '“Start at 20 and keep subtracting 3.” Expected: 17, 14, 11, 8, 5. Score each correct step from the previous answer.', items: [
    ['17', '“What is 20 take away 3?”', 'Easier: ask them to count backwards 10, 9, 8, 7, 6, 5 (score 1 for the whole run).'],
    ['14', '“And 3 less than that?”', 'Easier: count backwards by 1 from 10 (same cued credit as above).'],
    ['11', '“Keep going, 3 less again.”', 'Easier: count backwards by 1 from 10.'],
    ['8', '“Another 3 less.”', 'Easier: count backwards by 1 from 10.'],
    ['5', '“And once more, 3 less.”', 'Easier: count backwards by 1 from 10.'],
    ['Repeats digits 4-7-2-9 backwards (9-2-7-4)', '“I’ll say numbers. You say them in reverse, last one first: 4-7-2-9.”', 'Easier: repeat 4-7-2-9 forwards, as said.']] },
  { key: 'language', en: 'Language', hi: 'भाषा', hint: '', items: [
    ['Names a watch', 'Point to a watch: “What is this called?”', 'Give the first sound: “It starts with wa…” or what it is used for.'],
    ['Names a pencil', 'Point to a pencil: “What do you call this?”', 'Give the first sound: “pen…” or ask what it is used for.'],
    ['Names a key', 'Point to a key: “What is this called?”', 'Give the first sound: “k…” or ask what it opens.'],
    ['Repeats: “The blue boat sailed home at dawn.”', '“Listen carefully, then say it exactly as I do.”', 'Shorter: “The blue boat sailed home.”'],
    ['Names 10 or more animals in 60 seconds', '“Tell me every animal you can think of, in one minute.”', 'Cue with a category: “Animals you see on a farm or in a zoo.”'],
    ['Follows 3 steps: “Take this paper, fold it, put it on the table.”', 'Give one step at a time: “Take the paper.” … “Now fold it.” … “Now put it on the table.”', 'Demonstrate once, then ask them to copy the actions.']] },
  { key: 'visuospatial', en: 'Visuospatial and thinking', hi: 'आकृति-बोध और सोच', hint: 'Ask for a clock showing ten past eleven, then a cube copy, then how things are alike.', items: [
    ['Clock: closed circle', '“Draw a clock face, a round shape with all the numbers.”', 'Give a pre-drawn circle (credit for the circle only if they draw their own).'],
    ['Clock: all 12 numbers, correct order and place', '“Write the numbers of the clock in the circle.”', 'Give a pre-drawn circle with 12, 3, 6, 9 marked; ask them to fill in the rest.'],
    ['Clock: hands show 11:10', '“Draw the hands to show ten past eleven.”', 'Give a pre-drawn clock with numbers; say “11:10, big hand on 2, small hand just past 11.”'],
    ['Copies a 3D cube reasonably', '“Copy this drawing as well as you can.”', 'Show the cube and trace the first edge together, then let them continue.'],
    ['Alike: train and bicycle (transport)', 'Example first: “An orange and a banana are both fruit.” Then: “How are a train and a bicycle alike?”', '“Are they both ways of getting around? What kind of things are they?”'],
    ['Alike: watch and ruler (measuring tools)', '“How are a watch and a ruler alike?”', '“What do both of them do?” (They measure.)'],
    ['Alternates 1-A-2-B-3-C up to 5-E without error', '“Say or draw a line: number, letter, number, letter: 1, A, 2, B, and so on up to 5, E.”', 'Start them off with 1-A-2, then ask them to continue.']] },
]
export const COG_MODES = ['Original question', 'Rephrased', 'Cued (easier)']

export const COG_BANDS = {
  expected_range: { en: 'Within expected range', hi: 'अपेक्षित सीमा में', tone: 'good' },
  possible_mild: { en: 'Possible mild difficulty', hi: 'संभावित हल्की कठिनाई', tone: 'mid' },
  possible_moderate: { en: 'Possible moderate difficulty', hi: 'संभावित मध्यम कठिनाई', tone: 'warn' },
  possible_severe: { en: 'Possible severe difficulty', hi: 'संभावित गंभीर कठिनाई', tone: 'bad' },
}

// ------------------------------------------------------------------ Prakriti (geriatric constitutional assessment)
export const DOSHAS = [
  { key: 'vata', en: 'Vata', hi: 'वात' },
  { key: 'pitta', en: 'Pitta', hi: 'पित्त' },
  { key: 'kapha', en: 'Kapha', hi: 'कफ' },
]

export const PRAKRITI_ITEMS = [
  { en: 'Body frame', hi: 'शरीर की बनावट', ref: 'Ch.Vi.8', o: [
    ['Thin, lean, prominent veins and joints; always found it hard to gain weight', 'दुबले-पतले, नसें और जोड़ उभरे हुए; वज़न बढ़ाना हमेशा मुश्किल रहा'],
    ['Medium build, moderate muscle, warm body', 'मध्यम बनावट, मध्यम मांसपेशियाँ, शरीर गर्म'],
    ['Broad, sturdy, well-built; tends to gain weight', 'चौड़े, मज़बूत, गठीले; वज़न जल्दी बढ़ता है']] },
  { en: 'Skin', hi: 'त्वचा', ref: 'Su.Sha.4', o: [
    ['Rough, dry, cracked; cold to touch', 'रूखी, खुरदरी, फटी; छूने में ठंडी'],
    ['Soft, warm, flushes easily; moles, freckles, wrinkled early', 'मुलायम, गर्म, जल्दी लाल होती है; तिल, झाइयाँ, जल्दी झुर्रियाँ'],
    ['Smooth, oily, thick, cool; wrinkled late', 'चिकनी, तैलीय, मोटी, ठंडी; देर से झुर्रियाँ']] },
  { en: 'Hair', hi: 'बाल', ref: 'Ch.Vi.8', o: [
    ['Dry, rough, brittle, scanty or split', 'रूखे, खुरदरे, कमज़ोर, कम या दोमुँहे'],
    ['Fine, early greying or thinning', 'पतले, जल्दी सफ़ेद या झड़ने वाले'],
    ['Thick, oily, lustrous; retained into old age', 'घने, तैलीय, चमकदार; बुढ़ापे तक बने रहे']] },
  { en: 'Appetite and digestion', hi: 'भूख और पाचन', ref: 'Ch.Vi.6', o: [
    ['Irregular; sometimes hungry, sometimes not', 'अनियमित; कभी भूख लगती है, कभी नहीं'],
    ['Strong, sharp; irritable or weak if a meal is delayed', 'तेज़; खाने में देर हो तो चिड़चिड़े या कमज़ोर'],
    ['Low but steady; can skip meals easily', 'कम पर स्थिर; खाना आसानी से छोड़ सकते हैं']] },
  { en: 'Thirst', hi: 'प्यास', ref: 'A.H.Sha.3', o: [
    ['Variable, often forgets to drink', 'घटती-बढ़ती, अक्सर पानी पीना भूल जाते हैं'],
    ['Excessive, frequent thirst', 'बहुत ज़्यादा, बार-बार प्यास'],
    ['Scanty thirst', 'कम प्यास']] },
  { en: 'Bowel habit', hi: 'मल त्याग', ref: 'Ch.Si.2', o: [
    ['Hard, dry stools, constipation, gas and bloating', 'सख़्त, सूखा मल, कब्ज़, गैस और पेट फूलना'],
    ['Loose or soft, frequent, yellowish', 'पतला या नरम, बार-बार, पीलापन लिए'],
    ['Heavy, well-formed, sluggish, once daily', 'भारी, बँधा हुआ, सुस्त, दिन में एक बार']] },
  { en: 'Sleep', hi: 'नींद', ref: 'Ch.Su.21', o: [
    ['Light, broken, wakes early, insomnia', 'हल्की, टूटी-टूटी, जल्दी आँख खुलना, अनिद्रा'],
    ['Moderate, sound, about 6 hours is enough', 'मध्यम, गहरी, लगभग 6 घंटे काफ़ी'],
    ['Deep, long, drowsy; difficult to wake', 'गहरी, लंबी, सुस्ती; जगाना मुश्किल']] },
  { en: 'Climate tolerance', hi: 'मौसम सहनशीलता', ref: 'A.H.Sha.3', o: [
    ['Dislikes cold, dry and windy weather; seeks warmth', 'ठंडा, सूखा और हवा वाला मौसम पसंद नहीं; गर्माहट ढूँढते हैं'],
    ['Dislikes heat; sweats profusely', 'गर्मी पसंद नहीं; बहुत पसीना आता है'],
    ['Tolerates heat; dislikes cold and damp weather', 'गर्मी सह लेते हैं; ठंडा और नम मौसम पसंद नहीं']] },
  { en: 'Stamina and gait', hi: 'ताक़त और चाल', ref: 'Ch.Vi.8', o: [
    ['Tires quickly, quick or unsteady gait, tremor', 'जल्दी थक जाते हैं, तेज़ या लड़खड़ाती चाल, कंपन'],
    ['Moderate strength, brisk purposeful gait', 'मध्यम ताक़त, तेज़ और उद्देश्यपूर्ण चाल'],
    ['Good endurance, slow, steady, heavy gait', 'अच्छी सहनशक्ति, धीमी, स्थिर, भारी चाल']] },
  { en: 'Speech', hi: 'बोलचाल', ref: 'Ch.Vi.8', o: [
    ['Fast, talkative, hoarse, may digress', 'तेज़, बातूनी, भारी आवाज़, बात से भटक सकते हैं'],
    ['Sharp, clear, argumentative, persuasive', 'तीखी, स्पष्ट, बहस करने वाली, मनवाने वाली'],
    ['Slow, soft, few words, pleasant tone', 'धीमी, नरम, कम शब्द, मधुर स्वर']] },
  { en: 'Memory and learning', hi: 'याददाश्त और सीखना', ref: 'Su.Sha.4', o: [
    ['Grasps quickly, forgets quickly', 'जल्दी समझते हैं, जल्दी भूलते हैं'],
    ['Grasps moderately, sharp recall', 'ठीक-ठाक समझते हैं, याद तेज़'],
    ['Slow to grasp, never forgets', 'धीरे समझते हैं, कभी नहीं भूलते']] },
  { en: 'Temperament', hi: 'स्वभाव', ref: 'Ch.Sha.4', o: [
    ['Anxious, fearful, restless, changeable', 'चिंतित, डरपोक, बेचैन, बदलता हुआ'],
    ['Irritable, angry, ambitious, determined', 'चिड़चिड़े, गुस्सैल, महत्वाकांक्षी, दृढ़'],
    ['Calm, content, patient, possessive of belongings', 'शांत, संतुष्ट, धैर्यवान, अपनी चीज़ों से लगाव']] },
  { en: 'Joints and bones', hi: 'जोड़ और हड्डियाँ', ref: 'Ch.Chi.28', o: [
    ['Cracking joints, pain and stiffness, worse in cold or dry weather', 'जोड़ों में चटकना, दर्द और जकड़न, ठंडे या सूखे मौसम में बढ़ता है'],
    ['Burning, warm, inflamed joints', 'जोड़ों में जलन, गर्माहट, सूजन-लालिमा'],
    ['Strong but heavy, swollen joints; morning stiffness', 'मज़बूत पर भारी, सूजे जोड़; सुबह जकड़न']] },
  { en: 'Recurring health complaints (past 10+ years)', hi: 'बार-बार होने वाली तकलीफ़ें (पिछले 10+ साल)', ref: 'Ch.Su.20', o: [
    ['Constipation, gas, cramps, joint pain, dry cough, giddiness, tremor', 'कब्ज़, गैस, ऐंठन, जोड़ों का दर्द, सूखी खाँसी, चक्कर, कंपन'],
    ['Acidity or heartburn, loose motions, skin rashes or itching, burning sensations, headaches', 'एसिडिटी या सीने में जलन, दस्त, त्वचा पर दाने या खुजली, जलन, सिरदर्द'],
    ['Cold and cough, phlegm, breathlessness, swelling of feet, sluggish digestion, weight or sugar problems', 'सर्दी-खाँसी, बलगम, साँस फूलना, पैरों में सूजन, सुस्त पाचन, वज़न या शुगर की समस्या']] },
  { en: 'Character of pain, when present', hi: 'दर्द का प्रकार (जब हो)', ref: 'A.H.Su.12', o: [
    ['Shifting, pricking or cramping; relieved by warmth and massage', 'जगह बदलने वाला, चुभने या ऐंठने वाला; गर्माहट और मालिश से आराम'],
    ['Burning or hot, with redness; relieved by cooling', 'जलन या गर्म, लालिमा के साथ; ठंडक से आराम'],
    ['Dull, heavy, constant ache, with swelling or stiffness', 'हल्का, भारी, लगातार दर्द, सूजन या जकड़न के साथ']] },
]

// ------------------------------------------------------------------ caregiver burnout check (ZBI-12 inspired, paraphrased)
export const STRAIN_ITEMS = [
  ['I don’t have enough time for myself because of the time I spend caring.', 'देखभाल में समय जाने के कारण मेरे पास अपने लिए पर्याप्त समय नहीं है।'],
  ['I feel stressed trying to balance caregiving with work, family or other duties.', 'देखभाल को काम, परिवार या दूसरी ज़िम्मेदारियों के साथ संभालने में मुझे तनाव होता है।'],
  ['I feel angry when I’m around the person I care for.', 'जिनकी मैं देखभाल करता/करती हूँ, उनके पास रहकर मुझे गुस्सा आता है।'],
  ['Caregiving affects my relationships with family or friends in a negative way.', 'देखभाल का परिवार या दोस्तों से मेरे रिश्तों पर बुरा असर पड़ता है।'],
  ['I feel strained when I’m around the person I care for.', 'जिनकी मैं देखभाल करता/करती हूँ, उनके पास रहकर मुझे खिंचाव महसूस होता है।'],
  ['My own health has suffered because of caregiving.', 'देखभाल के कारण मेरी अपनी सेहत पर असर पड़ा है।'],
  ['I don’t have as much privacy as I would like.', 'मेरे पास उतनी निजता (प्राइवेसी) नहीं है जितनी मैं चाहता/चाहती हूँ।'],
  ['My social life has suffered because I’m caring for them.', 'उनकी देखभाल के कारण मेरा मिलना-जुलना कम हो गया है।'],
  ['I feel I have lost control of my life since their illness.', 'उनकी बीमारी के बाद से मुझे लगता है कि मेरी ज़िंदगी मेरे हाथ में नहीं रही।'],
  ['I feel uncertain about what to do for them.', 'मुझे पक्का नहीं पता कि उनके लिए क्या करूँ।'],
  ['I feel I should be doing more for them.', 'मुझे लगता है कि मुझे उनके लिए और करना चाहिए।'],
  ['I feel I could do a better job caring for them.', 'मुझे लगता है कि मैं उनकी देखभाल और अच्छे से कर सकता/सकती हूँ।'],
]
export const STRAIN_SCALE = [['Never', 'कभी नहीं'], ['Rarely', 'शायद ही कभी'], ['Sometimes', 'कभी-कभी'], ['Often', 'अक्सर'], ['Nearly always', 'लगभग हमेशा']]

export const STRAIN_BANDS = {
  low: { en: 'Low burden', hi: 'कम बोझ', tone: 'good',
    lead: ['You seem to be coping fairly well right now.', 'अभी आप काफ़ी हद तक ठीक से संभाल रहे हैं।'],
    tips: [['Keep the routines that help you, such as sleep, meals and short breaks.', 'जो आदतें मदद करती हैं, जैसे नींद, खाना और छोटे ब्रेक, उन्हें जारी रखें।'],
      ['Line up a backup person now, before you need one.', 'ज़रूरत पड़ने से पहले ही किसी मदद करने वाले को तय कर लें।']] },
  mild_moderate: { en: 'Mild to moderate burden', hi: 'हल्का से मध्यम बोझ', tone: 'mid',
    lead: ['Caregiving is taking a real toll. This is a good time to add support.', 'देखभाल का आप पर असली असर पड़ रहा है। मदद जोड़ने का यह सही समय है।'],
    tips: [['Ask one family member or friend to take a specific task each week.', 'परिवार के किसी सदस्य या दोस्त से हर हफ़्ते एक तय काम लेने को कहें।'],
      ['Schedule regular short breaks for yourself, even 20 minutes a day.', 'अपने लिए नियमित छोटे ब्रेक रखें, रोज़ 20 मिनट भी।'],
      ['Look into respite care, day-care programs or caregiver support groups.', 'कुछ समय की राहत (respite) देखभाल, डे-केयर या देखभालकर्ता सहायता समूहों के बारे में पता करें।'],
      ['Mention how you’re feeling to your own doctor.', 'अपने डॉक्टर को बताएँ कि आप कैसा महसूस कर रहे हैं।']] },
  high: { en: 'High burden', hi: 'ज़्यादा बोझ', tone: 'bad',
    lead: ['Your score suggests significant strain. You deserve support, and it’s worth acting soon.', 'आपका स्कोर काफ़ी तनाव दिखाता है। आपको सहारे का हक़ है, और जल्दी कदम उठाना अच्छा रहेगा।'],
    tips: [['Talk to your doctor or a counselor about your stress and health.', 'अपने तनाव और सेहत के बारे में अपने डॉक्टर या काउंसलर से बात करें।'],
      ['Seek respite care or share care duties so you can rest.', 'कुछ समय की राहत देखभाल लें या ज़िम्मेदारियाँ बाँटें ताकि आप आराम कर सकें।'],
      ['Contact the patient’s care team about home help or social services.', 'घर पर मदद या सामाजिक सेवाओं के लिए मरीज़ की देखभाल टीम से संपर्क करें।'],
      ['Reach out to a caregiver support group, in person or online.', 'किसी देखभालकर्ता सहायता समूह से जुड़ें, आमने-सामने या ऑनलाइन।'],
      ['If you feel hopeless or unsafe, contact a crisis line or someone you trust today.', 'अगर आप निराश या असुरक्षित महसूस करें, तो आज ही किसी हेल्पलाइन या भरोसेमंद व्यक्ति से संपर्क करें।']] },
}

// Caregiver-reported PHQ-9 about the patient: 9 signs graded 0-3 over the last 2 weeks, plus an unscored
// question on daily life. Wording from the clinical team's paper tool.
export const PHQ9_ITEMS = [
  [['Shows little interest or pleasure in things they usually enjoy', 'Loses interest in hobbies, TV, visitors, prayer or usual activities'],
    ['जिन चीज़ों में मज़ा आता था, उनमें रुचि या ख़ुशी कम दिखती है', 'शौक, टीवी, मेहमान, पूजा या रोज़ के कामों में मन नहीं लगता']],
  [['Seems down, tearful, depressed or hopeless', 'Sad mood, crying, or talking as if nothing will get better'],
    ['उदास, रोते हुए या निराश दिखते हैं', 'उदासी, रोना, या ऐसी बातें कि कुछ ठीक नहीं होगा']],
  [['Has trouble falling or staying asleep, or sleeps too much', 'Up at night, wakes very early, or sleeps much of the day'],
    ['नींद आने या टिकने में परेशानी, या बहुत ज़्यादा सोना', 'रात में जागना, बहुत जल्दी उठना, या दिन भर सोना']],
  [['Seems tired or has little energy', 'Needs more rest, or finds usual tasks too tiring'],
    ['थके हुए या कम ताक़त वाले लगते हैं', 'ज़्यादा आराम चाहिए, या रोज़ के काम थका देते हैं']],
  [['Has a poor appetite or overeats', 'Leaves meals unfinished, or eats much more than usual'],
    ['भूख कम है या बहुत ज़्यादा खाते हैं', 'खाना अधूरा छोड़ते हैं, या सामान्य से बहुत ज़्यादा खाते हैं']],
  [['Speaks badly of themselves, or feels like a failure or a burden', 'Says things like “I am useless” or “I let everyone down”'],
    ['अपने बारे में बुरा बोलते हैं, या ख़ुद को बोझ या नाकाम समझते हैं', '“मैं किसी काम का नहीं” या “मैंने सबको निराश किया” जैसी बातें']],
  [['Has trouble concentrating', 'Cannot follow TV, reading or conversation as before'],
    ['ध्यान लगाने में परेशानी', 'पहले की तरह टीवी, पढ़ना या बातचीत नहीं समझ पाते']],
  [['Moves or speaks very slowly, or is unusually restless', 'Slowed down so others notice, or cannot sit still'],
    ['बहुत धीरे चलते या बोलते हैं, या असामान्य रूप से बेचैन हैं', 'इतने धीमे कि दूसरों को दिखे, या टिककर बैठ नहीं पाते']],
  [['Talks about being better off dead, or about hurting themselves', 'Any such remark counts, even if said casually'],
    ['मर जाना बेहतर है, या ख़ुद को चोट पहुँचाने की बात करते हैं', 'ऐसी कोई भी बात गिनें, चाहे यूँ ही कही गई हो']],
]
export const PHQ9_GRADES = [['None', 'नहीं'], ['Mild', 'हल्का'], ['Moderate', 'मध्यम'], ['Severe', 'गंभीर']]
export const PHQ9_GRADE_HELP = [
  ['Not seen', 'नहीं दिखा'], ['At times, routine not affected', 'कभी-कभी, रोज़ के काम पर असर नहीं'],
  ['Often, routine affected', 'अक्सर, रोज़ के काम पर असर'], ['Almost always, routine badly affected', 'लगभग हमेशा, रोज़ के काम पर बुरा असर'],
]
export const PHQ9_DIFFICULTY_Q = ['Overall, how difficult have these problems made it for them to do usual tasks, look after themselves, or get along with others?',
  'कुल मिलाकर, इन परेशानियों से उनके लिए रोज़ के काम, अपना ध्यान रखना या दूसरों के साथ निभाना कितना मुश्किल हुआ है?']
export const PHQ9_DIFFICULTY = [['Not difficult', 'मुश्किल नहीं'], ['Somewhat difficult', 'थोड़ा मुश्किल'], ['Very difficult', 'बहुत मुश्किल'], ['Extremely difficult', 'बेहद मुश्किल']]
export const PHQ9_BANDS = {
  minimal: { en: 'Minimal or none', hi: 'बहुत कम या नहीं', tone: 'good',
    advice: ['No sign of depression right now. Repeat it monthly, since change over time matters most.', 'अभी उदासी के लक्षण नहीं दिखते। हर महीने दोहराएँ, क्योंकि समय के साथ बदलाव सबसे ज़रूरी है।'] },
  mild: { en: 'Mild', hi: 'हल्का', tone: 'mid',
    advice: ['Watch and repeat in 2 to 4 weeks. More time outdoors, company and gentle activity often help.', '2 से 4 हफ़्ते में दोहराएँ। बाहर समय बिताना, लोगों का साथ और हल्की गतिविधि अक्सर मदद करती है।'] },
  moderate: { en: 'Moderate', hi: 'मध्यम', tone: 'warn',
    advice: ['A doctor should take a closer look. It has been sent to the Vaidya, and you can also show their regular doctor.', 'डॉक्टर को ठीक से देखना चाहिए। इसे वैद्य को भेजा गया है; आप उनके नियमित डॉक्टर को भी दिखा सकते हैं।'] },
  moderately_severe: { en: 'Moderately severe', hi: 'मध्यम से गंभीर', tone: 'bad',
    advice: ['Get a prompt assessment from a doctor this week. Pain, thyroid, medicines or a recent loss can also cause this.', 'इसी हफ़्ते डॉक्टर से जाँच करवाएँ। दर्द, थायरॉइड, दवाएँ या हाल का कोई दुःख भी इसका कारण हो सकता है।'] },
  severe: { en: 'Severe', hi: 'गंभीर', tone: 'bad',
    advice: ['Urgent: see a doctor in the next day or two. Don’t leave them alone for long.', 'ज़रूरी: अगले एक-दो दिन में डॉक्टर को दिखाएँ। उन्हें ज़्यादा देर अकेला न छोड़ें।'] },
}
