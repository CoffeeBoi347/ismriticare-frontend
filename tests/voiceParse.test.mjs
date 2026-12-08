// node --test tests/   (no extra packages)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCheckIn } from '../src/voiceParse.js'

const cases = [
  // the demo line, as Chrome hi-IN writes it (no punctuation) and as Hinglish
  ['रात को 5 घंटे सोई खाना कम खाया थोड़ी बेचैन थी', { hours: '5', appetite: 'reduced', agitation: 'mild' }],
  ['raat ko 5 ghante soyi, khana kam khaya, thodi bechain thi', { hours: '5', appetite: 'reduced', agitation: 'mild' }],
  ['रात को पाँच घंटे सोई', { hours: '5' }],
  ['साढ़े छह घंटे नींद आई', { hours: '6.5' }],
  ['dedh ghante hi soyi', { hours: '1.5' }],
  ['5 से 6 घंटे सोए', { hours: '5.5' }],
  ['slept about 7 hours, ate well, calm', { hours: '7', appetite: 'normal', mood: 'calm' }],
  ['2 घंटे बेचैन रही', { agitation: 'mild' }],                     // hours without sleep words are not sleep
  ['अच्छी नींद आई', { quality: 'good' }],
  ['अच्छी नींद नहीं आई', { quality: 'poor' }],
  ['रात को बार बार उठी', { quality: 'poor' }],
  ['neend nahi aayi raat bhar', { quality: 'poor' }],
  ['खाना बिल्कुल नहीं खाया', { appetite: 'poor' }],
  ['khana theek se nahi khaya', { appetite: 'reduced' }],
  ['अच्छे से खाना खाया', { appetite: 'normal' }],
  ['भूख कम थी', { appetite: 'reduced' }],
  ['बहुत बेचैन थी', { agitation: 'moderate' }],
  ['बेचैनी नहीं थी, शांत रही', { agitation: 'none', mood: 'calm' }],
  ['bahut chillayi aur bechain thi', { agitation: 'severe' }],
  ['उदास थी, रोई भी', { mood: 'low' }],
  ['गुस्सा कर रही थी', { mood: 'irritable' }],
  ['बेटे को पहचाना नहीं', { mood: 'confused' }],
  ['आज खुश थी', { mood: 'happy' }],
  ['शांत नहीं थी', {}],                                            // negated calm is not calm
  ['आज नहीं गिरी', { fall: 'no' }],
  ['bathroom mein gir gayi, sir pe chot lagi', { fall: 'yes', head_struck: 'yes' }],
  ['बाथरूम में फिसल गई, सिर पर चोट नहीं लगी, खुद उठ गई', { fall: 'yes', head_struck: 'no', able_to_get_up: 'yes' }],
  ['she fell, could not get up', { fall: 'yes', able_to_get_up: 'no' }],
  ['do ghante hi soyi', { hours: '2' }],
  ['६ घंटे की नींद', { hours: '6' }],
  ['सात घंटे सोए, खाना ठीक से खाया, आज नहीं गिरे', { hours: '7', appetite: 'normal', fall: 'no' }],
  ['she slept 4 hours and was confused in the evening', { hours: '4', mood: 'confused' }],
  ['', {}],
]

for (const [text, expected] of cases) {
  test(text || '(empty)', () => {
    const { fields } = parseCheckIn(text)
    for (const [k, v] of Object.entries(expected)) assert.equal(fields[k], v, `${k} in "${text}" → ${JSON.stringify(fields)}`)
    if (!Object.keys(expected).length) {
      for (const k of ['mood', 'fall', 'appetite', 'hours']) assert.equal(fields[k], undefined, `${k} should be unset: ${JSON.stringify(fields)}`)
    }
  })
}

test('reports what it did not hear', () => {
  const { missing } = parseCheckIn('raat ko 5 ghante soyi')
  assert.deepEqual(missing, ['appetite', 'mood', 'agitation', 'fall'])
})
