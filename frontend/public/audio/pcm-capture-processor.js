class VinxaPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetFrames = 512;
    this.chunk = new Float32Array(this.targetFrames);
    this.offset = 0;
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;

    const frames = input[0].length;
    for (let frame = 0; frame < frames; frame += 1) {
      let mono = 0;
      for (let channel = 0; channel < input.length; channel += 1) mono += input[channel][frame] || 0;
      this.chunk[this.offset] = mono / input.length;
      this.offset += 1;

      if (this.offset === this.targetFrames) {
        const completed = new Int16Array(this.chunk.length);
        for (let index = 0; index < this.chunk.length; index += 1) {
          const sample = Math.max(-1, Math.min(1, this.chunk[index]));
          completed[index] = sample < 0 ? sample * 32768 : sample * 32767;
        }
        this.chunk = new Float32Array(this.targetFrames);
        this.offset = 0;
        this.port.postMessage(completed.buffer, [completed.buffer]);
      }
    }

    if (output && output[0]) output[0].fill(0);
    return true;
  }
}

registerProcessor("vinxa-pcm-capture", VinxaPcmCaptureProcessor);
