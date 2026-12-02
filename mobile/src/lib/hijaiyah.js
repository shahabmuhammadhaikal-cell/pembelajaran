/** 28 huruf hijaiyah dasar untuk latihan menulis di kanvas. */
export const HIJAIYAH_LETTERS = [
  { id: "alif", letter: "ا", name: "Alif" },
  { id: "ba", letter: "ب", name: "Ba" },
  { id: "ta", letter: "ت", name: "Ta" },
  { id: "tsa", letter: "ث", name: "Tsa" },
  { id: "jim", letter: "ج", name: "Jim" },
  { id: "ha", letter: "ح", name: "Ḥa" },
  { id: "kha", letter: "خ", name: "Kha" },
  { id: "dal", letter: "د", name: "Dal" },
  { id: "dzal", letter: "ذ", name: "Dzal" },
  { id: "ra", letter: "ر", name: "Ra" },
  { id: "zai", letter: "ز", name: "Zai" },
  { id: "sin", letter: "س", name: "Sin" },
  { id: "syin", letter: "ش", name: "Syin" },
  { id: "shad", letter: "ص", name: "Shad" },
  { id: "dhad", letter: "ض", name: "Dhad" },
  { id: "tha", letter: "ط", name: "Tha" },
  { id: "zha", letter: "ظ", name: "Zha" },
  { id: "ain", letter: "ع", name: "'Ain" },
  { id: "ghain", letter: "غ", name: "Ghain" },
  { id: "fa", letter: "ف", name: "Fa" },
  { id: "qaf", letter: "ق", name: "Qaf" },
  { id: "kaf", letter: "ك", name: "Kaf" },
  { id: "lam", letter: "ل", name: "Lam" },
  { id: "mim", letter: "م", name: "Mim" },
  { id: "nun", letter: "ن", name: "Nun" },
  { id: "wau", letter: "و", name: "Wau" },
  { id: "ha-besar", letter: "ه", name: "Ha" },
  { id: "ya", letter: "ي", name: "Ya" }
]

export const HIJAIYAH_MAP = Object.fromEntries(HIJAIYAH_LETTERS.map(letter => [letter.id, letter]))

export function starsForScore(score) {
  if (score >= 80) return 3
  if (score >= 60) return 2
  if (score >= 45) return 1
  return 0
}
