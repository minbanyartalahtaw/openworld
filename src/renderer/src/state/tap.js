const size = 1600

globalThis.registerProcessor('tap', class extends globalThis.AudioWorkletProcessor {
  sound = new Float32Array(size)
  filled = 0

  process([[samples]]) {
    for (const sample of samples ?? []) {
      this.sound[this.filled++] = sample
      if (this.filled < size) continue
      this.port.postMessage(this.sound)
      this.sound = new Float32Array(size)
      this.filled = 0
    }
    return true
  }
})
