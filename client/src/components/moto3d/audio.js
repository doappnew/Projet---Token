// Sons de Moto Rush, synthétisés en direct avec Web Audio (aucun enregistrement, aucun fichier externe).
// Moteur : deux oscillateurs + sous-grave + saturation, boîte à 5 rapports (le régime monte puis retombe au changement de rapport).
const GEARS = [0, 28, 60, 98, 142, 200, 270]; // km/h de début de chaque rapport 1 à 5 (la dernière valeur est la borne haute du 5e)
export function createMotoAudio() {
  let ctx = null, master = null, muted = false, eng = null, wind = null, brk = null, turbo = null, gear = 1, rpmS = 0.15, thr = 0;
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const curve = (k) => { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); } return c; };
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    // moteur
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sawtooth';
    const g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain(); g1.gain.value = 0.5; g2.gain.value = 0.35; g3.gain.value = 0.18;
    const ws = ctx.createWaveShaper(); ws.curve = curve(6); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4;
    const am = ctx.createGain(); am.gain.value = 0.85; const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 20; lfoG.gain.value = 0.15; lfo.connect(lfoG); lfoG.connect(am.gain);
    const out = ctx.createGain(); out.gain.value = 0;
    o1.connect(g1); o2.connect(g2); o3.connect(g3); g1.connect(ws); g2.connect(ws); g3.connect(ws); ws.connect(lp); lp.connect(am); am.connect(out); out.connect(master);
    [o1, o2, o3, lfo].forEach((o) => o.start());
    eng = { o1, o2, o3, lp, out, lfo };
    // vent
    const nv = ctx.createBufferSource(); nv.buffer = noiseBuf(); nv.loop = true; const wb = ctx.createBiquadFilter(); wb.type = 'bandpass'; wb.Q.value = 0.5; const wg = ctx.createGain(); wg.gain.value = 0; nv.connect(wb); wb.connect(wg); wg.connect(master); nv.start(); wind = { wb, wg };
    // freinage (crissement)
    const nb = ctx.createBufferSource(); nb.buffer = noiseBuf(); nb.loop = true; const bb = ctx.createBiquadFilter(); bb.type = 'bandpass'; bb.frequency.value = 2600; bb.Q.value = 6; const bg = ctx.createGain(); bg.gain.value = 0; nb.connect(bb); bb.connect(bg); bg.connect(master); nb.start(); brk = { bg, bb };
    // turbo / boost
    const nt = ctx.createBufferSource(); nt.buffer = noiseBuf(); nt.loop = true; const tb = ctx.createBiquadFilter(); tb.type = 'highpass'; tb.frequency.value = 1400; const tg = ctx.createGain(); tg.gain.value = 0; nt.connect(tb); tb.connect(tg); tg.connect(master); nt.start(); turbo = { tg };
    return true;
  }
  const burst = (dur, f0, f1, vol, type = 'lowpass') => { if (!ctx) return; const n = ctx.createBufferSource(); n.buffer = noiseBuf(); const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, ctx.currentTime); f.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + dur); const g = ctx.createGain(); g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur); n.connect(f); f.connect(g); g.connect(master); n.start(); n.stop(ctx.currentTime + dur + 0.05); };
  const tone = (f0, f1, dur, vol, type = 'sine', delay = 0) => { if (!ctx) return; const o = ctx.createOscillator(); o.type = type; const t = ctx.currentTime + delay; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); };
  return {
    start() { if (!ctx) { try { if (!build()) return false; } catch { return false; } } if (ctx.state === 'suspended') ctx.resume(); return true; },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); },
    // appelée à chaque image pendant la course
    update({ kmh, vmax, gas, brake, boosting, playing }) {
      if (!ctx || !eng || !Number.isFinite(kmh ?? 0)) return; const t = ctx.currentTime;
      if (!playing) { eng.out.gain.setTargetAtTime(0, t, 0.08); wind.wg.gain.setTargetAtTime(0, t, 0.1); brk.bg.gain.setTargetAtTime(0, t, 0.05); turbo.tg.gain.setTargetAtTime(0, t, 0.1); return; }
      let g = 1; while (g < 5 && kmh > GEARS[g + 1]) g++;
      if (g !== gear) { gear = g; rpmS = Math.max(0.2, rpmS - 0.3); }                         // le régime chute au changement de rapport
      const lo = GEARS[g], hi = GEARS[g + 1] || GEARS[5] + 70; const target = 0.22 + 0.78 * clamp((kmh - lo) / (hi - lo), 0, 1);
      rpmS += (target - rpmS) * (target > rpmS ? 0.12 : 0.06); thr += ((gas ? 1 : 0.25) - thr) * 0.15;
      const f = 38 + rpmS * 175 + (boosting ? 16 : 0);
      eng.o1.frequency.setTargetAtTime(f, t, 0.03); eng.o2.frequency.setTargetAtTime(f * 0.5, t, 0.03); eng.o3.frequency.setTargetAtTime(f * 2.01, t, 0.03); eng.lfo.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      eng.lp.frequency.setTargetAtTime(380 + rpmS * 2300 + thr * 900 + (boosting ? 600 : 0), t, 0.05);
      eng.out.gain.setTargetAtTime(0.1 + thr * 0.14 + rpmS * 0.06, t, 0.06);
      const w = clamp(kmh / 200, 0, 1.2); wind.wg.gain.setTargetAtTime(w * w * 0.32, t, 0.15); wind.wb.frequency.setTargetAtTime(300 + w * 1500, t, 0.2);
      brk.bg.gain.setTargetAtTime(brake && kmh > 40 ? clamp(kmh / 200, 0.15, 0.5) * 0.18 : 0, t, 0.04); brk.bb.frequency.setTargetAtTime(2200 + kmh * 6, t, 0.1);
      turbo.tg.gain.setTargetAtTime(boosting ? 0.2 : 0, t, 0.08);
    },
    hit() { burst(0.45, 1500, 90, 0.9); tone(120, 40, 0.35, 0.7, 'sine'); },
    oil() { burst(0.5, 3000, 700, 0.18, 'bandpass'); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.003, 0.5, 0.18, 'triangle', i * 0.13)); },
    lose() { tone(330, 110, 0.7, 0.25, 'sawtooth'); },
    dispose() { try { ctx && ctx.close(); } catch { /* ignoré */ } ctx = null; eng = null; },
  };
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
