/* Care-plan lines added from the clinic protocol. The Vaidya completes the dose and timing. */
export const protocolLine = (it) => ({
  category: 'herbal_supportive',
  text_en: `${it.name}${it.botanical ? ` (${it.botanical})` : ''} (from clinic protocol). Dose and timing: `,
  text_hi: `${it.name_hi || it.name} (क्लिनिक प्रोटोकॉल से)। मात्रा और समय: `,
  citations: [],
  protocolItem: it.id,
})

/* A protocol line the Vaidya hasn't finished: nothing written after "Dose and timing:". */
export const missingDose = (recs) => recs.filter((r) => r.protocolItem && /Dose and timing:\s*$/.test(r.text_en || ''))

/* If the Vaidya wrote the dose only in English, carry it onto the Hindi line so a family reading Hindi never sees a blank dose. */
export const fillHindiDose = (r) => {
  if (!r.protocolItem) return r
  const en = (r.text_en || '').split('Dose and timing:')[1]?.trim()
  if (en && /मात्रा और समय:\s*$/.test(r.text_hi || '')) return { ...r, text_hi: `${r.text_hi.trimEnd()} ${en}` }
  return r
}
