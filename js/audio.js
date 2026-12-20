(function (DG) {
  'use strict';

  var ctx = null;
  var masterGain = null;
  var compressor = null;
  var engineGain = null;
  var sfxGain = null;
  var musicGain = null;
  var musicDuckGain = null;
  var musicFilter = null;

  var noiseBuffer = null;
  var v8PulseBuffer = null;
  var driftSandBuffer = null;
  var driftGravelBuffer = null;
  var softDriveCurve = null;
  var bassDriveCurve = null;
  var v8SubWave = null;
  var bassWave = null;

  var sfxDrive = null;
  var musicBassDrive = null;

  // Flags: master (for YouTube Playables SDK), user SFX+engine, user music, game pause, level-up ducking
  var enabled = true;
  var sfxEnabled = true;
  var musicEnabled = true;
  var paused = false;
  var levelUpDucked = false;
  var initialized = false;

  // Current game context passed from updateContinuous
  var currentMode = 'menu';
  var currentStage = 1;
  var currentBossActive = false;

  // Continuous vehicle loop nodes
  var loopsReady = false;
  var v8PulseSrc = null;
  var v8Filter = null;
  var v8Drive = null;
  var v8Out = null;

  var v8SubOsc = null;
  var v8SubLfo = null;
  var v8SubLfoGain = null;
  var v8SubModGain = null;
  var v8SubFilter = null;
  var v8SubOut = null;

  var driftMasterLp = null;
  var driftOut = null;
  var driftSandSrc = null;
  var driftSandLp = null;
  var driftSandDrive = null;
  var driftSandOut = null;
  var driftGravelSrc = null;
  var driftGravelLp = null;
  var driftGravelOut = null;
  var driftScrubSrc = null;
  var driftScrubBp = null;
  var driftScrubDrive = null;
  var driftScrubOut = null;

  var nitroSrc = null;
  var nitroFilter = null;
  var nitroOut = null;

  // Virtual V8 RPM / 3-gear state
  var smoothedRpm = 0.14;
  var currentGear = 1;
  var prevSpeed = 0;
  var wasNitroActive = false;
  var lastNitroEndTime = -10;
  var shiftCooldown = 0;

  // Drift state tracking inside updateContinuous (for short one-shot cues)
  var wasDrifting = false;
  var driftElapsed = 0;
  var boostReadyCuePlayed = false;
  var lastDriftEntryTime = -10;

  // Cooldowns & pickup streak
  var lastPlayTime = {};
  var pickupStreak = 0;
  var lastPickupTime = 0;

  // Mixing levels (balanced so engine is a warm quiet bed, shots are dry/restrained, music drives underneath)
  var MASTER_LEVEL = 0.9;
  var ENGINE_BUS_LEVEL = 0.8;   // v8Out: ~0.03 idle -> ~0.165 full throttle (~0.024..0.132 effective)
  var SFX_BUS_LEVEL = 0.42;
  var MUSIC_BUS_LEVEL = 0.26;
  var MUSIC_DUCK_LEVEL = 0.38;
  var MUSIC_FILTER_OPEN = 14000;
  var MUSIC_FILTER_DUCK = 480;

  // Nitro audio settings
  var NITRO_LOOP_GAIN = 0;            // 0 = continuous nitro hiss loop disabled (zero CPU/noise); set 1 to restore
  var NITRO_START_LEVEL = 0.28;       // restrained bassy mechanical/fuel kick on nitro engagement
  var NITRO_END_POPS_LEVEL = 0.085;   // quiet muffled exhaust overrun pops when nitro ends
  var NITRO_END_COOLDOWN = 0.4;       // min seconds between nitro-end pops
  var NITRO_V8_RPM_BOOST = 0.16;      // extra virtual RPM while nitro or drift boost is active
  var NITRO_V8_FILTER_BOOST = 95;     // extra lowpass cutoff (Hz) during nitro/boost (capped softly, no buzz)
  var NITRO_V8_GAIN_MULT = 1.24;      // ~+24% V8 level during active nitro/boost

  // Drift audio settings
  var DRIFT_LOOP_GAIN = 0;            // 0 = continuous sand/gravel/scrub loops disabled (zero CPU/hiss); set 1 to restore
  var DRIFT_ENTRY_LEVEL = 0.24;       // subtle rear-axle weight-shift thump on entering drift
  var DRIFT_BOOST_READY_LEVEL = 0.20; // soft valve/turbine cue when mini-boost is armed
  var DRIFT_ENTRY_COOLDOWN = 0.45;    // min seconds between entry cues (Shift anti-spam)
  var DRIFT_ENTRY_MIN_SPEED = 95;     // fallback if DG.Config.CAR.driftMinSpeed is unavailable
  var DRIFT_BOOST_MIN_TIME = 0.7;     // fallback if DG.Config.CAR.driftBoostMinTime is unavailable

  // Legacy drift loop tuning (active only when DRIFT_LOOP_GAIN > 0)
  var DRIFT_MASTER_LEVEL = 0.10;   // overall drift cap (~50% of previous 0.19)
  var DRIFT_SAND_LEVEL = 0.85;     // Layer A: heavy dirt/sand drag
  var DRIFT_GRAVEL_LEVEL = 0.44;   // Layer B: gravel & pebble crunch (speed > 80)
  var DRIFT_SCRUB_STAGE1 = 0.18;   // Layer C: rubber scrub on Stage 1 (dusty wasteland)
  var DRIFT_SCRUB_STAGE2 = 0.40;   // Layer C: rubber scrub on Stage 2 (factory concrete)
  var DRIFT_ATTACK_TC = 0.08;      // smooth ramp-in (s)
  var DRIFT_RELEASE_TC = 0.18;     // smooth fade-out tail (s)

  // Music lookahead scheduler state
  var musicTimer = null;
  var nextNoteTime = 0;
  var musicStep = 0;
  var SCHEDULE_INTERVAL_MS = 28;
  var SCHEDULE_AHEAD_SEC = 0.12;

  // D minor / D Phrygian frequency constants (Hz)
  var NOTE = {
    D1: 36.71, Eb1: 38.89, F1: 43.65, G1: 49.00, A1: 55.00, Bb1: 58.27, C2: 65.41,
    D2: 73.42, Eb2: 77.78, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, C3: 130.81,
    D3: 146.83, Eb3: 155.56, A3: 220.00
  };

  // 8-bar (128 16th-note steps) industrial bass riff in D Phrygian (null = rest)
  var BASS_RIFF = [
    // Bar 0: heavy chug on D
    NOTE.D2, null, NOTE.D2, null, null, NOTE.D2, null, NOTE.Eb2,
    NOTE.D2, null, NOTE.D2, null, NOTE.F2, null, NOTE.Eb2, null,
    // Bar 1: darker Phrygian pull
    NOTE.D2, null, NOTE.D2, null, null, NOTE.D2, null, NOTE.D2,
    NOTE.Bb1, null, NOTE.Bb1, null, NOTE.A1, null, NOTE.Eb2, null,
    // Bar 2: pedal push
    NOTE.D2, null, null, NOTE.D2, NOTE.D2, null, NOTE.F2, null,
    NOTE.D2, null, NOTE.D2, null, NOTE.G2, null, NOTE.F2, null,
    // Bar 3: turnaround tension (power chord accent hits on step 0 & 12)
    NOTE.Eb2, null, NOTE.Eb2, null, NOTE.D2, null, NOTE.D2, null,
    NOTE.Bb1, null, NOTE.A1, null, NOTE.A1, null, NOTE.C2, null,
    // Bar 4: variation drive
    NOTE.D2, null, NOTE.D2, NOTE.D2, null, NOTE.D2, NOTE.Eb2, null,
    NOTE.D2, null, NOTE.F2, null, null, NOTE.Eb2, NOTE.D2, null,
    // Bar 5: low ominous drop
    NOTE.D1, null, NOTE.D2, null, null, NOTE.D2, null, NOTE.D2,
    NOTE.G2, null, NOTE.F2, null, NOTE.Eb2, null, NOTE.D2, null,
    // Bar 6: relentless pistons
    NOTE.D2, null, NOTE.D2, null, NOTE.F2, null, NOTE.D2, null,
    NOTE.Eb2, null, NOTE.D2, null, NOTE.Bb1, null, NOTE.A1, null,
    // Bar 7: bar fill into loop
    NOTE.Eb2, null, null, NOTE.Eb2, NOTE.F2, null, NOTE.Eb2, null,
    NOTE.A1, null, NOTE.A1, null, NOTE.Bb1, NOTE.C2, NOTE.Eb2, null
  ];

  function nowSec() {
    if (ctx) return ctx.currentTime;
    return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function checkCooldown(key, cdSec) {
    var t = nowSec();
    var prev = lastPlayTime[key];
    if (prev !== undefined && (t - prev) < cdSec) {
      return false;
    }
    lastPlayTime[key] = t;
    return true;
  }

  function getDriftBoostMinTime() {
    if (DG.Config && DG.Config.CAR && typeof DG.Config.CAR.driftBoostMinTime === 'number') {
      return DG.Config.CAR.driftBoostMinTime;
    }
    return DRIFT_BOOST_MIN_TIME;
  }

  function getDriftEntryMinSpeed() {
    if (DG.Config && DG.Config.CAR && typeof DG.Config.CAR.driftMinSpeed === 'number') {
      return DG.Config.CAR.driftMinSpeed;
    }
    return DRIFT_ENTRY_MIN_SPEED;
  }

  function resetDriftState() {
    wasDrifting = false;
    driftElapsed = 0;
    boostReadyCuePlayed = false;
  }

  function resetNitroState() {
    wasNitroActive = false;
  }

  function canPlaySfx() {
    return Boolean(ctx && enabled && sfxEnabled && !paused && ctx.state === 'running');
  }

  function canPlayUi() {
    return Boolean(ctx && enabled && sfxEnabled && ctx.state === 'running');
  }

  function makeTanhCurve(amount) {
    var n = 512;
    var curve = new Float32Array(n);
    var norm = Math.tanh(amount) || 1;
    for (var i = 0; i < n; i++) {
      var x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * amount) / norm;
    }
    return curve;
  }

  function createNoiseBuffer(audioCtx) {
    var length = Math.floor(audioCtx.sampleRate * 1.8);
    var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // Pre-generate seamless looping V8 combustion exhaust pulse buffer (cross-plane uneven lope)
  function createV8PulseBuffer(audioCtx) {
    var sr = audioCtx.sampleRate;
    var duration = 0.64; // 16 uneven cylinder firings (~25 Hz at playbackRate 1.0)
    var length = Math.floor(sr * duration);
    var buffer = audioCtx.createBuffer(1, length, sr);
    var data = buffer.getChannelData(0);

    var pulseCount = 16;
    var baseStep = length / pulseCount;
    var ampPattern = [
      1.0, 0.72, 0.9, 0.66, 1.05, 0.74, 0.84, 0.7,
      0.98, 0.68, 0.92, 0.76, 1.02, 0.7, 0.86, 0.78
    ];
    var phaseJitter = [
      0.0, 0.14, -0.06, 0.12, 0.02, 0.11, -0.08, 0.15,
      -0.02, 0.13, -0.05, 0.1, 0.03, 0.12, -0.07, 0.08
    ];

    var lpState = 0;
    var pulseWidth = Math.floor(baseStep * 0.68);
    for (var p = 0; p < pulseCount; p++) {
      var start = Math.floor(p * baseStep + phaseJitter[p] * baseStep * 0.45);
      var amp = ampPattern[p];
      for (var k = 0; k < pulseWidth; k++) {
        var idx = (start + k + length) % length;
        var u = k / pulseWidth;
        var env = (u < 0.12 ? (u / 0.12) : Math.pow(1 - (u - 0.12) / 0.88, 1.85));
        // Warm low combustion thump + gravelly filtered noise puff
        var thump = Math.sin(u * Math.PI * 1.4) * 0.55;
        var raw = Math.random() * 2 - 1;
        lpState = lpState * 0.82 + raw * 0.18;
        data[idx] += (thump + lpState * 1.65) * env * amp * 0.62;
      }
    }

    // Soft normalize and smooth loop seam
    var maxVal = 0.01;
    for (var i = 0; i < length; i++) {
      var av = Math.abs(data[i]);
      if (av > maxVal) maxVal = av;
    }
    var scale = 0.88 / maxVal;
    for (var j = 0; j < length; j++) {
      data[j] = Math.tanh(data[j] * scale * 1.35);
    }
    var fadeLen = Math.floor(sr * 0.008);
    for (var f = 0; f < fadeLen; f++) {
      var w = f / fadeLen;
      data[f] = data[f] * w + data[length - fadeLen + f] * (1 - w);
    }
    return buffer;
  }

  // Layer A buffer: seamless ~2s grainy low-frequency sand/dirt drag (no flat white hiss)
  function createDriftSandBuffer(audioCtx) {
    var sr = audioCtx.sampleRate;
    var duration = 2.0;
    var length = Math.floor(sr * duration);
    var buffer = audioCtx.createBuffer(1, length, sr);
    var data = buffer.getChannelData(0);

    var b0 = 0;
    var b1 = 0;
    var b2 = 0;
    var envState = 0.7;
    var envTarget = 0.7;
    var envCountdown = 0;

    for (var i = 0; i < length; i++) {
      var white = Math.random() * 2 - 1;
      // Weighted dark-pink/brownish grain smoothing to eliminate radio static above ~2 kHz
      b0 = b0 * 0.86 + white * 0.14;
      b1 = b1 * 0.94 + b0 * 0.06;
      b2 = b2 * 0.985 + white * 0.015;

      // Irregular micro-swells so tire dragging across dirt feels organic
      if (envCountdown <= 0) {
        envTarget = 0.48 + Math.random() * 0.52;
        envCountdown = Math.floor(sr * (0.045 + Math.random() * 0.095));
      }
      envCountdown--;
      envState += (envTarget - envState) * 0.0022;

      var t = i / sr;
      var lope = 0.86 + 0.14 * Math.sin(t * Math.PI * 2 * 3.0) * Math.cos(t * Math.PI * 2 * 1.5);
      data[i] = (b1 * 2.2 + b0 * 0.42 - b2 * 0.35) * envState * lope;
    }

    // Crossfade loop seam softly & normalize
    var fadeLen = Math.floor(sr * 0.03);
    for (var f = 0; f < fadeLen; f++) {
      var w = f / fadeLen;
      var a = 0.5 - 0.5 * Math.cos(w * Math.PI);
      data[f] = data[f] * a + data[length - fadeLen + f] * (1 - a);
    }
    var maxVal = 0.01;
    for (var k = 0; k < length; k++) {
      var av = Math.abs(data[k]);
      if (av > maxVal) maxVal = av;
    }
    var norm = 0.82 / maxVal;
    for (var n = 0; n < length; n++) {
      data[n] *= norm;
    }
    return buffer;
  }

  // Layer B buffer: seamless ~2.5s sparse gravel/pebble crunch grains (6-18ms, 500-1900 Hz)
  function createDriftGravelBuffer(audioCtx) {
    var sr = audioCtx.sampleRate;
    var duration = 2.5;
    var length = Math.floor(sr * duration);
    var buffer = audioCtx.createBuffer(1, length, sr);
    var data = buffer.getChannelData(0);

    // Sparse pebble ticks & sandy grit grains baked offline (zero runtime CPU)
    var grainCount = 68;
    for (var g = 0; g < grainCount; g++) {
      var start = Math.floor(Math.random() * length);
      var durSec = 0.006 + Math.random() * 0.012; // 6-18 ms
      var gLen = Math.max(12, Math.floor(sr * durSec));
      var freq = 500 + Math.random() * 1400; // 500-1900 Hz
      var amp = 0.25 + Math.random() * 0.65;
      var lp = 0;
      var lpPrev = 0;
      var alpha = clamp((2 * Math.PI * freq) / sr, 0.04, 0.45);
      var phase = 0;
      var dPhase = (2 * Math.PI * freq) / sr;

      for (var k = 0; k < gLen; k++) {
        var idx = (start + k) % length;
        var u = k / gLen;
        var env = (u < 0.15 ? u / 0.15 : Math.pow(1 - (u - 0.15) / 0.85, 2.2));
        var noise = Math.random() * 2 - 1;
        lp += alpha * (noise - lp);
        var bp = lp - lpPrev * 0.88;
        lpPrev = lp;
        phase += dPhase;
        var pebble = bp * 1.85 + Math.sin(phase) * 0.22;
        data[idx] += pebble * env * amp;
      }
    }

    // Soft crossfade at loop seam & normalize
    var fadeLen = Math.floor(sr * 0.025);
    for (var f = 0; f < fadeLen; f++) {
      var w = f / fadeLen;
      var a = 0.5 - 0.5 * Math.cos(w * Math.PI);
      data[f] = data[f] * a + data[length - fadeLen + f] * (1 - a);
    }
    var maxVal = 0.01;
    for (var i = 0; i < length; i++) {
      var av = Math.abs(data[i]);
      if (av > maxVal) maxVal = av;
    }
    var norm = 0.85 / maxVal;
    for (var j = 0; j < length; j++) {
      data[j] = Math.tanh(data[j] * norm * 1.25);
    }
    return buffer;
  }

  function createCustomWaves(audioCtx) {
    if (typeof audioCtx.createPeriodicWave !== 'function') return;
    // Ultra-soft low-harmonic wave for V8 chest rumble (nothing buzzy above ~5th harmonic)
    var v8Real = new Float32Array([0, 0, 0, 0, 0, 0]);
    var v8Imag = new Float32Array([0, 0.88, 0.42, 0.16, 0.07, 0.02]);
    v8SubWave = audioCtx.createPeriodicWave(v8Real, v8Imag, { disableNormalization: false });

    // Asymmetric gritty bass wave for industrial staccato riffs
    var bReal = new Float32Array([0, 0.15, 0.05, 0, 0, 0, 0]);
    var bImag = new Float32Array([0, 0.9, 0.58, 0.36, 0.22, 0.12, 0.06]);
    bassWave = audioCtx.createPeriodicWave(bReal, bImag, { disableNormalization: false });
  }

  function setupContinuousLoops() {
    if (!ctx || loopsReady) return;
    loopsReady = true;

    // 1. Gasoline V8 Exhaust Pulse Loop (main engine character)
    v8PulseSrc = ctx.createBufferSource();
    v8PulseSrc.buffer = v8PulseBuffer;
    v8PulseSrc.loop = true;
    v8PulseSrc.playbackRate.value = 0.72;

    v8Filter = ctx.createBiquadFilter();
    v8Filter.type = 'lowpass';
    v8Filter.frequency.value = 185;
    v8Filter.Q.value = 1.15;

    v8Drive = ctx.createWaveShaper();
    v8Drive.curve = softDriveCurve;
    v8Drive.oversample = 'none';

    v8Out = ctx.createGain();
    v8Out.gain.value = 0;

    v8PulseSrc.connect(v8Filter);
    v8Filter.connect(v8Drive);
    v8Drive.connect(v8Out);
    v8Out.connect(engineGain);
    v8PulseSrc.start();

    // 2. Supporting Soft Low Rumble (strictly low harmonics, gently chugging)
    v8SubOsc = ctx.createOscillator();
    if (v8SubWave && typeof v8SubOsc.setPeriodicWave === 'function') {
      v8SubOsc.setPeriodicWave(v8SubWave);
    } else {
      v8SubOsc.type = 'triangle';
    }
    v8SubOsc.frequency.value = 28;

    v8SubModGain = ctx.createGain();
    v8SubModGain.gain.value = 0.28;

    v8SubLfo = ctx.createOscillator();
    v8SubLfo.type = 'triangle';
    v8SubLfo.frequency.value = 6.5;

    v8SubLfoGain = ctx.createGain();
    v8SubLfoGain.gain.value = 0.14;

    v8SubFilter = ctx.createBiquadFilter();
    v8SubFilter.type = 'lowpass';
    v8SubFilter.frequency.value = 165;
    v8SubFilter.Q.value = 0.9;

    v8SubOut = ctx.createGain();
    v8SubOut.gain.value = 0.34;

    v8SubLfo.connect(v8SubLfoGain);
    v8SubLfoGain.connect(v8SubModGain.gain);
    v8SubOsc.connect(v8SubModGain);
    v8SubModGain.connect(v8SubFilter);
    v8SubFilter.connect(v8SubOut);
    v8SubOut.connect(v8Out);
    v8SubOsc.start();
    v8SubLfo.start();

    // 3. Drift / Tire 3-layer texture (disabled completely when DRIFT_LOOP_GAIN <= 0)
    if (DRIFT_LOOP_GAIN > 0 && driftSandBuffer && driftGravelBuffer) {
      driftOut = ctx.createGain();
      driftOut.gain.value = 0;

      driftMasterLp = ctx.createBiquadFilter();
      driftMasterLp.type = 'lowpass';
      driftMasterLp.frequency.value = 2000;
      driftMasterLp.Q.value = 0.6;

      driftOut.connect(driftMasterLp);
      driftMasterLp.connect(engineGain);

      // 3A. Heavy sand/dirt drag
      driftSandSrc = ctx.createBufferSource();
      driftSandSrc.buffer = driftSandBuffer;
      driftSandSrc.loop = true;

      driftSandLp = ctx.createBiquadFilter();
      driftSandLp.type = 'lowpass';
      driftSandLp.frequency.value = 320;
      driftSandLp.Q.value = 0.85;

      driftSandDrive = ctx.createWaveShaper();
      driftSandDrive.curve = softDriveCurve;
      driftSandDrive.oversample = 'none';

      driftSandOut = ctx.createGain();
      driftSandOut.gain.value = 0;

      driftSandSrc.connect(driftSandLp);
      driftSandLp.connect(driftSandDrive);
      driftSandDrive.connect(driftSandOut);
      driftSandOut.connect(driftOut);
      driftSandSrc.start();

      // 3B. Sparse gravel & pebble crunch
      driftGravelSrc = ctx.createBufferSource();
      driftGravelSrc.buffer = driftGravelBuffer;
      driftGravelSrc.loop = true;

      driftGravelLp = ctx.createBiquadFilter();
      driftGravelLp.type = 'lowpass';
      driftGravelLp.frequency.value = 1950;
      driftGravelLp.Q.value = 0.7;

      driftGravelOut = ctx.createGain();
      driftGravelOut.gain.value = 0;

      driftGravelSrc.connect(driftGravelLp);
      driftGravelLp.connect(driftGravelOut);
      driftGravelOut.connect(driftOut);
      driftGravelSrc.start();

      // 3C. Subtle muffled rubber scrub (580-900 Hz resonant noise + soft saturation, no screeching sine)
      driftScrubSrc = ctx.createBufferSource();
      driftScrubSrc.buffer = noiseBuffer;
      driftScrubSrc.loop = true;

      driftScrubBp = ctx.createBiquadFilter();
      driftScrubBp.type = 'bandpass';
      driftScrubBp.frequency.value = 680;
      driftScrubBp.Q.value = 2.0;

      driftScrubDrive = ctx.createWaveShaper();
      driftScrubDrive.curve = softDriveCurve;
      driftScrubDrive.oversample = 'none';

      driftScrubOut = ctx.createGain();
      driftScrubOut.gain.value = 0;

      driftScrubSrc.connect(driftScrubBp);
      driftScrubBp.connect(driftScrubDrive);
      driftScrubDrive.connect(driftScrubOut);
      driftScrubOut.connect(driftOut);
      driftScrubSrc.start();
    }

    // 4. Nitro / Boost Jet Whoosh (disabled completely when NITRO_LOOP_GAIN <= 0)
    if (NITRO_LOOP_GAIN > 0) {
      nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuffer;
      nitroSrc.loop = true;

      nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 500;
      nitroFilter.Q.value = 0.85;

      nitroOut = ctx.createGain();
      nitroOut.gain.value = 0;

      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(nitroOut);
      nitroOut.connect(engineGain);
      nitroSrc.start();
    }
  }

  function applyBusGains(immediate) {
    if (!ctx) return;
    var t = ctx.currentTime;

    if (masterGain) {
      var mTarget = enabled ? MASTER_LEVEL : 0;
      masterGain.gain.cancelScheduledValues(t);
      if (immediate) masterGain.gain.setValueAtTime(mTarget, t);
      else masterGain.gain.setTargetAtTime(mTarget, t, 0.035);
    }

    if (engineGain) {
      var eTarget = (enabled && sfxEnabled && !paused && !levelUpDucked) ? ENGINE_BUS_LEVEL : 0;
      engineGain.gain.cancelScheduledValues(t);
      if (immediate) engineGain.gain.setValueAtTime(eTarget, t);
      else engineGain.gain.setTargetAtTime(eTarget, t, 0.045);
    }

    if (sfxGain) {
      var sTarget = (enabled && sfxEnabled) ? SFX_BUS_LEVEL : 0;
      sfxGain.gain.cancelScheduledValues(t);
      if (immediate) sfxGain.gain.setValueAtTime(sTarget, t);
      else sfxGain.gain.setTargetAtTime(sTarget, t, 0.03);
    }

    if (musicGain) {
      var musTarget = (enabled && musicEnabled) ? MUSIC_BUS_LEVEL : 0;
      musicGain.gain.cancelScheduledValues(t);
      if (immediate) musicGain.gain.setValueAtTime(musTarget, t);
      else musicGain.gain.setTargetAtTime(musTarget, t, 0.05);
    }

    applyMusicDucking(immediate);
  }

  function applyMusicDucking(immediate) {
    if (!ctx || !musicDuckGain || !musicFilter) return;
    var t = ctx.currentTime;
    var duckTarget = 1.0;
    var freqTarget = MUSIC_FILTER_OPEN;

    if (!enabled || !musicEnabled || currentMode === 'ended' || (paused && !levelUpDucked)) {
      duckTarget = 0;
      freqTarget = 380;
    } else if (levelUpDucked) {
      duckTarget = MUSIC_DUCK_LEVEL;
      freqTarget = MUSIC_FILTER_DUCK;
    } else if (currentMode === 'menu') {
      duckTarget = 0.78;
      freqTarget = 1800;
    }

    musicDuckGain.gain.cancelScheduledValues(t);
    musicFilter.frequency.cancelScheduledValues(t);
    if (immediate) {
      musicDuckGain.gain.setValueAtTime(duckTarget, t);
      musicFilter.frequency.setValueAtTime(freqTarget, t);
    } else {
      musicDuckGain.gain.setTargetAtTime(duckTarget, t, levelUpDucked ? 0.08 : 0.07);
      musicFilter.frequency.setTargetAtTime(freqTarget, t, 0.09);
    }
  }

  function fadeLoopsOut(timeConst) {
    if (!ctx || !loopsReady) return;
    var t = ctx.currentTime;
    var tc = typeof timeConst === 'number' ? timeConst : 0.05;
    v8Out.gain.setTargetAtTime(0, t, tc);
    if (driftOut) driftOut.gain.setTargetAtTime(0, t, tc);
    if (driftSandOut) driftSandOut.gain.setTargetAtTime(0, t, tc);
    if (driftGravelOut) driftGravelOut.gain.setTargetAtTime(0, t, tc);
    if (driftScrubOut) driftScrubOut.gain.setTargetAtTime(0, t, tc);
    if (nitroOut) nitroOut.gain.setTargetAtTime(0, t, tc);
  }

  // ---- Lookahead Industrial Music Scheduler ----
  function shouldScheduleMusic() {
    if (!ctx || !enabled || !musicEnabled || ctx.state !== 'running') return false;
    if (currentMode === 'ended') return false;
    if (paused && !levelUpDucked) return false;
    return true;
  }

  function stopMusicScheduler() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function startMusicScheduler() {
    if (!shouldScheduleMusic()) return;
    if (musicTimer !== null) return;
    nextNoteTime = Math.max(nextNoteTime, ctx.currentTime + 0.04);
    if (nextNoteTime > ctx.currentTime + 0.5) {
      nextNoteTime = ctx.currentTime + 0.04;
    }
    musicTimer = setInterval(musicTick, SCHEDULE_INTERVAL_MS);
  }

  function getMusicStepDur() {
    if (currentMode === 'menu') {
      return 60 / 92 / 4; // 92 BPM sparse pulse
    }
    var bpm = currentStage >= 2 ? 128 : 122;
    return 60 / bpm / 4; // 16th note duration
  }

  function musicKick(time, vel) {
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.09);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.46 * vel, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

    osc.connect(g);
    g.connect(musicFilter);
    osc.start(time);
    osc.stop(time + 0.16);

    // Subtle dry beater click
    playNoiseBurst(time, 0.014, 'bandpass', 2200, 900, 1.4, 0.07 * vel, musicFilter);
  }

  function musicSnare(time, vel) {
    // Tight industrial snare noise + weak metallic clang
    playNoiseBurst(time, 0.088, 'bandpass', 1750, 620, 0.9, 0.24 * vel, musicFilter);
    playNoiseBurst(time, 0.075, 'bandpass', 640, 580, 5.5, 0.12 * vel, musicFilter);
    playNoiseBurst(time, 0.06, 'bandpass', 1190, 1120, 6.2, 0.07 * vel, musicFilter);
  }

  function musicHat(time, vel) {
    playNoiseBurst(time, randRange(0.016, 0.025), 'highpass', 6200, 5200, 0.8, 0.055 * vel, musicFilter);
  }

  function musicTom(time, startFreq, endFreq, vel) {
    var osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.13);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.26 * vel, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.17);

    osc.connect(g);
    g.connect(musicFilter);
    osc.start(time);
    osc.stop(time + 0.19);
  }

  function musicMetalHit(time, vel) {
    playNoiseBurst(time, 0.11, 'bandpass', 480, 420, 7.5, 0.16 * vel, musicFilter);
    playNoiseBurst(time, 0.08, 'bandpass', 1320, 1210, 6.5, 0.09 * vel, musicFilter);
  }

  function musicBassNote(time, freq, dur, vel, isBoss) {
    var osc = ctx.createOscillator();
    if (bassWave && typeof osc.setPeriodicWave === 'function') {
      osc.setPeriodicWave(bassWave);
    } else {
      osc.type = 'sawtooth';
    }
    osc.frequency.setValueAtTime(freq, time);

    var flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = isBoss ? 3.2 : 2.5;
    var openFreq = isBoss ? 680 : 520;
    flt.frequency.setValueAtTime(openFreq, time);
    flt.frequency.exponentialRampToValueAtTime(130, time + dur * 0.9);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.32 * vel, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(flt);
    flt.connect(g);
    g.connect(musicBassDrive);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  function musicPowerChord(time, rootFreq, dur, vel) {
    musicBassNote(time, rootFreq, dur, vel * 0.85, true);
    musicBassNote(time, rootFreq * 1.498, dur * 0.92, vel * 0.55, true);
  }

  function scheduleMusicStep(stepIdx, time, stepDur) {
    var bar = Math.floor((stepIdx % 128) / 16);
    var s = stepIdx % 16;

    // Sparse moody pulse in menu
    if (currentMode === 'menu') {
      if (s === 0) {
        musicKick(time, 0.52);
        musicBassNote(time, (bar % 2 === 0) ? NOTE.D1 : NOTE.Eb1, stepDur * 5.2, 0.55, false);
      } else if (s === 10 && bar % 2 === 0) {
        musicBassNote(time, NOTE.A1 * 0.5, stepDur * 3.0, 0.32, false);
      } else if (s === 12) {
        musicMetalHit(time, 0.42);
      } else if (s === 8 && bar % 2 === 1) {
        musicKick(time, 0.34);
      }
      return;
    }

    // Active run groove ('playing' or levelUp ducked)
    var stage2 = currentStage >= 2;
    var boss = currentBossActive;

    // Kick pattern: driving wasteland stomp (+ extra double kicks for boss)
    var kickHit = (s === 0 || s === 8 || (s === 6 && bar % 2 === 1) || (s === 10 && (stage2 || bar % 2 === 0)));
    if (boss && (s === 14 || s === 3 && bar % 2 === 1)) {
      kickHit = true;
    }
    if (kickHit) {
      musicKick(time, (s === 0 || s === 8) ? 1.0 : 0.72);
    }

    // Industrial snare/clang on 2 & 4
    if (s === 4 || s === 12) {
      musicSnare(time, s === 12 ? 1.0 : 0.88);
    }

    // Every 4th bar metallic fill
    if (bar === 3 || bar === 7) {
      if (s === 14) musicMetalHit(time, 0.72);
      if (s === 15) musicSnare(time, 0.52);
      if (s === 0) musicPowerChord(time, bar === 3 ? NOTE.Eb2 : NOTE.D2, stepDur * 3.2, 0.8);
    }

    // Subtle dry 16th shaker/hat pulse
    if (stage2 || s % 2 === 0 || (s % 4 === 3 && boss)) {
      var hatVel = (s % 4 === 2) ? 0.95 : (s % 2 === 0 ? 0.5 : 0.38);
      musicHat(time, hatVel);
    }

    // Boss war-toms for tension
    if (boss) {
      if (s === 2 || s === 10) musicTom(time, 96, 48, 0.82);
      if (s === 6 || s === 14) musicTom(time, 128, 62, 0.72);
    }

    // Dirty staccato bass riff
    var noteFreq = BASS_RIFF[stepIdx % 128];
    if (noteFreq) {
      var dur = (s === 0 || s === 8) ? stepDur * 1.45 : stepDur * 1.05;
      var vel = (s === 0 || s === 8) ? 1.0 : (s % 4 === 0 ? 0.82 : 0.68);
      musicBassNote(time, noteFreq, dur, vel, boss);
    }
  }

  function musicTick() {
    if (!shouldScheduleMusic()) {
      stopMusicScheduler();
      return;
    }
    var stepDur = getMusicStepDur();
    var limit = ctx.currentTime + SCHEDULE_AHEAD_SEC;
    var guard = 0;
    while (nextNoteTime < limit && guard < 12) {
      scheduleMusicStep(musicStep, nextNoteTime, stepDur);
      nextNoteTime += stepDur;
      musicStep = (musicStep + 1) % 128;
      guard++;
    }
  }

  function initContext() {
    if (initialized) return Boolean(ctx);
    initialized = true;

    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
    } catch (err) {
      ctx = null;
      return false;
    }

    softDriveCurve = makeTanhCurve(2.2);
    bassDriveCurve = makeTanhCurve(2.8);
    createCustomWaves(ctx);

    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? MASTER_LEVEL : 0;

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    sfxGain = ctx.createGain();
    sfxGain.gain.value = (enabled && sfxEnabled) ? SFX_BUS_LEVEL : 0;

    sfxDrive = ctx.createWaveShaper();
    sfxDrive.curve = softDriveCurve;
    sfxDrive.oversample = 'none';
    sfxDrive.connect(sfxGain);

    musicGain = ctx.createGain();
    musicGain.gain.value = (enabled && musicEnabled) ? MUSIC_BUS_LEVEL : 0;

    musicDuckGain = ctx.createGain();
    musicDuckGain.gain.value = 0;

    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 1800;
    musicFilter.Q.value = 0.7;

    musicBassDrive = ctx.createWaveShaper();
    musicBassDrive.curve = bassDriveCurve;
    musicBassDrive.oversample = 'none';
    musicBassDrive.connect(musicFilter);

    musicFilter.connect(musicDuckGain);
    musicDuckGain.connect(musicGain);

    engineGain.connect(masterGain);
    sfxGain.connect(masterGain);
    musicGain.connect(masterGain);
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    noiseBuffer = createNoiseBuffer(ctx);
    v8PulseBuffer = createV8PulseBuffer(ctx);
    if (DRIFT_LOOP_GAIN > 0) {
      driftSandBuffer = createDriftSandBuffer(ctx);
      driftGravelBuffer = createDriftGravelBuffer(ctx);
    }
    setupContinuousLoops();
    applyBusGains(true);
    return true;
  }

  function unlock() {
    if (!initContext() || !ctx) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        var res = ctx.resume();
        if (res && typeof res.then === 'function') {
          res.then(function () {
            applyBusGains(false);
            if (shouldScheduleMusic()) startMusicScheduler();
          }).catch(function () {});
        }
      } catch (err) {
        // Ignore unlock errors on restricted browsers
      }
    }
    applyBusGains(false);
    if (shouldScheduleMusic()) {
      startMusicScheduler();
    }
  }

  // Master switch for YouTube Playables SDK (mutes EVERYTHING)
  function setEnabled(flag) {
    enabled = Boolean(flag);
    if (ctx) {
      applyBusGains(false);
      if (!enabled) {
        fadeLoopsOut(0.03);
        stopMusicScheduler();
      } else if (shouldScheduleMusic()) {
        nextNoteTime = ctx.currentTime + 0.04;
        startMusicScheduler();
      }
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  // User toggle for SFX + engine from pause menu
  function setSfxEnabled(flag) {
    sfxEnabled = Boolean(flag);
    if (ctx) {
      applyBusGains(false);
      if (!sfxEnabled) fadeLoopsOut(0.03);
    }
    return sfxEnabled;
  }

  function isSfxEnabled() {
    return sfxEnabled;
  }

  // User toggle for background music from pause menu
  function setMusicEnabled(flag) {
    musicEnabled = Boolean(flag);
    if (ctx) {
      applyBusGains(false);
      if (!musicEnabled) {
        stopMusicScheduler();
      } else if (shouldScheduleMusic()) {
        nextNoteTime = ctx.currentTime + 0.04;
        startMusicScheduler();
      }
    }
    return musicEnabled;
  }

  function isMusicEnabled() {
    return musicEnabled;
  }

  function pause() {
    paused = true;
    levelUpDucked = false;
    resetDriftState();
    resetNitroState();
    if (!ctx) return;
    applyBusGains(false);
    fadeLoopsOut(0.035);
    stopMusicScheduler();
  }

  function resume() {
    paused = false;
    levelUpDucked = false;
    if (!ctx) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try {
        var res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(function () {});
        }
      } catch (err) {
        // Ignore resume errors
      }
    }
    applyBusGains(false);
    if (shouldScheduleMusic()) {
      nextNoteTime = ctx.currentTime + 0.04;
      startMusicScheduler();
    }
  }

  function resetLoops() {
    pickupStreak = 0;
    lastPickupTime = 0;
    smoothedRpm = 0.14;
    currentGear = 1;
    prevSpeed = 0;
    resetNitroState();
    lastNitroEndTime = -10;
    shiftCooldown = 0;
    musicStep = 0;
    resetDriftState();
    lastDriftEntryTime = -10;
    if (!ctx || !loopsReady) return;
    var t = ctx.currentTime;
    v8Out.gain.cancelScheduledValues(t);
    if (driftOut) driftOut.gain.cancelScheduledValues(t);
    if (driftSandOut) driftSandOut.gain.cancelScheduledValues(t);
    if (driftGravelOut) driftGravelOut.gain.cancelScheduledValues(t);
    if (driftScrubOut) driftScrubOut.gain.cancelScheduledValues(t);
    if (nitroOut) nitroOut.gain.cancelScheduledValues(t);
    v8Out.gain.setTargetAtTime(0, t, 0.025);
    if (driftOut) driftOut.gain.setTargetAtTime(0, t, 0.025);
    if (driftSandOut) driftSandOut.gain.setTargetAtTime(0, t, 0.025);
    if (driftGravelOut) driftGravelOut.gain.setTargetAtTime(0, t, 0.025);
    if (driftScrubOut) driftScrubOut.gain.setTargetAtTime(0, t, 0.025);
    if (nitroOut) nitroOut.gain.setTargetAtTime(0, t, 0.025);
    nextNoteTime = t + 0.05;
  }

  // Soft exhaust pops (backfire crackles)
  function playExhaustPops(count, startDelay) {
    if (!canPlaySfx() || !ctx) return;
    var t = ctx.currentTime + (startDelay || 0);
    var n = Math.max(1, Math.min(3, count || 2));
    for (var i = 0; i < n; i++) {
      var pt = t + i * randRange(0.042, 0.075);
      playNoiseBurst(pt, randRange(0.02, 0.032), 'bandpass', randRange(150, 290), 95, 1.4, randRange(0.09, 0.15), engineGain);
    }
  }

  function updateContinuous(dt, car, stateMode, opts) {
    var modeChanged = stateMode && stateMode !== currentMode;
    if (stateMode) currentMode = stateMode;

    var nextLevelUp = Boolean(opts && opts.levelUp);
    var stageVal = (opts && opts.stage) ? opts.stage : currentStage;
    var bossVal = (opts && typeof opts.bossActive === 'boolean') ? opts.bossActive : false;

    var duckChanged = nextLevelUp !== levelUpDucked;
    levelUpDucked = nextLevelUp;
    currentStage = stageVal;
    currentBossActive = bossVal;

    if (modeChanged || duckChanged) {
      if (ctx) {
        applyBusGains(false);
        if (shouldScheduleMusic()) {
          if (modeChanged) {
            musicStep = 0;
            nextNoteTime = ctx.currentTime + 0.05;
          }
          startMusicScheduler();
        } else {
          stopMusicScheduler();
        }
      }
    } else if (ctx && shouldScheduleMusic() && musicTimer === null) {
      startMusicScheduler();
    }

    if (!ctx || !loopsReady) return;
    var t = ctx.currentTime;

    if (!enabled || !sfxEnabled || paused || levelUpDucked || stateMode !== 'playing' || !car || ctx.state !== 'running') {
      fadeLoopsOut(0.05);
      resetDriftState();
      resetNitroState();
      return;
    }

    var safeDt = Math.max(0.001, Math.min(0.1, dt || 0.016));
    var speed = Math.hypot(car.vx || 0, car.vy || 0);
    var maxSpd = Math.max(1, car.maxSpeed || 290);
    var speedNorm = clamp(speed / maxSpd, 0, 1.45);
    var nitroNow = Boolean(car.nitroActive);
    var boostActive = Boolean(nitroNow || (car.driftBoostTimer && car.driftBoostTimer > 0));
    var accelRate = (speed - prevSpeed) / safeDt;
    var loadFactor = clamp(accelRate / 280, 0, 1);

    // Quiet muffled overrun pops when nitro disengages (with cooldown)
    if (wasNitroActive && !nitroNow && (t - lastNitroEndTime) >= NITRO_END_COOLDOWN) {
      playNitroEndPops();
      lastNitroEndTime = t;
    }
    wasNitroActive = nitroNow;
    prevSpeed = speed;

    // Virtual 3-gear shifting with hysteresis
    if (shiftCooldown > 0) shiftCooldown -= safeDt;
    if (currentGear === 1 && speedNorm > 0.40 && shiftCooldown <= 0) {
      currentGear = 2;
      smoothedRpm = Math.max(0.32, smoothedRpm - 0.18);
      shiftCooldown = 0.25;
      playExhaustPops(1, 0);
    } else if (currentGear === 2 && speedNorm > 0.78 && shiftCooldown <= 0) {
      currentGear = 3;
      smoothedRpm = Math.max(0.42, smoothedRpm - 0.16);
      shiftCooldown = 0.25;
      playExhaustPops(1, 0);
    } else if (currentGear === 3 && speedNorm < 0.66 && shiftCooldown <= 0) {
      currentGear = 2;
      shiftCooldown = 0.22;
    } else if (currentGear === 2 && speedNorm < 0.30 && shiftCooldown <= 0) {
      currentGear = 1;
      shiftCooldown = 0.22;
    }

    var targetRpm = 0.12;
    if (currentGear === 1) {
      targetRpm = 0.14 + (speedNorm / 0.40) * 0.76;
    } else if (currentGear === 2) {
      targetRpm = 0.36 + ((speedNorm - 0.30) / 0.48) * 0.56;
    } else {
      targetRpm = 0.46 + ((speedNorm - 0.66) / 0.62) * 0.54;
    }

    if (car.isDrifting) targetRpm += 0.12;
    if (boostActive) targetRpm = Math.max(targetRpm, 0.88) + NITRO_V8_RPM_BOOST;
    targetRpm = clamp(targetRpm, 0.12, boostActive ? 1.14 : 1.08);

    var rpmLerp = targetRpm > smoothedRpm ? 4.8 : 3.2;
    smoothedRpm += (targetRpm - smoothedRpm) * Math.min(1, safeDt * rpmLerp);

    // Drive V8 pulse buffer & soft sub rumble from virtual RPM (gentle roar lift during nitro/boost)
    var pulseRate = 0.58 + smoothedRpm * 1.24; // ~14.5 Hz idle -> ~45 Hz redline (slightly higher on boost)
    v8PulseSrc.playbackRate.setTargetAtTime(pulseRate, t, boostActive ? 0.04 : 0.06);

    var filterCutoff = 165 + smoothedRpm * 200 + loadFactor * 55 + (boostActive ? NITRO_V8_FILTER_BOOST : 0);
    v8Filter.frequency.setTargetAtTime(clamp(filterCutoff, 140, boostActive ? 540 : 460), t, boostActive ? 0.05 : 0.075);

    var subFreq = 22 + smoothedRpm * 42;
    v8SubOsc.frequency.setTargetAtTime(subFreq, t, 0.05);
    v8SubLfo.frequency.setTargetAtTime(4.8 + smoothedRpm * 8.5, t, 0.06);
    v8SubFilter.frequency.setTargetAtTime(140 + smoothedRpm * 150 + (boostActive ? 30 : 0), t, 0.05);

    // Restrained idle/coast (~0.03), unchanged normal V8, gentle ~+24% lift during nitro/boost
    var isCruising = speed > 18 || car.isDrifting || boostActive;
    var baseEngLevel = isCruising
      ? (0.048 + smoothedRpm * 0.072 + loadFactor * 0.025)
      : 0.03;
    var engLevel = boostActive ? (baseEngLevel * NITRO_V8_GAIN_MULT) : baseEngLevel;
    v8Out.gain.setTargetAtTime(Math.min(boostActive ? 0.21 : 0.17, engLevel), t, boostActive ? 0.065 : 0.095);

    // Event-based drift cues: short rear-axle entry bite + boost-ready mechanical click
    var isDriftingNow = Boolean(car.isDrifting);
    if (isDriftingNow) {
      if (!wasDrifting) {
        if (speed >= getDriftEntryMinSpeed() && (t - lastDriftEntryTime) >= DRIFT_ENTRY_COOLDOWN) {
          playDriftEntry(clamp(speedNorm, 0.7, 1.15));
          lastDriftEntryTime = t;
        }
        driftElapsed = 0;
        boostReadyCuePlayed = false;
      }
      driftElapsed += safeDt;
      if (!boostReadyCuePlayed && driftElapsed >= getDriftBoostMinTime()) {
        playDriftBoostReady();
        boostReadyCuePlayed = true;
      }
    } else {
      resetDriftState();
    }
    wasDrifting = isDriftingNow;

    // Optional legacy drift / tire 3-layer loop (off when DRIFT_LOOP_GAIN <= 0)
    if (DRIFT_LOOP_GAIN > 0 && driftOut) {
      var slipAbs = clamp(Math.abs(car.driftSlip || 0) * 1.9, 0, 1);
      var isBrakingSlide = Boolean(car.isBraking && speed > 45);
      var isSliding = (isDriftingNow && speed > 28) || isBrakingSlide;

      if (isSliding) {
        var slipFactor = isBrakingSlide ? Math.max(0.32, slipAbs) : Math.max(0.22, slipAbs);
        var spdFactor = clamp((speed - 25) / maxSpd, 0, 1.2);
        var driftBase = DRIFT_MASTER_LEVEL * DRIFT_LOOP_GAIN;
        var driftTarget = clamp(
          driftBase * (0.35 + spdFactor * 0.72) * (0.45 + slipFactor * 0.65),
          0,
          driftBase * 1.25
        );
        driftOut.gain.setTargetAtTime(driftTarget, t, DRIFT_ATTACK_TC);

        // A) Heavy sand/dirt drag (lowpass 260-520 Hz)
        var sandFreq = clamp(260 + spdFactor * 175 + slipFactor * 85, 260, 520);
        driftSandLp.frequency.setTargetAtTime(sandFreq, t, 0.06);
        driftSandOut.gain.setTargetAtTime(DRIFT_SAND_LEVEL, t, DRIFT_ATTACK_TC);

        // B) Gravel & pebbles (active only when speed > 80)
        var gravelTarget = speed > 80
          ? DRIFT_GRAVEL_LEVEL * clamp((speed - 80) / 210, 0, 1) * (0.4 + slipFactor * 0.85)
          : 0;
        driftGravelOut.gain.setTargetAtTime(gravelTarget, t, gravelTarget > 0 ? DRIFT_ATTACK_TC : DRIFT_RELEASE_TC);

        // C) Muffled rubber scrub (580-900 Hz, subtle on Stage 1 dust, clearer on Stage 2 concrete)
        var scrubBase = currentStage >= 2 ? DRIFT_SCRUB_STAGE2 : DRIFT_SCRUB_STAGE1;
        var scrubFreq = clamp(580 + spdFactor * 190 + slipFactor * 120, 580, 900);
        var scrubTarget = scrubBase * (0.35 + slipFactor * 0.75) * (isBrakingSlide ? 1.05 : 1.0);
        driftScrubBp.frequency.setTargetAtTime(scrubFreq, t, 0.06);
        driftScrubOut.gain.setTargetAtTime(scrubTarget, t, DRIFT_ATTACK_TC);
      } else {
        driftOut.gain.setTargetAtTime(0, t, DRIFT_RELEASE_TC);
        driftSandOut.gain.setTargetAtTime(0, t, DRIFT_RELEASE_TC);
        driftGravelOut.gain.setTargetAtTime(0, t, DRIFT_RELEASE_TC * 1.12);
        driftScrubOut.gain.setTargetAtTime(0, t, DRIFT_RELEASE_TC * 0.85);
      }
    }

    // Optional legacy nitro / boost hiss loop (off when NITRO_LOOP_GAIN <= 0)
    if (NITRO_LOOP_GAIN > 0 && nitroOut) {
      if (boostActive) {
        nitroFilter.frequency.setTargetAtTime(nitroNow ? 620 : 450, t, 0.045);
        nitroOut.gain.setTargetAtTime((nitroNow ? 0.14 : 0.085) * NITRO_LOOP_GAIN, t, 0.045);
      } else {
        nitroOut.gain.setTargetAtTime(0, t, 0.07);
      }
    }
  }

  // ---- One-shot Synthesis Helpers ----
  function playNoiseBurst(startTime, dur, filterType, freqStart, freqEnd, q, gainPeak, dest) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = false;
    var maxOff = Math.max(0.05, noiseBuffer.duration - dur - 0.05);
    var offset = Math.random() * maxOff;

    var filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + dur);
    }

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.006, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest || sfxGain);

    src.start(startTime, offset, dur + 0.02);
    src.stop(startTime + dur + 0.025);
  }

  function playTone(startTime, dur, type, freqStart, freqEnd, gainPeak, dest) {
    var osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + dur);
    }

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.005, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(g);
    g.connect(dest || sfxGain);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  function fireSingleGunshot(startTime, volScale) {
    var pitch = randRange(0.86, 1.14);
    var v = volScale || 1;
    // 1. Gunpowder crack (transient)
    playNoiseBurst(startTime, randRange(0.018, 0.028), 'bandpass', randRange(1600, 2900) * pitch, 720, 1.0, 0.12 * v, sfxGain);
    // 2. Chamber/body thump (low punch through gentle saturation)
    playNoiseBurst(startTime, randRange(0.035, 0.05), 'lowpass', randRange(180, 340) * pitch, 95, 1.1, 0.17 * v, sfxDrive);
    // 3. Dry outdoor tail
    playNoiseBurst(startTime + 0.006, randRange(0.055, 0.085), 'lowpass', randRange(500, 850) * pitch, 240, 0.7, 0.058 * v, sfxGain);
  }

  // ---- Public One-shot SFX (ALL names preserved) ----
  function playShot(multishot) {
    if (!canPlaySfx() || !checkCooldown('shot', 0.065)) return;
    var t = ctx.currentTime;
    var count = multishot && multishot > 1 ? Math.min(3, multishot) : 1;
    fireSingleGunshot(t, 0.86);
    if (count >= 2) {
      fireSingleGunshot(t + randRange(0.02, 0.025), 0.72);
    }
    if (count >= 3) {
      fireSingleGunshot(t + randRange(0.042, 0.048), 0.58);
    }
  }

  function playRocketLaunch() {
    if (!canPlaySfx() || !checkCooldown('rocket', 0.1)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.92, 1.08);
    playTone(t, 0.11, 'sine', 140 * pitch, 42, 0.24, sfxGain);
    playNoiseBurst(t, 0.28, 'bandpass', 1200 * pitch, 340, 0.85, 0.26, sfxDrive);
  }

  function playHit(heavy) {
    if (!canPlaySfx() || !checkCooldown('hit', 0.055)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.88, 1.16);
    if (heavy) {
      playNoiseBurst(t, 0.028, 'bandpass', 2400 * pitch, 1100, 2.2, 0.14, sfxGain);
      playNoiseBurst(t, 0.042, 'bandpass', 1100 * pitch, 480, 4.8, 0.11, sfxGain);
    } else {
      playNoiseBurst(t, 0.02, 'bandpass', 3200 * pitch, 1600, 2.6, 0.08, sfxGain);
    }
  }

  function playRam(intensity, isDrift, combo) {
    if (!canPlaySfx() || !checkCooldown('ram', 0.07)) return;
    var t = ctx.currentTime;
    var power = clamp(intensity || 1, 0.5, 1.4);
    var comboBoost = combo ? Math.min(6, combo) * 0.04 : 0;
    var pitch = randRange(0.92, 1.08) * (1 + comboBoost);

    // Heavy low thud
    playTone(t, 0.15, 'sine', 116 * pitch, 34, Math.min(0.46, 0.28 * power + (isDrift ? 0.09 : 0)), sfxGain);
    // Metal clang crunch through soft drive
    playNoiseBurst(t, 0.1, 'bandpass', (isDrift ? 1150 : 900) * pitch, 240, 1.4, Math.min(0.38, 0.24 * power), sfxDrive);
    if (isDrift) {
      playNoiseBurst(t + 0.01, 0.08, 'bandpass', 2100 * pitch, 950, 2.4, 0.16, sfxGain);
    }
  }

  function playWallSlam() {
    if (!canPlaySfx() || !checkCooldown('slam', 0.08)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.92, 1.08);
    playTone(t, 0.2, 'sine', 94 * pitch, 28, 0.44, sfxGain);
    playNoiseBurst(t, 0.18, 'lowpass', 880 * pitch, 160, 1.2, 0.36, sfxDrive);
    playNoiseBurst(t + 0.014, 0.12, 'bandpass', 1800 * pitch, 480, 2.0, 0.18, sfxGain);
  }

  function playEnemyDeath(type) {
    if (!canPlaySfx()) return;
    if (type !== 'boss' && !checkCooldown('death', 0.06)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.9, 1.12);

    if (type === 'boss') {
      playTone(t, 0.78, 'sine', 115, 24, 0.52, sfxGain);
      playNoiseBurst(t, 0.7, 'lowpass', 1350, 120, 0.8, 0.48, sfxDrive);
      playNoiseBurst(t + 0.12, 0.52, 'bandpass', 2100, 340, 1.3, 0.28, sfxGain);
    } else if (type === 'elite') {
      playTone(t, 0.26, 'sine', 135 * pitch, 38, 0.34, sfxGain);
      playNoiseBurst(t, 0.24, 'bandpass', 1050 * pitch, 220, 1.2, 0.28, sfxDrive);
      playNoiseBurst(t + 0.02, 0.14, 'bandpass', 2200 * pitch, 720, 2.2, 0.15, sfxGain);
    } else {
      playNoiseBurst(t, 0.11, 'bandpass', 1450 * pitch, 340, 1.6, 0.2, sfxDrive);
      playTone(t, 0.08, 'sine', 165 * pitch, 54, 0.16, sfxGain);
    }
  }

  function playExplosion(isBarrel) {
    if (!canPlaySfx() || !checkCooldown('explosion', 0.08)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.9, 1.08);
    var vol = isBarrel ? 1.0 : 0.8;
    var dur = isBarrel ? 0.5 : 0.36;

    playTone(t, dur * 0.72, 'sine', (isBarrel ? 112 : 98) * pitch, 26, 0.44 * vol, sfxGain);
    playNoiseBurst(t, dur, 'lowpass', (isBarrel ? 1150 : 920) * pitch, 125, 0.9, 0.38 * vol, sfxDrive);
    playNoiseBurst(t + 0.02, dur * 0.52, 'bandpass', 2100 * pitch, 460, 1.3, 0.2 * vol, sfxGain);
  }

  function playSawHit() {
    if (!canPlaySfx() || !checkCooldown('saw', 0.12)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.92, 1.12);
    playNoiseBurst(t, 0.075, 'bandpass', 2600 * pitch, 1200, 3.2, 0.2, sfxDrive);
    playNoiseBurst(t, 0.055, 'bandpass', 920 * pitch, 540, 4.0, 0.12, sfxGain);
  }

  function playPickup(type) {
    if (!canPlaySfx()) return;
    var t = ctx.currentTime;
    if (type === 'magnet') {
      // Soft industrial electromagnetic hum + gentle metallic chime
      playTone(t, 0.24, 'triangle', 146.8, 293.7, 0.14, sfxGain);
      playTone(t + 0.05, 0.22, 'sine', 293.7, 440, 0.11, sfxGain);
      playNoiseBurst(t, 0.18, 'bandpass', 620, 1480, 3.0, 0.09, sfxGain);
      return;
    }

    if (!checkCooldown('pickup', 0.05)) return;
    var now = nowSec();
    if (now - lastPickupTime < 0.7) {
      pickupStreak = Math.min(8, pickupStreak + 1);
    } else {
      pickupStreak = 0;
    }
    lastPickupTime = now;

    // Soft mechanical nut/gear clink (no square chiptune beep)
    var base = 520 * Math.pow(1.055, pickupStreak);
    playNoiseBurst(t, 0.015, 'bandpass', base * 4.2, base * 2.4, 2.8, 0.065, sfxGain);
    playTone(t, 0.055, 'sine', base, base * 0.96, 0.065, sfxGain);
    playTone(t, 0.038, 'sine', base * 1.498, base * 1.48, 0.03, sfxGain);
  }

  // ---- Internal Event-based Drift Cues ----
  function playDriftEntry(intensity) {
    if (!canPlaySfx() || !ctx) return;
    var t = ctx.currentTime;
    var v = DRIFT_ENTRY_LEVEL * clamp(intensity || 1, 0.65, 1.2);
    var pitch = randRange(0.92, 1.08);
    // Soft muffled rear-axle weight-shift thump (lowpass 320-400 Hz -> 165 Hz, 75-90 ms, no high hiss)
    playNoiseBurst(t, randRange(0.075, 0.09), 'lowpass', 360 * pitch, 165, 1.05, v, sfxGain);
    // Subtle suspension load click
    playTone(t, 0.058, 'sine', 98 * pitch, 44, v * 0.52, sfxGain);
    playNoiseBurst(t, 0.018, 'bandpass', 480 * pitch, 260, 1.8, v * 0.28, sfxGain);
  }

  function playDriftBoostReady() {
    if (!canPlaySfx() || !ctx || !checkCooldown('boostReady', 0.2)) return;
    var t = ctx.currentTime;
    var v = DRIFT_BOOST_READY_LEVEL;
    // Soft muted double valve click + gentle short turbine inhale (~90 ms, no harsh high beep)
    playNoiseBurst(t, 0.022, 'bandpass', 660, 440, 2.4, v * 0.42, sfxGain);
    playTone(t, 0.032, 'sine', 240, 210, v * 0.26, sfxGain);
    playNoiseBurst(t + 0.044, 0.024, 'bandpass', 900, 580, 2.2, v * 0.5, sfxGain);
    playTone(t + 0.044, 0.045, 'sine', 328, 346, v * 0.3, sfxGain);
    playNoiseBurst(t, 0.088, 'bandpass', 460, 1020, 1.5, v * 0.22, sfxGain);
  }

  // Quiet muffled exhaust overrun pops when nitro shuts off (25-35 ms, lowpass 240-360 Hz)
  function playNitroEndPops() {
    if (!canPlaySfx() || !ctx) return;
    var t = ctx.currentTime;
    var count = Math.random() < 0.55 ? 2 : 1;
    for (var i = 0; i < count; i++) {
      var pt = t + i * randRange(0.055, 0.085);
      var lpFreq = randRange(240, 360);
      playNoiseBurst(pt, randRange(0.025, 0.035), 'lowpass', lpFreq, 110, 1.0, NITRO_END_POPS_LEVEL, engineGain);
    }
  }

  function playDriftBoost() {
    if (!canPlaySfx() || !checkCooldown('boost', 0.12)) return;
    var t = ctx.currentTime;
    // Muffled low-end surge + warm kick + quiet exhaust pops (matches new nitro character, no hiss)
    playNoiseBurst(t, 0.11, 'lowpass', 580, 190, 0.95, 0.15, sfxDrive);
    playTone(t, 0.14, 'sine', 124, 46, 0.24, sfxGain);
    playExhaustPops(2, 0.045);
  }

  function playNitroStart() {
    if (!canPlaySfx() || !checkCooldown('nitroStart', 0.15)) return;
    var t = ctx.currentTime;
    var v = NITRO_START_LEVEL;
    // 1. Heavy low mechanical launch punch (140 -> 48 Hz, ~125-135 ms)
    playTone(t, 0.125, 'triangle', 140, 48, v, sfxDrive);
    playTone(t, 0.135, 'sine', 136, 46, v * 0.72, sfxGain);
    // 2. Short muffled fuel ignition thump in exhaust (lowpass 390 -> 150 Hz, 80-100 ms, no hiss)
    playNoiseBurst(t + 0.008, randRange(0.08, 0.1), 'lowpass', 390, 150, 1.0, v * 0.88, sfxDrive);
    // 3. Subtle dry throttle-valve click (~15 ms, strictly under 500 Hz)
    playNoiseBurst(t, 0.015, 'lowpass', 460, 220, 1.2, v * 0.34, sfxGain);
  }

  function playPlayerDamage() {
    if (!canPlaySfx() || !checkCooldown('playerDmg', 0.12)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.92, 1.06);
    playTone(t, 0.18, 'sine', 112 * pitch, 34, 0.34, sfxGain);
    playNoiseBurst(t, 0.15, 'bandpass', 1050 * pitch, 240, 1.8, 0.3, sfxDrive);
  }

  function playShooterLock() {
    if (!canPlaySfx() || !checkCooldown('shooterLock', 0.28)) return;
    var t = ctx.currentTime;
    playTone(t, 0.055, 'sine', 580, 640, 0.05, sfxGain);
  }

  function playShooterShot() {
    if (!canPlaySfx() || !checkCooldown('shooterShot', 0.09)) return;
    var t = ctx.currentTime;
    var pitch = randRange(0.9, 1.1);
    // Heavier muffled gun boom + metallic bolt clack (no sawtooth laser)
    playNoiseBurst(t, 0.09, 'lowpass', 380 * pitch, 110, 1.2, 0.32, sfxDrive);
    playNoiseBurst(t, 0.045, 'bandpass', 1900 * pitch, 720, 1.4, 0.2, sfxGain);
    playNoiseBurst(t + 0.008, 0.026, 'bandpass', 980 * pitch, 820, 5.2, 0.12, sfxGain);
  }

  function playBossSpawn() {
    if (!canPlaySfx()) return;
    var t = ctx.currentTime;
    // Deep grim convoy war horn (filtered low brassy pulse)
    var osc1 = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(62, t);
    osc1.frequency.linearRampToValueAtTime(56, t + 0.95);
    osc2.frequency.setValueAtTime(93, t);
    osc2.frequency.linearRampToValueAtTime(84, t + 0.95);

    var flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(260, t);
    flt.frequency.exponentialRampToValueAtTime(140, t + 0.95);
    flt.Q.value = 1.6;

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.98);

    osc1.connect(flt);
    osc2.connect(flt);
    flt.connect(g);
    g.connect(sfxDrive);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 1.0);
    osc2.stop(t + 1.0);

    playNoiseBurst(t, 0.65, 'lowpass', 320, 120, 1.2, 0.18, sfxGain);
  }

  function playBossCharge() {
    if (!canPlaySfx() || !checkCooldown('bossCharge', 0.25)) return;
    var t = ctx.currentTime;
    playTone(t, 0.26, 'sine', 76, 128, 0.26, sfxGain);
    playNoiseBurst(t, 0.26, 'bandpass', 420, 960, 1.4, 0.26, sfxDrive);
  }

  function playLevelUp() {
    if (!canPlayUi()) return;
    var t = ctx.currentTime;
    // Industrial wrench ratchet + muted low power chord
    playNoiseBurst(t, 0.032, 'bandpass', 2200, 1400, 2.5, 0.16, sfxGain);
    playTone(t + 0.02, 0.26, 'triangle', 146.8, 146.8, 0.18, sfxGain);
    playTone(t + 0.07, 0.28, 'triangle', 220.0, 220.0, 0.16, sfxGain);
    playTone(t + 0.12, 0.34, 'sine', 293.7, 293.7, 0.2, sfxGain);
  }

  function playVictory() {
    if (!canPlayUi()) return;
    var t = ctx.currentTime;
    playTone(t, 0.3, 'triangle', 146.8, 146.8, 0.22, sfxGain);
    playTone(t + 0.12, 0.32, 'triangle', 220.0, 220.0, 0.22, sfxGain);
    playTone(t + 0.24, 0.56, 'triangle', 293.7, 293.7, 0.24, sfxGain);
    playNoiseBurst(t + 0.24, 0.38, 'bandpass', 580, 320, 2.0, 0.1, sfxGain);
  }

  function playDefeat() {
    if (!canPlayUi()) return;
    var t = ctx.currentTime;
    // Stalling V8 engine dying down
    playTone(t, 0.65, 'triangle', 92, 24, 0.32, sfxGain);
    playNoiseBurst(t, 0.55, 'lowpass', 520, 95, 1.3, 0.24, sfxDrive);
    playExhaustPops(2, 0.18);
  }

  function playUiClick() {
    if (!canPlayUi() || !checkCooldown('ui', 0.04)) return;
    var t = ctx.currentTime;
    // Dry mechanical metal toggle click (no square beep)
    playNoiseBurst(t, 0.018, 'bandpass', 2400, 1200, 2.0, 0.14, sfxGain);
    playTone(t, 0.024, 'sine', 165, 92, 0.1, sfxGain);
  }

  DG.Audio = {
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    setSfxEnabled: setSfxEnabled,
    isSfxEnabled: isSfxEnabled,
    setMusicEnabled: setMusicEnabled,
    isMusicEnabled: isMusicEnabled,
    pause: pause,
    resume: resume,
    updateContinuous: updateContinuous,
    resetLoops: resetLoops,
    playShot: playShot,
    playRocketLaunch: playRocketLaunch,
    playHit: playHit,
    playRam: playRam,
    playWallSlam: playWallSlam,
    playEnemyDeath: playEnemyDeath,
    playExplosion: playExplosion,
    playSawHit: playSawHit,
    playPickup: playPickup,
    playDriftBoost: playDriftBoost,
    playNitroStart: playNitroStart,
    playPlayerDamage: playPlayerDamage,
    playShooterLock: playShooterLock,
    playShooterShot: playShooterShot,
    playBossSpawn: playBossSpawn,
    playBossCharge: playBossCharge,
    playLevelUp: playLevelUp,
    playVictory: playVictory,
    playDefeat: playDefeat,
    playUiClick: playUiClick
  };
})(window.DG = window.DG || {});
