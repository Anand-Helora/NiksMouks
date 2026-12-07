// Faux AudioContext pour tester src/audio.js sans navigateur : journalise chaque voix (oscillateur ou bruit filtré).
export function fakeWindow({ coarse = false } = {}) {
  const made = [];
  class AC {
    constructor() {
      this.currentTime = 1; this.sampleRate = 8000; this.state = 'running'; this.destination = { kind: 'out' }; this.log = []; made.push(this);
    }
    param(value, owner, name) {
      const ev = (op) => (v, t, x) => {
        if (!Number.isFinite(t) || t < 0) throw new Error(`${name}.${op} : temps invalide ${t}`);
        if (op !== 'cancel' && !Number.isFinite(v)) throw new Error(`${name}.${op} : valeur ${v}`);
        if (op === 'exp' && !(v > 0)) throw new Error(`${name} : rampe expo vers ${v}`);
        if (op === 'target' && !(x > 0)) throw new Error(`${name} : constante de temps ${x}`);
        prm.events.push({ op, v, t, x });
      };
      const prm = { value, events: [], setValueAtTime: ev('set'), linearRampToValueAtTime: ev('lin'), exponentialRampToValueAtTime: ev('exp'),
        setTargetAtTime: ev('target'), cancelScheduledValues: (t) => ev('cancel')(0, t) };
      return prm;
    }
    node(kind, params) {
      const n = { kind, to: [], connect(d) { n.to.push(d); return d; }, disconnect() {}, start(t) { n.t0 = t; }, stop(t) { n.t1 = t; } };
      for (const [k, v] of Object.entries(params)) n[k] = this.param(v, n, `${kind}.${k}`);
      this.log.push(n);
      return n;
    }
    createGain() { return this.node('gain', { gain: 1 }); }
    createOscillator() { return this.node('osc', { frequency: 440, detune: 0 }); }
    createBiquadFilter() { return this.node('filter', { frequency: 350, Q: 1, gain: 0 }); }
    createBufferSource() { return this.node('noise', { playbackRate: 1 }); }
    createWaveShaper() { return this.node('shaper', {}); }
    createDynamicsCompressor() { return this.node('comp', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }); }
    createBuffer(c, len) { return { getChannelData: () => new Float32Array(len) }; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
  }
  return { AudioContext: AC, matchMedia: (q) => ({ matches: coarse && /coarse/.test(q) }), made };
}

/** Voix créées par `fn` : [{ kind:'osc', type, f0, f1, v, at, d } | { kind:'noise', filter, f0, v, at, d }]. */
export function voices(ctx, fn) {
  const from = ctx.log.length; fn();
  const nodes = ctx.log.slice(from), out = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.kind !== 'osc' && n.kind !== 'noise') continue;
    const flt = n.kind === 'noise' ? nodes[++i] : null, gn = nodes[++i];
    const v = gn.gain.events[0].v, at = +(n.t0 - ctx.currentTime).toFixed(4), d = +(gn.gain.events[1].t - n.t0).toFixed(4);
    if (n.kind === 'osc') { const f = n.frequency.events; out.push({ kind: 'osc', type: n.type, f0: f[0].v, f1: f[1]?.v ?? f[0].v, v, at, d }); }
    else out.push({ kind: 'noise', filter: flt.type, f0: flt.frequency.value, v, at, d });
  }
  return out;
}

/** Part du niveau (somme des gains de crête) qu'un haut-parleur de téléphone restitue : composantes ≥ `cut` Hz. */
export function phoneShare(vs, cut = 400) {
  const high = (v) => (v.kind === 'osc' ? Math.max(v.f0, v.f1) >= cut && Math.min(v.f0, v.f1) >= cut / 2 : v.filter === 'highpass' || (v.filter === 'bandpass' && v.f0 >= cut));
  const sum = (a) => a.reduce((s, v) => s + v.v, 0);
  return { total: +sum(vs).toFixed(3), high: +sum(vs.filter(high)).toFixed(3) };
}
