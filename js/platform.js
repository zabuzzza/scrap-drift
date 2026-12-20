(function (DG) {
  'use strict';

  var LOAD_TIMEOUT_MS = 3500;
  var SAVE_DEBOUNCE_MS = 250;

  var ytgame = (typeof window !== 'undefined' && typeof window.ytgame !== 'undefined' && window.ytgame !== null)
    ? window.ytgame
    : null;

  var isPlayables = detectPlayables(ytgame);

  var initPromise = null;
  var firstFrameNotified = false;
  var gameReadyNotified = false;
  var pendingSaveStr = null;
  var saveTimer = null;
  var unsubscribers = [];

  function detectPlayables(sdk) {
    if (!sdk || typeof sdk !== 'object') return false;
    if (sdk.IN_PLAYABLES_ENV === true) return true;
    var hasGame = Boolean(sdk.game && typeof sdk.game === 'object');
    var hasSystem = Boolean(sdk.system && typeof sdk.system === 'object');
    return hasGame || hasSystem;
  }

  function safeCall(fn) {
    if (typeof fn !== 'function') return;
    try {
      fn();
    } catch (err) {
      // Ignore callback errors
    }
  }

  function swallowRejection(result) {
    if (result && typeof result.catch === 'function') {
      result.catch(function () {});
    }
  }

  function recordUnsub(maybeUnsub) {
    if (typeof maybeUnsub === 'function') {
      unsubscribers.push(maybeUnsub);
    }
  }

  function createCloudStorageAdapter() {
    return {
      load: function () {
        return null;
      },
      save: function (jsonStr) {
        if (!isPlayables || !ytgame || !ytgame.game || typeof ytgame.game.saveData !== 'function') {
          return;
        }
        if (typeof jsonStr !== 'string') return;
        pendingSaveStr = jsonStr;
        if (saveTimer !== null) {
          clearTimeout(saveTimer);
        }
        saveTimer = setTimeout(function () {
          saveTimer = null;
          flushSaves();
        }, SAVE_DEBOUNCE_MS);
      }
    };
  }

  function flushSaves() {
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (pendingSaveStr === null) return false;
    var payload = pendingSaveStr;
    pendingSaveStr = null;

    if (!isPlayables || !ytgame || !ytgame.game || typeof ytgame.game.saveData !== 'function') {
      return false;
    }

    try {
      var res = ytgame.game.saveData(payload);
      swallowRejection(res);
      return true;
    } catch (err) {
      return false;
    }
  }

  // NOTE: Verify exact ytgame.ads rewarded/interstitial method signatures against
  // the current YouTube Playables SDK documentation before enabling live ads.
  // Keep isRewardedAvailable() returning false until a verified SDK method is wired here.
  function createPlayablesAdsProvider() {
    return {
      isRewardedAvailable: function () {
        return false;
      },
      showRewarded: function (placement, callbacks) {
        if (callbacks && typeof callbacks.onError === 'function') {
          callbacks.onError('unavailable');
        }
        if (callbacks && typeof callbacks.onClose === 'function') {
          callbacks.onClose(false);
        }
      },
      showInterstitial: function (placement, onClose) {
        if (typeof onClose === 'function') {
          onClose(false);
        }
      }
    };
  }

  function applyAudioState(enabled, onAudioChange) {
    var flag = Boolean(enabled);
    if (DG.Audio && typeof DG.Audio.setEnabled === 'function') {
      DG.Audio.setEnabled(flag);
    }
    if (typeof onAudioChange === 'function') {
      try {
        onAudioChange(flag);
      } catch (err) {
        // Ignore listener error
      }
    }
  }

  function applySystemLanguage(langCode) {
    if (typeof langCode !== 'string' || langCode.length === 0) return;
    if (DG.Storage && typeof DG.Storage.hasSavedLang === 'function' && DG.Storage.hasSavedLang()) {
      return;
    }
    var normalized = langCode.toLowerCase().indexOf('ru') === 0 ? 'ru' : 'en';
    if (typeof DG.setLang === 'function') {
      DG.setLang(normalized);
    }
  }

  function resolveWithTimeout(promiseLike, timeoutMs) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        resolve(null);
      }, timeoutMs);

      function finish(value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(value);
      }

      if (promiseLike && typeof promiseLike.then === 'function') {
        promiseLike.then(finish, function () {
          finish(null);
        });
      } else {
        finish(promiseLike);
      }
    });
  }

  function init(callbacks) {
    if (initPromise) return initPromise;

    var cb = callbacks && typeof callbacks === 'object' ? callbacks : {};
    var onPause = typeof cb.onPause === 'function' ? cb.onPause : null;
    var onResume = typeof cb.onResume === 'function' ? cb.onResume : null;
    var onAudioChange = typeof cb.onAudioChange === 'function' ? cb.onAudioChange : null;
    var onReadyData = typeof cb.onReadyData === 'function' ? cb.onReadyData : null;

    var readyCalled = false;
    function fireReadyData() {
      if (readyCalled) return;
      readyCalled = true;
      safeCall(onReadyData);
    }

    if (!isPlayables) {
      fireReadyData();
      initPromise = Promise.resolve();
      return initPromise;
    }

    // Prevent default values from overwriting cloud data before loadData() settles
    if (DG.Storage && typeof DG.Storage.setWriteDeferred === 'function') {
      DG.Storage.setWriteDeferred(true);
    }

    // Disable local AD SIMULATION overlay immediately in Playables
    if (DG.Ads && typeof DG.Ads.setProvider === 'function') {
      DG.Ads.setProvider(createPlayablesAdsProvider());
    }

    // 1. Audio state & subscription
    var sys = ytgame.system && typeof ytgame.system === 'object' ? ytgame.system : null;
    if (sys) {
      if (typeof sys.isAudioEnabled === 'function') {
        try {
          var audioInit = sys.isAudioEnabled();
          if (typeof audioInit === 'boolean') {
            applyAudioState(audioInit, onAudioChange);
          }
        } catch (err) {
          // Ignore SDK read error
        }
      }

      if (typeof sys.onAudioEnabledChange === 'function') {
        try {
          recordUnsub(sys.onAudioEnabledChange(function (isEnabled) {
            applyAudioState(isEnabled, onAudioChange);
          }));
        } catch (err) {
          // Ignore SDK subscription error
        }
      }

      // 2. System pause / resume subscriptions
      if (typeof sys.onPause === 'function') {
        try {
          recordUnsub(sys.onPause(function () {
            flushSaves();
            safeCall(onPause);
          }));
        } catch (err) {
          // Ignore SDK subscription error
        }
      }

      if (typeof sys.onResume === 'function') {
        try {
          recordUnsub(sys.onResume(function () {
            safeCall(onResume);
          }));
        } catch (err) {
          // Ignore SDK subscription error
        }
      }
    }

    // 3. Load cloud data with timeout
    var loadPromise = Promise.resolve(null);
    if (ytgame.game && typeof ytgame.game.loadData === 'function') {
      try {
        loadPromise = resolveWithTimeout(ytgame.game.loadData(), LOAD_TIMEOUT_MS);
      } catch (err) {
        loadPromise = Promise.resolve(null);
      }
    }

    initPromise = loadPromise.then(function (dataStr) {
      if (typeof dataStr === 'string' && dataStr.length > 0 && DG.Storage && typeof DG.Storage.hydrate === 'function') {
        DG.Storage.hydrate(dataStr);
      }

      // 4. Optional system language check (only if user has no saved language)
      var langPromise = Promise.resolve();
      if (sys && typeof sys.getLanguage === 'function' &&
          !(DG.Storage && typeof DG.Storage.hasSavedLang === 'function' && DG.Storage.hasSavedLang())) {
        try {
          var langRes = sys.getLanguage();
          if (langRes && typeof langRes.then === 'function') {
            langPromise = resolveWithTimeout(langRes, 1000).then(function (resolvedLang) {
              applySystemLanguage(resolvedLang);
            });
          } else {
            applySystemLanguage(langRes);
          }
        } catch (err) {
          // Ignore SDK language error
        }
      }

      return langPromise;
    }).then(function () {
      // 5. Connect cloud save adapter and lift deferred write lock
      if (DG.Storage) {
        if (typeof DG.Storage.setBackend === 'function') {
          DG.Storage.setBackend(createCloudStorageAdapter());
        }
        if (typeof DG.Storage.setWriteDeferred === 'function') {
          DG.Storage.setWriteDeferred(false);
        }
      }
      fireReadyData();
    }, function () {
      if (DG.Storage) {
        if (typeof DG.Storage.setBackend === 'function') {
          DG.Storage.setBackend(createCloudStorageAdapter());
        }
        if (typeof DG.Storage.setWriteDeferred === 'function') {
          DG.Storage.setWriteDeferred(false);
        }
      }
      fireReadyData();
    });

    return initPromise;
  }

  function notifyFirstFrameReady() {
    if (firstFrameNotified) return false;
    firstFrameNotified = true;
    if (!isPlayables || !ytgame || !ytgame.game || typeof ytgame.game.firstFrameReady !== 'function') {
      return false;
    }
    try {
      swallowRejection(ytgame.game.firstFrameReady());
      return true;
    } catch (err) {
      return false;
    }
  }

  function notifyGameReady() {
    if (gameReadyNotified) return false;
    gameReadyNotified = true;
    if (!isPlayables || !ytgame || !ytgame.game || typeof ytgame.game.gameReady !== 'function') {
      return false;
    }
    try {
      swallowRejection(ytgame.game.gameReady());
      return true;
    } catch (err) {
      return false;
    }
  }

  function sendScore(score) {
    var value = Math.floor(Number(score));
    if (!isFinite(value) || value <= 0) return false;
    if (!isPlayables || !ytgame || !ytgame.engagement || typeof ytgame.engagement.sendScore !== 'function') {
      return false;
    }
    try {
      swallowRejection(ytgame.engagement.sendScore({ value: value }));
      return true;
    } catch (err) {
      return false;
    }
  }

  DG.Platform = {
    isPlayables: isPlayables,
    init: init,
    notifyFirstFrameReady: notifyFirstFrameReady,
    notifyGameReady: notifyGameReady,
    sendScore: sendScore,
    flushSaves: flushSaves
  };
})(window.DG = window.DG || {});
