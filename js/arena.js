(function (DG) {
  'use strict';

  var bakedCanvases = {};
  var currentStageId = 1;
  var currentObstacles = [];

  function createRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getStageConfig(stageId) {
    var stages = DG.Config.STAGES || [];
    var targetId = stageId || currentStageId || 1;
    for (var i = 0; i < stages.length; i++) {
      if (stages[i].id === targetId) return stages[i];
    }
    return stages[0] || {
      id: 1,
      enemyHpMult: 1,
      spawnRateMult: 1,
      shooterChance: 0.16,
      maxShooters: 3,
      bossHp: 900,
      bossSpeed: 112,
      bossVolleyCount: 5,
      theme: {
        seed: 0x5C4A9D1F,
        style: 'wasteland',
        backdrop: DG.Config.VISUAL.BACKDROP,
        floorBase: DG.Config.VISUAL.FLOOR_BASE,
        floorAlt: DG.Config.VISUAL.FLOOR_ALT,
        floorLight: DG.Config.VISUAL.FLOOR_SAND_LIGHT,
        floorCrack: DG.Config.VISUAL.FLOOR_CRACK,
        floorCrackDark: DG.Config.VISUAL.FLOOR_CRACK_DARK,
        dustLight: DG.Config.VISUAL.DUST_LIGHT,
        dustMid: DG.Config.VISUAL.DUST_MID,
        wallBase: DG.Config.VISUAL.WALL_BASE,
        wallLight: DG.Config.VISUAL.WALL_LIGHT,
        wallDark: DG.Config.VISUAL.WALL_DARK
      },
      obstacles: []
    };
  }

  function buildObstacles(stage) {
    var list = [];
    var src = stage.obstacles || [];
    for (var i = 0; i < src.length; i++) {
      var o = src[i];
      list.push({
        x: o.x,
        y: o.y,
        w: o.w,
        h: o.h,
        left: o.x - o.w * 0.5,
        right: o.x + o.w * 0.5,
        top: o.y - o.h * 0.5,
        bottom: o.y + o.h * 0.5
      });
    }
    return list;
  }

  function setStage(stageId) {
    var stage = getStageConfig(stageId);
    currentStageId = stage.id;
    currentObstacles = buildObstacles(stage);
    bakeBackground(stage.id);
    return stage;
  }

  function getObstacles() {
    if (currentObstacles.length === 0) {
      var stage = getStageConfig(currentStageId);
      if (stage.obstacles && stage.obstacles.length > 0) {
        currentObstacles = buildObstacles(stage);
      }
    }
    return currentObstacles;
  }

  function drawHazardRect(bCtx, x, y, w, h, horizontal, V) {
    bCtx.save();
    bCtx.beginPath();
    bCtx.rect(x, y, w, h);
    bCtx.clip();

    bCtx.fillStyle = V.HAZARD_YELLOW;
    bCtx.fillRect(x, y, w, h);

    bCtx.fillStyle = V.HAZARD_DARK;
    var step = 28;
    var stripeW = 14;
    if (horizontal) {
      for (var sx = x - h - step; sx < x + w + step; sx += step) {
        bCtx.beginPath();
        bCtx.moveTo(sx, y + h);
        bCtx.lineTo(sx + h, y);
        bCtx.lineTo(sx + h + stripeW, y);
        bCtx.lineTo(sx + stripeW, y + h);
        bCtx.closePath();
        bCtx.fill();
      }
    } else {
      for (var sy = y - w - step; sy < y + h + step; sy += step) {
        bCtx.beginPath();
        bCtx.moveTo(x, sy + w);
        bCtx.lineTo(x + w, sy);
        bCtx.lineTo(x + w, sy + stripeW);
        bCtx.lineTo(x, sy + w + stripeW);
        bCtx.closePath();
        bCtx.fill();
      }
    }
    bCtx.restore();
  }

  function drawWeatheredChips(bCtx, x, y, w, h, rng, count, color) {
    bCtx.fillStyle = color;
    for (var i = 0; i < count; i++) {
      var cx = x + rng() * w;
      var cy = y + rng() * h;
      var cw = 2 + rng() * 9;
      var ch = 2 + rng() * 6;
      bCtx.globalAlpha = 0.25 + rng() * 0.45;
      bCtx.fillRect(cx, cy, cw, ch);
    }
    bCtx.globalAlpha = 1;
  }

  function drawOilStain(bCtx, x, y, radius, rng, V) {
    bCtx.save();
    bCtx.translate(x, y);
    var lobes = 5 + Math.floor(rng() * 4);
    bCtx.fillStyle = V.OIL_STAIN;
    bCtx.globalAlpha = 0.26 + rng() * 0.16;
    bCtx.beginPath();
    for (var i = 0; i < lobes; i++) {
      var a = (i / lobes) * Math.PI * 2 + rng() * 0.4;
      var r = radius * (0.55 + rng() * 0.55);
      var lx = Math.cos(a) * r * 0.42;
      var ly = Math.sin(a) * r * 0.42;
      bCtx.moveTo(lx + r * 0.5, ly);
      bCtx.arc(lx, ly, r * 0.5, 0, Math.PI * 2);
    }
    bCtx.fill();

    bCtx.globalAlpha = 0.34;
    bCtx.beginPath();
    bCtx.arc((rng() - 0.5) * radius * 0.3, (rng() - 0.5) * radius * 0.3, radius * 0.34, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  function drawSlabToneVariation(bCtx, A, slab, T, rng) {
    var cols = Math.ceil(A.WIDTH / slab);
    var rows = Math.ceil(A.HEIGHT / slab);
    for (var row = 0; row < rows; row++) {
      for (var col = 0; col < cols; col++) {
        var roll = rng();
        if (roll < 0.28) {
          bCtx.fillStyle = T.floorAlt;
          bCtx.globalAlpha = 0.2 + rng() * 0.16;
          bCtx.fillRect(col * slab + 2, row * slab + 2, slab - 4, slab - 4);
        } else if (roll > 0.72) {
          bCtx.fillStyle = T.floorLight;
          bCtx.globalAlpha = 0.16 + rng() * 0.12;
          bCtx.fillRect(col * slab + 2, row * slab + 2, slab - 4, slab - 4);
        }
      }
    }
    bCtx.globalAlpha = 1;
  }

  function drawFloorStencilArrow(bCtx, x, y, angle, scale, color) {
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(angle);
    bCtx.scale(scale, scale);
    bCtx.fillStyle = color;
    bCtx.beginPath();
    bCtx.moveTo(-22, -16);
    bCtx.lineTo(-4, -16);
    bCtx.lineTo(14, 0);
    bCtx.lineTo(-4, 16);
    bCtx.lineTo(-22, 16);
    bCtx.lineTo(-4, 0);
    bCtx.closePath();
    bCtx.fill();

    bCtx.beginPath();
    bCtx.moveTo(4, -16);
    bCtx.lineTo(18, -16);
    bCtx.lineTo(36, 0);
    bCtx.lineTo(18, 16);
    bCtx.lineTo(4, 16);
    bCtx.lineTo(22, 0);
    bCtx.closePath();
    bCtx.fill();
    bCtx.restore();
  }

  function drawFloorStencilText(bCtx, text, x, y, size, color, strokeColor, angle, rng, chipColor) {
    bCtx.save();
    bCtx.translate(x, y);
    if (angle) bCtx.rotate(angle);
    bCtx.font = '900 ' + size + "px 'Impact', 'Arial Black', 'Arial Narrow', system-ui, sans-serif";
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    if (strokeColor) {
      bCtx.strokeStyle = strokeColor;
      bCtx.lineWidth = Math.max(2, size * 0.05);
      bCtx.strokeText(text, 0, 0);
    }
    bCtx.fillStyle = color;
    bCtx.fillText(text, 0, 0);
    if (rng && chipColor) {
      var estW = text.length * size * 0.52;
      drawWeatheredChips(bCtx, -estW * 0.5, -size * 0.45, estW, size * 0.9, rng, 18, chipColor);
    }
    bCtx.restore();
  }

  function drawMetalGrate(bCtx, x, y, w, h, V, rng, T) {
    bCtx.save();
    bCtx.translate(x, y);

    // Outer recessed steel frame
    bCtx.fillStyle = '#33312E';
    bCtx.fillRect(-w * 0.5, -h * 0.5, w, h);

    bCtx.fillStyle = '#524E49';
    bCtx.fillRect(-w * 0.5 + 3, -h * 0.5 + 3, w - 6, h - 6);

    // Dark grate slats
    bCtx.fillStyle = '#252321';
    var innerW = w - 12;
    var innerH = h - 12;
    var slotCount = Math.max(4, Math.floor(innerH / 9));
    var step = innerH / slotCount;
    for (var i = 0; i < slotCount; i++) {
      var sy = -innerH * 0.5 + i * step + 1.5;
      bCtx.fillRect(-innerW * 0.5, sy, innerW, Math.max(2.5, step * 0.48));
    }

    // Center cross brace bar
    bCtx.fillStyle = '#625D56';
    bCtx.fillRect(-3, -h * 0.5 + 4, 6, h - 8);

    // Subtle rust tint on grate edges
    bCtx.fillStyle = V.RUST;
    bCtx.globalAlpha = 0.28;
    bCtx.fillRect(-w * 0.5, -h * 0.5, 16, h);
    bCtx.fillRect(w * 0.5 - 12, -h * 0.5, 12, 18);
    bCtx.globalAlpha = 1;

    // Corner bolts
    bCtx.fillStyle = '#1D1B19';
    var bx = w * 0.5 - 5;
    var by = h * 0.5 - 5;
    bCtx.fillRect(-bx - 1.5, -by - 1.5, 3, 3);
    bCtx.fillRect(bx - 1.5, -by - 1.5, 3, 3);
    bCtx.fillRect(-bx - 1.5, by - 1.5, 3, 3);
    bCtx.fillRect(bx - 1.5, by - 1.5, 3, 3);

    bCtx.strokeStyle = 'rgba(20, 18, 16, 0.72)';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(-w * 0.5, -h * 0.5, w, h);

    if (rng && T) {
      drawWeatheredChips(bCtx, -w * 0.5, -h * 0.5, w, h, rng, 10, T.floorBase);
    }
    bCtx.restore();
  }

  function drawManholeCover(bCtx, x, y, radius, V, rng, T) {
    bCtx.save();
    bCtx.translate(x, y);

    bCtx.fillStyle = '#2E2B28';
    bCtx.beginPath();
    bCtx.arc(0, 0, radius, 0, Math.PI * 2);
    bCtx.fill();

    bCtx.fillStyle = '#534E48';
    bCtx.beginPath();
    bCtx.arc(0, 0, radius - 4, 0, Math.PI * 2);
    bCtx.fill();

    bCtx.strokeStyle = '#282522';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.arc(0, 0, radius - 9, 0, Math.PI * 2);
    bCtx.stroke();

    // Hatch pattern
    bCtx.strokeStyle = 'rgba(30, 27, 24, 0.65)';
    bCtx.lineWidth = 2;
    for (var s = -radius + 10; s <= radius - 10; s += 8) {
      var half = Math.sqrt(Math.max(0, (radius - 10) * (radius - 10) - s * s));
      bCtx.beginPath();
      bCtx.moveTo(-half, s);
      bCtx.lineTo(half, s);
      bCtx.stroke();
    }

    bCtx.fillStyle = V.RUST;
    bCtx.globalAlpha = 0.25;
    bCtx.beginPath();
    bCtx.arc(radius * 0.25, -radius * 0.2, radius * 0.55, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.globalAlpha = 1;

    bCtx.strokeStyle = 'rgba(20, 18, 16, 0.72)';
    bCtx.lineWidth = 2.2;
    bCtx.beginPath();
    bCtx.arc(0, 0, radius, 0, Math.PI * 2);
    bCtx.stroke();

    if (rng && T) {
      drawWeatheredChips(bCtx, -radius, -radius, radius * 2, radius * 2, rng, 8, T.floorBase);
    }
    bCtx.restore();
  }

  function drawWastelandFloor(bCtx, A, V, T, rng) {
    bCtx.fillStyle = T.floorBase;
    bCtx.fillRect(0, 0, A.WIDTH, A.HEIGHT);

    // Subtle per-slab tonal variation before soft dust patches
    var slab = 225;
    drawSlabToneVariation(bCtx, A, slab, T, rng);

    // Soft dust/sand patches & subtle wind-swept streaks
    for (var p = 0; p < 44; p++) {
      var px = rng() * A.WIDTH;
      var py = rng() * A.HEIGHT;
      var pr = 90 + rng() * 190;
      var grad = bCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
      var patchColor = p % 2 === 0 ? T.floorAlt : T.floorLight;
      grad.addColorStop(0, patchColor);
      grad.addColorStop(1, 'rgba(184, 152, 110, 0)');
      bCtx.globalAlpha = 0.22 + rng() * 0.16;
      bCtx.fillStyle = grad;
      bCtx.beginPath();
      bCtx.arc(px, py, pr, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.globalAlpha = 1;

    bCtx.save();
    bCtx.strokeStyle = T.floorLight;
    for (var wIdx = 0; wIdx < 16; wIdx++) {
      var wx = rng() * A.WIDTH;
      var wy = rng() * A.HEIGHT;
      var wLen = 140 + rng() * 240;
      bCtx.globalAlpha = 0.1 + rng() * 0.1;
      bCtx.lineWidth = 10 + rng() * 18;
      bCtx.lineCap = 'round';
      bCtx.beginPath();
      bCtx.moveTo(wx, wy);
      bCtx.lineTo(wx + wLen, wy + wLen * 0.28);
      bCtx.stroke();
    }
    bCtx.restore();

    // Large concrete slab seams (225x225 -> 8x8 slabs)
    bCtx.lineWidth = 2.2;
    bCtx.strokeStyle = T.floorCrack;
    bCtx.globalAlpha = 0.46;
    bCtx.beginPath();
    for (var gx = slab; gx < A.WIDTH; gx += slab) {
      bCtx.moveTo(gx, 0);
      bCtx.lineTo(gx, A.HEIGHT);
    }
    for (var gy = slab; gy < A.HEIGHT; gy += slab) {
      bCtx.moveTo(0, gy);
      bCtx.lineTo(A.WIDTH, gy);
    }
    bCtx.stroke();

    bCtx.lineWidth = 1;
    bCtx.strokeStyle = 'rgba(245, 224, 186, 0.26)';
    bCtx.globalAlpha = 1;
    bCtx.beginPath();
    for (var bx = slab; bx < A.WIDTH; bx += slab) {
      bCtx.moveTo(bx + 2.2, 0);
      bCtx.lineTo(bx + 2.2, A.HEIGHT);
    }
    for (var by = slab; by < A.HEIGHT; by += slab) {
      bCtx.moveTo(0, by + 2.2);
      bCtx.lineTo(A.WIDTH, by + 2.2);
    }
    bCtx.stroke();

    // Dust drifting over slab joints
    for (var d = 0; d < 28; d++) {
      var onVert = d % 2 === 0;
      var dx = onVert ? Math.floor(1 + rng() * 7) * slab : rng() * A.WIDTH;
      var dy = onVert ? rng() * A.HEIGHT : Math.floor(1 + rng() * 7) * slab;
      bCtx.fillStyle = T.floorBase;
      bCtx.globalAlpha = 0.55;
      bCtx.beginPath();
      bCtx.ellipse(dx, dy, 18 + rng() * 26, 8 + rng() * 14, rng() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.globalAlpha = 1;

    // Worn yellow-black diagonal guide bands on polygon approaches
    var wBands = [
      { x: A.HALF_W - 76, y: 120, w: 152, h: 16, horiz: true },
      { x: A.HALF_W - 76, y: A.HEIGHT - 136, w: 152, h: 16, horiz: true },
      { x: 120, y: A.HALF_H - 76, w: 16, h: 152, horiz: false },
      { x: A.WIDTH - 136, y: A.HALF_H - 76, w: 16, h: 152, horiz: false }
    ];
    for (var wb = 0; wb < wBands.length; wb++) {
      var bnd = wBands[wb];
      bCtx.save();
      bCtx.globalAlpha = 0.38;
      drawHazardRect(bCtx, bnd.x, bnd.y, bnd.w, bnd.h, bnd.horiz, V);
      bCtx.strokeStyle = 'rgba(20, 18, 16, 0.5)';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(bnd.x, bnd.y, bnd.w, bnd.h);
      bCtx.globalAlpha = 1;
      drawWeatheredChips(bCtx, bnd.x, bnd.y, bnd.w, bnd.h, rng, 26, T.floorBase);
      bCtx.restore();
    }

    // Industrial floor stencils ("01", "ZONE A", directional arrows)
    drawFloorStencilText(bCtx, '01', A.HALF_W - 315, A.HALF_H - 180, 96, 'rgba(66, 51, 34, 0.24)', 'rgba(245, 224, 186, 0.14)', -0.06, rng, T.floorBase);
    drawFloorStencilText(bCtx, 'ZONE A', A.HALF_W + 280, A.HALF_H + 195, 42, 'rgba(66, 51, 34, 0.26)', 'rgba(245, 224, 186, 0.16)', 0, rng, T.floorBase);
    drawFloorStencilText(bCtx, 'SECTOR 01', A.HALF_W, 210, 30, 'rgba(66, 51, 34, 0.24)', null, 0, rng, T.floorBase);
    drawFloorStencilText(bCtx, 'ZONE A', A.HALF_W, A.HEIGHT - 210, 30, 'rgba(66, 51, 34, 0.24)', null, 0, rng, T.floorBase);

    // Subtle directional chevrons inside the central polygon ring
    drawFloorStencilArrow(bCtx, A.HALF_W, A.HALF_H - 86, -Math.PI / 2, 0.72, 'rgba(245, 224, 186, 0.25)');
    drawFloorStencilArrow(bCtx, A.HALF_W, A.HALF_H + 86, Math.PI / 2, 0.72, 'rgba(245, 224, 186, 0.25)');
    drawFloorStencilArrow(bCtx, A.HALF_W - 86, A.HALF_H, Math.PI, 0.72, 'rgba(66, 51, 34, 0.18)');
    drawFloorStencilArrow(bCtx, A.HALF_W + 86, A.HALF_H, 0, 0.72, 'rgba(66, 51, 34, 0.18)');
  }

  function drawFactoryFloor(bCtx, A, V, T, rng) {
    bCtx.fillStyle = T.floorBase;
    bCtx.fillRect(0, 0, A.WIDTH, A.HEIGHT);

    // Subtle per-slab tonal variation for slag concrete yard
    var slab = 225;
    drawSlabToneVariation(bCtx, A, slab, T, rng);

    // Tonal weathered concrete / slag patches
    for (var p = 0; p < 48; p++) {
      var px = rng() * A.WIDTH;
      var py = rng() * A.HEIGHT;
      var pr = 85 + rng() * 185;
      var grad = bCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
      var patchColor = p % 2 === 0 ? T.floorAlt : T.floorLight;
      grad.addColorStop(0, patchColor);
      grad.addColorStop(1, 'rgba(141, 134, 124, 0)');
      bCtx.globalAlpha = 0.24 + rng() * 0.16;
      bCtx.fillStyle = grad;
      bCtx.beginPath();
      bCtx.arc(px, py, pr, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.globalAlpha = 1;

    // Subtle scattered factory rust stains
    for (var rs = 0; rs < 20; rs++) {
      var rx = 90 + rng() * (A.WIDTH - 180);
      var ry = 90 + rng() * (A.HEIGHT - 180);
      var rr = 34 + rng() * 62;
      var rGrad = bCtx.createRadialGradient(rx, ry, rr * 0.1, rx, ry, rr);
      rGrad.addColorStop(0, V.RUST);
      rGrad.addColorStop(1, 'rgba(154, 52, 18, 0)');
      bCtx.globalAlpha = 0.18 + rng() * 0.12;
      bCtx.fillStyle = rGrad;
      bCtx.beginPath();
      bCtx.arc(rx, ry, rr, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.globalAlpha = 1;

    // Factory floor slab expansion grid (225x225)
    bCtx.lineWidth = 2.4;
    bCtx.strokeStyle = T.floorCrackDark;
    bCtx.globalAlpha = 0.48;
    bCtx.beginPath();
    for (var gx = slab; gx < A.WIDTH; gx += slab) {
      bCtx.moveTo(gx, 0);
      bCtx.lineTo(gx, A.HEIGHT);
    }
    for (var gy = slab; gy < A.HEIGHT; gy += slab) {
      bCtx.moveTo(0, gy);
      bCtx.lineTo(A.WIDTH, gy);
    }
    bCtx.stroke();

    bCtx.lineWidth = 1;
    bCtx.strokeStyle = 'rgba(226, 232, 240, 0.2)';
    bCtx.globalAlpha = 1;
    bCtx.beginPath();
    for (var bx = slab; bx < A.WIDTH; bx += slab) {
      bCtx.moveTo(bx + 2.5, 0);
      bCtx.lineTo(bx + 2.5, A.HEIGHT);
    }
    for (var by = slab; by < A.HEIGHT; by += slab) {
      bCtx.moveTo(0, by + 2.5);
      bCtx.lineTo(A.WIDTH, by + 2.5);
    }
    bCtx.stroke();

    // Flat decorative metal grates and access manholes (kept low-contrast under units)
    var grates = [
      { x: 335, y: A.HALF_H, w: 68, h: 128 },
      { x: A.WIDTH - 335, y: A.HALF_H, w: 68, h: 128 },
      { x: A.HALF_W, y: 310, w: 126, h: 64 },
      { x: A.HALF_W, y: A.HEIGHT - 310, w: 126, h: 64 }
    ];
    for (var gr = 0; gr < grates.length; gr++) {
      var gt = grates[gr];
      bCtx.save();
      bCtx.globalAlpha = 0.52;
      drawMetalGrate(bCtx, gt.x, gt.y, gt.w, gt.h, V, rng, T);
      bCtx.restore();
    }
    var manholes = [
      { x: 675, y: 675, r: 28 },
      { x: A.WIDTH - 675, y: 675, r: 28 },
      { x: 675, y: A.HEIGHT - 675, r: 28 },
      { x: A.WIDTH - 675, y: A.HEIGHT - 675, r: 28 }
    ];
    for (var mh = 0; mh < manholes.length; mh++) {
      bCtx.save();
      bCtx.globalAlpha = 0.48;
      drawManholeCover(bCtx, manholes[mh].x, manholes[mh].y, manholes[mh].r, V, rng, T);
      bCtx.restore();
    }

    // Workshop painted lane markings (cross-aisles & loading bay brackets)
    bCtx.save();
    bCtx.strokeStyle = 'rgba(234, 179, 8, 0.28)';
    bCtx.lineWidth = 5;
    bCtx.setLineDash([34, 24]);
    bCtx.beginPath();
    bCtx.moveTo(120, A.HALF_H);
    bCtx.lineTo(A.WIDTH - 120, A.HALF_H);
    bCtx.moveTo(A.HALF_W, 120);
    bCtx.lineTo(A.HALF_W, A.HEIGHT - 120);
    bCtx.stroke();
    bCtx.setLineDash([]);

    // Worn off-white perimeter workshop aisle line
    bCtx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
    bCtx.lineWidth = 4;
    bCtx.strokeRect(210, 210, A.WIDTH - 420, A.HEIGHT - 420);

    // Loading bay corner stencil brackets
    var bays = [
      { x: 260, y: 260, sx: 1, sy: 1 },
      { x: A.WIDTH - 260, y: 260, sx: -1, sy: 1 },
      { x: 260, y: A.HEIGHT - 260, sx: 1, sy: -1 },
      { x: A.WIDTH - 260, y: A.HEIGHT - 260, sx: -1, sy: -1 }
    ];
    bCtx.strokeStyle = 'rgba(234, 179, 8, 0.34)';
    bCtx.lineWidth = 6;
    for (var bIdx = 0; bIdx < bays.length; bIdx++) {
      var bay = bays[bIdx];
      bCtx.beginPath();
      bCtx.moveTo(bay.x + bay.sx * 64, bay.y);
      bCtx.lineTo(bay.x, bay.y);
      bCtx.lineTo(bay.x, bay.y + bay.sy * 64);
      bCtx.stroke();
    }
    bCtx.restore();

    // Workshop floor stencils ("02", "BAY B", directional arrows)
    drawFloorStencilText(bCtx, '02', A.HALF_W - 285, A.HALF_H - 185, 96, 'rgba(38, 35, 31, 0.28)', 'rgba(226, 232, 240, 0.14)', 0, rng, T.floorBase);
    drawFloorStencilText(bCtx, 'BAY B', A.HALF_W + 265, A.HALF_H + 190, 44, 'rgba(234, 179, 8, 0.28)', 'rgba(24, 24, 27, 0.2)', 0, rng, T.floorBase);
    drawFloorStencilText(bCtx, 'BAY B-02', A.HALF_W, 192, 30, 'rgba(241, 245, 249, 0.22)', null, 0, rng, T.floorBase);
    drawFloorStencilText(bCtx, 'LOADING BAY', A.HALF_W, A.HEIGHT - 192, 28, 'rgba(234, 179, 8, 0.26)', null, 0, rng, T.floorBase);

    drawFloorStencilArrow(bCtx, A.HALF_W, A.HALF_H - 86, -Math.PI / 2, 0.72, 'rgba(234, 179, 8, 0.26)');
    drawFloorStencilArrow(bCtx, A.HALF_W, A.HALF_H + 86, Math.PI / 2, 0.72, 'rgba(234, 179, 8, 0.26)');
    drawFloorStencilArrow(bCtx, A.HALF_W - 86, A.HALF_H, Math.PI, 0.72, 'rgba(226, 232, 240, 0.2)');
    drawFloorStencilArrow(bCtx, A.HALF_W + 86, A.HALF_H, 0, 0.72, 'rgba(226, 232, 240, 0.2)');
  }

  function bakeBackground(stageId) {
    var stage = getStageConfig(stageId);
    if (bakedCanvases[stage.id]) return bakedCanvases[stage.id];

    var A = DG.Config.ARENA;
    var V = DG.Config.VISUAL;
    var T = stage.theme;
    var wall = A.WALL_THICKNESS;
    var hazard = A.HAZARD_STRIPE_WIDTH;
    var totalW = A.WIDTH + wall * 2;
    var totalH = A.HEIGHT + wall * 2;
    var rng = createRng(T.seed);

    var offscreen = document.createElement('canvas');
    offscreen.width = totalW;
    offscreen.height = totalH;
    var bCtx = offscreen.getContext('2d');

    // Arena interior (1800x1800) offset by wall thickness
    bCtx.save();
    bCtx.translate(wall, wall);
    bCtx.beginPath();
    bCtx.rect(0, 0, A.WIDTH, A.HEIGHT);
    bCtx.clip();

    if (T.style === 'factory') {
      drawFactoryFloor(bCtx, A, V, T, rng);
    } else {
      drawWastelandFloor(bCtx, A, V, T, rng);
    }

    // Thin branching cracks in concrete
    for (var c = 0; c < 56; c++) {
      var cx = rng() * A.WIDTH;
      var cy = rng() * A.HEIGHT;
      var angle = rng() * Math.PI * 2;
      var segs = 3 + Math.floor(rng() * 5);
      bCtx.strokeStyle = c % 3 === 0 ? T.floorCrackDark : T.floorCrack;
      bCtx.globalAlpha = 0.35 + rng() * 0.28;
      bCtx.lineWidth = 1 + rng() * 1.1;
      bCtx.beginPath();
      bCtx.moveTo(cx, cy);
      for (var s = 0; s < segs; s++) {
        angle += (rng() - 0.5) * 1.1;
        var len = 14 + rng() * 28;
        cx += Math.cos(angle) * len;
        cy += Math.sin(angle) * len;
        bCtx.lineTo(cx, cy);
        if (s === 1 && rng() < 0.45) {
          var bAngle = angle + (rng() < 0.5 ? 0.65 : -0.65);
          bCtx.moveTo(cx, cy);
          bCtx.lineTo(cx + Math.cos(bAngle) * (10 + rng() * 18), cy + Math.sin(bAngle) * (10 + rng() * 18));
          bCtx.moveTo(cx, cy);
        }
      }
      bCtx.stroke();
    }
    bCtx.globalAlpha = 1;

    // Faded old tire tracks on floor
    for (var tr = 0; tr < 10; tr++) {
      var tx = 160 + rng() * (A.WIDTH - 320);
      var ty = 160 + rng() * (A.HEIGHT - 320);
      var trR = 110 + rng() * 190;
      var trA0 = rng() * Math.PI * 2;
      var trSpan = 0.5 + rng() * 0.78;
      bCtx.strokeStyle = V.OIL_STAIN;
      bCtx.globalAlpha = 0.16 + rng() * 0.08;
      bCtx.lineWidth = 5;
      bCtx.setLineDash([12, 5]);
      bCtx.beginPath();
      bCtx.arc(tx, ty, trR, trA0, trA0 + trSpan);
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.arc(tx, ty, trR + 18, trA0, trA0 + trSpan);
      bCtx.stroke();
    }
    bCtx.setLineDash([]);
    bCtx.globalAlpha = 1;

    // Dark oil stains (keep clear of spawn center)
    var stainsDrawn = 0;
    var stainTarget = T.style === 'factory' ? 16 : 12;
    while (stainsDrawn < stainTarget) {
      var ox = 110 + rng() * (A.WIDTH - 220);
      var oy = 110 + rng() * (A.HEIGHT - 220);
      if (Math.hypot(ox - A.HALF_W, oy - A.HALF_H) < 200) continue;
      drawOilStain(bCtx, ox, oy, 18 + rng() * (T.style === 'factory' ? 30 : 24), rng, V);
      stainsDrawn++;
    }

    // Industrial polygon markings: center ring stencil
    var centerX = A.HALF_W;
    var centerY = A.HALF_H;
    bCtx.save();
    bCtx.translate(centerX, centerY);

    bCtx.strokeStyle = T.style === 'factory' ? 'rgba(226, 232, 240, 0.28)' : 'rgba(242, 226, 196, 0.34)';
    bCtx.lineWidth = 10;
    bCtx.beginPath();
    bCtx.arc(0, 0, 146, 0, Math.PI * 2);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgba(42, 35, 29, 0.25)';
    bCtx.lineWidth = 2.5;
    bCtx.beginPath();
    bCtx.arc(0, 0, 152, 0, Math.PI * 2);
    bCtx.arc(0, 0, 140, 0, Math.PI * 2);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgba(42, 35, 29, 0.22)';
    bCtx.lineWidth = 4;
    bCtx.setLineDash([22, 16]);
    bCtx.beginPath();
    bCtx.arc(0, 0, 118, 0, Math.PI * 2);
    bCtx.stroke();
    bCtx.setLineDash([]);

    for (var ax = 0; ax < 4; ax++) {
      bCtx.save();
      bCtx.rotate((ax * Math.PI) / 2);
      bCtx.fillStyle = T.style === 'factory' ? 'rgba(226, 232, 240, 0.26)' : 'rgba(242, 226, 196, 0.32)';
      bCtx.fillRect(156, -5, 36, 10);
      bCtx.strokeStyle = 'rgba(42, 35, 29, 0.28)';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(156, -5, 36, 10);
      bCtx.restore();
    }

    for (var seg = 0; seg < 4; seg++) {
      bCtx.save();
      bCtx.rotate(Math.PI / 4 + (seg * Math.PI) / 2);
      bCtx.globalAlpha = 0.58;
      drawHazardRect(bCtx, 138, -26, 14, 52, false, V);
      bCtx.strokeStyle = V.OUTLINE;
      bCtx.lineWidth = 1.5;
      bCtx.strokeRect(138, -26, 14, 52);
      drawWeatheredChips(bCtx, 138, -26, 14, 52, rng, 14, T.floorBase);
      bCtx.restore();
    }
    bCtx.restore();

    // Worn industrial hazard stripes & polygon markers at quadrants
    var markerOffsets = [
      { x: 450, y: 450 },
      { x: A.WIDTH - 450, y: 450 },
      { x: 450, y: A.HEIGHT - 450 },
      { x: A.WIDTH - 450, y: A.HEIGHT - 450 }
    ];
    for (var m = 0; m < markerOffsets.length; m++) {
      var mk = markerOffsets[m];
      bCtx.save();
      bCtx.translate(mk.x, mk.y);
      bCtx.globalAlpha = 0.45;
      drawHazardRect(bCtx, -54, -7, 108, 14, true, V);
      bCtx.strokeStyle = 'rgba(20, 18, 16, 0.55)';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(-54, -7, 108, 14);
      bCtx.globalAlpha = 1;
      drawWeatheredChips(bCtx, -54, -7, 108, 14, rng, 28, T.floorBase);
      bCtx.restore();
    }

    // Sparse small gravel / slag stones
    for (var g = 0; g < 260; g++) {
      var rx = rng() * A.WIDTH;
      var ry = rng() * A.HEIGHT;
      var gr = 1.3 + rng() * 2.4;
      bCtx.fillStyle = g % 5 === 0 ? T.floorCrackDark : (g % 2 === 0 ? T.floorCrack : T.floorLight);
      bCtx.globalAlpha = 0.4 + rng() * 0.35;
      bCtx.beginPath();
      bCtx.moveTo(rx - gr, ry);
      bCtx.lineTo(rx, ry - gr * 0.8);
      bCtx.lineTo(rx + gr, ry + gr * 0.2);
      bCtx.lineTo(rx - gr * 0.2, ry + gr);
      bCtx.closePath();
      bCtx.fill();
    }
    bCtx.globalAlpha = 1;

    // Directional sunlit shadow from top & left concrete walls
    bCtx.fillStyle = 'rgba(24, 18, 13, 0.34)';
    bCtx.fillRect(0, hazard, A.WIDTH, 16);
    bCtx.fillRect(hazard, hazard, 16, A.HEIGHT - hazard);
    bCtx.fillStyle = 'rgba(24, 18, 13, 0.16)';
    bCtx.fillRect(0, hazard + 16, A.WIDTH, 8);
    bCtx.fillRect(hazard + 16, hazard + 16, 8, A.HEIGHT - hazard - 16);

    // Worn yellow-black hazard strip along inner perimeter
    drawHazardRect(bCtx, 0, 0, A.WIDTH, hazard, true, V);
    drawHazardRect(bCtx, 0, A.HEIGHT - hazard, A.WIDTH, hazard, true, V);
    drawHazardRect(bCtx, 0, hazard, hazard, A.HEIGHT - hazard * 2, false, V);
    drawHazardRect(bCtx, A.WIDTH - hazard, hazard, hazard, A.HEIGHT - hazard * 2, false, V);

    drawWeatheredChips(bCtx, 0, 0, A.WIDTH, hazard, rng, 95, T.floorBase);
    drawWeatheredChips(bCtx, 0, A.HEIGHT - hazard, A.WIDTH, hazard, rng, 95, T.floorBase);
    drawWeatheredChips(bCtx, 0, hazard, hazard, A.HEIGHT - hazard * 2, rng, 85, T.floorBase);
    drawWeatheredChips(bCtx, A.WIDTH - hazard, hazard, hazard, A.HEIGHT - hazard * 2, rng, 85, T.floorBase);

    bCtx.strokeStyle = V.OUTLINE;
    bCtx.lineWidth = 2.5;
    bCtx.strokeRect(hazard, hazard, A.WIDTH - hazard * 2, A.HEIGHT - hazard * 2);

    bCtx.restore();

    // Concrete perimeter barrier walls (48px around the 1800x1800 arena)
    bCtx.fillStyle = T.wallBase;
    bCtx.fillRect(0, 0, totalW, wall);
    bCtx.fillRect(0, totalH - wall, totalW, wall);
    bCtx.fillRect(0, wall, wall, A.HEIGHT);
    bCtx.fillRect(totalW - wall, wall, wall, A.HEIGHT);

    // Sunlit bevel & shadowed inner rim on concrete barriers
    bCtx.fillStyle = T.wallLight;
    bCtx.fillRect(0, 0, totalW, 8);
    bCtx.fillRect(0, 0, 8, totalH);
    bCtx.fillStyle = T.wallDark;
    bCtx.fillRect(wall, wall - 7, A.WIDTH, 7);
    bCtx.fillRect(wall - 7, wall, 7, A.HEIGHT);
    bCtx.fillRect(0, totalH - 9, totalW, 9);
    bCtx.fillRect(totalW - 9, 0, 9, totalH);

    // Concrete wall block seams, steel tie plates & rust accents
    var wallBlock = 150;
    for (var wxPos = wall; wxPos <= wall + A.WIDTH; wxPos += wallBlock) {
      bCtx.strokeStyle = V.OUTLINE;
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.moveTo(wxPos, 0);
      bCtx.lineTo(wxPos, wall);
      bCtx.moveTo(wxPos, totalH - wall);
      bCtx.lineTo(wxPos, totalH);
      bCtx.stroke();

      bCtx.fillStyle = V.CAR_TRIM;
      bCtx.fillRect(wxPos - 5, 14, 10, 18);
      bCtx.fillRect(wxPos - 5, totalH - wall + 14, 10, 18);
      bCtx.strokeRect(wxPos - 5, 14, 10, 18);
      bCtx.strokeRect(wxPos - 5, totalH - wall + 14, 10, 18);

      if (rng() < 0.72) {
        bCtx.fillStyle = V.RUST;
        bCtx.globalAlpha = 0.42 + rng() * 0.25;
        bCtx.fillRect(wxPos - 8, wall - 14, 16, 12);
        bCtx.fillRect(wxPos - 7, totalH - wall + 2, 14, 12);
        bCtx.globalAlpha = 1;
      }
    }

    for (var wyPos = wall; wyPos <= wall + A.HEIGHT; wyPos += wallBlock) {
      bCtx.strokeStyle = V.OUTLINE;
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.moveTo(0, wyPos);
      bCtx.lineTo(wall, wyPos);
      bCtx.moveTo(totalW - wall, wyPos);
      bCtx.lineTo(totalW, wyPos);
      bCtx.stroke();

      bCtx.fillStyle = V.CAR_TRIM;
      bCtx.fillRect(14, wyPos - 5, 18, 10);
      bCtx.fillRect(totalW - wall + 14, wyPos - 5, 18, 10);
      bCtx.strokeRect(14, wyPos - 5, 18, 10);
      bCtx.strokeRect(totalW - wall + 14, wyPos - 5, 18, 10);

      if (rng() < 0.72) {
        bCtx.fillStyle = V.RUST;
        bCtx.globalAlpha = 0.42 + rng() * 0.25;
        bCtx.fillRect(wall - 14, wyPos - 7, 12, 14);
        bCtx.fillRect(totalW - wall + 2, wyPos - 7, 12, 14);
        bCtx.globalAlpha = 1;
      }
    }

    // Corner rust armor plates
    var corners = [
      { x: 4, y: 4 },
      { x: totalW - wall + 4, y: 4 },
      { x: 4, y: totalH - wall + 4 },
      { x: totalW - wall + 4, y: totalH - wall + 4 }
    ];
    for (var cn = 0; cn < corners.length; cn++) {
      var cr = corners[cn];
      bCtx.fillStyle = V.RUST;
      bCtx.globalAlpha = 0.55;
      bCtx.fillRect(cr.x, cr.y, wall - 8, wall - 8);
      bCtx.globalAlpha = 1;
      bCtx.strokeStyle = V.OUTLINE;
      bCtx.lineWidth = 2;
      bCtx.strokeRect(cr.x, cr.y, wall - 8, wall - 8);
    }

    // Bold inner & outer outlines
    bCtx.strokeStyle = V.OUTLINE;
    bCtx.lineWidth = 3;
    bCtx.strokeRect(wall, wall, A.WIDTH, A.HEIGHT);
    bCtx.strokeRect(1.5, 1.5, totalW - 3, totalH - 3);

    bakedCanvases[stage.id] = offscreen;
    return offscreen;
  }

  function getBakedCanvas(stageId) {
    var id = stageId || currentStageId || 1;
    return bakedCanvases[id] || bakeBackground(id);
  }

  function getBounds() {
    var A = DG.Config.ARENA;
    return {
      minX: -A.HALF_W,
      maxX: A.HALF_W,
      minY: -A.HALF_H,
      maxY: A.HALF_H,
      width: A.WIDTH,
      height: A.HEIGHT
    };
  }

  function emitWallSparks(x, y, impactSpeed) {
    if (impactSpeed <= DG.Config.ARENA.WALL_SPARK_SPEED) return;
    if (DG.Entities && typeof DG.Entities.addParticles === 'function') {
      DG.Entities.addParticles(x, y, '#facc15', 7, 70, 210, 2.8);
      DG.Entities.addParticles(x, y, '#f97316', 4, 50, 160, 2.4);
    }
    if (DG.State) {
      DG.State.shake = Math.min(6, Math.max(DG.State.shake, impactSpeed * 0.02));
    }
  }

  function resolveCircleRect(entity, radius, rect) {
    var closestX = Math.max(rect.left, Math.min(entity.x, rect.right));
    var closestY = Math.max(rect.top, Math.min(entity.y, rect.bottom));
    var dx = entity.x - closestX;
    var dy = entity.y - closestY;
    var distSq = dx * dx + dy * dy;

    if (distSq >= radius * radius) return null;

    var nx = 0;
    var ny = 0;
    var contactX = closestX;
    var contactY = closestY;

    if (distSq > 0.0001) {
      var dist = Math.sqrt(distSq);
      nx = dx / dist;
      ny = dy / dist;
      entity.x = closestX + nx * radius;
      entity.y = closestY + ny * radius;
    } else {
      // Center fell inside rect: push out through nearest face
      var penLeft = Math.abs(entity.x - rect.left);
      var penRight = Math.abs(rect.right - entity.x);
      var penTop = Math.abs(entity.y - rect.top);
      var penBottom = Math.abs(rect.bottom - entity.y);
      var minPen = Math.min(penLeft, penRight, penTop, penBottom);

      if (minPen === penLeft) {
        nx = -1;
        entity.x = rect.left - radius;
        contactX = rect.left;
        contactY = entity.y;
      } else if (minPen === penRight) {
        nx = 1;
        entity.x = rect.right + radius;
        contactX = rect.right;
        contactY = entity.y;
      } else if (minPen === penTop) {
        ny = -1;
        entity.y = rect.top - radius;
        contactX = entity.x;
        contactY = rect.top;
      } else {
        ny = 1;
        entity.y = rect.bottom + radius;
        contactX = entity.x;
        contactY = rect.bottom;
      }
    }

    return {
      nx: nx,
      ny: ny,
      contactX: contactX,
      contactY: contactY,
      rect: rect
    };
  }

  function resolveCarWalls(car) {
    if (!car) return false;
    var A = DG.Config.ARENA;
    var r = A.CAR_RADIUS;
    var minX = -A.HALF_W + r;
    var maxX = A.HALF_W - r;
    var minY = -A.HALF_H + r;
    var maxY = A.HALF_H - r;
    var hit = false;

    if (car.x < minX) {
      var impactLeft = Math.abs(car.vx);
      car.x = minX;
      if (car.vx < 0) {
        car.vx = Math.min(40, impactLeft * 0.12);
      }
      car.vy *= 0.96;
      emitWallSparks(-A.HALF_W + 4, car.y, impactLeft);
      hit = true;
    } else if (car.x > maxX) {
      var impactRight = Math.abs(car.vx);
      car.x = maxX;
      if (car.vx > 0) {
        car.vx = -Math.min(40, impactRight * 0.12);
      }
      car.vy *= 0.96;
      emitWallSparks(A.HALF_W - 4, car.y, impactRight);
      hit = true;
    }

    if (car.y < minY) {
      var impactTop = Math.abs(car.vy);
      car.y = minY;
      if (car.vy < 0) {
        car.vy = Math.min(40, impactTop * 0.12);
      }
      car.vx *= 0.96;
      emitWallSparks(car.x, -A.HALF_H + 4, impactTop);
      hit = true;
    } else if (car.y > maxY) {
      var impactBottom = Math.abs(car.vy);
      car.y = maxY;
      if (car.vy > 0) {
        car.vy = -Math.min(40, impactBottom * 0.12);
      }
      car.vx *= 0.96;
      emitWallSparks(car.x, A.HALF_H - 4, impactBottom);
      hit = true;
    }

    var obs = getObstacles();
    for (var i = 0; i < obs.length; i++) {
      var res = resolveCircleRect(car, r, obs[i]);
      if (res) {
        var vn = car.vx * res.nx + car.vy * res.ny;
        if (vn < 0) {
          var impact = -vn;
          var tx = -res.ny;
          var ty = res.nx;
          var vt = (car.vx * tx + car.vy * ty) * 0.96;
          var bounce = Math.min(40, impact * 0.12);
          car.vx = tx * vt + res.nx * bounce;
          car.vy = ty * vt + res.ny * bounce;
          emitWallSparks(res.contactX, res.contactY, impact);
        }
        hit = true;
      }
    }

    return hit;
  }

  function resolveEnemyArena(entity, radius) {
    if (!entity) return null;
    var A = DG.Config.ARENA;
    var r = radius || 0;
    var minX = -A.HALF_W + r;
    var maxX = A.HALF_W - r;
    var minY = -A.HALF_H + r;
    var maxY = A.HALF_H - r;
    var bestHit = null;
    var bestNormalSpeed = -Infinity;

    function recordHit(nx, ny, cx, cy, isObstacle, rect) {
      var inward = -(entity.vx * nx + entity.vy * ny);
      if (!bestHit || inward > bestNormalSpeed) {
        bestNormalSpeed = inward;
        bestHit = {
          hit: true,
          nx: nx,
          ny: ny,
          contactX: cx,
          contactY: cy,
          isObstacle: isObstacle,
          rect: rect || null
        };
      }
    }

    if (entity.x < minX) {
      entity.x = minX;
      recordHit(1, 0, -A.HALF_W + 4, entity.y, false, null);
    } else if (entity.x > maxX) {
      entity.x = maxX;
      recordHit(-1, 0, A.HALF_W - 4, entity.y, false, null);
    }

    if (entity.y < minY) {
      entity.y = minY;
      recordHit(0, 1, entity.x, -A.HALF_H + 4, false, null);
    } else if (entity.y > maxY) {
      entity.y = maxY;
      recordHit(0, -1, entity.x, A.HALF_H - 4, false, null);
    }

    var obs = getObstacles();
    for (var i = 0; i < obs.length; i++) {
      var res = resolveCircleRect(entity, r, obs[i]);
      if (res) {
        recordHit(res.nx, res.ny, res.contactX, res.contactY, true, res.rect);
      }
    }

    return bestHit;
  }

  function clampCircle(entity, radius) {
    if (!entity) return false;
    var A = DG.Config.ARENA;
    var r = radius || 0;
    var minX = -A.HALF_W + r;
    var maxX = A.HALF_W - r;
    var minY = -A.HALF_H + r;
    var maxY = A.HALF_H - r;
    var clamped = false;

    if (entity.x < minX) {
      entity.x = minX;
      if (typeof entity.vx === 'number' && entity.vx < 0) entity.vx *= -0.2;
      clamped = true;
    } else if (entity.x > maxX) {
      entity.x = maxX;
      if (typeof entity.vx === 'number' && entity.vx > 0) entity.vx *= -0.2;
      clamped = true;
    }

    if (entity.y < minY) {
      entity.y = minY;
      if (typeof entity.vy === 'number' && entity.vy < 0) entity.vy *= -0.2;
      clamped = true;
    } else if (entity.y > maxY) {
      entity.y = maxY;
      if (typeof entity.vy === 'number' && entity.vy > 0) entity.vy *= -0.2;
      clamped = true;
    }

    var obs = getObstacles();
    for (var i = 0; i < obs.length; i++) {
      if (resolveCircleRect(entity, r, obs[i])) {
        clamped = true;
      }
    }

    return clamped;
  }

  function pointHitsObstacle(x, y, radius) {
    var r = radius || 0;
    var obs = getObstacles();
    for (var i = 0; i < obs.length; i++) {
      var rect = obs[i];
      var cx = Math.max(rect.left, Math.min(x, rect.right));
      var cy = Math.max(rect.top, Math.min(y, rect.bottom));
      var dx = x - cx;
      var dy = y - cy;
      if (dx * dx + dy * dy <= r * r) {
        return true;
      }
    }
    return false;
  }

  function isOutsideArena(x, y, radius) {
    var A = DG.Config.ARENA;
    var r = radius || 0;
    return x < -A.HALF_W + r || x > A.HALF_W - r || y < -A.HALF_H + r || y > A.HALF_H - r;
  }

  function raycastRect(ox, oy, dx, dy, left, right, top, bottom, maxDist) {
    var tMin = 0;
    var tMax = maxDist;

    if (Math.abs(dx) < 1e-8) {
      if (ox < left || ox > right) return null;
    } else {
      var invX = 1 / dx;
      var tx1 = (left - ox) * invX;
      var tx2 = (right - ox) * invX;
      if (tx1 > tx2) {
        var tmpX = tx1;
        tx1 = tx2;
        tx2 = tmpX;
      }
      tMin = Math.max(tMin, tx1);
      tMax = Math.min(tMax, tx2);
      if (tMin > tMax) return null;
    }

    if (Math.abs(dy) < 1e-8) {
      if (oy < top || oy > bottom) return null;
    } else {
      var invY = 1 / dy;
      var ty1 = (top - oy) * invY;
      var ty2 = (bottom - oy) * invY;
      if (ty1 > ty2) {
        var tmpY = ty1;
        ty1 = ty2;
        ty2 = tmpY;
      }
      tMin = Math.max(tMin, ty1);
      tMax = Math.min(tMax, ty2);
      if (tMin > tMax) return null;
    }

    return tMin;
  }

  function raycast(ox, oy, dx, dy, maxDist) {
    var A = DG.Config.ARENA;
    var best = maxDist;
    var hit = false;

    if (dx < -1e-8) {
      var tLeft = (-A.HALF_W - ox) / dx;
      if (tLeft >= 0 && tLeft < best) {
        best = tLeft;
        hit = true;
      }
    } else if (dx > 1e-8) {
      var tRight = (A.HALF_W - ox) / dx;
      if (tRight >= 0 && tRight < best) {
        best = tRight;
        hit = true;
      }
    }

    if (dy < -1e-8) {
      var tTop = (-A.HALF_H - oy) / dy;
      if (tTop >= 0 && tTop < best) {
        best = tTop;
        hit = true;
      }
    } else if (dy > 1e-8) {
      var tBottom = (A.HALF_H - oy) / dy;
      if (tBottom >= 0 && tBottom < best) {
        best = tBottom;
        hit = true;
      }
    }

    var obs = getObstacles();
    for (var i = 0; i < obs.length; i++) {
      var rect = obs[i];
      var t = raycastRect(ox, oy, dx, dy, rect.left, rect.right, rect.top, rect.bottom, best);
      if (t !== null && t < best) {
        best = t;
        hit = true;
      }
    }

    return {
      x: ox + dx * best,
      y: oy + dy * best,
      dist: best,
      hit: hit
    };
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var dist = Math.hypot(dx, dy);
    if (dist < 1) return true;
    var res = raycast(x1, y1, dx / dist, dy / dist, dist);
    return !res.hit || res.dist >= dist - 2;
  }

  function getSpawnPoint(car, vp, radius) {
    var A = DG.Config.ARENA;
    var r = radius || 14;
    var margin = Math.max(A.SPAWN_MARGIN, r + 12);
    var minX = -A.HALF_W + margin;
    var maxX = A.HALF_W - margin;
    var minY = -A.HALF_H + margin;
    var maxY = A.HALF_H - margin;

    var zoom = (vp && vp.zoom) ? vp.zoom : 1;
    var vw = ((vp && vp.width) ? vp.width : 800) / zoom;
    var vh = ((vp && vp.height) ? vp.height : 600) / zoom;
    var dist = Math.max(vw, vh) * 0.56 + 50;

    var cx = car ? car.x : 0;
    var cy = car ? car.y : 0;

    for (var attempt = 0; attempt < 20; attempt++) {
      var angle = Math.random() * Math.PI * 2;
      var x = cx + Math.cos(angle) * dist;
      var y = cy + Math.sin(angle) * dist;
      if (x >= minX && x <= maxX && y >= minY && y <= maxY && !pointHitsObstacle(x, y, r + 16)) {
        return { x: x, y: y };
      }
    }

    var minSafeDist = 260;
    for (var i = 0; i < 24; i++) {
      var rx = minX + Math.random() * (maxX - minX);
      var ry = minY + Math.random() * (maxY - minY);
      if (Math.hypot(rx - cx, ry - cy) >= minSafeDist && !pointHitsObstacle(rx, ry, r + 16)) {
        return { x: rx, y: ry };
      }
    }

    var bestX = cx >= 0 ? minX + 40 : maxX - 40;
    var bestY = cy >= 0 ? minY + 40 : maxY - 40;
    return {
      x: Math.max(minX, Math.min(maxX, bestX)),
      y: Math.max(minY, Math.min(maxY, bestY))
    };
  }

  function getBarrelSpawnPoint(car, barrels) {
    var A = DG.Config.ARENA;
    var B = DG.Config.BARREL;
    var minX = -A.HALF_W + B.wallMargin;
    var maxX = A.HALF_W - B.wallMargin;
    var minY = -A.HALF_H + B.wallMargin;
    var maxY = A.HALF_H - B.wallMargin;
    var cx = car ? car.x : 0;
    var cy = car ? car.y : 0;

    for (var attempt = 0; attempt < 36; attempt++) {
      var x;
      var y;
      if (attempt < 16) {
        var ang = Math.random() * Math.PI * 2;
        var ringDist = B.minCarDist + 10 + Math.random() * 330;
        x = Math.max(minX, Math.min(maxX, cx + Math.cos(ang) * ringDist));
        y = Math.max(minY, Math.min(maxY, cy + Math.sin(ang) * ringDist));
      } else {
        x = minX + Math.random() * (maxX - minX);
        y = minY + Math.random() * (maxY - minY);
      }
      if (Math.hypot(x - cx, y - cy) < B.minCarDist) continue;
      if (pointHitsObstacle(x, y, B.radius + 34)) continue;

      var tooClose = false;
      if (barrels) {
        for (var i = 0; i < barrels.length; i++) {
          if (Math.hypot(x - barrels[i].x, y - barrels[i].y) < B.minBarrelDist) {
            tooClose = true;
            break;
          }
        }
      }
      if (!tooClose) {
        return { x: x, y: y };
      }
    }

    return null;
  }

  DG.Arena = {
    getStageConfig: getStageConfig,
    setStage: setStage,
    getObstacles: getObstacles,
    getBounds: getBounds,
    resolveCarWalls: resolveCarWalls,
    resolveEnemyArena: resolveEnemyArena,
    clampCircle: clampCircle,
    pointHitsObstacle: pointHitsObstacle,
    isOutsideArena: isOutsideArena,
    raycast: raycast,
    hasLineOfSight: hasLineOfSight,
    getSpawnPoint: getSpawnPoint,
    getBarrelSpawnPoint: getBarrelSpawnPoint,
    bakeBackground: bakeBackground,
    getBakedCanvas: getBakedCanvas
  };
})(window.DG = window.DG || {});
