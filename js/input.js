(function (DG) {
  'use strict';

  var initialized = false;
  var MOVE_KEYS = {
    KeyW: true,
    KeyA: true,
    KeyS: true,
    KeyD: true,
    ArrowUp: true,
    ArrowDown: true,
    ArrowLeft: true,
    ArrowRight: true
  };

  var joy = { active: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
  var keys = {};
  var driftPointerId = null;
  var driftButtonHeld = false;

  function isDriftHeld() {
    return Boolean(driftButtonHeld || keys.ShiftLeft || keys.ShiftRight);
  }

  function syncDriftVisual() {
    if (DG.UI && typeof DG.UI.setDriftBtnActive === 'function') {
      DG.UI.setDriftBtnActive(isDriftHeld());
    }
  }

  function resetJoystick() {
    joy.active = false;
    joy.id = null;
    joy.dx = 0;
    joy.dy = 0;
  }

  function resetControls() {
    resetJoystick();
    driftPointerId = null;
    driftButtonHeld = false;
    for (var code in keys) {
      if (Object.prototype.hasOwnProperty.call(keys, code)) {
        keys[code] = false;
      }
    }
    syncDriftVisual();
  }

  function markStartedMoving() {
    if (!DG.State.startedMoving) {
      DG.State.startedMoving = true;
      if (DG.UI && typeof DG.UI.hideHint === 'function') {
        DG.UI.hideHint();
      }
    }
  }

  function releaseDriftPointer(pointerId) {
    if (driftPointerId !== null && (pointerId === undefined || pointerId === driftPointerId)) {
      driftPointerId = null;
      driftButtonHeld = false;
      syncDriftVisual();
    }
  }

  function init(canvas, driftBtn, nitroBtn) {
    if (initialized) return;
    initialized = true;

    window.addEventListener('pointerdown', function () {
      if (DG.Audio) DG.Audio.unlock();
    }, true);

    if (driftBtn) {
      driftBtn.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        e.preventDefault();
        if (DG.State.mode !== 'playing') return;
        driftPointerId = e.pointerId;
        driftButtonHeld = true;
        if (typeof driftBtn.setPointerCapture === 'function') {
          try {
            driftBtn.setPointerCapture(e.pointerId);
          } catch (err) {
            // Ignore capture failures on synthetic/unsupported pointers
          }
        }
        syncDriftVisual();
      });

      driftBtn.addEventListener('pointerup', function (e) {
        e.stopPropagation();
        releaseDriftPointer(e.pointerId);
      });

      driftBtn.addEventListener('pointercancel', function (e) {
        e.stopPropagation();
        releaseDriftPointer(e.pointerId);
      });

      driftBtn.addEventListener('lostpointercapture', function (e) {
        releaseDriftPointer(e.pointerId);
      });
    }

    if (nitroBtn) {
      nitroBtn.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        e.preventDefault();
        if (DG.State.mode !== 'playing') return;
        DG.Entities.triggerNitro();
      });
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (DG.State.mode !== 'playing') return;
      if (joy.active) return;
      joy.active = true;
      joy.id = e.pointerId;
      joy.sx = joy.cx = e.clientX;
      joy.sy = joy.cy = e.clientY;
      joy.dx = 0;
      joy.dy = 0;
      markStartedMoving();
    });

    window.addEventListener('pointermove', function (e) {
      if (!joy.active || e.pointerId !== joy.id) return;
      var dx = e.clientX - joy.sx;
      var dy = e.clientY - joy.sy;
      var dist = Math.hypot(dx, dy);
      var maxR = DG.Config.JOYSTICK_MAX_RADIUS;
      if (dist > DG.Config.JOYSTICK_DEADZONE) {
        var clamped = Math.min(dist, maxR);
        joy.cx = joy.sx + (dx / dist) * clamped;
        joy.cy = joy.sy + (dy / dist) * clamped;
        joy.dx = dx / dist;
        joy.dy = dy / dist;
      } else {
        joy.dx = 0;
        joy.dy = 0;
      }
    });

    function onWindowPointerEnd(e) {
      if (joy.active && e.pointerId === joy.id) {
        resetJoystick();
      }
      if (driftPointerId !== null && e.pointerId === driftPointerId) {
        releaseDriftPointer(e.pointerId);
      }
    }

    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);

    window.addEventListener('keydown', function (e) {
      if (DG.Audio) DG.Audio.unlock();
      keys[e.code] = true;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat && DG.Game && typeof DG.Game.togglePause === 'function') {
          e.preventDefault();
          DG.Game.togglePause();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (DG.State.mode === 'playing') {
          DG.Entities.triggerNitro();
        }
      }

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        syncDriftVisual();
      }

      if (MOVE_KEYS[e.code] && DG.State.mode === 'playing') {
        markStartedMoving();
      }
    });

    window.addEventListener('keyup', function (e) {
      keys[e.code] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        syncDriftVisual();
      }
    });
  }

  function getMoveVector() {
    var ix = joy.dx;
    var iy = joy.dy;
    if (!joy.active) {
      if (keys.KeyW || keys.ArrowUp) iy -= 1;
      if (keys.KeyS || keys.ArrowDown) iy += 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      var len = Math.hypot(ix, iy);
      if (len > 0) {
        ix /= len;
        iy /= len;
      }
    }
    return {
      x: ix,
      y: iy,
      active: Math.hypot(ix, iy) > 0.1
    };
  }

  DG.Input = {
    joy: joy,
    keys: keys,
    init: init,
    isDriftHeld: isDriftHeld,
    resetJoystick: resetJoystick,
    resetControls: resetControls,
    getMoveVector: getMoveVector
  };
})(window.DG = window.DG || {});
