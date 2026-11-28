import type { Page } from '@playwright/test'

type AudioRecord = {
  contexts: number
  /** Each source start in call order: its context and, for an oscillator, its pitch. */
  starts: { context: number; frequency: number | null }[]
  readPeak?: (milliseconds: number) => Promise<number>
}
type AudioWindow = Window & { consoleAudio: AudioRecord }

/** The fundamental each cue starts, so a recorded pitch names the cue that played it. */
const signatures = {
  select: 1975.5, error: 466.16, toggleOn: 2637, loaderIntro: 988, loaderBurst: 110, intro: 587.33, start: 146.83,
} as const
export type RecordedCue = keyof typeof signatures

/** Records every AudioContext, every source start and the output peak. Call before the first navigation. */
export async function recordConsoleAudio(page: Page) {
  await page.addInitScript(() => {
    const record: AudioRecord = { contexts: 0, starts: [] }
    ;(window as unknown as AudioWindow).consoleAudio = record
    const ids = new WeakMap<BaseAudioContext, number>()
    const NativeContext = window.AudioContext
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: class extends NativeContext {
        constructor(options?: AudioContextOptions) {
          super(options)
          ids.set(this, ++record.contexts)
        }
      },
    })
    const start = AudioScheduledSourceNode.prototype.start
    AudioScheduledSourceNode.prototype.start = function (this: AudioScheduledSourceNode, ...args: unknown[]) {
      record.starts.push({ context: ids.get(this.context) ?? 0, frequency: this instanceof OscillatorNode ? this.frequency.value : null })
      return Reflect.apply(start, this, args)
    } as typeof start
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const connected = Reflect.apply(connect, this, args)
      if (this instanceof DynamicsCompressorNode && args[0] instanceof AudioDestinationNode) {
        const probe = this.context.createScriptProcessor(2048, 2, 2)
        Reflect.apply(connect, this, [probe])
        Reflect.apply(connect, probe, [args[0]])
        record.readPeak = milliseconds => new Promise(resolve => {
          let peak = 0
          let frames = 0
          probe.onaudioprocess = event => {
            for (let channel = 0; channel < event.inputBuffer.numberOfChannels; channel++) {
              for (const value of event.inputBuffer.getChannelData(channel)) peak = Math.max(peak, Math.abs(value))
            }
            frames += event.inputBuffer.length
            if (frames / event.inputBuffer.sampleRate * 1000 < milliseconds) return
            probe.onaudioprocess = null
            resolve(peak)
          }
        })
      }
      return connected
    } as typeof connect
  })
}

export async function readConsoleAudio(page: Page) {
  const { contexts, starts } = await page.evaluate(() => {
    const { contexts, starts } = (window as unknown as AudioWindow).consoleAudio
    return { contexts, starts }
  })
  const cues: RecordedCue[] = []
  for (const { frequency } of starts) {
    const cue = (Object.keys(signatures) as RecordedCue[]).find(name => frequency !== null && Math.abs(signatures[name] - frequency) < .01)
    if (cue && cues.at(-1) !== cue) cues.push(cue)
  }
  return { contexts, starts: starts.length, startContexts: [...new Set(starts.map(start => start.context))], cues }
}

/** The loudest output sample over the next `milliseconds`. */
export function readConsolePeak(page: Page, milliseconds: number) {
  return page.evaluate(duration => (window as unknown as AudioWindow).consoleAudio.readPeak!(duration), milliseconds)
}
