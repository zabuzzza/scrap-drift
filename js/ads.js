(function (DG) {
  'use strict';

  var provider = null;
  var isShowing = false;
  var lastInterstitialTs = 0;
  var mockRafId = 0;
  var mockStartTs = 0;
  var mockDurationMs = 1200;
  var activeFinishFn = null;

  function getCfg() {
    return (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.ads)
      ? DG.Config.GARAGE.ads
      : { mockDurationMs: 1200, interstitialCooldownSec: 60 };
  }

  function nowSec() {
    return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  }

  function setProvider(nextProvider) {
    if (nextProvider && typeof nextProvider === 'object') {
      provider = nextProvider;
    } else {
      provider = null;
    }
  }

  function isRewardedAvailable(placement) {
    if (isShowing) return false;
    if (provider) {
      if (typeof provider.isRewardedAvailable !== 'function' || typeof provider.showRewarded !== 'function') {
        return false;
      }
      try {
        return Boolean(provider.isRewardedAvailable(placement));
      } catch (err) {
        return false;
      }
    }
    return true;
  }

  function getMockElements() {
    return {
      overlay: document.getElementById('ad-overlay'),
      title: document.getElementById('ad-title'),
      placement: document.getElementById('ad-placement'),
      status: document.getElementById('ad-status'),
      bar: document.getElementById('ad-progress-fill'),
      cancelBtn: document.getElementById('ad-cancel-btn'),
      cancelTxt: document.getElementById('ad-cancel-txt')
    };
  }

  function pauseForAd() {
    var mode = DG.State ? DG.State.mode : 'menu';
    var wasPlaying = mode === 'playing';
    var wasEnded = mode === 'ended';
    var wasLevelUp = Boolean(
      DG.Game && typeof DG.Game.isLevelUpOpen === 'function' && DG.Game.isLevelUpOpen()
    );

    if (wasPlaying && DG.Game && typeof DG.Game.setPaused === 'function') {
      DG.Game.setPaused(true, false);
    }
    if (DG.Audio && typeof DG.Audio.pause === 'function') {
      DG.Audio.pause();
    }

    return {
      wasPlaying: wasPlaying,
      wasEnded: wasEnded,
      wasLevelUp: wasLevelUp
    };
  }

  function restoreAfterAd(ctxState) {
    if (!ctxState) return;
    if (ctxState.wasPlaying && DG.Game && typeof DG.Game.setPaused === 'function') {
      DG.Game.setPaused(false);
      return;
    }
    if (!ctxState.wasEnded && ctxState.wasLevelUp && DG.Audio && typeof DG.Audio.resume === 'function') {
      DG.Audio.resume();
    }
  }

  function runMockOverlay(placement, onComplete, onCancel) {
    var els = getMockElements();
    var cfg = getCfg();
    mockDurationMs = Math.max(400, Number(cfg.mockDurationMs) || 1200);

    if (!els.overlay) {
      var fallbackTimer = setTimeout(function () {
        onComplete();
      }, mockDurationMs);
      activeFinishFn = function () {
        clearTimeout(fallbackTimer);
      };
      return;
    }

    var placementKey = 'ad.placement.' + placement;
    if (els.title) els.title.textContent = DG.t('ad.title');
    if (els.placement) els.placement.textContent = DG.t(placementKey);
    if (els.cancelTxt) els.cancelTxt.textContent = DG.t('ad.cancel');
    if (els.bar) els.bar.style.width = '0%';
    if (els.status) {
      els.status.textContent = DG.t('ad.wait', {
        sec: (mockDurationMs / 1000).toFixed(1)
      });
    }

    var finished = false;

    function cleanup() {
      if (mockRafId) {
        cancelAnimationFrame(mockRafId);
        mockRafId = 0;
      }
      if (els.cancelBtn) {
        els.cancelBtn.onclick = null;
      }
      els.overlay.classList.remove('active');
      activeFinishFn = null;
    }

    function finish(rewarded) {
      if (finished) return;
      finished = true;
      cleanup();
      if (rewarded) {
        onComplete();
      } else {
        onCancel();
      }
    }

    activeFinishFn = function () {
      finish(false);
    };

    if (els.cancelBtn) {
      els.cancelBtn.onclick = function () {
        finish(false);
      };
    }

    els.overlay.classList.add('active');
    mockStartTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());

    function tick(ts) {
      if (finished) return;
      var now = typeof ts === 'number' ? ts : (typeof performance !== 'undefined' ? performance.now() : Date.now());
      var elapsed = Math.max(0, now - mockStartTs);
      var pct = Math.min(1, elapsed / mockDurationMs);
      if (els.bar) {
        els.bar.style.width = (pct * 100).toFixed(1) + '%';
      }
      if (els.status) {
        var rem = Math.max(0, (mockDurationMs - elapsed) / 1000);
        els.status.textContent = DG.t('ad.wait', { sec: rem.toFixed(1) });
      }
      if (pct >= 1) {
        finish(true);
        return;
      }
      mockRafId = requestAnimationFrame(tick);
    }

    mockRafId = requestAnimationFrame(tick);
  }

  function showRewarded(placement, callbacks) {
    var cb = callbacks && typeof callbacks === 'object' ? callbacks : {};
    var onReward = typeof cb.onReward === 'function' ? cb.onReward : null;
    var onClose = typeof cb.onClose === 'function' ? cb.onClose : null;
    var onError = typeof cb.onError === 'function' ? cb.onError : null;

    if (isShowing) {
      if (onError) onError('busy');
      return false;
    }

    if (provider) {
      if (typeof provider.showRewarded !== 'function' || !isRewardedAvailable(placement)) {
        if (onError) onError('unavailable');
        if (onClose) onClose(false);
        return false;
      }

      isShowing = true;
      var extCtx = pauseForAd();
      var extDone = false;

      function closeExternal(rewarded) {
        if (extDone) return;
        extDone = true;
        isShowing = false;
        restoreAfterAd(extCtx);
        if (rewarded && onReward) onReward();
        if (onClose) onClose(Boolean(rewarded));
      }

      try {
        provider.showRewarded(placement, {
          onReward: function () {
            closeExternal(true);
          },
          onClose: function () {
            closeExternal(false);
          },
          onError: function (err) {
            if (extDone) return;
            extDone = true;
            isShowing = false;
            restoreAfterAd(extCtx);
            if (onError) onError(err);
            if (onClose) onClose(false);
          }
        });
      } catch (err) {
        if (!extDone) {
          extDone = true;
          isShowing = false;
          restoreAfterAd(extCtx);
          if (onError) onError(err);
          if (onClose) onClose(false);
        }
      }
      return true;
    }

    isShowing = true;
    var adCtx = pauseForAd();

    runMockOverlay(
      placement,
      function () {
        isShowing = false;
        restoreAfterAd(adCtx);
        if (onReward) onReward();
        if (onClose) onClose(true);
      },
      function () {
        isShowing = false;
        restoreAfterAd(adCtx);
        if (onClose) onClose(false);
      }
    );
    return true;
  }

  function showInterstitial(placement, onClose) {
    var done = typeof onClose === 'function' ? onClose : null;
    if (isShowing) {
      if (done) done(false);
      return false;
    }

    var cfg = getCfg();
    var cooldown = Number(cfg.interstitialCooldownSec) || 60;
    var now = nowSec();
    if (lastInterstitialTs > 0 && (now - lastInterstitialTs) < cooldown) {
      if (done) done(false);
      return false;
    }

    if (provider) {
      if (typeof provider.showInterstitial !== 'function') {
        if (done) done(false);
        return false;
      }
      isShowing = true;
      var extCtx = pauseForAd();
      var extDone = false;
      lastInterstitialTs = now;
      function finishInterstitial(shown) {
        if (extDone) return;
        extDone = true;
        isShowing = false;
        restoreAfterAd(extCtx);
        if (done) done(Boolean(shown));
      }
      try {
        provider.showInterstitial(placement, function () {
          finishInterstitial(true);
        });
      } catch (err) {
        finishInterstitial(false);
      }
      return true;
    }

    // Local stub: silently respect cooldown without intrusive popups
    lastInterstitialTs = now;
    if (done) done(false);
    return false;
  }

  function cancelActive() {
    if (typeof activeFinishFn === 'function') {
      activeFinishFn();
    }
  }

  DG.Ads = {
    setProvider: setProvider,
    isRewardedAvailable: isRewardedAvailable,
    isShowing: function () { return isShowing; },
    showRewarded: showRewarded,
    showInterstitial: showInterstitial,
    cancelActive: cancelActive
  };
})(window.DG = window.DG || {});
