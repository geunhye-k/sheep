// 소리는 파일 없이 브라우저에서 바로 만들어 낸다. 화면을 누른 뒤에만 나온다.
const Sound = (() => {
  let ac = null, on = true;
  try { on = localStorage.getItem('sheep-sound') !== 'off'; } catch {}
  const ready = () => {
    if (!on) return null;
    try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; }
  };
  const volume = (c, out, points) => { const g = c.createGain(); g.gain.setValueAtTime(0, points[0][0]); for (const [t, v] of points) g.gain.linearRampToValueAtTime(v, t); g.connect(out); return g; };

  // 메에: 떨리는 목소리를 입 모양(공명) 세 개에 통과시킨다
  function baa(c, t, pitch = 1, long = .8, loud = .5) {
    const out = volume(c, c.destination, [[t, 0], [t + .05, loud], [t + long * .7, loud * .8], [t + long, 0]]);
    const mouth = c.createBiquadFilter(); mouth.type = 'lowpass'; // 'ㅁ'에서 '에'로 입이 열린다
    mouth.frequency.setValueAtTime(380, t); mouth.frequency.setValueAtTime(380, t + .07); mouth.frequency.exponentialRampToValueAtTime(5200, t + .16);
    mouth.connect(out);
    const shake = c.createGain(); shake.gain.value = .62;
    const lfo = c.createOscillator(), depth = c.createGain(), bend = c.createGain(); lfo.frequency.value = 8.5; depth.gain.value = .36; bend.gain.value = 14 * pitch;
    lfo.connect(depth).connect(shake.gain);
    for (const [f, q, v] of [[560, 4, 1.6], [1750, 7, 1.3], [2600, 8, .8]]) {
      const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (.85 + pitch * .15); b.Q.value = q; g.gain.value = v;
      shake.connect(b).connect(g).connect(mouth);
    }
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(250 * pitch, t); o.frequency.linearRampToValueAtTime(330 * pitch, t + .14); o.frequency.linearRampToValueAtTime(265 * pitch, t + long);
    lfo.connect(bend).connect(o.frequency); o.connect(shake);
    for (const x of [o, lfo]) { x.start(t); x.stop(t + long + .05); }
  }
  function tone(c, t, from, to, long, loud, type = 'sine') {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
    o.connect(volume(c, c.destination, [[t, 0], [t + .01, loud], [t + long, 0]])); o.start(t); o.stop(t + long + .02);
  }
  const sounds = {
    baa: (c, t, pitch) => baa(c, t, pitch),
    pop: (c, t) => tone(c, t, 190, 70, .16, .5),
    snip: (c, t) => { tone(c, t, 130, 105, .09, .1, 'sawtooth'); tone(c, t, 1900, 1500, .03, .05, 'square'); },
    tick: (c, t) => tone(c, t, 900, 700, .05, .12, 'square'),
    dash: (c, t) => { baa(c, t, 1.7, .28, .4); tone(c, t, 400, 1300, .18, .12, 'triangle'); },
    win: (c, t) => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(c, t + i * .09, f, f, i > 4 ? .9 : .3, .16, 'triangle')); baa(c, t + .7, 1.25, 1, .4); },
    lose: (c, t) => { tone(c, t, 420, 300, .25, .16, 'triangle'); tone(c, t + .24, 300, 170, .45, .16, 'triangle'); },
    howl: (c, t) => {
      const o = c.createOscillator(), f = c.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900;
      o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(470, t + .5); o.frequency.setValueAtTime(470, t + 1.1); o.frequency.exponentialRampToValueAtTime(250, t + 1.8);
      o.connect(f).connect(volume(c, c.destination, [[t, 0], [t + .15, .22], [t + 1.2, .2], [t + 1.8, 0]])); o.start(t); o.stop(t + 1.85);
    },
  };
  return {
    sounds,
    get on() { return on; },
    set on(v) { on = v; try { localStorage.setItem('sheep-sound', v ? 'on' : 'off'); } catch {} if (!v && ac) { ac.close(); ac = null; } },
    play(name, delay = 0, ...more) { const c = ready(); if (c) sounds[name](c, c.currentTime + .01 + delay, ...more); },
  };
})();
