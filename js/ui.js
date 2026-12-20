(function (DG) {
  'use strict';

  var els = {};
  var activeCardEntries = [];
  var currentCardIds = [];
  var activeLevelUpOnSelect = null;
  var initialized = false;
  var lastDriftCombo = 0;
  var garageOpen = false;
  var garageRafId = 0;
  var garagePreviewCtx = null;

  function formatTime(sec) {
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function injectIcons() {
    DG.Icons.set(document.getElementById('icon-lvl'), 'level');
    DG.Icons.set(document.getElementById('icon-time'), 'timer');
    DG.Icons.set(document.getElementById('icon-kills'), 'kills');
    DG.Icons.set(document.getElementById('icon-hud-scrap'), 'scrap');
    DG.Icons.set(document.getElementById('icon-menu-scrap'), 'scrap');
    DG.Icons.set(document.getElementById('icon-garage-scrap'), 'scrap');
    DG.Icons.set(document.getElementById('icon-end-scrap'), 'scrap');
    DG.Icons.set(document.getElementById('icon-garage'), 'garage');
    DG.Icons.set(document.getElementById('icon-reroll-ad'), 'ad');
    DG.Icons.set(document.getElementById('icon-revive-ad'), 'ad');
    DG.Icons.set(document.getElementById('icon-double-ad'), 'ad');
    DG.Icons.set(document.getElementById('icon-ad-overlay'), 'ad');
    DG.Icons.set(document.getElementById('icon-pause'), 'pause');
    DG.Icons.set(document.getElementById('icon-drift'), 'drift');
    DG.Icons.set(document.getElementById('icon-nitro'), 'nitro');
    DG.Icons.set(document.getElementById('icon-play'), 'play');
    DG.Icons.set(document.getElementById('icon-next-stage'), 'play');
    DG.Icons.set(document.getElementById('icon-resume'), 'play');
    DG.Icons.set(document.getElementById('icon-pause-restart'), 'restart');
    DG.Icons.set(document.getElementById('icon-restart'), 'restart');
    DG.Icons.set(document.getElementById('icon-menu-lang'), 'lang');
    DG.Icons.set(document.getElementById('icon-pause-lang'), 'lang');
  }

  function init() {
    if (initialized) return;
    initialized = true;

    els.hud = document.getElementById('hud');
    els.actionControls = document.getElementById('action-controls');
    els.xpBar = document.getElementById('xp-bar');
    els.lvlLabel = document.getElementById('lvl-label');
    els.lvlTxt = document.getElementById('lvl-txt');
    els.timeTxt = document.getElementById('time-txt');
    els.stageHudTxt = document.getElementById('stage-hud-txt');
    els.bossHpWrap = document.getElementById('boss-hp-wrap');
    els.bossHpName = document.getElementById('boss-hp-name');
    els.bossHpFill = document.getElementById('boss-hp-fill');
    els.killsLabel = document.getElementById('kills-label');
    els.killsTxt = document.getElementById('kills-txt');
    els.hudScrapTxt = document.getElementById('hud-scrap-txt');
    els.pauseBtn = document.getElementById('pause-btn');
    els.driftBadge = document.getElementById('drift-badge');
    els.driftBtn = document.getElementById('drift-btn');
    els.driftBtnTxt = document.getElementById('drift-btn-txt');
    els.nitroBtn = document.getElementById('nitro-btn');
    els.nitroBtnTxt = document.getElementById('nitro-btn-txt');
    els.nitroGauge = document.getElementById('nitro-gauge');
    els.nitroSegs = els.nitroGauge ? els.nitroGauge.querySelectorAll('.nitro-seg') : [];
    els.hint = document.getElementById('hint');

    els.menuOverlay = document.getElementById('menu-overlay');
    els.menuTitle = document.getElementById('menu-title');
    els.menuSubtitle = document.getElementById('menu-subtitle');
    els.menuScrapLabel = document.getElementById('menu-scrap-label');
    els.menuScrapTxt = document.getElementById('menu-scrap-txt');
    els.menuBestTxt = document.getElementById('menu-best-txt');
    els.stageSelectLabel = document.getElementById('stage-select-label');
    els.stageButtons = document.querySelectorAll('[data-stage]');
    els.playBtn = document.getElementById('play-btn');
    els.playBtnTxt = document.getElementById('play-btn-txt');
    els.garageBtn = document.getElementById('garage-btn');
    els.garageBtnTxt = document.getElementById('garage-btn-txt');
    els.menuControls = document.getElementById('menu-controls');
    els.menuLangLabel = document.getElementById('menu-lang-label');

    els.garageModal = document.getElementById('garage-modal');
    els.garageTitle = document.getElementById('garage-title');
    els.garageBackBtn = document.getElementById('garage-back-btn');
    els.garageBackTxt = document.getElementById('garage-back-txt');
    els.garageScrapTxt = document.getElementById('garage-scrap-txt');
    els.garagePreviewCanvas = document.getElementById('garage-preview-canvas');
    els.garageList = document.getElementById('garage-list');
    if (els.garagePreviewCanvas) {
      garagePreviewCtx = els.garagePreviewCanvas.getContext('2d');
    }

    els.pauseModal = document.getElementById('pause-modal');
    els.pauseTitle = document.getElementById('pause-title');
    els.resumeBtn = document.getElementById('resume-btn');
    els.resumeBtnTxt = document.getElementById('resume-btn-txt');
    els.pauseRestartBtn = document.getElementById('pause-restart-btn');
    els.pauseRestartTxt = document.getElementById('pause-restart-txt');
    els.pauseMenuBtn = document.getElementById('pause-menu-btn');
    els.pauseMenuTxt = document.getElementById('pause-menu-txt');
    els.pauseSfxBtn = document.getElementById('pause-sfx-btn');
    els.pauseSfxTxt = document.getElementById('pause-sfx-txt');
    els.pauseMusicBtn = document.getElementById('pause-music-btn');
    els.pauseMusicTxt = document.getElementById('pause-music-txt');
    els.pauseLangLabel = document.getElementById('pause-lang-label');

    els.levelupModal = document.getElementById('levelup-modal');
    els.levelupTitle = document.getElementById('levelup-title');
    els.levelupSub = document.getElementById('levelup-sub');
    els.cardsContainer = document.getElementById('cards-container');
    els.rerollBtn = document.getElementById('reroll-btn');
    els.rerollBtnTxt = document.getElementById('reroll-btn-txt');

    els.endModal = document.getElementById('end-modal');
    els.endTitle = document.getElementById('end-title');
    els.endStats = document.getElementById('end-stats');
    els.endScrapTxt = document.getElementById('end-scrap-txt');
    els.endUnlockNote = document.getElementById('end-unlock-note');
    els.reviveBtn = document.getElementById('revive-btn');
    els.reviveBtnTxt = document.getElementById('revive-btn-txt');
    els.doubleScrapBtn = document.getElementById('double-scrap-btn');
    els.doubleScrapTxt = document.getElementById('double-scrap-txt');
    els.nextStageBtn = document.getElementById('next-stage-btn');
    els.nextStageTxt = document.getElementById('next-stage-txt');
    els.restartBtn = document.getElementById('restart-btn');
    els.restartBtnTxt = document.getElementById('restart-btn-txt');
    els.endMenuBtn = document.getElementById('end-menu-btn');
    els.endMenuTxt = document.getElementById('end-menu-txt');

    els.langButtons = document.querySelectorAll('[data-lang]');

    // Non-blocking industrial edge damage frame / low-HP corners (created dynamically so index.html stays untouched)
    var dmgFrame = document.createElement('div');
    dmgFrame.id = 'damage-vignette';
    dmgFrame.className = 'damage-vignette';
    dmgFrame.setAttribute('aria-hidden', 'true');
    dmgFrame.innerHTML =
      '<div class="dv-corner dv-tl"></div>' +
      '<div class="dv-corner dv-tr"></div>' +
      '<div class="dv-corner dv-bl"></div>' +
      '<div class="dv-corner dv-br"></div>' +
      '<div class="dv-flash"></div>';
    document.body.appendChild(dmgFrame);
    els.damageVignette = dmgFrame;
    els.damageFlash = dmgFrame.querySelector('.dv-flash');

    injectIcons();

    els.playBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.play();
    };
    if (els.garageBtn) {
      els.garageBtn.onclick = function () {
        if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
        showGarage();
      };
    }
    if (els.garageBackBtn) {
      els.garageBackBtn.onclick = function () {
        if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
        hideGarage();
      };
    }
    if (els.rerollBtn) {
      els.rerollBtn.onclick = function () {
        if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
        var maxRerolls = getRerollMax();
        if (DG.State.rerollsUsed >= maxRerolls) return;
        if (!DG.Ads || !DG.Ads.isRewardedAvailable('reroll')) return;
        DG.Ads.showRewarded('reroll', {
          onReward: function () {
            DG.State.rerollsUsed += 1;
            renderLevelUpCards(true);
            updateRerollButton();
          }
        });
      };
    }
    if (els.reviveBtn) {
      els.reviveBtn.onclick = function () {
        if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
        if (DG.State.reviveUsed) return;
        if (!DG.Ads || !DG.Ads.isRewardedAvailable('revive')) return;
        DG.Ads.showRewarded('revive', {
          onReward: function () {
            DG.Game.reviveFromAd();
          }
        });
      };
    }
    if (els.doubleScrapBtn) {
      els.doubleScrapBtn.onclick = function () {
        if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
        if (DG.State.doubleScrapUsed || DG.State.runScrap <= 0) return;
        if (!DG.Ads || !DG.Ads.isRewardedAvailable('double_scrap')) return;
        DG.Ads.showRewarded('double_scrap', {
          onReward: function () {
            DG.Game.doubleScrapFromAd();
          }
        });
      };
    }
    els.pauseBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.togglePause();
    };
    els.resumeBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.setPaused(false);
    };
    els.pauseRestartBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.reset();
    };
    els.pauseMenuBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.returnToMenu();
    };
    if (els.pauseSfxBtn) {
      els.pauseSfxBtn.onclick = function () {
        if (DG.Audio) {
          DG.Audio.unlock();
          var nextEnabled = !DG.Audio.isSfxEnabled();
          DG.Audio.setSfxEnabled(nextEnabled);
          if (DG.Storage) DG.Storage.setSetting('sfxEnabled', nextEnabled);
          updateSfxBtn();
          if (nextEnabled) DG.Audio.playUiClick();
        }
      };
    }
    if (els.pauseMusicBtn) {
      els.pauseMusicBtn.onclick = function () {
        if (DG.Audio) {
          DG.Audio.unlock();
          var nextMusic = !DG.Audio.isMusicEnabled();
          DG.Audio.setMusicEnabled(nextMusic);
          if (DG.Storage) DG.Storage.setSetting('musicEnabled', nextMusic);
          updateMusicBtn();
          DG.Audio.playUiClick();
        }
      };
    }
    els.nextStageBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.nextStage();
    };
    els.restartBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.reset();
    };
    els.endMenuBtn.onclick = function () {
      if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
      DG.Game.returnToMenu();
    };

    for (var s = 0; s < els.stageButtons.length; s++) {
      (function (btn) {
        btn.onclick = function () {
          if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
          var stageId = Number(btn.getAttribute('data-stage')) || 1;
          DG.Game.selectStage(stageId);
        };
      })(els.stageButtons[s]);
    }

    for (var i = 0; i < els.langButtons.length; i++) {
      (function (btn) {
        btn.onclick = function () {
          if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
          var nextLang = btn.getAttribute('data-lang');
          DG.setLang(nextLang);
          if (DG.Storage) DG.Storage.setSetting('lang', nextLang);
        };
      })(els.langButtons[i]);
    }
  }

  function updateStageUI() {
    var S = DG.State;
    var stage = DG.Arena.getStageConfig(S.currentStage);
    if (els.stageHudTxt) {
      els.stageHudTxt.textContent = DG.t(stage.codeKey || 'stage.1.code');
    }
    if (els.stageButtons) {
      for (var i = 0; i < els.stageButtons.length; i++) {
        var btn = els.stageButtons[i];
        var stageId = Number(btn.getAttribute('data-stage')) || 1;
        var cfg = DG.Arena.getStageConfig(stageId);
        var unlocked = stageId <= S.unlockedStage;
        btn.classList.toggle('active', stageId === S.currentStage);
        btn.classList.toggle('is-locked', !unlocked);
        btn.disabled = !unlocked;

        var codeEl = btn.querySelector('[data-stage-code]');
        var nameEl = btn.querySelector('[data-stage-name]');
        if (codeEl) codeEl.textContent = DG.t(cfg.codeKey);
        if (nameEl) nameEl.textContent = unlocked ? DG.t(cfg.nameKey) : DG.t('menu.locked');
      }
    }
  }

  function getRerollMax() {
    return (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.ads && typeof DG.Config.GARAGE.ads.rerollMaxPerRun === 'number')
      ? DG.Config.GARAGE.ads.rerollMaxPerRun
      : 2;
  }

  function isRewardedReady(placement) {
    return Boolean(DG.Ads && typeof DG.Ads.isRewardedAvailable === 'function' && DG.Ads.isRewardedAvailable(placement));
  }

  function updateRerollButton() {
    if (!els.rerollBtn || !els.rerollBtnTxt) return;
    var left = Math.max(0, getRerollMax() - (DG.State.rerollsUsed || 0));
    var canShow = left > 0 && isRewardedReady('reroll');
    els.rerollBtn.classList.toggle('is-hidden', !canShow);
    els.rerollBtnTxt.textContent = DG.t('levelup.reroll', { left: left });
  }

  function updateMenuMeta() {
    var saved = (DG.Storage && typeof DG.Storage.get === 'function') ? DG.Storage.get() : null;
    var scrap = saved ? saved.scrap : 0;
    if (els.menuScrapTxt) els.menuScrapTxt.textContent = String(scrap);
    if (els.garageScrapTxt) els.garageScrapTxt.textContent = String(scrap);
    if (els.menuBestTxt) {
      var hasRecord = Boolean(saved && (saved.totalRuns > 0 || saved.bestKills > 0));
      els.menuBestTxt.classList.toggle('is-hidden', !hasRecord);
      if (hasRecord) {
        els.menuBestTxt.textContent = DG.t('menu.best', {
          kills: saved.bestKills || 0,
          time: formatTime(saved.bestTime || 0)
        });
      }
    }
  }

  function formatGarageBonus(branch, lvl) {
    if (branch.id === 'bumper') {
      return DG.t(branch.bonusKey, { val: Math.round(lvl * (branch.ramDmgPerLvl || 0.12) * 100) });
    }
    if (branch.id === 'armor') {
      return DG.t(branch.bonusKey, { val: lvl * (branch.maxHpPerLvl || 18) });
    }
    if (branch.id === 'turret') {
      return DG.t(branch.bonusKey, {
        dmg: Math.round(lvl * (branch.turretDmgPerLvl || 0.12) * 100),
        rate: Math.round(lvl * (branch.fireRatePerLvl || 0.05) * 100)
      });
    }
    if (branch.id === 'engine') {
      return DG.t(branch.bonusKey, {
        spd: Math.round(lvl * (branch.maxSpeedPerLvl || 0.04) * 100),
        acc: Math.round(lvl * (branch.accelPerLvl || 0.06) * 100)
      });
    }
    if (branch.id === 'nitro') {
      return DG.t(branch.bonusKey, {
        cap: Math.round(lvl * (branch.maxNitroPerLvl || 0.14) * 100),
        chg: Math.round(lvl * (branch.nitroGainPerLvl || 0.12) * 100)
      });
    }
    return '';
  }

  function renderGarage() {
    if (!els.garageList || !DG.Config || !DG.Config.GARAGE) return;
    var G = DG.Config.GARAGE;
    var saved = (DG.Storage && typeof DG.Storage.get === 'function') ? DG.Storage.get() : null;
    var scrap = saved ? saved.scrap : 0;
    var upgrades = saved && saved.upgrades ? saved.upgrades : {};

    if (els.garageScrapTxt) els.garageScrapTxt.textContent = String(scrap);
    if (els.menuScrapTxt) els.menuScrapTxt.textContent = String(scrap);

    els.garageList.innerHTML = '';

    for (var i = 0; i < G.branches.length; i++) {
      (function (branch) {
        var lvl = Math.max(0, Math.min(G.maxLevel, upgrades[branch.id] || 0));
        var isMax = lvl >= G.maxLevel;
        var cost = isMax ? 0 : (G.costs[lvl] || 0);
        var canAfford = !isMax && scrap >= cost;

        var row = document.createElement('div');
        row.className = 'garage-row';

        var iconEl = document.createElement('div');
        iconEl.className = 'garage-row-icon';
        iconEl.innerHTML = DG.Icons.get(branch.iconKey);

        var infoEl = document.createElement('div');
        infoEl.className = 'garage-row-info';

        var topEl = document.createElement('div');
        topEl.className = 'garage-row-top';

        var nameEl = document.createElement('span');
        nameEl.className = 'garage-row-name';
        nameEl.textContent = DG.t(branch.nameKey);

        var bonusEl = document.createElement('span');
        bonusEl.className = 'garage-row-bonus';
        bonusEl.textContent = formatGarageBonus(branch, lvl);

        topEl.appendChild(nameEl);
        topEl.appendChild(bonusEl);

        var pipsEl = document.createElement('div');
        pipsEl.className = 'garage-pips';
        for (var p = 0; p < G.maxLevel; p++) {
          var pip = document.createElement('div');
          pip.className = 'garage-pip' + (p < lvl ? ' is-filled' : '');
          pipsEl.appendChild(pip);
        }

        infoEl.appendChild(topEl);
        infoEl.appendChild(pipsEl);

        var buyBtn = document.createElement('button');
        buyBtn.type = 'button';
        buyBtn.className = 'garage-buy-btn' + (isMax ? ' is-max' : '');
        buyBtn.disabled = !canAfford;

        if (isMax) {
          buyBtn.textContent = DG.t('garage.max');
        } else {
          var labelSpan = document.createElement('span');
          labelSpan.textContent = DG.t('garage.buy');
          var costSpan = document.createElement('span');
          costSpan.className = 'garage-buy-cost';
          costSpan.innerHTML = DG.Icons.get('scrap') + '<span>' + cost + '</span>';
          buyBtn.appendChild(labelSpan);
          buyBtn.appendChild(costSpan);

          buyBtn.onclick = function () {
            if (!DG.Storage) return;
            if (!DG.Storage.spendScrap(cost)) return;
            DG.Storage.setUpgrade(branch.id, lvl + 1);
            if (DG.Platform && typeof DG.Platform.flushSaves === 'function') {
              DG.Platform.flushSaves();
            }
            if (DG.Audio) {
              DG.Audio.unlock();
              DG.Audio.playLevelUp();
            }
            if (DG.State.mode === 'menu' && DG.Entities && typeof DG.Entities.reset === 'function') {
              DG.Entities.reset();
              DG.State.mode = 'menu';
            }
            renderGarage();
            drawGaragePreviewFrame();
          };
        }

        row.appendChild(iconEl);
        row.appendChild(infoEl);
        row.appendChild(buyBtn);
        els.garageList.appendChild(row);
      })(G.branches[i]);
    }
  }

  function drawGaragePreviewFrame() {
    if (!els.garagePreviewCanvas || !garagePreviewCtx || !DG.Renderer || typeof DG.Renderer.drawCarPreview !== 'function') {
      return;
    }
    var rect = els.garagePreviewCanvas.getBoundingClientRect();
    var cssW = Math.max(120, Math.round(rect.width || 300));
    var cssH = Math.max(90, Math.round(rect.height || 140));
    var dpr = Math.min(window.devicePixelRatio || 1, (DG.Config && DG.Config.MAX_DPR) ? DG.Config.MAX_DPR : 2);
    var targetW = Math.round(cssW * dpr);
    var targetH = Math.round(cssH * dpr);
    if (els.garagePreviewCanvas.width !== targetW || els.garagePreviewCanvas.height !== targetH) {
      els.garagePreviewCanvas.width = targetW;
      els.garagePreviewCanvas.height = targetH;
    }
    garagePreviewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var saved = (DG.Storage && typeof DG.Storage.get === 'function') ? DG.Storage.get() : null;
    DG.Renderer.drawCarPreview(garagePreviewCtx, cssW, cssH, saved ? saved.upgrades : null);
  }

  function startGarageLoop() {
    stopGarageLoop();
    function tick() {
      if (!garageOpen) return;
      drawGaragePreviewFrame();
      garageRafId = requestAnimationFrame(tick);
    }
    garageRafId = requestAnimationFrame(tick);
  }

  function stopGarageLoop() {
    if (garageRafId) {
      cancelAnimationFrame(garageRafId);
      garageRafId = 0;
    }
  }

  function showGarage() {
    if (!els.garageModal) return;
    garageOpen = true;
    els.menuOverlay.classList.remove('active');
    renderGarage();
    els.garageModal.classList.add('active');
    drawGaragePreviewFrame();
    startGarageLoop();
  }

  function hideGarage() {
    garageOpen = false;
    stopGarageLoop();
    if (els.garageModal) els.garageModal.classList.remove('active');
    updateMenuMeta();
    els.menuOverlay.classList.add('active');
  }

  function updateEndText(victory) {
    var S = DG.State;
    var hasNext = Boolean(victory && S.currentStage < DG.Config.STAGES.length);
    var newlyUnlocked = Boolean(S.lastResult && S.lastResult.newlyUnlocked);
    var earnedScrap = (S.lastResult && typeof S.lastResult.scrapEarned === 'number')
      ? S.lastResult.scrapEarned
      : (S.runScrap || 0);
    var totalScrap = (DG.Storage && typeof DG.Storage.get === 'function') ? DG.Storage.get().scrap : earnedScrap;

    els.endTitle.textContent = DG.t(victory ? 'end.victory' : 'end.defeat');
    els.endTitle.style.color = victory ? '#EAB308' : '#F43F5E';
    els.endStats.textContent = DG.t('end.stats', {
      time: formatTime(S.elapsed),
      kills: S.kills,
      lvl: S.car ? S.car.lvl : 1
    });

    if (els.endScrapTxt) {
      els.endScrapTxt.textContent = DG.t(
        S.doubleScrapUsed ? 'end.scrapDoubled' : 'end.scrapEarned',
        { earned: earnedScrap, total: totalScrap }
      );
    }

    if (els.reviveBtn && els.reviveBtnTxt) {
      var canRevive = !victory && !S.reviveUsed && isRewardedReady('revive');
      els.reviveBtn.classList.toggle('is-hidden', !canRevive);
      els.reviveBtnTxt.textContent = DG.t('end.reviveBtn');
    }

    if (els.doubleScrapBtn && els.doubleScrapTxt) {
      var baseRunScrap = S.runScrap || 0;
      var showDouble = baseRunScrap > 0 && !S.doubleScrapUsed && isRewardedReady('double_scrap');
      els.doubleScrapBtn.classList.toggle('is-hidden', !showDouble);
      els.doubleScrapTxt.textContent = DG.t('end.doubleBtn', { amt: baseRunScrap });
    }

    if (els.endUnlockNote) {
      els.endUnlockNote.classList.toggle('is-hidden', !newlyUnlocked);
      els.endUnlockNote.textContent = DG.t('end.unlocked');
    }
    if (els.nextStageBtn) {
      els.nextStageBtn.classList.toggle('is-hidden', !hasNext);
    }
    if (els.restartBtn) {
      els.restartBtn.classList.toggle('btn-secondary', hasNext);
    }
  }

  function updateSfxBtn() {
    if (!els.pauseSfxBtn || !els.pauseSfxTxt) return;
    var isOn = DG.Audio ? DG.Audio.isSfxEnabled() : true;
    els.pauseSfxTxt.textContent = DG.t(isOn ? 'pause.sfxOn' : 'pause.sfxOff');
    els.pauseSfxBtn.classList.toggle('is-off', !isOn);
  }

  function updateMusicBtn() {
    if (!els.pauseMusicBtn || !els.pauseMusicTxt) return;
    var isOn = DG.Audio ? DG.Audio.isMusicEnabled() : true;
    els.pauseMusicTxt.textContent = DG.t(isOn ? 'pause.musicOn' : 'pause.musicOff');
    els.pauseMusicBtn.classList.toggle('is-off', !isOn);
  }

  function applyTranslations() {
    if (!initialized) return;
    document.title = DG.t('game.title');

    els.menuTitle.textContent = DG.t('game.title');
    els.menuSubtitle.textContent = DG.t('menu.subtitle');
    if (els.stageSelectLabel) els.stageSelectLabel.textContent = DG.t('menu.stageLabel');
    els.playBtnTxt.textContent = DG.t('menu.play');
    if (els.garageBtnTxt) els.garageBtnTxt.textContent = DG.t('menu.garage');
    if (els.menuScrapLabel) els.menuScrapLabel.textContent = DG.t('menu.scrap');
    els.menuControls.textContent = DG.t('menu.controls');
    els.menuLangLabel.textContent = DG.t('lang.label');

    if (els.garageTitle) els.garageTitle.textContent = DG.t('garage.title');
    if (els.garageBackTxt) els.garageBackTxt.textContent = DG.t('garage.back');

    els.lvlLabel.textContent = DG.t('hud.lvl');
    els.killsLabel.textContent = DG.t('hud.kills');
    updateDriftBadge();
    els.driftBtnTxt.textContent = DG.t('hud.driftBtn');
    els.nitroBtnTxt.textContent = DG.t('hud.nitro');
    els.hint.textContent = DG.t('hud.hint');
    els.pauseBtn.setAttribute('aria-label', DG.t('hud.pause'));
    if (els.bossHpName) els.bossHpName.textContent = DG.t('hud.bossName');

    els.pauseTitle.textContent = DG.t('pause.title');
    els.resumeBtnTxt.textContent = DG.t('pause.resume');
    els.pauseRestartTxt.textContent = DG.t('pause.restart');
    if (els.pauseMenuTxt) els.pauseMenuTxt.textContent = DG.t('pause.menu');
    updateSfxBtn();
    updateMusicBtn();
    els.pauseLangLabel.textContent = DG.t('lang.label');

    els.levelupTitle.textContent = DG.t('levelup.title');
    els.levelupSub.textContent = DG.t('levelup.sub');
    updateRerollButton();
    if (els.nextStageTxt) els.nextStageTxt.textContent = DG.t('end.nextStage');
    els.restartBtnTxt.textContent = DG.t('end.restart');
    if (els.endMenuTxt) els.endMenuTxt.textContent = DG.t('end.menu');
    if (els.endUnlockNote) els.endUnlockNote.textContent = DG.t('end.unlocked');

    updateStageUI();
    updateMenuMeta();
    if (garageOpen) {
      renderGarage();
      drawGaragePreviewFrame();
    }

    var currentLang = DG.getLang();
    for (var i = 0; i < els.langButtons.length; i++) {
      var btn = els.langButtons[i];
      btn.classList.toggle('active', btn.getAttribute('data-lang') === currentLang);
    }

    for (var c = 0; c < activeCardEntries.length; c++) {
      var entry = activeCardEntries[c];
      entry.titleEl.textContent = DG.t(entry.upg.titleKey);
      entry.descEl.textContent = DG.t(entry.upg.descKey);
    }

    if (els.endModal.classList.contains('active') && DG.State.lastResult) {
      updateEndText(DG.State.lastResult.victory);
    }
  }

  function setHudVisible(visible) {
    els.hud.classList.toggle('is-hidden', !visible);
    els.actionControls.classList.toggle('is-hidden', !visible);
    els.driftBadge.classList.toggle('is-hidden', !visible);
    els.hint.classList.toggle('is-hidden', !visible);
  }

  function setDriftBtnActive(active) {
    if (els.driftBtn) {
      els.driftBtn.classList.toggle('active', Boolean(active));
    }
  }

  function hideHint() {
    if (els.hint) {
      els.hint.style.opacity = '0';
    }
  }

  function updateDriftBadge() {
    if (!els.driftBadge) return;
    var car = DG.State.car;
    var combo = car && car.driftCombo ? car.driftCombo : 0;
    var active = Boolean(car && (car.isDrifting || (combo > 0 && car.driftComboHoldTimer > 0)));
    els.driftBadge.textContent = combo > 0
      ? DG.t('hud.driftCombo', { count: combo })
      : DG.t('hud.driftBadge');
    els.driftBadge.style.opacity = active ? '1' : '0';
    els.driftBadge.classList.toggle('is-active', active);

    if (combo > lastDriftCombo && combo > 0) {
      els.driftBadge.classList.remove('is-pop');
      void els.driftBadge.offsetWidth;
      els.driftBadge.classList.add('is-pop');
    }
    lastDriftCombo = combo;
  }

  function updateDamageVignette() {
    if (!els.damageVignette || !els.damageFlash) return;
    var S = DG.State;
    var car = S.car;
    var playing = S.mode === 'playing' && car;
    var hpRatio = playing && car.maxHp > 0 ? car.hp / car.maxHp : 1;
    var lowHp = Boolean(playing && hpRatio < 0.25 && car.hp > 0);
    var flashVal = playing ? Math.max(0, Math.min(1, S.damageFlash || 0)) : 0;

    els.damageVignette.classList.toggle('is-low-hp', lowHp);
    els.damageFlash.style.opacity = flashVal > 0.01 ? (flashVal * 0.85).toFixed(2) : '0';
  }

  function updateHUD() {
    var S = DG.State;
    var car = S.car;
    if (!car) return;

    els.xpBar.style.width = Math.min(100, (car.xp / car.nextXp) * 100) + '%';
    els.lvlTxt.textContent = car.lvl;
    els.timeTxt.textContent = formatTime(S.elapsed);
    els.killsTxt.textContent = S.kills;
    if (els.hudScrapTxt) els.hudScrapTxt.textContent = S.runScrap || 0;

    updateDriftBadge();

    var boss = null;
    for (var bIdx = 0; bIdx < S.enemies.length; bIdx++) {
      if (S.enemies[bIdx].isBoss && S.enemies[bIdx].hp > 0) {
        boss = S.enemies[bIdx];
        break;
      }
    }
    if (els.bossHpWrap && els.bossHpFill) {
      if (boss) {
        els.bossHpWrap.classList.remove('is-hidden');
        els.bossHpFill.style.width = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) + '%';
        els.driftBadge.classList.add('has-boss');
      } else {
        els.bossHpWrap.classList.add('is-hidden');
        els.driftBadge.classList.remove('has-boss');
      }
    }

    var nitroPct = Math.max(0, Math.min(100, (car.nitro / car.maxNitro) * 100));
    var segCount = els.nitroSegs ? els.nitroSegs.length : 0;
    if (segCount > 0) {
      var segStep = 100 / segCount;
      for (var i = 0; i < segCount; i++) {
        var seg = els.nitroSegs[i];
        var fill = Math.max(0, Math.min(1, (nitroPct - i * segStep) / segStep));
        var fillEl = seg.firstElementChild;
        if (fillEl) {
          fillEl.style.width = (fill * 100) + '%';
        }
        seg.classList.toggle('is-full', fill >= 0.999);
      }
    }

    var isReady = !car.nitroActive && car.nitro >= DG.Config.CAR.nitroMinTrigger;
    var isActive = Boolean(car.nitroActive);
    els.nitroBtn.classList.toggle('active', isActive);
    els.nitroBtn.classList.toggle('ready', isReady);
    if (els.nitroGauge) {
      els.nitroGauge.classList.toggle('active', isActive);
      els.nitroGauge.classList.toggle('ready', isReady);
    }

    updateDamageVignette();
  }

  function showMenu() {
    updateMenuMeta();
    els.menuOverlay.classList.add('active');
  }

  function hideMenu() {
    els.menuOverlay.classList.remove('active');
  }

  function showPauseModal() {
    els.pauseModal.classList.add('active');
  }

  function hidePauseModal() {
    els.pauseModal.classList.remove('active');
  }

  function renderLevelUpCards(avoidCurrent) {
    els.cardsContainer.innerHTML = '';
    activeCardEntries = [];

    var all = DG.Config.UPGRADES.slice();
    var preferred = avoidCurrent
      ? all.filter(function (u) { return currentCardIds.indexOf(u.id) === -1; })
      : all;
    preferred.sort(function () { return Math.random() - 0.5; });

    var pool = preferred.slice(0, 3);
    if (pool.length < 3) {
      var rest = all.filter(function (u) { return pool.indexOf(u) === -1; });
      rest.sort(function () { return Math.random() - 0.5; });
      pool = pool.concat(rest.slice(0, 3 - pool.length));
    }

    currentCardIds = pool.map(function (u) { return u.id; });

    for (var i = 0; i < pool.length; i++) {
      (function (upg) {
        var btn = document.createElement('button');
        btn.className = 'card';
        btn.type = 'button';

        var iconEl = document.createElement('div');
        iconEl.className = 'card-icon';
        iconEl.innerHTML = DG.Icons.get(upg.iconKey);

        var infoEl = document.createElement('div');
        var titleEl = document.createElement('div');
        titleEl.className = 'card-title';
        titleEl.textContent = DG.t(upg.titleKey);

        var descEl = document.createElement('div');
        descEl.className = 'card-desc';
        descEl.textContent = DG.t(upg.descKey);

        infoEl.appendChild(titleEl);
        infoEl.appendChild(descEl);
        btn.appendChild(iconEl);
        btn.appendChild(infoEl);

        activeCardEntries.push({ upg: upg, titleEl: titleEl, descEl: descEl });

        btn.onclick = function () {
          if (DG.Audio) { DG.Audio.unlock(); DG.Audio.playUiClick(); }
          upg.apply(DG.State.car);
          els.levelupModal.classList.remove('active');
          activeCardEntries = [];
          currentCardIds = [];
          var cb = activeLevelUpOnSelect;
          activeLevelUpOnSelect = null;
          if (typeof cb === 'function') {
            cb();
          }
        };

        els.cardsContainer.appendChild(btn);
      })(pool[i]);
    }
  }

  function showLevelUp(onSelect) {
    activeLevelUpOnSelect = onSelect;
    renderLevelUpCards(false);
    updateRerollButton();
    els.levelupModal.classList.add('active');
  }

  function showEndModal(victory) {
    updateEndText(victory);
    els.endModal.classList.add('active');
  }

  function hideEndModal() {
    els.endModal.classList.remove('active');
  }

  function hideAllOverlays() {
    garageOpen = false;
    stopGarageLoop();
    els.menuOverlay.classList.remove('active');
    if (els.garageModal) els.garageModal.classList.remove('active');
    els.pauseModal.classList.remove('active');
    els.levelupModal.classList.remove('active');
    els.endModal.classList.remove('active');
    activeCardEntries = [];
    currentCardIds = [];
    activeLevelUpOnSelect = null;
  }

  DG.UI = {
    init: init,
    formatTime: formatTime,
    applyTranslations: applyTranslations,
    updateStageUI: updateStageUI,
    updateMenuMeta: updateMenuMeta,
    updateEndText: updateEndText,
    showGarage: showGarage,
    hideGarage: hideGarage,
    setHudVisible: setHudVisible,
    setDriftBtnActive: setDriftBtnActive,
    hideHint: hideHint,
    updateHUD: updateHUD,
    showMenu: showMenu,
    hideMenu: hideMenu,
    showPauseModal: showPauseModal,
    hidePauseModal: hidePauseModal,
    showLevelUp: showLevelUp,
    showEndModal: showEndModal,
    hideEndModal: hideEndModal,
    hideAllOverlays: hideAllOverlays
  };
})(window.DG = window.DG || {});
