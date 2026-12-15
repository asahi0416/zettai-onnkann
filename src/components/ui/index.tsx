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
  baseA4ToCents,
  BASE_STANDARD_A4,
  centsToBaseA4,
  getCentDifference,
  getFrequencyForNote,
  MAX_BASE_CENTS,
  MAX_BASE_HZ,
  MIN_BASE_CENTS,
  MIN_BASE_HZ,
  Note,
  NOTES,
} from "../../utils/pitch"
import { Keyboard } from "./keyboard"
import * as style from "./style.module.css"

type Props = {
  updateOscillator: (frequency: number, shouldPlay: boolean) => void
}

type Mode = "manual" | "random"
type PitchUnit = "hz" | "cents"
type Difficulty = "easy" | "normal" | "hard" | "expert"

const DIFFICULTY_CONFIG: Record<
  Difficulty,
  {
    label: string
    rangeCents: number
    stepCents: number
    steps: number
    desc: string
  }
> = {
  easy: {
    label: "かんたん",
    rangeCents: 100,
    stepCents: 10,
    steps: 10,
    desc: "10セント刻み（11段階）",
  },
  normal: {
    label: "ふつう",
    rangeCents: 50,
    stepCents: 5,
    steps: 10,
    desc: "5セント刻み（11段階）",
  },
  hard: {
    label: "むずかしい",
    rangeCents: 20,
    stepCents: 2,
    steps: 10,
    desc: "2セント刻み（11段階）",
  },
  expert: {
    label: "激ムズ",
    rangeCents: 10,
    stepCents: 1,
    steps: 10,
    desc: "1セント刻み（11段階）",
  },
}

// スライダーの探索範囲を計算（正解が目盛りのいずれかに必ず一致するように配置）
function computeSliderConfig(
  targetFreq: number,
  stepCents: number,
  steps: number
) {
  const initialPos = Math.floor(steps / 2)
  // 初期位置と異なる目盛り（0〜steps）に正解をランダム配置
  const candidates: number[] = []
  for (let i = 0; i <= steps; i++) {
    if (i !== initialPos) candidates.push(i)
  }
  const correctIndex = candidates[Math.floor(Math.random() * candidates.length)]
  const minFreq = targetFreq * Math.pow(2, (-correctIndex * stepCents) / 1200)
  const maxFreq =
    targetFreq * Math.pow(2, ((steps - correctIndex) * stepCents) / 1200)
  return { targetFreq, correctIndex, stepCents, minFreq, maxFreq }
}

function sliderPosToFreq(
  pos: number,
  config: { targetFreq: number; correctIndex: number; stepCents: number }
): number {
  const diffCents = (pos - config.correctIndex) * config.stepCents
  const freq = config.targetFreq * Math.pow(2, diffCents / 1200)
  return Math.round(freq * 100) / 100
}

function UI({ updateOscillator }: Props) {
  const [mode, setMode] = useState<Mode>("manual")

  // 基準周波数の設定モード（Hz指定 or セント指定）
  const [pitchUnit, setPitchUnit] = useState<PitchUnit>("hz")
  const [baseA4, setBaseA4] = useState<number>(BASE_STANDARD_A4) // 440.0
  const [baseCents, setBaseCents] = useState<number>(0.0) // 0.0

  // 難易度設定（デフォルト: かんたん / 200c）
  const [difficulty, setDifficulty] = useState<Difficulty>("easy")
  const currentDiffConfig = DIFFICULTY_CONFIG[difficulty]

  // 選択中の音
  const defaultNote = useMemo(
    () => NOTES.find((n) => n.key === "A4") ?? NOTES[9],
    []
  )
  const [selectedNote, setSelectedNote] = useState<Note>(defaultNote)

  // ランダムモードの状態
  const [isRandomTesting, setIsRandomTesting] = useState<boolean>(false)

  // 目標周波数 (12平均律)
  const targetFreq = useMemo(() => {
    return getFrequencyForNote(baseA4, selectedNote.semitoneOffset)
  }, [baseA4, selectedNote])

  // スライダー境界
  const [sliderConfig, setSliderConfig] = useState(() =>
    computeSliderConfig(
      440,
      currentDiffConfig.stepCents,
      currentDiffConfig.steps
    )
  )
  const [sliderPos, setSliderPos] = useState<number>(
    Math.floor(currentDiffConfig.steps / 2)
  )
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

  // 基準周波数や音階、難易度が変わったときにスライダーをリセット
  const resetSliderBoundsForNote = useCallback(
    (target: number, stepCents: number, steps: number) => {
      const cfg = computeSliderConfig(target, stepCents, steps)
      const initialPos = Math.floor(steps / 2)
      setSliderConfig(cfg)
      setSliderPos(initialPos)
      const initialFreq = sliderPosToFreq(initialPos, cfg)
      updateOscillator(initialFreq, false)
      setIsPlaying(false)
    },
    [updateOscillator]
  )

  useEffect(() => {
    resetSliderBoundsForNote(
      targetFreq,
      currentDiffConfig.stepCents,
      currentDiffConfig.steps
    )
  }, [
    targetFreq,
    currentDiffConfig.stepCents,
    currentDiffConfig.steps,
    resetSliderBoundsForNote,
  ])

  const currentFrequency = useMemo(() => {
    return sliderPosToFreq(sliderPos, sliderConfig)
  }, [sliderPos, sliderConfig])

  // 1目盛りあたりの概算Hz
  const approxStepHz = useMemo(() => {
    const diff =
      (sliderConfig.maxFreq - sliderConfig.minFreq) / currentDiffConfig.steps
    return Math.round(diff * 100) / 100
  }, [sliderConfig, currentDiffConfig.steps])

  // 基準ピッチ: Hz変更時
  const handleBaseHzChange = useCallback((hz: number) => {
    const clampedHz = Math.min(MAX_BASE_HZ, Math.max(MIN_BASE_HZ, Math.round(hz * 10) / 10))
    setBaseA4(clampedHz)
    setBaseCents(baseA4ToCents(clampedHz))
  }, [])

  // 基準ピッチ: セント変更時
  const handleBaseCentsChange = useCallback((cents: number) => {
    const clampedCents = Math.min(MAX_BASE_CENTS, Math.max(MIN_BASE_CENTS, Math.round(cents * 10) / 10))
    setBaseCents(clampedCents)
    setBaseA4(centsToBaseA4(clampedCents))
  }, [])

  // 単位切替ボタン (Hz <-> セント)
  const handleUnitToggle = useCallback((unit: PitchUnit) => {
    setPitchUnit(unit)
  }, [])

  // 難易度切替
  const handleDifficultyChange = useCallback((newDiff: Difficulty) => {
    setDifficulty(newDiff)
  }, [])

  // 音階選択
  const handleSelectNote = useCallback(
    (note: Note) => {
      setSelectedNote(note)
      // 鍵盤クリック時に該当音をポーンとプレビュー再生
      const freq = getFrequencyForNote(baseA4, note.semitoneOffset)
      updateOscillator(freq, true)
      setTimeout(() => {
        if (!isPlaying) {
          updateOscillator(freq, false)
        }
      }, 350)
    },
    [baseA4, isPlaying, updateOscillator]
  )

  // 再生/停止
  const handlePlayButtonClick = useCallback(() => {
    const play = !isPlaying
    setIsPlaying(play)
    updateOscillator(currentFrequency, play)
  }, [currentFrequency, isPlaying, updateOscillator])

  // スライダー操作（移動・クリック時）
  const handleSliderChange = useCallback(
    (_: any, pos: number | number[]) => {
      if (typeof pos === "number") {
        setSliderPos(pos)
        const freq = sliderPosToFreq(pos, sliderConfig)
        // スライド移動・クリック時に即座に音を鳴らす
        updateOscillator(freq, true)
      }
    },
    [sliderConfig, updateOscillator]
  )

  // スライダー操作終了（マウスアップ・指を離したとき）
  const handleSliderChangeCommitted = useCallback(
    (_: any, pos: number | number[]) => {
      if (typeof pos === "number") {
        const freq = sliderPosToFreq(pos, sliderConfig)
        // 「再生」ボタンがOFFなら、離したときに音を止める
        if (!isPlaying) {
          updateOscillator(freq, false)
        }
      }
    },
    [sliderConfig, isPlaying, updateOscillator]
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

  // ランダム出題開始
  const handleStartRandomTest = useCallback(() => {
    const randomNote = NOTES[Math.floor(Math.random() * NOTES.length)]
    setSelectedNote(randomNote)
    setIsRandomTesting(true)
    const target = getFrequencyForNote(baseA4, randomNote.semitoneOffset)
    resetSliderBoundsForNote(
      target,
      currentDiffConfig.stepCents,
      currentDiffConfig.steps
    )
  }, [
    baseA4,
    currentDiffConfig.stepCents,
    currentDiffConfig.steps,
    resetSliderBoundsForNote,
  ])

  // ツイートシェア
  const handleTweetShare = useCallback(() => {
    if (!lastResult) return
    const noteName = `${lastResult.note.nameJa} (${lastResult.note.nameEn})`
    const diffSign =
      lastResult.diffCents > 0
        ? `+${lastResult.diffCents}`
        : `${lastResult.diffCents}`
    const text = `【絶対音感テスト】難易度[${currentDiffConfig.label}] 私の『${noteName}（目標: ${lastResult.targetFreq}Hz）』は『${lastResult.answeredFreq}Hz』（誤差: ${diffSign}セント）でした！あなたも音感をテストしよう！`
    const url = window.location.href.split("?")[0]
    const hashtags = "絶対音感テスト,ピッチテスト"

    const usp = new URLSearchParams()
    usp.set("text", text)
    usp.set("url", url)
    usp.set("hashtags", hashtags)

    window.open(`https://twitter.com/intent/tweet?${usp}`, "_blank")
  }, [lastResult, currentDiffConfig])

  // 次の挑戦
  const handleNextChallenge = useCallback(() => {
    setResultDialogOpen(false)
    if (mode === "random") {
      handleStartRandomTest()
    } else {
      resetSliderBoundsForNote(
        targetFreq,
        currentDiffConfig.stepCents,
        currentDiffConfig.steps
      )
    }
  }, [
    mode,
    handleStartRandomTest,
    targetFreq,
    currentDiffConfig.stepCents,
    currentDiffConfig.steps,
    resetSliderBoundsForNote,
  ])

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

      {/* 設定エリア */}
      <div className={style.settingsCard}>
        {/* 基準周波数の指定 */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <Typography variant="subtitle2" style={{ fontWeight: 600 }}>
            基準周波数の指定（440Hz基準 ±50セント）
          </Typography>
          <ButtonGroup size="small">
            <Button
              variant={pitchUnit === "hz" ? "contained" : "outlined"}
              color="primary"
              onClick={() => handleUnitToggle("hz")}
            >
              周波数 (Hz)
            </Button>
            <Button
              variant={pitchUnit === "cents" ? "contained" : "outlined"}
              color="primary"
              onClick={() => handleUnitToggle("cents")}
            >
              セント (cent)
            </Button>
          </ButtonGroup>
        </div>

        {pitchUnit === "hz" ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <ButtonGroup size="small">
                <Button
                  variant={baseA4 === 440 ? "contained" : "outlined"}
                  color="primary"
                  onClick={() => handleBaseHzChange(440.0)}
                >
                  440Hz
                </Button>
                <Button
                  variant={baseA4 === 442 ? "contained" : "outlined"}
                  color="primary"
                  onClick={() => handleBaseHzChange(442.0)}
                >
                  442Hz
                </Button>
              </ButtonGroup>
              <TextField
                type="number"
                size="small"
                variant="outlined"
                style={{ width: 100 }}
                value={baseA4}
                inputProps={{ step: 0.1, min: MIN_BASE_HZ, max: MAX_BASE_HZ }}
                helperText="Hz"
                onChange={(e: any) => {
                  const val = parseFloat(e.target.value)
                  if (!isNaN(val)) handleBaseHzChange(val)
                }}
              />
              <Typography variant="caption" color="textSecondary" style={{ marginLeft: "auto" }}>
                セント換算: <strong>{baseCents > 0 ? `+${baseCents}` : baseCents} cent</strong>
              </Typography>
            </div>
            <Slider
              value={baseA4}
              min={MIN_BASE_HZ}
              max={MAX_BASE_HZ}
              step={0.1}
              onChange={(_: any, val: number | number[]) => {
                if (typeof val === "number") handleBaseHzChange(val)
              }}
            />
          </div>
        ) : (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <ButtonGroup size="small">
                <Button
                  variant={baseCents === -50 ? "contained" : "outlined"}
                  onClick={() => handleBaseCentsChange(-50)}
                >
                  -50c
                </Button>
                <Button
                  variant={baseCents === 0 ? "contained" : "outlined"}
                  color="primary"
                  onClick={() => handleBaseCentsChange(0)}
                >
                  0c (440Hz)
                </Button>
                <Button
                  variant={baseCents === 50 ? "contained" : "outlined"}
                  onClick={() => handleBaseCentsChange(50)}
                >
                  +50c
                </Button>
              </ButtonGroup>
              <TextField
                type="number"
                size="small"
                variant="outlined"
                style={{ width: 100 }}
                value={baseCents}
                inputProps={{ step: 0.5, min: MIN_BASE_CENTS, max: MAX_BASE_CENTS }}
                helperText="cent"
                onChange={(e: any) => {
                  const val = parseFloat(e.target.value)
                  if (!isNaN(val)) handleBaseCentsChange(val)
                }}
              />
              <Typography variant="caption" color="textSecondary" style={{ marginLeft: "auto" }}>
                周波数換算: <strong>{baseA4} Hz</strong>
              </Typography>
            </div>
            <Slider
              value={baseCents}
              min={MIN_BASE_CENTS}
              max={MAX_BASE_CENTS}
              step={0.5}
              onChange={(_: any, val: number | number[]) => {
                if (typeof val === "number") handleBaseCentsChange(val)
              }}
            />
          </div>
        )}

        {/* 難易度設定 */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid #e0e0e0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <Typography variant="subtitle2" style={{ fontWeight: 600 }}>
              難易度（スライダー探索幅）
            </Typography>
            <Typography variant="caption" color="textSecondary">
              {currentDiffConfig.desc}
            </Typography>
          </div>
          <ButtonGroup size="small" fullWidth>
            {(Object.keys(DIFFICULTY_CONFIG) as Difficulty[]).map((diffKey) => {
              const cfg = DIFFICULTY_CONFIG[diffKey]
              const isActive = difficulty === diffKey
              return (
                <Button
                  key={diffKey}
                  variant={isActive ? "contained" : "outlined"}
                  color={isActive ? "primary" : "default"}
                  onClick={() => handleDifficultyChange(diffKey)}
                >
                  {cfg.label} ({cfg.rangeCents}c)
                </Button>
              )
            })}
          </ButtonGroup>
        </div>

        {mode === "random" && !isRandomTesting && (
          <div style={{ marginTop: 14, textAlign: "center" }}>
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

      {/* スライダーエリア */}
      <div className={style.sliderContainer}>
        {/* 現在のスライダー幅と1目盛りのセント数目安表示 */}
        <Typography
          variant="caption"
          style={{ display: "block", textAlign: "center", color: "#444", marginBottom: 6, fontWeight: 500 }}
        >
          スライダー全幅: <strong>{currentDiffConfig.rangeCents} セント</strong>（<strong>{currentDiffConfig.steps + 1}段階</strong> / 1目盛り: <strong>{currentDiffConfig.stepCents} セント</strong>・約 {approxStepHz} Hz）
        </Typography>
        <Slider
          value={sliderPos}
          min={0}
          max={currentDiffConfig.steps}
          step={1}
          marks
          onChange={handleSliderChange}
          onChangeCommitted={handleSliderChangeCommitted}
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
                <div>難易度: <strong>{currentDiffConfig.label}（幅 {currentDiffConfig.rangeCents} セント）</strong></div>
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
