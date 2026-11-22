import {
  Button,
  ButtonGroup,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Slider,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@material-ui/core"
import { h } from "preact"
import { useCallback, useEffect, useMemo, useState } from "preact/hooks"
import {
  getCentDifference,
  getFrequencyForNote,
  getHzEquivalentForCents,
  Note,
  NOTES,
} from "../../utils/pitch"
import { Keyboard } from "./keyboard"
import * as style from "./style.module.css"

type Props = {
  updateOscillator: (frequency: number, shouldPlay: boolean) => void
}

type Mode = "manual" | "random"
type RangeUnit = "cents" | "hz"

function computeSliderBounds(
  targetFreq: number,
  unit: RangeUnit,
  rangeVal: number
) {
  if (unit === "cents") {
    const shiftCents = Math.random() * rangeVal
    const minFreq = targetFreq * Math.pow(2, -shiftCents / 1200)
    const maxFreq = minFreq * Math.pow(2, rangeVal / 1200)
    return { minFreq, maxFreq }
  } else {
    const shiftHz = Math.random() * rangeVal
    const minFreq = targetFreq - shiftHz
    const maxFreq = minFreq + rangeVal
    return { minFreq, maxFreq }
  }
}

function sliderPosToFreq(
  pos: number,
  minFreq: number,
  maxFreq: number
): number {
  const ratio = pos / 100
  const freq = (1 - ratio) * minFreq + ratio * maxFreq
  return Math.round(10 * freq) / 10
}

function UI({ updateOscillator }: Props) {
  const [mode, setMode] = useState<Mode>("manual")
  const [baseA4, setBaseA4] = useState<number>(440.0)

  // 範囲指定
  const [rangeUnit, setRangeUnit] = useState<RangeUnit>("cents")
  const [rangeCents, setRangeCents] = useState<number>(50)
  const [rangeHz, setRangeHz] = useState<number>(
    getHzEquivalentForCents(440, 50)
  )

  // 選択中の音
  const defaultNote = useMemo(
    () => NOTES.find((n) => n.key === "A4") ?? NOTES[9],
    []
  )
  const [selectedNote, setSelectedNote] = useState<Note>(defaultNote)

  // ランダムモードの状態
  const [isRandomTesting, setIsRandomTesting] = useState<boolean>(false)

  // 目標周波数
  const targetFreq = useMemo(() => {
    return getFrequencyForNote(baseA4, selectedNote.semitoneOffset)
  }, [baseA4, selectedNote])

  // スライダーの探索幅
  const activeRangeValue = rangeUnit === "cents" ? rangeCents : rangeHz
  const [sliderBounds, setSliderBounds] = useState(() =>
    computeSliderBounds(440, "cents", 50)
  )
  const [sliderPos, setSliderPos] = useState<number>(50)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)

  // 結果ダイアログ
  const [resultDialogOpen, setResultDialogOpen] = useState<boolean>(false)
  const [lastResult, setLastResult] = useState<{
    targetFreq: number
    answeredFreq: number
    diffHz: number
    diffCents: number
    note: Note
  } | null>(null)

  // スライダー境界の更新
  const resetSliderBoundsForNote = useCallback(
    (target: number, unit: RangeUnit, rangeVal: number) => {
      const bounds = computeSliderBounds(target, unit, rangeVal)
      setSliderBounds(bounds)
      setSliderPos(50)
      const initialFreq = sliderPosToFreq(50, bounds.minFreq, bounds.maxFreq)
      updateOscillator(initialFreq, false)
      setIsPlaying(false)
    },
    [updateOscillator]
  )

  // 音や基準周波数、範囲が変わったときに再計算
  useEffect(() => {
    resetSliderBoundsForNote(targetFreq, rangeUnit, activeRangeValue)
  }, [targetFreq, rangeUnit, activeRangeValue, resetSliderBoundsForNote])

  const currentFrequency = useMemo(() => {
    return sliderPosToFreq(sliderPos, sliderBounds.minFreq, sliderBounds.maxFreq)
  }, [sliderPos, sliderBounds])

  // 音階選択
  const handleSelectNote = useCallback(
    (note: Note) => {
      setSelectedNote(note)
    },
    []
  )

  // 再生/停止
  const handlePlayButtonClick = useCallback(() => {
    const play = !isPlaying
    setIsPlaying(play)
    updateOscillator(currentFrequency, play)
  }, [currentFrequency, isPlaying, updateOscillator])

  // スライダー操作
  const handleSliderChange = useCallback(
    (_: any, pos: number | number[]) => {
      if (typeof pos === "number") {
        setSliderPos(pos)
        const freq = sliderPosToFreq(
          pos,
          sliderBounds.minFreq,
          sliderBounds.maxFreq
        )
        if (isPlaying) {
          updateOscillator(freq, true)
        }
      }
    },
    [sliderBounds, isPlaying, updateOscillator]
  )

  // 決定ボタン
  const handleSubmit = useCallback(() => {
    updateOscillator(currentFrequency, false)
    setIsPlaying(false)

    const diffHz = Math.round((currentFrequency - targetFreq) * 10) / 10
    const diffCents = getCentDifference(targetFreq, currentFrequency)

    setLastResult({
      targetFreq,
      answeredFreq: currentFrequency,
      diffHz,
      diffCents,
      note: selectedNote,
    })
    setResultDialogOpen(true)
  }, [currentFrequency, targetFreq, selectedNote, updateOscillator])

  // 単位切替 (Hz <-> Cents)
  const handleUnitToggle = useCallback(
    (unit: RangeUnit) => {
      setRangeUnit(unit)
      if (unit === "cents") {
        setRangeCents(50)
      } else {
        const equivalentHz = getHzEquivalentForCents(targetFreq, 50)
        setRangeHz(equivalentHz)
      }
    },
    [targetFreq]
  )

  // ランダム出題開始
  const handleStartRandomTest = useCallback(() => {
    const randomNote = NOTES[Math.floor(Math.random() * NOTES.length)]
    setSelectedNote(randomNote)
    setIsRandomTesting(true)
    const target = getFrequencyForNote(baseA4, randomNote.semitoneOffset)
    resetSliderBoundsForNote(target, rangeUnit, activeRangeValue)
  }, [baseA4, rangeUnit, activeRangeValue, resetSliderBoundsForNote])

  // ツイートシェア
  const handleTweetShare = useCallback(() => {
    if (!lastResult) return
    const noteName = `${lastResult.note.nameJa} (${lastResult.note.nameEn})`
    const diffSign =
      lastResult.diffCents > 0
        ? `+${lastResult.diffCents}`
        : `${lastResult.diffCents}`
    const text = `【絶対音感テスト】私の『${noteName}（目標: ${lastResult.targetFreq}Hz）』は『${lastResult.answeredFreq}Hz』（誤差: ${diffSign}セント）でした！あなたも音感をテストしよう！`
    const url = window.location.href.split("?")[0]
    const hashtags = "絶対音感テスト,ピッチテスト"

    const usp = new URLSearchParams()
    usp.set("text", text)
    usp.set("url", url)
    usp.set("hashtags", hashtags)

    window.open(`https://twitter.com/intent/tweet?${usp}`, "_blank")
  }, [lastResult])

  // 次の挑戦
  const handleNextChallenge = useCallback(() => {
    setResultDialogOpen(false)
    if (mode === "random") {
      handleStartRandomTest()
    } else {
      resetSliderBoundsForNote(targetFreq, rangeUnit, activeRangeValue)
    }
  }, [mode, handleStartRandomTest, targetFreq, rangeUnit, activeRangeValue, resetSliderBoundsForNote])

  // 評価の算出
  const evalScore = useMemo(() => {
    if (!lastResult) return { label: "", className: "" }
    const absCents = Math.abs(lastResult.diffCents)
    if (absCents <= 5) {
      return { label: "★★★★★ 神の耳！完璧な絶対音感", className: style.perfect }
    } else if (absCents <= 15) {
      return { label: "★★★★☆ 素晴らしい！ほぼ完璧", className: style.great }
    } else if (absCents <= 30) {
      return { label: "★★★☆☆ 惜しい！かなり近い", className: style.good }
    } else {
      return { label: "★★☆☆☆ もう一息！練習あるのみ", className: style.tryAgain }
    }
  }, [lastResult])

  return (
    <div className={style.container}>
      <Typography variant="h5" component="h1" className={style.title}>
        ピッチテスト（絶対音感）
      </Typography>
      <Typography variant="body2" className={style.subtitle}>
        音を聴いて正しいピッチ（周波数）を当てよう！
      </Typography>

      {/* モード切替タブ */}
      <div className={style.modeTabs}>
        <Tabs
          value={mode}
          onChange={(_: any, newMode: Mode) => {
            setMode(newMode)
            setIsRandomTesting(false)
          }}
          indicatorColor="primary"
          textColor="primary"
          centered
        >
          <Tab value="manual" label="マニュアルモード" />
          <Tab value="random" label="ランダムモード" />
        </Tabs>
      </div>

      {/* 設定エリア（マニュアル・ランダム両方で設定可能） */}
      <div className={style.settingsCard}>
        <div className={style.settingsRow}>
          <Typography variant="body2">基準A4周波数:</Typography>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ButtonGroup size="small">
              <Button
                variant={baseA4 === 440 ? "contained" : "outlined"}
                color="primary"
                onClick={() => setBaseA4(440.0)}
              >
                440Hz
              </Button>
              <Button
                variant={baseA4 === 442 ? "contained" : "outlined"}
                color="primary"
                onClick={() => setBaseA4(442.0)}
              >
                442Hz
              </Button>
            </ButtonGroup>
            <TextField
              type="number"
              size="small"
              variant="outlined"
              style={{ width: 85 }}
              value={baseA4}
              inputProps={{ step: 0.1, min: 400, max: 480 }}
              onChange={(e: any) => {
                const val = parseFloat(e.target.value)
                if (!isNaN(val)) setBaseA4(val)
              }}
            />
          </div>
        </div>

        <div className={style.settingsRow}>
          <Typography variant="body2">探索範囲（難易度）:</Typography>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className={style.unitToggle}>
              <ButtonGroup size="small">
                <Button
                  variant={rangeUnit === "cents" ? "contained" : "outlined"}
                  color="primary"
                  onClick={() => handleUnitToggle("cents")}
                >
                  セント
                </Button>
                <Button
                  variant={rangeUnit === "hz" ? "contained" : "outlined"}
                  color="primary"
                  onClick={() => handleUnitToggle("hz")}
                >
                  周波数(Hz)
                </Button>
              </ButtonGroup>
            </div>
            {rangeUnit === "cents" ? (
              <TextField
                type="number"
                size="small"
                variant="outlined"
                style={{ width: 85 }}
                value={rangeCents}
                inputProps={{ step: 5, min: 10, max: 200 }}
                helperText="cents"
                onChange={(e: any) => {
                  const val = parseFloat(e.target.value)
                  if (!isNaN(val)) setRangeCents(val)
                }}
              />
            ) : (
              <TextField
                type="number"
                size="small"
                variant="outlined"
                style={{ width: 85 }}
                value={rangeHz}
                inputProps={{ step: 0.5, min: 1, max: 50 }}
                helperText="Hz"
                onChange={(e: any) => {
                  const val = parseFloat(e.target.value)
                  if (!isNaN(val)) setRangeHz(val)
                }}
              />
            )}
          </div>
        </div>

        {mode === "random" && !isRandomTesting && (
          <div style={{ marginTop: 12, textAlign: "center" }}>
            <Button
              variant="contained"
              color="primary"
              fullWidth
              onClick={handleStartRandomTest}
            >
              出題スタート！
            </Button>
          </div>
        )}
      </div>

      {/* 鍵盤UI (12半音) */}
      <Typography variant="caption" style={{ textAlign: "center", color: "#666" }}>
        {mode === "manual"
          ? "鍵盤をタップしてテストしたい音を選択してください"
          : isRandomTesting
          ? "出題中の音階"
          : "「出題スタート」を押すとランダムに音が出題されます"}
      </Typography>
      <Keyboard
        selectedNoteKey={selectedNote.key}
        onSelectNote={handleSelectNote}
        disabled={mode === "random"}
      />

      {/* 現在のテスト対象 */}
      <div className={style.currentInfo}>
        <Typography variant="caption" color="textSecondary">
          ターゲット音階
        </Typography>
        <div className={style.targetNoteDisplay}>
          {selectedNote.nameJa}（{selectedNote.nameEn}）
        </div>
        {mode === "manual" && (
          <Typography variant="caption" color="textSecondary">
            正解ピッチ: {targetFreq} Hz
          </Typography>
        )}
        {mode === "random" && isRandomTesting && (
          <Typography variant="caption" color="primary">
            ※耳で聴いて正しいピッチに合わせてください
          </Typography>
        )}
      </div>

      {/* スライダー */}
      <div className={style.sliderContainer}>
        <Slider
          value={sliderPos}
          onChange={handleSliderChange}
          aria-labelledby="continuous-slider"
          disabled={mode === "random" && !isRandomTesting}
        />
      </div>

      {/* 操作ボタン */}
      <div className={style.btnList}>
        <Button
          variant="contained"
          color={isPlaying ? "secondary" : "default"}
          onClick={handlePlayButtonClick}
          disabled={mode === "random" && !isRandomTesting}
        >
          {isPlaying ? "停止" : "再生"}
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={handleSubmit}
          disabled={mode === "random" && !isRandomTesting}
        >
          決定！
        </Button>
      </div>

      <Typography className={style.repo} variant="caption">
        ※消音モードをオフにしてください
      </Typography>
      <Typography className={style.repo} variant="caption">
        <Link href="https://github.com/hashedhyphen/pitch-test" target="_blank" rel="noopener">
          GitHub Repo (Original: @hashedhyphen)
        </Link>
      </Typography>

      {/* 結果表示ダイアログ */}
      <Dialog
        open={resultDialogOpen}
        onClose={() => setResultDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle style={{ textAlign: "center" }}>判定結果</DialogTitle>
        <DialogContent>
          {lastResult && (
            <div className={style.resultContent}>
              <Typography variant="h6">
                音階: {lastResult.note.nameJa}（{lastResult.note.nameEn}）
              </Typography>
              <div className={`${style.resultScore} ${evalScore.className}`}>
                {evalScore.label}
              </div>
              <div className={style.resultDetails}>
                <div>目標周波数: <strong>{lastResult.targetFreq} Hz</strong></div>
                <div>あなたの回答: <strong>{lastResult.answeredFreq} Hz</strong></div>
                <div>
                  誤差: <strong>
                    {lastResult.diffHz > 0 ? `+${lastResult.diffHz}` : lastResult.diffHz} Hz
                  </strong> (
                  <strong>
                    {lastResult.diffCents > 0 ? `+${lastResult.diffCents}` : lastResult.diffCents} セント
                  </strong>)
                </div>
              </div>
            </div>
          )}
        </DialogContent>
        <DialogActions style={{ justifyContent: "center", paddingBottom: 16 }}>
          <Button
            variant="contained"
            color="primary"
            onClick={handleNextChallenge}
          >
            {mode === "random" ? "次の問題へ" : "もう一度挑戦"}
          </Button>
          <Button
            variant="outlined"
            color="primary"
            onClick={handleTweetShare}
          >
            Xでシェア
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default UI
