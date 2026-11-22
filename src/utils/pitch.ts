export type Note = {
  key: string
  nameJa: string
  nameEn: string
  semitoneOffset: number // A4 = 9 (C4 = 0, ..., A4 = 9, B4 = 11)
  isBlack: boolean
}

export const NOTES: Note[] = [
  { key: "C4", nameJa: "ド", nameEn: "C4", semitoneOffset: 0, isBlack: false },
  { key: "C#4", nameJa: "ド#", nameEn: "C#4", semitoneOffset: 1, isBlack: true },
  { key: "D4", nameJa: "レ", nameEn: "D4", semitoneOffset: 2, isBlack: false },
  { key: "D#4", nameJa: "レ#", nameEn: "D#4", semitoneOffset: 3, isBlack: true },
  { key: "E4", nameJa: "ミ", nameEn: "E4", semitoneOffset: 4, isBlack: false },
  { key: "F4", nameJa: "ファ", nameEn: "F4", semitoneOffset: 5, isBlack: false },
  { key: "F#4", nameJa: "ファ#", nameEn: "F#4", semitoneOffset: 6, isBlack: true },
  { key: "G4", nameJa: "ソ", nameEn: "G4", semitoneOffset: 7, isBlack: false },
  { key: "G#4", nameJa: "ソ#", nameEn: "G#4", semitoneOffset: 8, isBlack: true },
  { key: "A4", nameJa: "ラ", nameEn: "A4", semitoneOffset: 9, isBlack: false },
  { key: "A#4", nameJa: "ラ#", nameEn: "A#4", semitoneOffset: 10, isBlack: true },
  { key: "B4", nameJa: "シ", nameEn: "B4", semitoneOffset: 11, isBlack: false },
]

export const BASE_STANDARD_A4 = 440.0
export const MIN_BASE_CENTS = -50
export const MAX_BASE_CENTS = 50
export const MIN_BASE_HZ = 427.5
export const MAX_BASE_HZ = 452.9

/**
 * 440Hzからのセント差を基準周波数(Hz)に変換
 */
export function centsToBaseA4(cents: number): number {
  const hz = BASE_STANDARD_A4 * Math.pow(2, cents / 1200)
  return Math.round(hz * 10) / 10
}

/**
 * 基準周波数(Hz)を440Hzからのセント差に変換
 */
export function baseA4ToCents(freq: number): number {
  if (freq <= 0) return 0
  const cents = 1200 * Math.log2(freq / BASE_STANDARD_A4)
  return Math.round(cents * 10) / 10
}

/**
 * 基準A4ピッチから指定された半音オフセットの周波数を計算 (12平均律)
 */
export function getFrequencyForNote(baseA4Freq: number, semitoneOffset: number): number {
  const diffSemitones = semitoneOffset - 9
  const freq = baseA4Freq * Math.pow(2, diffSemitones / 12)
  return Math.round(freq * 100) / 100
}

/**
 * 2つの周波数間のセント差を計算 (targetFreq に対して actualFreq がどれだけずれているか)
 */
export function getCentDifference(targetFreq: number, actualFreq: number): number {
  if (targetFreq <= 0 || actualFreq <= 0) return 0
  const cents = 1200 * Math.log2(actualFreq / targetFreq)
  return Math.round(cents * 10) / 10
}

/**
 * 指定されたセント幅 (例: 50 cents) を周波数比率に変換
 */
export function centsToRatio(cents: number): number {
  return Math.pow(2, cents / 1200)
}

/**
 * 440Hz基準での50セントに相当する周波数幅 (Hz) を計算
 */
export function getHzEquivalentForCents(baseFreq: number, cents: number): number {
  const high = baseFreq * Math.pow(2, cents / 2400)
  const low = baseFreq * Math.pow(2, -cents / 2400)
  return Math.round((high - low) * 10) / 10
}
