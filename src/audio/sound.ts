import { Howl, Howler } from 'howler'
import { BEAT } from '../config'

const names = ['signal_tune','bed_loop','tawa_sizzle_plate','projector_shh','bag_beep','shuttle_squeak','crowd_roar_cut','scissors_dryer','city_mashup','ticker','shing','buzzer','cha_ching','drumroll_stab','signal_reverse'] as const
export type Sound = typeof names[number]
const levels = { quiet: .16, full: .49, suspense: .12, off: 0 }
type Mode = keyof typeof levels

class RewindAudio {
  private samples = new Map<Sound, Howl>()
  private missing = new Set<Sound>()
  private ctx?: AudioContext
  private output?: GainNode
  private bed?: GainNode
  private noiseBuffer?: AudioBuffer
  private timer?: ReturnType<typeof setInterval>
  private nextBeat = 0
  private step = 0
  private mode: Mode = 'off'
  private enabled = true
  private started = false
  private active = true
  private playing = false
  epoch = 0

  unlock() {
    if (this.started) {
      void this.ctx?.resume().catch(() => {})
      return
    }
    this.started = true
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      this.ctx = new Audio()
      this.output = this.ctx.createGain()
      this.output.gain.value = this.enabled ? .62 : 0
      this.output.connect(this.ctx.destination)
      this.bed = this.ctx.createGain()
      this.bed.gain.value = 0
      this.bed.connect(this.output)
      this.noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
      const channel = this.noiseBuffer.getChannelData(0)
      for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      void this.ctx.resume().catch(() => {})
      void Howler.ctx?.resume().catch(() => {})
    } catch { /* Playback remains optional when Web Audio is unavailable. */ }
    for (const name of names) void this.load(name)
  }

  private async load(name: Sound) {
    try {
      let url: string
      if (window.__WRAP_NATIVE__) {
        const bundled = window.__REWIND_AUDIO__?.[name]
        if (!bundled) return
        url = bundled
      } else {
        url = new URL(`audio/${name}.mp3`, document.baseURI).href
        const response = await fetch(url, { method: 'HEAD' })
        if (!response.ok || !response.headers.get('content-type')?.includes('audio/')) return
      }
      const sample = new Howl({
        src: [url], format: ['mp3'], loop: name === 'bed_loop',
        volume: name === 'bed_loop' ? 0 : .65,
        onload: () => { if (name === 'bed_loop') this.updateBed() },
        onloaderror: () => { this.missing.add(name); if (name === 'bed_loop') this.updateBed() },
      })
      this.samples.set(name, sample)
    } catch { /* Use the synthesized sound. */ }
  }

  mute(muted: boolean) {
    this.enabled = !muted
    this.updateOutput()
  }

  setActive(active: boolean) {
    this.active = active
    this.updateOutput()
    this.updateBed()
    if (!active) for (const [name, sample] of this.samples) if (name !== 'bed_loop') sample.stop()
  }

  private updateOutput() {
    const on = this.active && this.enabled
    Howler.mute(!on)
    if (this.ctx && this.output) this.output.gain.setTargetAtTime(on ? .62 : 0, this.ctx.currentTime, .025)
  }

  setBed(mode: Mode) {
    this.mode = mode
    this.updateBed()
  }

  stop() {
    this.setBed('off')
    for (const [name, sample] of this.samples) if (name !== 'bed_loop') sample.stop()
  }

  private updateBed() {
    const sample = this.samples.get('bed_loop')
    const canPlayFile = sample?.state() === 'loaded' && !this.missing.has('bed_loop')
    const on = this.active && this.mode !== 'off'
    if (on && !this.playing) this.epoch = performance.now()
    this.playing = on
    if (canPlayFile && sample) {
      if (on && !sample.playing()) sample.play()
      if (!on && sample.playing()) sample.stop()
      if (on) sample.fade(sample.volume(), levels[this.mode], 240)
    }
    if (!this.ctx || !this.bed) return
    this.bed.gain.setTargetAtTime(on && !canPlayFile ? levels[this.mode] : 0, this.ctx.currentTime, .1)
    if (on && !canPlayFile && !this.timer) {
      this.nextBeat = this.ctx.currentTime + .04
      this.step = 0
      this.tick()
      this.timer = setInterval(() => this.tick(), 50)
    }
    if ((!on || canPlayFile) && this.timer) {
      clearInterval(this.timer)
      this.timer = undefined
    }
  }

  beatDuration(duration: number) {
    if (!this.epoch || !this.active || this.mode === 'off') return duration
    const phase = ((performance.now() - this.epoch + duration) % BEAT + BEAT) % BEAT
    return duration + (phase < BEAT / 2 ? -phase : BEAT - phase)
  }

  private tick() {
    if (!this.ctx || !this.bed) return
    if (this.nextBeat < this.ctx.currentTime - .2) this.nextBeat = this.ctx.currentTime + .02
    while (this.nextBeat < this.ctx.currentTime + .15) {
      const t = this.nextBeat
      const bass = [55,55,65.41,49][Math.floor(this.step / 4) % 4]
      if (this.mode !== 'suspense') {
        this.tone('sine',133,45,t,.22,.54,this.bed)
        this.noise(t+.25,.07,.10,9000,this.bed)
        if (this.step % 2) this.noise(t,.11,.11,1750,this.bed)
      }
      this.tone('triangle',bass,bass,t+.245,.21,.42,this.bed)
      if (this.step % 2 === 0) this.tone('triangle',bass * 4,bass * 4,t+.37,.09,.10,this.bed)
      this.nextBeat += BEAT / 1000
      this.step++
    }
  }

  play(name: Exclude<Sound, 'bed_loop'>) {
    if (!this.started || !this.active || !this.enabled) return
    const file = this.samples.get(name)
    if (file?.state() === 'loaded' && !this.missing.has(name)) { file.play(); return }
    if (!this.ctx || !this.output) return
    const t = this.ctx.currentTime + .008
    switch (name) {
      case 'signal_tune':
      case 'signal_reverse': {
        const forward = name === 'signal_tune'
        this.noise(t,.76,.23,forward ? 1500 : 4600)
        this.tone('sawtooth',forward?90:540,forward?880:75,t,.67,.14)
        this.tone('sine',1090,1090,t+.79,.34,.27)
        break
      }
      case 'tawa_sizzle_plate': this.noise(t,1.04,.28,4500); this.tone('sine',920,660,t+.55,.43,.18); break
      case 'projector_shh': for (let i=0;i<14;i++) this.noise(t+i*.071,.055,.19,1950); break
      case 'bag_beep': this.tone('square',780,780,t,.10,.14); this.tone('sine',1210,1210,t+.22,.47,.23); break
      case 'shuttle_squeak': this.noise(t,.18,.21,1100); this.tone('triangle',540,1400,t+.19,.20,.19); break
      case 'crowd_roar_cut': this.noise(t,1.22,.29,1000); this.tone('triangle',280,412,t+.14,.68,.14); break
      case 'scissors_dryer': this.noise(t,.75,.18,3200); for (let i=0;i<3;i++) this.noise(t+i*.21,.065,.32,8200); break
      case 'city_mashup': this.noise(t,.88,.21,670); this.tone('triangle',180,148,t,.65,.19); break
      case 'ticker': this.tone('square',440,380,t,.055,.09); break
      case 'shing': this.tone('sine',1320,1550,t,.28,.20); break
      case 'buzzer': this.tone('sawtooth',150,90,t,.33,.17); break
      case 'cha_ching': [880,1108,1320].forEach((f,i)=>this.tone('sine',f,f,t+i*.083,.33,.23)); break
      case 'drumroll_stab':
        for (let i=0;i<9;i++) this.noise(t+i*.055,.06,.08+i*.018,1350)
        this.tone('sawtooth',164,82,t+.51,.50,.29)
        break
    }
  }

  private tone(type: OscillatorType, from: number, to: number, t: number, duration: number, level: number, out = this.output) {
    if (!this.ctx || !out) return
    const osc = this.ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from,t)
    osc.frequency.exponentialRampToValueAtTime(to,t+duration)
    this.envelope(osc,osc,t,duration,level,out)
  }

  private noise(t: number, duration: number, level: number, frequency: number, out = this.output) {
    if (!this.ctx || !out || !this.noiseBuffer) return
    const source = this.ctx.createBufferSource()
    source.buffer = this.noiseBuffer
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = .65
    source.connect(filter)
    this.envelope(source,filter,t,duration,level,out)
  }

  private envelope(source: AudioScheduledSourceNode, node: AudioNode, t: number, duration: number, level: number, out: GainNode) {
    const env = this.ctx!.createGain()
    env.gain.setValueAtTime(.001,t)
    env.gain.linearRampToValueAtTime(level,t+.012)
    env.gain.exponentialRampToValueAtTime(.001,t+duration)
    node.connect(env)
    env.connect(out)
    source.onended = () => { source.disconnect(); node.disconnect(); env.disconnect() }
    source.start(t)
    source.stop(t+duration+.01)
  }
}

export const sound = new RewindAudio()
