(function (DG) {
  'use strict';

  var lastTime = 0;
  var started = false;
  var levelUpOpen = false;
  var pauseMenuOpen = false;
  var systemPaused = false;
  var wasPlayingBeforeSystemPause = false;
  var platformReady = false;
  var firstFrameDrawn = false;
  var gameReadyNotified = false;

  function hasActiveBoss() {
    var list = DG.State.enemies;
    if (!list) return false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].isBoss && list[i].hp > 0) return true;
    }
    return false;
  }

  function clearHitstop() {
    DG.State.hitstop = 0;
    DG.State.hitstopCd = 0;
  }

  var runSettled = false;

  function computeRunScore(victory) {
    var S = DG.State;
    return Math.round(S.kills * 10 + Math.floor(S.elapsed) * 2 + (victory ? 250 : 0));
  }

  function tryNotifyGameReady() {
    if (gameReadyNotified) return;
    if (!platformReady || !firstFrameDrawn) return;
    gameReadyNotified = true;
    if (DG.Platform && typeof DG.Platform.notifyGameReady === 'function') {
      DG.Platform.notifyGameReady();
    }
  }

  function handleSystemPause() {
    if (systemPaused) return;
    systemPaused = true;
    wasPlayingBeforeSystemPause = (DG.State.mode === 'playing' && !pauseMenuOpen && !levelUpOpen);
    clearHitstop();
    DG.Input.resetControls();
    if (DG.Audio && typeof DG.Audio.pause === 'function') {
      DG.Audio.pause();
    }
    if (DG.Platform && typeof DG.Platform.flushSaves === 'function') {
      DG.Platform.flushSaves();
    }
  }

  function handleSystemResume() {
    if (!systemPaused) return;
    systemPaused = false;
    lastTime = performance.now();
    var shouldResumePlay = Boolean(
      wasPlayingBeforeSystemPause &&
      DG.State.mode === 'playing' &&
      !pauseMenuOpen &&
      !levelUpOpen
    );
    wasPlayingBeforeSystemPause = false;
    if (shouldResumePlay && DG.Audio && typeof DG.Audio.resume === 'function') {
      DG.Audio.resume();
    }
  }

  function applySavedState() {
    if (DG.Storage) {
      var saved = DG.Storage.get();
      DG.State.unlockedStage = saved.unlockedStage;
      DG.State.currentStage = saved.selectedStage;
      if (DG.Audio) {
        DG.Audio.setSfxEnabled(saved.sfxEnabled);
        DG.Audio.setMusicEnabled(saved.musicEnabled);
      }
      if (typeof DG.Storage.hasSavedLang === 'function' && DG.Storage.hasSavedLang()) {
        DG.setLang(saved.lang || 'en');
      }
    }
    DG.Arena.setStage(DG.State.currentStage);
    if (DG.State.mode === 'menu' && DG.Entities && typeof DG.Entities.reset === 'function') {
      DG.Entities.reset();
      DG.State.mode = 'menu';
    }
    DG.UI.applyTranslations();
    DG.UI.updateHUD();
  }

  function reset() {
    levelUpOpen = false;
    pauseMenuOpen = false;
    wasPlayingBeforeSystemPause = false;
    runSettled = false;
    clearHitstop();
    if (DG.Audio) {
      DG.Audio.resetLoops();
      if (!systemPaused) {
        DG.Audio.resume();
      }
    }
    DG.Arena.setStage(DG.State.currentStage);
    DG.Entities.reset();
    DG.Input.resetControls();
    DG.UI.hideAllOverlays();
    DG.UI.updateStageUI();
    DG.UI.setHudVisible(true);
    DG.UI.updateHUD();
    lastTime = performance.now();
  }

  function selectStage(stageId) {
    if (stageId > DG.State.unlockedStage) return;
    clearHitstop();
    var stage = DG.Arena.setStage(stageId);
    DG.State.currentStage = stage.id;
    if (DG.Storage) {
      DG.Storage.setSelectedStage(stage.id);
    }
    if (DG.State.mode === 'menu') {
      DG.Entities.reset();
      DG.State.mode = 'menu';
    }
    DG.UI.updateStageUI();
  }

  function nextStage() {
    clearHitstop();
    if (DG.State.currentStage < DG.Config.STAGES.length &&
        DG.State.currentStage + 1 <= DG.State.unlockedStage) {
      DG.State.currentStage += 1;
      if (DG.Storage) {
        DG.Storage.setSelectedStage(DG.State.currentStage);
      }
    }
    reset();
  }

  function returnToMenu() {
    levelUpOpen = false;
    pauseMenuOpen = false;
    wasPlayingBeforeSystemPause = false;
    clearHitstop();
    if (DG.Audio) {
      DG.Audio.resetLoops();
      if (!systemPaused) {
        DG.Audio.resume();
      }
    }
    DG.Arena.setStage(DG.State.currentStage);
    DG.Entities.reset();
    DG.State.mode = 'menu';
    DG.Input.resetControls();
    DG.UI.hideAllOverlays();
    DG.UI.setHudVisible(false);
    DG.UI.updateStageUI();
    DG.UI.showMenu();
    DG.UI.updateHUD();
  }

  function play() {
    reset();
  }

  function setPaused(paused, showModal) {
    if (DG.State.mode === 'menu' || DG.State.mode === 'ended') return;

    if (paused) {
      DG.State.mode = 'paused';
      clearHitstop();
      DG.Input.resetControls();
      if (DG.Audio) DG.Audio.pause();
      if (showModal !== false && !levelUpOpen) {
        pauseMenuOpen = true;
        DG.UI.showPauseModal();
      }
    } else {
      pauseMenuOpen = false;
      DG.UI.hidePauseModal();
      if (!levelUpOpen) {
        DG.State.mode = 'playing';
        lastTime = performance.now();
        if (!systemPaused && DG.Audio) DG.Audio.resume();
      }
    }
  }

  function togglePause() {
    if (DG.State.mode === 'playing') {
      setPaused(true, true);
    } else if (DG.State.mode === 'paused' && pauseMenuOpen && !levelUpOpen) {
      setPaused(false);
    }
  }

  function onLevelUp() {
    levelUpOpen = true;
    pauseMenuOpen = false;
    clearHitstop();
    DG.UI.hidePauseModal();
    DG.State.mode = 'paused';
    DG.Input.resetControls();
    if (DG.Audio) {
      DG.Audio.playLevelUp();
    }
    DG.UI.showLevelUp(function () {
      levelUpOpen = false;
      DG.State.mode = 'playing';
      lastTime = performance.now();
      if (systemPaused) {
        wasPlayingBeforeSystemPause = true;
      }
      DG.UI.updateHUD();
    });
  }

  function endGame(victory) {
    var win = Boolean(victory);
    var S = DG.State;
    var newlyUnlocked = false;
    if (win && S.currentStage === 1) {
      newlyUnlocked = S.unlockedStage < 2;
      S.unlockedStage = Math.max(S.unlockedStage, 2);
      if (DG.Storage) {
        DG.Storage.unlockStage(2);
      }
    }

    var rewards = (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.scrapRewards)
      ? DG.Config.GARAGE.scrapRewards
      : null;
    var victoryBonus = 0;
    if (win && rewards) {
      victoryBonus = S.currentStage >= 2 ? (rewards.victoryStage2 || 90) : (rewards.victoryStage1 || 50);
    }

    var earnedScrap = (S.runScrap || 0) + victoryBonus;
    S.runScrap = earnedScrap;

    if (!runSettled) {
      runSettled = true;
      var runScore = computeRunScore(win);
      if (DG.Storage) {
        if (earnedScrap > 0) {
          DG.Storage.addScrap(earnedScrap);
        }
        DG.Storage.recordRun({
          kills: S.kills,
          time: S.elapsed,
          score: runScore,
          victory: win
        });
      }
      if (DG.Platform) {
        if (typeof DG.Platform.flushSaves === 'function') {
          DG.Platform.flushSaves();
        }
        if (typeof DG.Platform.sendScore === 'function') {
          DG.Platform.sendScore(runScore);
        }
      }
    }

    levelUpOpen = false;
    pauseMenuOpen = false;
    S.mode = 'ended';
    S.lastResult = { victory: win, newlyUnlocked: newlyUnlocked, scrapEarned: earnedScrap };
    DG.Input.resetControls();
    if (DG.Audio) {
      DG.Audio.resetLoops();
      DG.Audio.pause();
      if (win) {
        DG.Audio.playVictory();
      } else {
        DG.Audio.playDefeat();
      }
    }
    DG.UI.hidePauseModal();
    DG.UI.updateStageUI();
    DG.UI.updateMenuMeta();
    DG.UI.updateHUD();
    DG.UI.showEndModal(win);
  }

  function reviveFromAd() {
    var S = DG.State;
    if (S.mode !== 'ended' || S.reviveUsed) return false;
    if (S.lastResult && S.lastResult.victory) return false;

    // Roll back pre-settled scrap for this run so the player doesn't get double-paid on final endGame
    if (runSettled && DG.Storage && S.runScrap > 0) {
      DG.Storage.spendScrap(S.runScrap);
    }
    runSettled = false;
    S.reviveUsed = true;
    S.lastResult = null;
    S.mode = 'playing';

    DG.Entities.reviveCar();
    DG.Input.resetControls();
    DG.UI.hideEndModal();
    DG.UI.setHudVisible(true);
    DG.UI.updateHUD();

    if (!systemPaused && DG.Audio) {
      DG.Audio.resume();
    }
    lastTime = performance.now();
    return true;
  }

  function doubleScrapFromAd() {
    var S = DG.State;
    if (S.mode !== 'ended' || S.doubleScrapUsed || S.runScrap <= 0) return false;
    S.doubleScrapUsed = true;
    var bonus = S.runScrap;
    if (DG.Storage) {
      DG.Storage.addScrap(bonus);
    }
    if (DG.Platform && typeof DG.Platform.flushSaves === 'function') {
      DG.Platform.flushSaves();
    }
    if (S.lastResult) {
      S.lastResult.scrapEarned = bonus * 2;
    }
    DG.UI.updateMenuMeta();
    DG.UI.updateEndText(Boolean(S.lastResult && S.lastResult.victory));
    return true;
  }

  function update(dt) {
    var S = DG.State;
    S.elapsed += dt;

    if (S.elapsed >= DG.Config.TARGET_TIME && !S.bossSpawned) {
      endGame(true);
      return;
    }
    if (S.elapsed >= DG.Config.BOSS_SPAWN_TIME && !S.bossSpawned) {
      S.bossSpawned = true;
      DG.Entities.spawnEnemy('boss');
    }

    var carFrame = DG.Entities.updateCar(dt);
    DG.Entities.updateBarrels(dt);
    if (S.mode === 'ended') return;

    DG.Entities.updateSpawns(dt);
    DG.Weapons.update(dt);
    if (S.mode === 'ended') return;

    var alive = DG.Entities.updateEnemies(dt, carFrame);
    if (!alive || S.mode === 'ended') return;

    var projAlive = DG.Entities.updateEnemyProjectiles(dt);
    if (!projAlive || S.mode === 'ended') return;

    DG.Entities.updateGems(dt);
    DG.Entities.updateEffects(dt);
    DG.UI.updateHUD();
  }

  function loop(now) {
    var dt = Math.min(DG.Config.MAX_DT, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    var S = DG.State;
    if (!systemPaused && S.mode === 'playing') {
      if (S.hitstopCd > 0) {
        S.hitstopCd = Math.max(0, S.hitstopCd - dt);
      }
      if (S.hitstop > 0) {
        S.hitstop = Math.max(0, S.hitstop - dt);
        if (S.shake > 0) {
          S.shake = Math.max(0, S.shake - dt * 18);
        }
        if (S.damageFlash > 0) {
          S.damageFlash = Math.max(0, S.damageFlash - dt * 2.2);
        }
      } else {
        update(dt);
      }
    }
    if (!systemPaused && DG.Audio) {
      DG.Audio.updateContinuous(dt, S.car, S.mode, {
        stage: S.currentStage || 1,
        bossActive: hasActiveBoss(),
        levelUp: levelUpOpen
      });
    }
    DG.Renderer.render();
    if (!firstFrameDrawn) {
      firstFrameDrawn = true;
      if (DG.Platform && typeof DG.Platform.notifyFirstFrameReady === 'function') {
        DG.Platform.notifyFirstFrameReady();
      }
      tryNotifyGameReady();
    }
    requestAnimationFrame(loop);
  }

  function start() {
    var canvas = document.getElementById('game');
    var driftBtn = document.getElementById('drift-btn');
    var nitroBtn = document.getElementById('nitro-btn');

    var isPlayables = Boolean(DG.Platform && DG.Platform.isPlayables);
    var savedLang = 'en';
    if (DG.Storage) {
      var saved;
      if (isPlayables) {
        if (typeof DG.Storage.setWriteDeferred === 'function') {
          DG.Storage.setWriteDeferred(true);
        }
        saved = DG.Storage.get();
      } else {
        saved = DG.Storage.load();
      }
      DG.State.unlockedStage = saved.unlockedStage;
      DG.State.currentStage = saved.selectedStage;
      savedLang = saved.lang || 'en';
      if (DG.Audio) {
        DG.Audio.setSfxEnabled(saved.sfxEnabled);
        DG.Audio.setMusicEnabled(saved.musicEnabled);
      }
    }

    DG.Arena.setStage(DG.State.currentStage);
    DG.Renderer.init(canvas);
    DG.UI.init();
    DG.setLang(savedLang);
    DG.UI.applyTranslations();
    DG.Input.init(canvas, driftBtn, nitroBtn);

    levelUpOpen = false;
    pauseMenuOpen = false;
    wasPlayingBeforeSystemPause = false;
    DG.Entities.reset();
    DG.State.mode = 'menu';
    if (DG.Audio) {
      DG.Audio.resetLoops();
      if (!systemPaused) {
        DG.Audio.resume();
      }
    }
    DG.UI.hideAllOverlays();
    DG.UI.setHudVisible(false);
    DG.UI.updateStageUI();
    DG.UI.showMenu();
    DG.UI.updateHUD();

    if (!started) {
      started = true;
      lastTime = performance.now();
      requestAnimationFrame(loop);
    }

    if (DG.Platform && typeof DG.Platform.init === 'function') {
      DG.Platform.init({
        onPause: handleSystemPause,
        onResume: handleSystemResume,
        onAudioChange: function () {},
        onReadyData: function () {
          applySavedState();
          platformReady = true;
          tryNotifyGameReady();
        }
      });
    } else {
      platformReady = true;
      tryNotifyGameReady();
    }
  }

  function setAudioEnabled(flag) {
    if (DG.Audio && typeof DG.Audio.setEnabled === 'function') {
      return DG.Audio.setEnabled(flag);
    }
    return false;
  }

  DG.Game = {
    play: play,
    reset: reset,
    selectStage: selectStage,
    nextStage: nextStage,
    returnToMenu: returnToMenu,
    setPaused: setPaused,
    togglePause: togglePause,
    setAudioEnabled: setAudioEnabled,
    pauseAudio: function () { if (DG.Audio) DG.Audio.pause(); },
    resumeAudio: function () { if (DG.Audio) DG.Audio.resume(); },
    onLevelUp: onLevelUp,
    isLevelUpOpen: function () { return levelUpOpen; },
    isSystemPaused: function () { return systemPaused; },
    reviveFromAd: reviveFromAd,
    doubleScrapFromAd: doubleScrapFromAd,
    endGame: endGame,
    update: update,
    start: start
  };

  DG.Game.start();
})(window.DG = window.DG || {});
