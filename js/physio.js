// A small living body: heart, vessels, lungs, blood gases, temperature and the reflexes that tie them together.
// Simplified on purpose (lumped, first-order), with resting adult values. Good for learning cause and effect, not for medicine.
import { clamp } from './ui.js';
export const sat = p => {
  p = Math.max(1, p);
  return 1 / (1 + 23400 / (p ** 3 + 150 * p));
};
export class Body {
  constructor() {
    this.reset();
  }
  reset() {
    Object.assign(this, {
      t: 0,
      bv: 5.0,
      hr: 70,
      con: 1,
      tone: 1,
      ven: 1,
      rr: 13,
      tv: 0.5,
      met: 1,
      adr: 0,
      vagus: 1,
      fio2: 0.21,
      pb: 760,
      hb: 150,
      paco2: 40,
      pao2: 95,
      sao2: 0.975,
      map: 93,
      hco3: 24,
      lac: 1,
      temp: 37,
      env: 22,
      sweat: 0,
      skin: 1,
      ph: 7.4,
      co: 5,
      sv: 71,
      sys: 120,
      dia: 78,
      do2: 980,
      va: 4.5,
      ve: 6.5,
      bleed: 0,
      drip: 0,
      urine: 1,
      adh: 1,
      shunt: 0,
      resist: 1,
      tachy: 0,
      brady: 0,
      auto: { heart: 1, vessels: 1, lungs: 1, kidneys: 1, hormones: 1, skin: 1 },
      aware: 1,
      hrSet: 70,
      conSet: 1,
      toneSet: 1,
      rrSet: 13,
      tvSet: 0.5,
      adhSet: 1,
      adrSet: 0,
      sweatSet: 0,
    });
    return this;
  }
  step(dt) {
    this.t += dt;
    const a = this.auto,
      k = tau => 1 - Math.exp(-dt / tau),
      m = this.met - 1,
      set = 93 + (this.fright || 0) * 26 + m * 1.7 - (this.sleep || 0) * 9,
      e = clamp((set - this.map) / 93, -0.6, 0.8);
    if (a.hormones) this.adrSet = clamp(e > 0.12 ? (e - 0.12) * 2.6 : 0, 0, 1);
    this.adr += (Math.max(this.adrSet, this.fright || 0) - this.adr) * k(3);
    if (a.heart) {
      this.hrSet = clamp(
        70 + e * 235 + this.adr * 58 + m * 10.6 + (this.temp - 37) * 9 + Math.max(0, 0.92 - this.sao2) * 260 - (this.sleep || 0) * 12,
        38,
        198,
      );
      this.conSet = clamp(1 + e * 0.7 + this.adr * 0.55 + m * 0.055, 0.5, 2);
    }
    if (a.vessels) {
      this.toneSet = clamp(1 + e * 2.2 + this.adr * 0.1 - (this.sleep || 0) * 0.06, 0.35, 2.3);
      this.venSet = clamp(1 + e * 0.24 + this.adr * 0.06 + m * 0.018, 0.8, 1.22);
    } else this.venSet = 1 + (this.toneSet - 1) * 0.13;
    if (a.lungs) {
      const hyp = Math.max(0, 66 - this.pao2) * 0.46,
        ac = Math.max(0, 7.38 - this.ph) * 45;
      this.rrSet = clamp(13 + (this.paco2 - 40) * 0.9 + hyp + ac + m * 1.9 + this.adr * 6 - (this.sleep || 0) * 1.5, 5, 48);
      this.tvSet = clamp(0.5 + (this.paco2 - 40) * 0.028 + hyp * 0.026 + ac * 0.02 + m * 0.135, 0.25, 2.8);
    }
    if (a.kidneys) this.adhSet = clamp(1 + (5 - this.bv) * 1.5 + e * 1.2, 0.15, 3);
    if (a.skin) {
      const h = this.temp - 37;
      this.sweatSet = clamp(h * 1.15, 0, 1);
      this.skinSet = clamp(1 + h * 2.4 + m * 0.06, 0.25, 4);
    }
    this.hr += ((this.tachy || this.brady || this.hrSet) - this.hr) * k(1.6);
    this.con += (this.conSet - this.con) * k(2);
    this.tone += (this.toneSet - this.tone) * k(2.2);
    this.ven += ((this.venSet || 1) - this.ven) * k(3);
    this.rr += (this.rrSet - this.rr) * k(2.2);
    this.tv += (this.tvSet - this.tv) * k(2.2);
    this.adh += (this.adhSet - this.adh) * k(8);
    this.sweat += (this.sweatSet - this.sweat) * k(4);
    this.skin += ((this.skinSet || 1) - this.skin) * k(4);
    const pre = clamp((this.bv * this.ven - 3.05) / 1.95, 0.04, 1.5) ** 0.82,
      fill = this.hr > 115 ? clamp(1 - ((this.hr - 115) * 0.0036) / (1 + m * 0.12), 0.3, 1) : 1;
    this.sv = 71.5 * pre * this.con * fill * clamp(1.12 - this.map / 780, 0.7, 1.1);
    this.co = (this.hr * this.sv) / 1000;
    const dil = 1 / (1 + m * 0.115 + (this.skin - 1) * 0.1);
    this.svr = 18.3 * this.tone * dil;
    this.map += (clamp(this.co * this.svr + 2, 5, 220) - this.map) * k(1.1);
    this.pp = clamp((this.sv / 1.72) * clamp(this.map / 93, 0.5, 1.4) ** 0.3, 3, 110);
    this.sys = this.map + this.pp * 0.64;
    this.dia = this.map - this.pp * 0.36;
    const va = Math.max(0.25, this.rr * Math.max(0.02, this.tv - 0.15)) / this.resist,
      vco2 = 206 * this.met * (1 + (this.temp - 37) * 0.07);
    this.va = va;
    this.ve = this.rr * this.tv;
    this.paco2 += (clamp((0.863 * vco2) / va, 12, 130) - this.paco2) * k(6);
    const pA = this.fio2 * (this.pb - 47) - this.paco2 / 0.82;
    this.pao2 += (clamp(pA - 7 * Math.min(1, pA / 100) - this.shunt * (pA - 45), 14, 620) - this.pao2) * k(3);
    this.sao2 = sat(this.pao2);
    this.do2 = ((this.co * this.sao2 * 1.34 * this.hb) / 10) * 10;
    this.lac += (1 + clamp(((250 * this.met) / Math.max(60, this.do2) - (0.6 + Math.min(0.06, m * 0.01))) * 24, 0, 16) - this.lac) * k(26);
    this.hco3b ??= 24;
    this.hco3 += (this.hco3b - (this.lac - 1) - this.hco3) * k(8);
    this.ph = 6.1 + Math.log10(Math.max(1, this.hco3) / (0.0301 * this.paco2));
    this.urine = (clamp((this.map - 48) / 45, 0, 2.4) / Math.max(0.2, this.adh)) * 1.0;
    this.bv = clamp(this.bv + (dt / 60) * (this.drip - this.bleed - (this.urine - 1) * 0.02 - this.sweat * 0.03), 0.6, 7.5);
    const heat = this.met ** 0.86 - 1,
      loss = (((this.skin - 1) * (this.temp - this.env)) / 15) * 0.55 + this.sweat * 3.4 * (this.humid ? 0.25 : 1) + (22 - this.env) * 0.045;
    this.temp = clamp(this.temp + (dt / 60) * (heat * 0.3 - loss * 0.3) * (this.speedT || 1), 25, 43);
    const ok = this.map > 58 && this.sao2 > 0.68 && this.temp < 41.5 && this.temp > 30 && this.ph > 7;
    this.aware = clamp(this.aware + dt * (ok ? 0.12 : -(0.05 + Math.max(0, 58 - this.map) * 0.004 + Math.max(0, 0.68 - this.sao2) * 0.6)), 0, 1);
    return this;
  }
}
const g = (x, m, s, a) => a * Math.exp(-((x - m) ** 2) / (2 * s * s));
/* ECG lead II, phase 0..1, in millivolts */
export function ecg(p, o = {}) {
  p = ((p % 1) + 1) % 1;
  const w = o.wide ? 2.3 : 1;
  return (
    (o.noP ? 0 : g(p, 0.1, 0.021, 0.15)) +
    g(p, 0.212, 0.0075 * w, -0.12) +
    g(p, 0.235, 0.0095 * w, 1.15) +
    g(p, 0.26, 0.0085 * w, -0.26) +
    g(p, 0.47, 0.036 * (o.tw || 1), 0.3 * (o.t || 1)) +
    (o.st || 0) * (p > 0.27 && p < 0.44 ? 1 : 0)
  );
}
/* pressures and volumes through one beat for the heart lab, phase 0..1 */
export function wiggers(p, { sys = 120, dia = 80, edv = 120, esv = 50, la = 8 } = {}) {
  p = ((p % 1) + 1) % 1;
  const s = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  let lv, ao, vol, at, phase;
  const S0 = 0.24,
    AO = 0.29,
    EN = 0.56,
    IR = 0.64;
  if (p < 0.2) {
    phase = 'Atrial contraction';
    lv = la + 4 * Math.sin(Math.PI * clamp((p - 0.1) / 0.1, 0, 1));
    vol = edv - 18 * (1 - s(0.1, 0.2, p));
  } else if (p < AO) {
    phase = 'Isovolumetric contraction';
    lv = lerpS(la, dia, s(0.2, AO, p));
    vol = edv;
  } else if (p < EN) {
    phase = 'Ejection';
    const u = (p - AO) / (EN - AO);
    lv = dia + (sys - dia) * Math.sin(Math.PI * (0.08 + u * 0.8)) ** 0.9;
    vol = edv - (edv - esv) * s(0, 0.92, u);
  } else if (p < IR) {
    phase = 'Isovolumetric relaxation';
    lv = lerpS(dia + (sys - dia) * 0.36, 4, s(EN, IR, p));
    vol = esv;
  } else {
    phase = p < 0.8 ? 'Rapid filling' : 'Slow filling';
    const u = (p - IR) / (1 - IR);
    lv = 4 + (la - 4) * u;
    vol = esv + ((edv - 18 - esv) * (1 - Math.exp(-u * 4.2))) / (1 - Math.exp(-4.2));
  }
  if (p >= AO && p < EN) ao = lv - 2;
  else {
    const u = p < AO ? p + 1 : p,
      q = (u - EN) / (1 + AO - EN),
      top = dia + (sys - dia) * 0.4;
    ao = dia + (top - dia) * (1 - q) ** 1.25 + (q < 0.08 ? 5 * Math.sin((q / 0.08) * Math.PI) : 0);
  }
  at =
    la +
    (p < 0.2
      ? 3.5 * Math.sin(Math.PI * clamp((p - 0.08) / 0.12, 0, 1))
      : p < EN
        ? -3 + (5 * (p - 0.2)) / (EN - 0.2)
        : p < IR
          ? 2.5
          : 2.5 - 4 * s(IR, 0.74, p) + 1.5 * s(0.74, 1, p));
  return { lv, ao, vol, at, phase, mitral: p < 0.2 || p >= IR, aortic: p >= AO && p < EN };
}
const lerpS = (a, b, t) => a + (b - a) * t;
/* Hodgkin–Huxley squid axon, shifted to a −65 mV rest */
export class HH {
  constructor() {
    this.v = -65;
    this.m = 0.0529;
    this.h = 0.5961;
    this.n = 0.3177;
    this.gNa = 120;
    this.gK = 36;
    this.eNa = 50;
    this.eK = -77;
  }
  step(I, dt = 0.02) {
    const v = this.v,
      A = (x, y) => (Math.abs(x / y) < 1e-6 ? y : x / (1 - Math.exp(-x / y)));
    const am = 0.1 * A(v + 40, 10),
      bm = 4 * Math.exp(-(v + 65) / 18),
      ah = 0.07 * Math.exp(-(v + 65) / 20),
      bh = 1 / (1 + Math.exp(-(v + 35) / 10)),
      an = 0.01 * A(v + 55, 10),
      bn = 0.125 * Math.exp(-(v + 65) / 80);
    this.m += dt * (am * (1 - this.m) - bm * this.m);
    this.h += dt * (ah * (1 - this.h) - bh * this.h);
    this.n += dt * (an * (1 - this.n) - bn * this.n);
    this.iNa = this.gNa * this.m ** 3 * this.h;
    this.iK = this.gK * this.n ** 4;
    this.v += dt * (I - this.iNa * (v - this.eNa) - this.iK * (v - this.eK) - 0.3 * (v + 54.4));
    return this.v;
  }
}
export const nernst = (z, out, inn, T = 310) => ((1000 * 8.314 * T) / (z * 96485)) * Math.log(out / inn);
export const ghk = (P, o, i, T = 310) =>
  ((1000 * 8.314 * T) / 96485) * Math.log((P.k * o.k + P.na * o.na + P.cl * i.cl) / (P.k * i.k + P.na * i.na + P.cl * o.cl));
