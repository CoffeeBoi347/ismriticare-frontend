import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fillHindiDose, missingDose, protocolLine } from '../src/protocolLines.js'

const aindri = { id: 'aindri', name: 'Aindri', botanical: 'Bacopa monnieri', name_hi: 'ऐन्द्री (ब्राह्मी)' }

test('a protocol line names the herb and leaves dose and timing to the Vaidya', () => {
  const r = protocolLine(aindri)
  assert.equal(r.category, 'herbal_supportive')
  assert.match(r.text_en, /^Aindri \(Bacopa monnieri\) \(from clinic protocol\)\. Dose and timing: $/)
  assert.match(r.text_hi, /क्लिनिक प्रोटोकॉल से/)
  assert.doesNotMatch(r.text_en + r.text_hi, /\d/)
})

test('a line without a dose blocks submit; one with a dose does not', () => {
  const r = protocolLine(aindri)
  assert.equal(missingDose([r]).length, 1)
  assert.equal(missingDose([{ ...r, text_en: r.text_en + '1 tsp at bedtime' }]).length, 0)
  assert.equal(missingDose([{ category: 'diet', text_en: 'Dose and timing: ' }]).length, 0)
})

test('an English-only dose is carried onto the Hindi line', () => {
  const r = { ...protocolLine(aindri), text_en: protocolLine(aindri).text_en + '1 tsp at bedtime' }
  assert.match(fillHindiDose(r).text_hi, /मात्रा और समय: 1 tsp at bedtime$/)
  const hiDone = { ...r, text_hi: r.text_hi + 'रात को 1 चम्मच' }
  assert.equal(fillHindiDose(hiDone).text_hi, hiDone.text_hi)
})
