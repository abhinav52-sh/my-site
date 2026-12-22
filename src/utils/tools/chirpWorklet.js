// Runs on the audio thread. Collects the microphone's 128-sample blocks
// into chunks and posts them to the page, where the chirp receiver runs.
// Loaded as its own file (not a Blob URL) so the site's script-src 'self'
// policy allows it. Keep it free of imports.

const CHUNK = 2048;

class ChirpTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(CHUNK);
    this.n = 0;
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i += 1) {
        this.buf[this.n] = ch[i];
        this.n += 1;
        if (this.n === CHUNK) {
          this.port.postMessage(this.buf, [this.buf.buffer]);
          this.buf = new Float32Array(CHUNK);
          this.n = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor('chirp-tap', ChirpTap);
