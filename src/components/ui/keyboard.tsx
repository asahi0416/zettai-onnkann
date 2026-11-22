import { h } from "preact"
import { Note, NOTES } from "../../utils/pitch"
import * as style from "./keyboard.module.css"

type Props = {
  selectedNoteKey: string
  onSelectNote: (note: Note) => void
  disabled?: boolean
}

// 黒鍵のleft位置 (白鍵幅44px, 黒鍵幅28px基準)
const BLACK_KEY_POSITIONS: Record<string, number> = {
  "C#4": 30,
  "D#4": 74,
  "F#4": 162,
  "G#4": 206,
  "A#4": 250,
}

export function Keyboard({ selectedNoteKey, onSelectNote, disabled }: Props) {
  const whiteNotes = NOTES.filter((n) => !n.isBlack)
  const blackNotes = NOTES.filter((n) => n.isBlack)

  return (
    <div className={style.keyboardContainer}>
      <div className={style.keyboard}>
        {whiteNotes.map((note) => {
          const isActive = note.key === selectedNoteKey
          return (
            <button
              key={note.key}
              type="button"
              className={`${style.whiteKey} ${isActive ? style.active : ""}`}
              onClick={() => !disabled && onSelectNote(note)}
              disabled={disabled}
              title={`${note.nameJa} (${note.nameEn})`}
            >
              <span className={style.keyLabelJa}>{note.nameJa}</span>
              <span className={style.keyLabelEn}>{note.nameEn}</span>
            </button>
          )
        })}

        <div className={style.blackKeyGroup}>
          {blackNotes.map((note) => {
            const isActive = note.key === selectedNoteKey
            const left = BLACK_KEY_POSITIONS[note.key] ?? 0
            return (
              <button
                key={note.key}
                type="button"
                style={{ left: `${left}px` }}
                className={`${style.blackKey} ${isActive ? style.active : ""}`}
                onClick={() => !disabled && onSelectNote(note)}
                disabled={disabled}
                title={`${note.nameJa} (${note.nameEn})`}
              >
                <span className={style.keyLabelJa}>{note.nameJa}</span>
                <span className={style.keyLabelEn}>{note.nameEn}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
