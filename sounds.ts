class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    delay = 0,
    gainPeak = 0.08,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tap(): void {
    this.tone(520, 0.06, 'triangle', 0, 0.04);
  }

  public like(): void {
    this.tone(587.33, 0.1, 'sine', 0, 0.06);
    this.tone(880, 0.14, 'sine', 0.055, 0.07);
  }

  public dislike(): void {
    this.tone(330, 0.09, 'triangle', 0, 0.05);
    this.tone(246.94, 0.12, 'triangle', 0.06, 0.045);
  }

  public messageSent(): void {
    this.tone(659.25, 0.08, 'sine', 0, 0.045);
    this.tone(987.77, 0.11, 'sine', 0.045, 0.04);
  }

  public envelopeReveal(): void {
    // Festive warm major-9th sleigh chime
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this.tone(n, 0.35, 'triangle', idx * 0.065, 0.06);
    });
  }

  public gameStarted(): void {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, idx) => {
      this.tone(n, 0.4, 'sine', idx * 0.08, 0.07);
    });
  }

  public success(): void {
    this.tone(523.25, 0.12, 'sine', 0, 0.055);
    this.tone(659.25, 0.16, 'sine', 0.07, 0.06);
  }

  public notification(): void {
    this.tone(880, 0.14, 'sine', 0, 0.065);
    this.tone(1318.51, 0.24, 'sine', 0.09, 0.07);
  }

  public error(): void {
    this.tone(220, 0.12, 'sawtooth', 0, 0.035);
    this.tone(185, 0.15, 'sawtooth', 0.08, 0.03);
  }
}

export const soundFX = new SoundEngine();
