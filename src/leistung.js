// Misst nach dem Start die Bildzeiten und urteilt einmal, ob das Gerät den Leuchteffekt flüssig schafft.
// melde(ms) gibt das Urteil ('gut' | 'schwach') genau in dem Aufruf zurück, in dem es fällt, sonst null.
export class Bildzeitmesser {
  constructor({ aufwaermen = 30, proben = 60, grenze = 34 } = {}) {
    Object.assign(this, { aufwaermen, proben, grenze });
    this.gesehen = 0;
    this.zeiten = [];
    this.urteil = null;
  }

  melde(ms) {
    if (this.urteil) return null;
    this.gesehen++;
    if (this.gesehen <= this.aufwaermen) return null;
    this.zeiten.push(ms);
    if (this.zeiten.length < this.proben) return null;
    const sortiert = [...this.zeiten].sort((a, b) => a - b);
    this.urteil = sortiert[Math.floor(sortiert.length / 2)] > this.grenze ? 'schwach' : 'gut';
    return this.urteil;
  }
}
