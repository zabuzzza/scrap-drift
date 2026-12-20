(function (DG) {
  'use strict';

  var STORAGE_KEY = 'scrap_drift_save_v1';
  var SCHEMA_VERSION = 1;
  var UPGRADE_KEYS = ['bumper', 'armor', 'turret', 'engine', 'nitro'];
  var MAX_UPGRADE_LVL = 5;
  var MAX_STAGE = 2;

  var backendAdapter = null;
  var memoryStore = null;
  var hydrated = false;
  var writeDeferred = false;
  var savedLangExplicit = false;
  var data = createDefaultData();

  function createDefaultData() {
    return {
      version: SCHEMA_VERSION,
      scrap: 0,
      upgrades: {
        bumper: 0,
        armor: 0,
        turret: 0,
        engine: 0,
        nitro: 0
      },
      unlockedStage: 1,
      selectedStage: 1,
      lang: 'en',
      sfxEnabled: true,
      musicEnabled: true,
      bestKills: 0,
      bestTime: 0,
      bestScore: 0,
      totalRuns: 0,
      totalVictories: 0
    };
  }

  function toInt(val, min, max, fallback) {
    var num = Number(val);
    if (!isFinite(num)) return fallback;
    var floored = Math.floor(num);
    if (floored < min) return min;
    if (typeof max === 'number' && floored > max) return max;
    return floored;
  }

  function toNonNegFloat(val, fallback) {
    var num = Number(val);
    if (!isFinite(num) || num < 0) return fallback;
    return Math.round(num * 10) / 10;
  }

  function cloneData(src) {
    return {
      version: src.version,
      scrap: src.scrap,
      upgrades: {
        bumper: src.upgrades.bumper,
        armor: src.upgrades.armor,
        turret: src.upgrades.turret,
        engine: src.upgrades.engine,
        nitro: src.upgrades.nitro
      },
      unlockedStage: src.unlockedStage,
      selectedStage: src.selectedStage,
      lang: src.lang,
      sfxEnabled: src.sfxEnabled,
      musicEnabled: src.musicEnabled,
      bestKills: src.bestKills,
      bestTime: src.bestTime,
      bestScore: src.bestScore,
      totalRuns: src.totalRuns,
      totalVictories: src.totalVictories
    };
  }

  function sanitize(raw) {
    var base = createDefaultData();
    if (!raw || typeof raw !== 'object') {
      return base;
    }

    var maxLvl = (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.maxLevel)
      ? DG.Config.GARAGE.maxLevel
      : MAX_UPGRADE_LVL;
    var maxStage = (DG.Config && DG.Config.STAGES && DG.Config.STAGES.length)
      ? Math.max(MAX_STAGE, DG.Config.STAGES.length)
      : MAX_STAGE;

    base.version = SCHEMA_VERSION;
    base.scrap = toInt(raw.scrap, 0, undefined, 0);

    var rawUpg = raw.upgrades && typeof raw.upgrades === 'object' ? raw.upgrades : {};
    for (var i = 0; i < UPGRADE_KEYS.length; i++) {
      var k = UPGRADE_KEYS[i];
      base.upgrades[k] = toInt(rawUpg[k], 0, maxLvl, 0);
    }

    base.unlockedStage = toInt(raw.unlockedStage, 1, maxStage, 1);
    base.selectedStage = toInt(raw.selectedStage, 1, base.unlockedStage, 1);

    base.lang = (raw.lang === 'ru' || raw.lang === 'en') ? raw.lang : 'en';
    base.sfxEnabled = typeof raw.sfxEnabled === 'boolean' ? raw.sfxEnabled : true;
    base.musicEnabled = typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : true;

    base.bestKills = toInt(raw.bestKills, 0, undefined, 0);
    base.bestTime = toNonNegFloat(raw.bestTime, 0);
    base.bestScore = toInt(raw.bestScore, 0, undefined, 0);
    base.totalRuns = toInt(raw.totalRuns, 0, undefined, 0);
    base.totalVictories = toInt(raw.totalVictories, 0, undefined, 0);

    return base;
  }

  function readRaw() {
    if (backendAdapter && typeof backendAdapter.load === 'function') {
      try {
        var adapterVal = backendAdapter.load();
        if (typeof adapterVal === 'string') return adapterVal;
        if (adapterVal && typeof adapterVal === 'object') return JSON.stringify(adapterVal);
      } catch (err) {
        // Fallback to memory / localStorage
      }
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        var stored = window.localStorage.getItem(STORAGE_KEY);
        if (typeof stored === 'string') {
          memoryStore = stored;
          return stored;
        }
      }
    } catch (err) {
      // Storage blocked (e.g. strict file:// or webview) — use in-memory fallback
    }

    return memoryStore;
  }

  function writeRaw(str) {
    memoryStore = str;
    if (writeDeferred) {
      return false;
    }

    var ok = false;

    if (backendAdapter && typeof backendAdapter.save === 'function') {
      try {
        var saveRes = backendAdapter.save(str);
        if (saveRes && typeof saveRes.catch === 'function') {
          saveRes.catch(function () {});
        }
        ok = true;
      } catch (err) {
        ok = false;
      }
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, str);
        ok = true;
      }
    } catch (err) {
      // Fallback kept in memoryStore
    }

    return ok;
  }

  function setWriteDeferred(flag) {
    writeDeferred = Boolean(flag);
  }

  function isHydrated() {
    return hydrated;
  }

  function hasSavedLang() {
    return savedLangExplicit;
  }

  function setBackend(adapter) {
    if (adapter && typeof adapter === 'object') {
      backendAdapter = adapter;
    } else {
      backendAdapter = null;
    }
  }

  function serialize() {
    try {
      return JSON.stringify(data);
    } catch (err) {
      return JSON.stringify(createDefaultData());
    }
  }

  function hydrate(jsonString) {
    var parsed = null;
    if (typeof jsonString === 'string' && jsonString.length > 0) {
      try {
        parsed = JSON.parse(jsonString);
      } catch (err) {
        return null;
      }
    } else if (jsonString && typeof jsonString === 'object') {
      parsed = jsonString;
    } else {
      return null;
    }
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    data = sanitize(parsed);
    savedLangExplicit = (parsed.lang === 'ru' || parsed.lang === 'en');
    try {
      memoryStore = JSON.stringify(data);
    } catch (err) {
      // Keep existing memoryStore
    }
    hydrated = true;
    writeDeferred = false;
    return cloneData(data);
  }

  function load() {
    var raw = readRaw();
    if (!raw) {
      data = createDefaultData();
      savedLangExplicit = false;
      hydrated = true;
      return cloneData(data);
    }
    var result = hydrate(raw);
    if (!result) {
      data = createDefaultData();
      savedLangExplicit = false;
      hydrated = true;
      return cloneData(data);
    }
    return result;
  }

  function save() {
    return writeRaw(serialize());
  }

  function get() {
    return cloneData(data);
  }

  function addScrap(amount) {
    var add = toInt(amount, 0, undefined, 0);
    if (add > 0) {
      data.scrap += add;
      save();
    }
    return data.scrap;
  }

  function spendScrap(amount) {
    var cost = toInt(amount, 0, undefined, 0);
    if (cost <= 0 || data.scrap < cost) {
      return false;
    }
    data.scrap -= cost;
    save();
    return true;
  }

  function setUpgrade(key, lvl) {
    if (UPGRADE_KEYS.indexOf(key) === -1) return 0;
    var maxLvl = (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.maxLevel)
      ? DG.Config.GARAGE.maxLevel
      : MAX_UPGRADE_LVL;
    var clamped = toInt(lvl, 0, maxLvl, data.upgrades[key]);
    data.upgrades[key] = clamped;
    save();
    return clamped;
  }

  function unlockStage(stage) {
    var maxStage = (DG.Config && DG.Config.STAGES && DG.Config.STAGES.length)
      ? Math.max(MAX_STAGE, DG.Config.STAGES.length)
      : MAX_STAGE;
    var target = toInt(stage, 1, maxStage, data.unlockedStage);
    if (target > data.unlockedStage) {
      data.unlockedStage = target;
      save();
    }
    return data.unlockedStage;
  }

  function setSelectedStage(stage) {
    var clamped = toInt(stage, 1, data.unlockedStage, data.selectedStage);
    data.selectedStage = clamped;
    save();
    return data.selectedStage;
  }

  function setSetting(key, val) {
    if (key === 'lang') {
      if (val !== 'en' && val !== 'ru') return false;
      data.lang = val;
      savedLangExplicit = true;
      save();
      return true;
    }
    if (key === 'sfxEnabled') {
      data.sfxEnabled = Boolean(val);
      save();
      return true;
    }
    if (key === 'musicEnabled') {
      data.musicEnabled = Boolean(val);
      save();
      return true;
    }
    return false;
  }

  function recordRun(stats) {
    var s = stats && typeof stats === 'object' ? stats : {};
    var kills = toInt(s.kills, 0, undefined, 0);
    var time = toNonNegFloat(s.time, 0);
    var score = toInt(s.score, 0, undefined, 0);
    var victory = Boolean(s.victory);

    data.totalRuns += 1;
    if (victory) {
      data.totalVictories += 1;
    }
    if (kills > data.bestKills) {
      data.bestKills = kills;
    }
    if (time > data.bestTime) {
      data.bestTime = time;
    }
    if (score > data.bestScore) {
      data.bestScore = score;
    }
    save();
    return cloneData(data);
  }

  DG.Storage = {
    KEY: STORAGE_KEY,
    UPGRADE_KEYS: UPGRADE_KEYS.slice(),
    setBackend: setBackend,
    setWriteDeferred: setWriteDeferred,
    isHydrated: isHydrated,
    hasSavedLang: hasSavedLang,
    load: load,
    get: get,
    save: save,
    serialize: serialize,
    hydrate: hydrate,
    addScrap: addScrap,
    spendScrap: spendScrap,
    setUpgrade: setUpgrade,
    unlockStage: unlockStage,
    setSelectedStage: setSelectedStage,
    setSetting: setSetting,
    recordRun: recordRun
  };
})(window.DG = window.DG || {});
