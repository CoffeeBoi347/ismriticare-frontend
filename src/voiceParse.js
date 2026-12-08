// Turns what a caregiver says ("raat ko 5 ghante soyi, khana kam khaya, thodi bechain thi") into check-in fields.
// Plain keyword rules, no AI: predictable on stage and easy to extend. Works on Devanagari (Chrome's hi-IN
// output), Romanised Hinglish and English. Anything not clearly said stays unset, never guessed.

const DEV_DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' }

const NUMBER_WORDS = [
  [/(?:एक|ek|one)/, 1], [/(?:दो|two|\bdo)/, 2], [/(?:तीन|teen|tin|three)/, 3], [/(?:चार|chaar|char|four)/, 4],
  [/(?:पाँच|पांच|paanch|panch|paach|five)/, 5], [/(?:छह|छः|छे|छ|chhah|chhe|cheh|che|six)/, 6], [/(?:सात|saat|sat|seven)/, 7],
  [/(?:आठ|aath|ath|eight)/, 8], [/(?:नौ|nau|nine)/, 9], [/(?:दस|das|ten)/, 10], [/(?:ग्यारह|gyarah|eleven)/, 11], [/(?:बारह|barah|twelve)/, 12],
]
const NUM = '(\\d+(?:\\.\\d+)?|' + NUMBER_WORDS.map(([re]) => re.source.replace(/^\(\?:|\)$/g, '')).join('|') + ')'
const HALF = '(साढ़े|साढे|sadhe|saadhe|sade|saade)\\s+'
const HOURS = '(घंटे|घंटा|घण्टे|घंटों|ghante|ghanta|ghante|hours?|hrs?|hr)'

const NEG = /^(?:\s+\S+){0,2}?\s+(नहीं|नही|ना|मत|nahi|nahin|nai|na|not|no)(?:\s|$)/

export function normalize(text) {
  return (text || '').normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, (d) => DEV_DIGITS[d])
    .replace(/[‘’`]/g, "'")
    .replace(/[“”"(),;!?।|]/g, ' , ')
    .replace(/\s+/g, ' ').trim()
}

function toNumber(word) {
  if (/^\d/.test(word)) return Number(word)
  for (const [re, n] of NUMBER_WORDS) if (new RegExp(`^(?:${re.source})$`).test(word)) return n
  return null
}

const SLEEP_WORD = /(सो|सोई|सोया|सोए|सोयी|नींद|नीन्द|neend|nind|soi|soyi|soya|soye|so gayi|so gaya|slept|sleep)/

function findSleepHours(t) {
  const special = [[/(डेढ़|डेढ|dedh|derh)\s+/, 1.5], [/(ढाई|dhai|dhaai)\s+/, 2.5]]
  const reHalf = new RegExp(`${HALF}${NUM}\\s*${HOURS}`, 'g')
  const reRange = new RegExp(`${NUM}\\s*(?:से|-|to|ya|या|or)\\s*${NUM}\\s*${HOURS}`, 'g')
  const rePlain = new RegExp(`${NUM}\\s*${HOURS}`, 'g')
  const near = (m) => SLEEP_WORD.test(t.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40))
  for (const [re, val] of special) {
    const m = new RegExp(re.source + HOURS).exec(t)
    if (m && near(m)) return { value: val, text: m[0] }
  }
  let m
  while ((m = reHalf.exec(t))) { const n = toNumber(m[2]); if (n != null && near(m)) return { value: n + 0.5, text: m[0] } }
  while ((m = reRange.exec(t))) {
    const a = toNumber(m[1]), b = toNumber(m[2])
    if (a != null && b != null && near(m)) return { value: (a + b) / 2, text: m[0] }
  }
  while ((m = rePlain.exec(t))) { const n = toNumber(m[1]); if (n != null && n <= 16 && near(m)) return { value: n, text: m[0] } }
  return null
}

// [value, regex, positive?] — first match wins per field. "positive" readings flip when a negation follows
// closely ("achhe se nahi khaya" is not a normal appetite).
const RULES = {
  quality: [
    ['poor', /(नींद|नीन्द|neend|nind)\s+(?:\S+\s+){0,2}?(नहीं|नही|nahi|nahin)|बार[- ]?बार\s+(उठ|जाग)|baar[- ]?baar\s+(uth|jag)|(जागती|जागता|जागते)\s+रह|(jagti|jaagti|jagte)\s+rah|(ख़राब|खराब|kharab|kharaab)\s+(नींद|neend)|(नींद|neend)\s+(ख़राब|खराब|kharab)|poor sleep|slept badly|bad sleep|did ?n'?t sleep|did not sleep|could ?n'?t sleep|could not sleep/],
    ['good', /(अच्छी|achhi|acchi|achi|गहरी|gehri|gahri)\s+(नींद|neend|nind)|(नींद|neend)\s+(अच्छी|achhi|acchi|achi)|(अच्छे से|achhe se|acche se|ache se|आराम से|aaram se|araam se|चैन से|chain se)\s+(सो|so)|slept well|good sleep|sound sleep/, true],
    ['fair', /(ठीक[- ]?ठाक|theek[- ]?thaak|thik[- ]?thak)\s+(नींद|neend|सो|so)|(नींद|neend)\s+(ठीक|theek|thik)|okay sleep|slept ok/, true],
  ],
  appetite: [
    ['poor', /(कुछ|kuch|kuchh|बिल्कुल|bilkul)\s+(?:भी\s+|bhi\s+)?(नहीं|नही|nahi|nahin)\s+(खाया|खाई|खाये|khaya|khaayi|khayi|khaaya)|(खाना|khana|khaana|भोजन|bhojan)\s+(नहीं|नही|nahi|nahin)\s+(खाया|खाई|khaya|khayi)|(खाना|khana|khaana)\s+(छोड़|छोड|chhod|chod)|did ?n'?t eat|did not eat|refused (food|to eat)|ate nothing|(भूख|bhookh|bhook|bhukh|bhuk)\s+(बिल्कुल|bilkul)\s+(नहीं|nahi)/],
    ['reduced', /(कम|kam)\s+(खाया|खाई|खाये|khaya|khayi|khaaya)|(खाना|khana|khaana|भोजन|bhojan)\s+(?:\S+\s+){0,1}?(कम|kam)(?=\s|,|$)|(भूख|bhookh|bhook|bhukh|bhuk)\s+(?:\S+\s+){0,1}?(कम|kam)(?=\s|,|$)|(थोड़ा|थोडा|thoda|thora)\s+(?:सा\s+|sa\s+)?(?:ही\s+|hi\s+)?(खाया|khaya)|ate (less|little|very little)|(less|low|poor) appetite|appetite (was )?(low|less|poor)/],
    ['increased', /(ज़्यादा|ज्यादा|zyada|jyada|ziada)\s+(खाया|खाई|khaya|khayi)|(भूख|bhookh|bhook)\s+(?:\S+\s+){0,1}?(ज़्यादा|ज्यादा|zyada|jyada|बढ़|badh)|ate (a lot|more)/],
    ['normal', /(अच्छे से|achhe se|acche se|ache se|ठीक से|theek se|thik se|पूरा|poora|pura)\s+(?:खाना\s+|khana\s+)?(खाया|खाई|khaya|khayi)|(खाना|khana|khaana)\s+(?:\S+\s+){0,1}?(ठीक|theek|thik|अच्छा|achha|accha)|(भूख|bhookh|bhook)\s+(ठीक|theek|अच्छी|achhi)|ate well|ate normally|normal appetite/, true],
  ],
  agitation: [
    ['none', /(बेचैनी|बेचैन|bechaini|bechain|restless\w*|agitat\w*)\s+(?:\S+\s+){0,1}?(नहीं|नही|nahi|nahin|not)(?=\s|,|$)|no (restlessness|agitation)|not restless|not agitated/],
    ['severe', /चिल्ला|चीख|chilla|cheekh|shout\w*|scream\w*|(मारने|मारा|मारी|maarne|maara|maari|marne)\b|hit (me|someone|us|her|him)|aggressive|violent|हाथ उठा|hath utha|फेंक|fenk|phenk/],
    ['moderate', /(बहुत|bahut|bohot|बड़ी|badi|काफ़ी|काफी|kaafi|kafi|very|quite|ज़्यादा|ज्यादा|zyada|jyada)\s+(?:\S+\s+){0,1}?(बेचैन|bechain|restless|agitat)/],
    ['mild', /(थोड़ी|थोड़ा|थोड़े|थोडी|थोडा|thodi|thoda|thori|thora|हल्की|हल्का|halki|halka|a bit|a little|slightly|slight)\s+(?:\S+\s+){0,1}?(बेचैन|bechain|restless|agitat)|(बेचैन|bechain|restless|agitat)/],
  ],
  mood: [
    ['confused', /उलझन|भ्रम|confus\w*|uljhan|ulajh|(पहचान|pehchan|pahchan|pehchaan)[\wऀ-ॿ]*\s+(नहीं|नही|nahi|nahin)|(भूल|bhool|bhul)\s?(गई|गया|गयी|जाती|जाते|gayi|gaya|gai|jaati|jati)|disoriented|did ?n'?t recogni[sz]e/],
    ['irritable', /चिड़चिड़|चिड़चिड|चिडचिड|chidchid|chirchir|गुस्सा|गुस्से|gussa|gusse|ghussa|irritab\w*|angry|नाराज़|नाराज|naraz/],
    ['anxious', /परेशान|pareshan|परेशां|चिंत|chint|घबरा|ghabra|(डर|darr?)\s?(गई|गया|लग|rahi|gayi|lag)|anxious|worried|nervous/],
    ['low', /उदास|udaas|udas|दुखी|dukhi|रोई|रो रही|royi|ro rahi|\bsad\b|low mood|(मन|mann|man)\s+(नहीं|nahi)\s+(लग|lag)/],
    ['happy', /खुश|khush|प्रसन्न|prasann|हँस|हंस|hans|हँसी|muskura|मुस्कुरा|happy|cheerful/, true],
    ['calm', /शांत|शान्त|shaant|shant|calm|(आराम|aaram|araam) से (रही|रहा|rahi|raha)|relaxed|settled/, true],
  ],
}

const FALL = {
  no: /(नहीं|नही|nahi|nahin|na)\s+(गिर|gir)|(गिर|gir)[\wऀ-ॿ]*\s+(नहीं|नही|nahi|nahin)|no fall|did ?n'?t fall|did not fall|not fallen/,
  yes: /गिर\s?(गई|गया|गए|गयी|पड़|पड़ी|पड़ा|पडी|पडा)|गिरी(?=\s|,|$)|गिरा(?=\s|,|$)|gir\s?(gayi|gai|gaya|gaye|padi|pada|pade)|\bgiri\b|\bgira\b|\bfell\b|had a fall|slipped|फिसल|phisal|fisal/,
}
const FALL_DETAIL = {
  head_struck: /(सिर|\bsir\b|\bsar\b|head)\s+(?:\S+\s+){0,2}?(चोट|chot|लग|lag|टकरा|takra|bang|hit|struck)|hit (her|his|their) head/,
  lost_consciousness: /बेहोश|behosh|unconscious|passed out|faint\w*/,
  able_to_get_up: /(खुद|khud|apne aap|अपने आप)\s+(?:\S+\s+){0,1}?(उठ|uth)|got up (by|on) (her|him|them)sel(f|ves)|(उठ|uth)\s+(नहीं|nahi)\s+(पा|pa)|could ?n'?t get up|could not get up/,
}

function negatedAfter(t, end) {
  return NEG.test(t.slice(end, end + 30))
}

/** Parse one utterance. Returns { fields, heard: [{ field, value, text }], missing: [field] }. */
export function parseCheckIn(raw) {
  const t = normalize(raw)
  const fields = {}
  const heard = []
  if (!t) return { fields, heard, missing: ['sleep', 'appetite', 'mood', 'agitation', 'fall'] }

  const hours = findSleepHours(t)
  if (hours && hours.value >= 0 && hours.value <= 16) {
    fields.hours = String(hours.value)
    heard.push({ field: 'hours', value: hours.value, text: hours.text })
  }
  for (const [field, rules] of Object.entries(RULES)) {
    for (const [value, re, positive] of rules) {
      const m = re.exec(t)
      if (!m) continue
      if (positive && negatedAfter(t, m.index + m[0].length)) {
        if (field === 'appetite') { fields.appetite = 'reduced'; heard.push({ field, value: 'reduced', text: m[0] + ' …' }); break }
        if (field === 'quality') { fields.quality = 'poor'; heard.push({ field, value: 'poor', text: m[0] + ' …' }); break }
        continue
      }
      fields[field] = value
      heard.push({ field, value, text: m[0] })
      break
    }
  }
  const fellNo = FALL.no.exec(t)
  const fellYes = FALL.yes.exec(t)
  if (fellNo) { fields.fall = 'no'; heard.push({ field: 'fall', value: 'no', text: fellNo[0] }) }
  else if (fellYes) {
    fields.fall = 'yes'
    heard.push({ field: 'fall', value: 'yes', text: fellYes[0] })
    for (const [k, re] of Object.entries(FALL_DETAIL)) {
      const m = re.exec(t)
      if (!m) continue
      const neg = negatedAfter(t, m.index + m[0].length) || /(नहीं|nahi|not|no)\s*$/.test(m[0])
      const yes = k === 'able_to_get_up' ? !/(नहीं|nahi|n'?t|not)/.test(m[0]) : !neg
      fields[k] = yes ? 'yes' : 'no'
      heard.push({ field: k, value: fields[k], text: m[0] })
    }
  }
  const covered = { sleep: 'hours' in fields || 'quality' in fields, appetite: 'appetite' in fields, mood: 'mood' in fields,
    agitation: 'agitation' in fields, fall: 'fall' in fields }
  return { fields, heard, missing: Object.keys(covered).filter((k) => !covered[k]) }
}
