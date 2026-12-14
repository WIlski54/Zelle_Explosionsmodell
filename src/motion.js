export const clamp01 = (value) => Math.max(0, Math.min(1, value));

export function smoothstep(start, end, value) {
  const t = clamp01((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

// Exakt integrierte, kritisch gedämpfte Feder (aus dem Projekt Honigbiene).
// Unabhängig von der Bildrate; behält das Tempo, wenn die Richtung umkehrt.
export class ProgressSpring {
  constructor(frequency = 13) {
    this.value = 0;
    this.velocity = 0;
    this.target = 0;
    this.frequency = frequency;
  }
  setTarget(value) { this.target = clamp01(value); }
  step(dt) {
    const delta = this.value - this.target;
    const c = this.velocity + this.frequency * delta;
    const decay = Math.exp(-this.frequency * Math.max(0, dt));
    this.value = this.target + (delta + c * dt) * decay;
    this.velocity = (this.velocity - this.frequency * c * dt) * decay;
    if (this.value < 0 || this.value > 1) {
      this.value = clamp01(this.value);
      this.velocity = 0;
    }
    if (Math.abs(this.value - this.target) < 0.00002 && Math.abs(this.velocity) < 0.0002) {
      this.value = this.target;
      this.velocity = 0;
    }
    return this.value;
  }
  reset(value = 0) { this.value = this.target = clamp01(value); this.velocity = 0; }
}
