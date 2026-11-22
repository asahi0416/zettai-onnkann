import { Component, h } from "preact"
import UI from "./ui"

class App extends Component {
  private audioCtx: AudioContext | null = null
  private oscillator: OscillatorNode | null = null
  private gainNode: GainNode | null = null
  private isStarted = false

  private ensureAudio = () => {
    if (!this.audioCtx) {
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext
      this.audioCtx = new AudioContextClass()
    }

    if (!this.oscillator || !this.gainNode) {
      const audioCtx = this.audioCtx
      const oscillator = audioCtx.createOscillator()
      const gainNode = audioCtx.createGain()

      oscillator.type = "sine"
      gainNode.gain.setValueAtTime(0, audioCtx.currentTime)

      oscillator.connect(gainNode)
      gainNode.connect(audioCtx.destination)

      this.oscillator = oscillator
      this.gainNode = gainNode
    }

    if (!this.isStarted && this.oscillator) {
      try {
        this.oscillator.start()
        this.isStarted = true
      } catch (e) {
        console.warn("Oscillator start error:", e)
      }
    }

    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume()
    }
  }

  updateOscillator = (frequency: number, shouldPlay: boolean) => {
    if (shouldPlay) {
      this.ensureAudio()
    }

    const audioCtx = this.audioCtx
    const oscillator = this.oscillator
    const gainNode = this.gainNode

    if (!audioCtx || !oscillator || !gainNode) {
      return
    }

    if (shouldPlay && audioCtx.state === "suspended") {
      audioCtx.resume()
    }

    const now = audioCtx.currentTime

    // 周波数を即座に更新
    try {
      oscillator.frequency.cancelScheduledValues(now)
      oscillator.frequency.setValueAtTime(frequency, now)
    } catch {
      oscillator.frequency.value = frequency
    }

    // 音量のフェードイン・フェードアウト (0.25)
    try {
      gainNode.gain.cancelScheduledValues(now)
      gainNode.gain.setValueAtTime(gainNode.gain.value, now)
      const targetGain = shouldPlay ? 0.25 : 0
      gainNode.gain.linearRampToValueAtTime(targetGain, now + 0.03)
    } catch {
      gainNode.gain.value = shouldPlay ? 0.25 : 0
    }
  }

  render() {
    return (
      <div id="app">
        <UI updateOscillator={this.updateOscillator} />
      </div>
    )
  }
}

export default App
