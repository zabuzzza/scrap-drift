(function (DG) {
  'use strict';

  var canvas = null;
  var ctx = null;
  var W = 0;
  var H = 0;
  var dpr = 1;
  var zoom = 1;
  var camLeadX = 0;
  var camLeadY = 0;
  var camZoomMult = 1;
  var lastRenderTs = 0;
  var animTime = 0;
  var initialized = false;

  function computeZoom(width, height) {
    var aspect = width / Math.max(1, height);
    if (aspect < 1) {
      var t = Math.max(0, Math.min(1, (aspect - 0.5) / 0.5));
      return 0.75 + t * 0.25;
    }
    return 1.0;
  }

  function resize() {
    if (!canvas || !ctx) return;
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, DG.Config.MAX_DPR);
    zoom = computeZoom(W, H);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    if (DG.Arena && typeof DG.Arena.bakeBackground === 'function') {
      DG.Arena.bakeBackground();
    }
    resize();
    if (!initialized) {
      initialized = true;
      window.addEventListener('resize', resize);
    }
  }

  function getViewport() {
    var width = W || window.innerWidth;
    var height = H || window.innerHeight;
    return {
      width: width,
      height: height,
      dpr: dpr,
      zoom: (zoom || computeZoom(width, height)) * camZoomMult
    };
  }

  function drawArena() {
    var A = DG.Config.ARENA;
    var baked = DG.Arena.getBakedCanvas();
    ctx.drawImage(baked, -A.HALF_W - A.WALL_THICKNESS, -A.HALF_H - A.WALL_THICKNESS);
  }

  function drawPolygonPath(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  }

  function drawTire(x, y, w, h, V) {
    ctx.fillStyle = V.HAZARD_DARK;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#3F3F46';
    ctx.fillRect(x + 2, y + 1, 2, h - 2);
    ctx.fillRect(x + w - 4, y + 1, 2, h - 2);
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, h);
  }

  function getNitroFlameColors(nitroTier) {
    if (nitroTier >= 5) return { outer: '#38BDF8', inner: '#FFFFFF' };
    if (nitroTier >= 3) return { outer: '#0EA5E9', inner: '#E0F2FE' };
    if (nitroTier >= 1) return { outer: '#0284C7', inner: '#FEF08A' };
    return { outer: '#F97316', inner: '#FEF08A' };
  }

  function drawCarEntity(car, opts) {
    if (!car) return;

    var S = DG.State;
    var hideHpBar = Boolean(opts && opts.hideHpBar);
    var hideSaws = Boolean(opts && opts.hideSaws);
    var isPreview = Boolean(opts && opts.isPreview);

    var V = DG.Config.VISUAL;
    var eq = V.EQUIP || {};
    var invulnBlink = !isPreview && car.invuln > 0 && Math.floor(car.invuln * 24) % 2 === 0;
    var vb = car.visualBonus || {};
    var gArmor = (vb.armor || 0) * 18;
    var gSpeed = Math.round(DG.Config.CAR.maxSpeed * (0.04 * (vb.engine || 0)));
    var bumperTier = (car.bumperLvl || 0) + (vb.bumper || 0);
    var armorTier = Math.floor(Math.max(0, (car.maxHp - DG.Config.CAR.maxHp - gArmor) / 30)) + (vb.armor || 0);
    var turretTier = (vb.turret || 0);
    var engineTier = (car.maxSpeed > DG.Config.CAR.maxSpeed + gSpeed + 25 ? 1 : 0) + (vb.engine || 0);
    var nitroTier = (vb.nitro || 0);

    ctx.save();
    ctx.translate(car.x, car.y);

    // Orbiting side saws with sharp rotation arcs
    if (!hideSaws && car.saws > 0) {
      var sawR = DG.Config.CAR.sawRadius;
      for (var i = 0; i < car.saws; i++) {
        var a = S.sawAngle + (i * Math.PI * 2) / car.saws;
        var sx = Math.cos(a) * sawR;
        var sy = Math.sin(a) * sawR;

        // Motion trail arcs behind spinning blade
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, sawR, a - 0.36, a - 0.08);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, sawR + 6, a - 0.28, a - 0.06);
        ctx.stroke();
        ctx.restore();

        // Ground shadow under saw
        ctx.fillStyle = 'rgba(20, 18, 16, 0.28)';
        ctx.beginPath();
        ctx.arc(sx + 3, sy + 4, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(S.sawAngle * 6.5);

        // Local spin streaks
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14.5, 0, 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 14.5, Math.PI, Math.PI + 0.9);
        ctx.stroke();

        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        for (var t = 0; t < 12; t++) {
          var ta = (t * Math.PI) / 6;
          var tr = t % 2 === 0 ? 13.5 : 7.8;
          if (t === 0) ctx.moveTo(Math.cos(ta) * tr, Math.sin(ta) * tr);
          else ctx.lineTo(Math.cos(ta) * tr, Math.sin(ta) * tr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = V.CAR_FLASH;
        ctx.beginPath();
        ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.rotate(car.angle);

    // 2.5D hard directional drop shadow (sun from top-left)
    var shadowReach = bumperTier >= 3 ? 34 : (bumperTier === 2 ? 31 : (bumperTier === 1 ? 28 : 25));
    ctx.fillStyle = 'rgba(20, 18, 16, 0.44)';
    drawPolygonPath([
      [-20, -10],
      [shadowReach, -10],
      [shadowReach + 5, -2],
      [shadowReach + 5, 11],
      [shadowReach, 17],
      [-20, 17]
    ]);
    ctx.fill();

    // Exhaust pipes (rear twin + optional side pipes for engine upgrade)
    ctx.fillStyle = V.CAR_METAL;
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-26, -10.5, 7, 4.5);
    ctx.strokeRect(-26, -10.5, 7, 4.5);
    ctx.fillRect(-26, 6, 7, 4.5);
    ctx.strokeRect(-26, 6, 7, 4.5);
    if (engineTier >= 1) {
      ctx.fillStyle = eq.BUMPER_PLATE || '#94A3B8';
      ctx.fillRect(-14, -16.5, 11, 3.5);
      ctx.strokeRect(-14, -16.5, 11, 3.5);
      ctx.fillRect(-14, 13, 11, 3.5);
      ctx.strokeRect(-14, 13, 11, 3.5);
    }
    if (engineTier >= 4) {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-29, -11, 4, 5.2);
      ctx.strokeRect(-29, -11, 4, 5.2);
      ctx.fillRect(-29, 5.8, 4, 5.2);
      ctx.strokeRect(-29, 5.8, 4, 5.2);
    }

    // Nitro (flame color progresses from orange-yellow -> cyan-blue -> white) / Drift boost / Drift flames
    if (car.nitroActive || car.isDrifting || car.driftBoostTimer > 0) {
      var isNitro = Boolean(car.nitroActive);
      var isBoost = !isNitro && car.driftBoostTimer > 0;
      var flameBase = isNitro ? (20 + Math.min(10, nitroTier * 2)) : (isBoost ? 16 : 6.5);
      var flameLen = flameBase + (isPreview ? Math.sin(performance.now() * 0.018) * 3.5 + 3.5 : Math.random() * (isNitro ? 10 : (isBoost ? 7 : 3.5)));
      var nColors = getNitroFlameColors(nitroTier);
      var flameOuter = isNitro ? nColors.outer : (eq.BOOST_FLAME_OUTER || V.CAR_EXHAUST);
      var flameInner = isNitro ? nColors.inner : (eq.BOOST_FLAME_INNER || V.CAR_FLASH);
      var flameStart = engineTier >= 4 ? -29 : -26;
      var flameHalfW = isNitro ? (3.2 + Math.min(1.1, nitroTier * 0.2)) : (isBoost ? 3.0 : 2.3);
      var pipeYs = [-8.25, 8.25];
      for (var fl = 0; fl < pipeYs.length; fl++) {
        var py = pipeYs[fl];
        ctx.fillStyle = flameOuter;
        ctx.beginPath();
        ctx.moveTo(flameStart, py - flameHalfW);
        ctx.lineTo(flameStart - flameLen, py);
        ctx.lineTo(flameStart, py + flameHalfW);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = flameInner;
        ctx.beginPath();
        ctx.moveTo(flameStart, py - flameHalfW * 0.48);
        ctx.lineTo(flameStart - flameLen * (isNitro ? 0.68 : 0.56), py);
        ctx.lineTo(flameStart, py + flameHalfW * 0.48);
        ctx.closePath();
        ctx.fill();
      }
      if (isNitro && engineTier >= 1) {
        var sideFlameLen = (isPreview ? 12 + Math.sin(performance.now() * 0.021) * 2.5 : 10 + Math.random() * 6);
        ctx.fillStyle = flameOuter;
        ctx.beginPath();
        ctx.moveTo(-14, -16);
        ctx.lineTo(-14 - sideFlameLen, -14.8);
        ctx.lineTo(-14, -13.6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-14, 13.6);
        ctx.lineTo(-14 - sideFlameLen, 14.8);
        ctx.lineTo(-14, 16);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Visible rugged off-road tires
    drawTire(-18, -16, 12, 5.5, V);
    drawTire(-18, 10.5, 12, 5.5, V);
    var frontWheelsY = [-13.5, 13.5];
    for (var w = 0; w < frontWheelsY.length; w++) {
      ctx.save();
      ctx.translate(12, frontWheelsY[w]);
      ctx.rotate(car.steerVisual * 0.45);
      drawTire(-5.5, -2.75, 11, 5.5, V);
      ctx.restore();
    }

    // Wasteland muscle hull (chamfered steel armor)
    ctx.fillStyle = invulnBlink ? '#F8FAFC' : V.CAR_STEEL;
    drawPolygonPath([
      [-22, -11],
      [-19, -13],
      [18, -13],
      [22, -9],
      [22, 9],
      [18, 13],
      [-19, 13],
      [-22, 11]
    ]);
    ctx.fill();
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    if (!invulnBlink) {
      // Rust-orange hood & rear deck stripes
      ctx.fillStyle = V.CAR_RUST_ORANGE;
      ctx.fillRect(7, -8.5, 13, 17);
      ctx.fillStyle = V.RUST;
      ctx.fillRect(7, -8.5, 3, 17);

      // Center weathered racing stripe
      ctx.fillStyle = V.CAR_RUST_ORANGE;
      ctx.fillRect(-20, -2.8, 28, 5.6);

      // Metallic armor trim edge along sides
      ctx.fillStyle = V.CAR_TRIM;
      ctx.fillRect(-18, -11.5, 34, 2);
      ctx.fillRect(-18, 9.5, 34, 2);

      // Armor tier 1+: welded steel side bars / roll rails
      if (armorTier >= 1) {
        ctx.fillStyle = eq.ARMOR_RAIL || '#64748B';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.fillRect(-16, -15, 29, 3.2);
        ctx.strokeRect(-16, -15, 29, 3.2);
        ctx.fillRect(-16, 11.8, 29, 3.2);
        ctx.strokeRect(-16, 11.8, 29, 3.2);

        ctx.fillStyle = eq.ARMOR_BOLT || '#CBD5E1';
        ctx.fillRect(-13, -14.2, 2, 1.6);
        ctx.fillRect(-1, -14.2, 2, 1.6);
        ctx.fillRect(9, -14.2, 2, 1.6);
        ctx.fillRect(-13, 12.6, 2, 1.6);
        ctx.fillRect(-1, 12.6, 2, 1.6);
        ctx.fillRect(9, 12.6, 2, 1.6);
      }

      // Armor tier 2+: reinforced corner fender plates
      if (armorTier >= 2) {
        ctx.fillStyle = eq.BUMPER_PLATE || '#94A3B8';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.fillRect(7, -14.2, 12, 3.2);
        ctx.strokeRect(7, -14.2, 12, 3.2);
        ctx.fillRect(7, 11, 12, 3.2);
        ctx.strokeRect(7, 11, 12, 3.2);
        ctx.fillRect(-20, -14, 10, 3);
        ctx.strokeRect(-20, -14, 10, 3);
        ctx.fillRect(-20, 11, 10, 3);
        ctx.strokeRect(-20, 11, 10, 3);
      }

      // Supercharger / intake blower on hood (scales with engineTier)
      if (engineTier >= 2) {
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(8.5, -5.5, 9.5, 11);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(8.5, -5.5, 9.5, 11);
        ctx.fillStyle = engineTier >= 4 ? '#38BDF8' : (car.nitroActive ? '#38BDF8' : V.CAR_RUST_ORANGE);
        ctx.fillRect(15.5, -4, 2.2, 3.2);
        ctx.fillRect(15.5, 0.8, 2.2, 3.2);
        ctx.fillStyle = V.OUTLINE;
        ctx.fillRect(10.2, -3.8, 3.8, 7.6);
      } else {
        ctx.fillStyle = V.CAR_METAL;
        ctx.fillRect(10, -4, 7, 8);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(10, -4, 7, 8);
        ctx.fillStyle = car.nitroActive ? '#38BDF8' : V.OUTLINE;
        ctx.fillRect(15, -2.5, 2, 5);
      }

      // Armor tier 3+: welded armored hood grille/plate
      if (armorTier >= 3) {
        ctx.strokeStyle = eq.BUMPER_PLATE || '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(6.5, -9, 13.5, 18);
        ctx.beginPath();
        ctx.moveTo(8.5, -6.5);
        ctx.lineTo(18.5, -6.5);
        ctx.moveTo(8.5, 6.5);
        ctx.lineTo(18.5, 6.5);
        ctx.stroke();
      }

      // Armored cabin & slatted windshields
      ctx.fillStyle = V.CAR_ROOF;
      ctx.fillRect(-14, -9.5, 20, 19);
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-14, -9.5, 20, 19);

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(1, -8, 5, 16);
      ctx.fillRect(-13, -7.5, 4, 15);
      ctx.strokeStyle = V.CAR_TRIM;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(1, -3);
      ctx.lineTo(6, -3);
      ctx.moveTo(1, 3);
      ctx.lineTo(6, 3);
      ctx.stroke();

      // Armor tier 4+: welded roof roll-cage bars
      if (armorTier >= 4) {
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-13.5, -8.5);
        ctx.lineTo(5.5, -8.5);
        ctx.moveTo(-13.5, 8.5);
        ctx.lineTo(5.5, 8.5);
        ctx.moveTo(-8, -9);
        ctx.lineTo(-8, 9);
        ctx.stroke();
      }

      // Rear-deck pressurized nitro tank(s) (scales with nitroTier)
      if (nitroTier >= 1) {
        var tankCol = nitroTier >= 4 ? '#38BDF8' : '#06B6D4';
        var drawTank = function (ty) {
          ctx.fillStyle = tankCol;
          ctx.strokeStyle = V.OUTLINE;
          ctx.lineWidth = 1.5;
          ctx.fillRect(-21, ty, 7.2, 4.2);
          ctx.strokeRect(-21, ty, 7.2, 4.2);
          ctx.fillStyle = nitroTier >= 4 ? '#F8FAFC' : '#EAB308';
          ctx.fillRect(-18.6, ty + 0.5, 1.8, 3.2);
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(-22.2, ty + 1, 1.4, 2.2);
        };
        drawTank(-9.4);
        if (nitroTier >= 2) {
          drawTank(5.2);
        }
      }

      // Rear-side compact rocket launcher pod (when rocketLvl > 0)
      if (car.rocketLvl > 0) {
        ctx.fillStyle = eq.ROCKET_POD || '#3F3F46';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.fillRect(-17.5, -12, 9.5, 5.2);
        ctx.strokeRect(-17.5, -12, 9.5, 5.2);
        ctx.fillStyle = eq.ROCKET_TIP || '#EF4444';
        ctx.fillRect(-9.8, -11.3, 2.8, 1.8);
        ctx.fillRect(-9.8, -9.1, 2.8, 1.8);
        if (car.rocketLvl >= 2) {
          ctx.fillStyle = eq.ROCKET_POD || '#3F3F46';
          ctx.fillRect(-17.5, 6.8, 9.5, 5.2);
          ctx.strokeRect(-17.5, 6.8, 9.5, 5.2);
          ctx.fillStyle = eq.ROCKET_TIP || '#EF4444';
          ctx.fillRect(-9.8, 7.3, 2.8, 1.8);
          ctx.fillRect(-9.8, 9.5, 2.8, 1.8);
        }
      }
    }

    // Radiator grille & compact headlight lenses on nose
    ctx.fillStyle = '#18181B';
    ctx.fillRect(20, -6.5, 3, 13);
    ctx.strokeStyle = V.CAR_METAL;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(21.5, -5);
    ctx.lineTo(21.5, 5);
    ctx.stroke();

    ctx.fillStyle = V.CAR_FLASH;
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.fillRect(20, -10.5, 3, 3.5);
    ctx.strokeRect(20, -10.5, 3, 3.5);
    ctx.fillRect(20, 7, 3, 3.5);
    ctx.strokeRect(20, 7, 3, 3.5);

    // Brake / tail lights
    ctx.fillStyle = car.isBraking ? '#FF2E2E' : '#991B1B';
    ctx.fillRect(-23, -10, 2.5, 4.5);
    ctx.fillRect(-23, 5.5, 2.5, 4.5);

    // Front steel bullbar / progressive spiked ram plow (0, 1, 2, 3+)
    if (bumperTier >= 3) {
      // Massive double spiked ram plow with yellow-black hazard stripe
      ctx.fillStyle = eq.BUMPER_DARK || '#475569';
      drawPolygonPath([
        [20, -17.5],
        [27, -16],
        [31.5, 0],
        [27, 16],
        [20, 17.5]
      ]);
      ctx.fill();
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Hazard stripe strip across plow face
      ctx.save();
      drawPolygonPath([
        [21.5, -14.5],
        [25.5, -13.5],
        [28.5, 0],
        [25.5, 13.5],
        [21.5, 14.5]
      ]);
      ctx.clip();
      ctx.fillStyle = V.HAZARD_YELLOW;
      ctx.fillRect(20, -16, 12, 32);
      ctx.fillStyle = V.HAZARD_DARK;
      for (var hy = -18; hy <= 18; hy += 6) {
        ctx.beginPath();
        ctx.moveTo(20, hy);
        ctx.lineTo(31, hy + 4);
        ctx.lineTo(31, hy + 7);
        ctx.lineTo(20, hy + 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Double-layer heavy spikes
      for (var sy3 = -14; sy3 <= 14; sy3 += 5.6) {
        var cBoost3 = Math.abs(sy3) < 3.5 ? 4 : (Math.abs(sy3) < 9 ? 1.5 : 0);
        ctx.fillStyle = Math.abs(sy3) < 3.5 ? V.CAR_RUST_ORANGE : '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(26.5, sy3 - 2.6);
        ctx.lineTo(36.5 + cBoost3, sy3);
        ctx.lineTo(26.5, sy3 + 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }

      // Bumper tier 4+: heavy swept outer ram tusks
      if (bumperTier >= 4) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.moveTo(22, -16.5);
        ctx.lineTo(32, -20.5);
        ctx.lineTo(27.5, -13);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.9;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(22, 16.5);
        ctx.lineTo(32, 20.5);
        ctx.lineTo(27.5, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (bumperTier === 2) {
      // Wide wedge ram plow with long teeth
      ctx.fillStyle = eq.BUMPER_PLATE || V.CAR_METAL;
      drawPolygonPath([
        [20.5, -16.5],
        [27, -14.5],
        [30.5, 0],
        [27, 14.5],
        [20.5, 16.5]
      ]);
      ctx.fill();
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.3;
      ctx.stroke();

      for (var sy2 = -12; sy2 <= 12; sy2 += 6) {
        var cBoost2 = Math.abs(sy2) < 3 ? 3 : 0;
        ctx.fillStyle = Math.abs(sy2) < 3 ? V.CAR_RUST_ORANGE : '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(26, sy2 - 2.5);
        ctx.lineTo(35.5 + cBoost2, sy2);
        ctx.lineTo(26, sy2 + 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    } else if (bumperTier === 1) {
      // Angled bullbar plow with short spikes
      ctx.fillStyle = V.CAR_METAL;
      drawPolygonPath([
        [21, -14.5],
        [25.5, -12.5],
        [27.5, 0],
        [25.5, 12.5],
        [21, 14.5]
      ]);
      ctx.fill();
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      for (var sy1 = -10; sy1 <= 10; sy1 += 5) {
        var cBoost1 = Math.abs(sy1) < 2.5 ? 2 : 0;
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(25, sy1 - 2.1);
        ctx.lineTo(31.5 + cBoost1, sy1);
        ctx.lineTo(25, sy1 + 2.1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    } else {
      // Base welded steel push-bar
      ctx.fillStyle = V.ENEMY_STEEL_LIGHT;
      ctx.fillRect(21.5, -12, 3.5, 24);
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2;
      ctx.strokeRect(21.5, -12, 3.5, 24);

      ctx.fillStyle = V.CAR_METAL;
      ctx.fillRect(24, -10, 2.5, 4);
      ctx.fillRect(24, 6, 2.5, 4);
      ctx.strokeRect(24, -10, 2.5, 4);
      ctx.strokeRect(24, 6, 2.5, 4);
    }

    ctx.restore();

    // Roof auto-turret (scales visually with multishot, fireRate & visualBonus.turret)
    var isHeavyTurret = car.multishot >= 3 || car.fireRate <= 0.28 || turretTier >= 2;
    var isTwinTurret = !isHeavyTurret && (car.multishot >= 2 || turretTier >= 1);

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.turretAngle);

    ctx.fillStyle = eq.TURRET_BARREL || '#CBD5E1';
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2;
    if (isHeavyTurret) {
      // Triple / rotary barrel block + side ammo box
      ctx.fillRect(4, -5.8, 17, 3.1);
      ctx.strokeRect(4, -5.8, 17, 3.1);
      ctx.fillRect(5, -1.55, 17.5, 3.1);
      ctx.strokeRect(5, -1.55, 17.5, 3.1);
      ctx.fillRect(4, 2.7, 17, 3.1);
      ctx.strokeRect(4, 2.7, 17, 3.1);

      // Barrel clamp band
      ctx.fillStyle = eq.TURRET_CASING || '#334155';
      ctx.fillRect(14, -6.5, 3.2, 13);
      ctx.strokeRect(14, -6.5, 3.2, 13);

      // Side ammo box
      ctx.fillStyle = eq.AMMO_BOX || '#52525B';
      ctx.fillRect(-5, 6.2, 9.5, 5.2);
      ctx.strokeRect(-5, 6.2, 9.5, 5.2);
      ctx.fillStyle = V.HAZARD_YELLOW;
      ctx.fillRect(-3.2, 7.6, 5.8, 2.2);

      if (turretTier >= 4) {
        // Armored dual ammo drum & brass feed belt
        ctx.fillStyle = eq.AMMO_BOX || '#52525B';
        ctx.fillRect(-5, -11.4, 9.5, 5.2);
        ctx.strokeRect(-5, -11.4, 9.5, 5.2);
        ctx.fillStyle = eq.CASING_BRASS || '#EAB308';
        ctx.fillRect(-2.5, -9.8, 4.8, 2.0);
      }
    } else if (isTwinTurret) {
      ctx.fillRect(4, -5, 15, 3.5);
      ctx.strokeRect(4, -5, 15, 3.5);
      ctx.fillRect(4, 1.5, 15, 3.5);
      ctx.strokeRect(4, 1.5, 15, 3.5);
    } else {
      ctx.fillRect(4, -2.5, 14, 5);
      ctx.strokeRect(4, -2.5, 14, 5);
    }

    ctx.fillStyle = isHeavyTurret ? (eq.TURRET_CASING || V.ENEMY_STEEL_MID) : V.ENEMY_STEEL_MID;
    var tScale = isHeavyTurret ? 1.18 : (isTwinTurret ? 1.06 : 1.0);
    drawPolygonPath([
      [-6 * tScale, -5 * tScale],
      [0, -7 * tScale],
      [6 * tScale, -5 * tScale],
      [7 * tScale, 0],
      [6 * tScale, 5 * tScale],
      [0, 7 * tScale],
      [-6 * tScale, 5 * tScale],
      [-7 * tScale, 0]
    ]);
    ctx.fill();
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = V.CAR_RUST_ORANGE;
    ctx.beginPath();
    ctx.arc(0, 0, isHeavyTurret ? 3.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();

    if (car.muzzleFlash > 0) {
      var mfX = isHeavyTurret ? 24 : 21;
      ctx.fillStyle = V.CAR_FLASH;
      ctx.beginPath();
      ctx.arc(mfX, 0, isHeavyTurret ? 7.8 : 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = V.CAR_EXHAUST;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();

    // Armor HP bar under car
    if (!hideHpBar) {
      var hpW = 46;
      var hpRatio = Math.max(0, car.hp / car.maxHp);
      ctx.fillStyle = V.OUTLINE;
      ctx.fillRect(car.x - hpW / 2 - 2, car.y + 26, hpW + 4, 8);
      ctx.fillStyle = V.CAR_ROOF;
      ctx.fillRect(car.x - hpW / 2, car.y + 28, hpW, 4);
      ctx.fillStyle = hpRatio > 0.5 ? '#22C55E' : (hpRatio > 0.25 ? '#EAB308' : '#EF4444');
      ctx.fillRect(car.x - hpW / 2, car.y + 28, hpW * hpRatio, 4);
    }
  }

  function drawCar() {
    drawCarEntity(DG.State.car, null);
  }

  function drawCarPreview(previewCtx, width, height, upgrades) {
    if (!previewCtx || width <= 0 || height <= 0) return;
    var u = upgrades || {};
    var C = DG.Config.CAR;
    var V = DG.Config.VISUAL;
    var gArmor = (u.armor || 0) * 18;
    var gSpeed = Math.round(C.maxSpeed * (0.04 * (u.engine || 0)));

    var now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    var spinAngle = now * 0.00055 - Math.PI / 5;
    var previewCar = {
      x: 0,
      y: 0,
      angle: spinAngle,
      turretAngle: spinAngle + Math.sin(now * 0.0014) * 0.28,
      steerVisual: Math.sin(now * 0.0011) * 0.22,
      hp: C.maxHp + gArmor,
      maxHp: C.maxHp + gArmor,
      maxSpeed: C.maxSpeed + gSpeed,
      invuln: 0,
      bumperLvl: 0,
      saws: 0,
      multishot: 1,
      fireRate: C.fireRate,
      rocketLvl: 0,
      muzzleFlash: 0,
      isDrifting: false,
      isBraking: false,
      driftBoostTimer: 0,
      nitroActive: true,
      visualBonus: {
        bumper: u.bumper || 0,
        armor: u.armor || 0,
        turret: u.turret || 0,
        engine: u.engine || 0,
        nitro: u.nitro || 0
      }
    };

    var prevCtx = ctx;
    ctx = previewCtx;
    try {
      ctx.save();
      ctx.clearRect(0, 0, width, height);

      // Industrial bay floor
      ctx.fillStyle = '#2A2622';
      ctx.fillRect(0, 0, width, height);

      // Subtle steel grating lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (var gx = 0; gx < width; gx += 20) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (var gy = 0; gy < height; gy += 20) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      var cx = width * 0.5;
      var cy = height * 0.52;
      var padR = Math.min(width, height) * 0.42;

      // Painted turntable ring
      ctx.fillStyle = '#38322D';
      ctx.beginPath();
      ctx.arc(cx, cy, padR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0E0F12';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.strokeStyle = V.HAZARD_YELLOW;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, padR - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scale car cleanly inside turntable
      var carScale = Math.max(1.55, Math.min(2.65, Math.min(width / 118, height / 98)));
      ctx.translate(cx, cy);
      ctx.scale(carScale, carScale);

      drawCarEntity(previewCar, { hideHpBar: true, hideSaws: true, isPreview: true });
      ctx.restore();
    } finally {
      ctx = prevCtx;
    }
  }

  function getEnemyKind(e) {
    if (e.isBoss) return 'boss';
    if (e.isElite) return 'elite';
    if (e.isShooter) return 'shooter';
    if (e.r <= DG.Config.ENEMIES.fast.r) return 'fast';
    return 'normal';
  }

  function drawDecals(S, V) {
    var list = S.decals;
    if (!list || list.length === 0) return;

    ctx.save();
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      var alpha = Math.min(1, d.life / 3.5);
      if (alpha <= 0.01) continue;

      if (d.type === 'oil') {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.seed);
        ctx.globalAlpha = alpha * 0.56;
        ctx.fillStyle = '#1E1A16';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r, d.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.44;
        ctx.beginPath();
        ctx.arc(Math.cos(d.seed * 1.3) * d.r * 0.52, Math.sin(d.seed * 1.3) * d.r * 0.35, d.r * 0.42, 0, Math.PI * 2);
        ctx.arc(-Math.sin(d.seed * 2.1) * d.r * 0.46, Math.cos(d.seed * 2.1) * d.r * 0.32, d.r * 0.34, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.7;
        ctx.fillStyle = '#0F0D0B';
        ctx.beginPath();
        ctx.arc(0, 0, d.r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (d.type === 'slam') {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle || 0);
        ctx.globalAlpha = alpha * 0.52;
        ctx.fillStyle = '#26201A';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r * 0.55, d.r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#141210';
        ctx.lineWidth = 2;
        ctx.globalAlpha = alpha * 0.62;
        for (var rs = -2; rs <= 2; rs++) {
          var ra = rs * 0.34;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ra) * d.r * 1.05, Math.sin(ra) * d.r * 1.05);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // 'scorch' — wide soot blot + radial blast rays
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = V.OIL_STAIN;
        ctx.beginPath();
        ctx.arc(0, 0, d.r, 0, Math.PI * 2);
        ctx.fill();

        // Radial soot rays
        ctx.fillStyle = '#1F1A15';
        ctx.globalAlpha = alpha * 0.42;
        for (var ray = 0; ray < 8; ray++) {
          var rAng = d.seed + (ray * Math.PI) / 4 + Math.sin(d.seed + ray * 2) * 0.18;
          var rLen = d.r * (1.05 + ((ray * 37) % 10) * 0.045);
          ctx.beginPath();
          ctx.moveTo(Math.cos(rAng - 0.16) * d.r * 0.32, Math.sin(rAng - 0.16) * d.r * 0.32);
          ctx.lineTo(Math.cos(rAng) * rLen, Math.sin(rAng) * rLen);
          ctx.lineTo(Math.cos(rAng + 0.16) * d.r * 0.32, Math.sin(rAng + 0.16) * d.r * 0.32);
          ctx.closePath();
          ctx.fill();
        }

        ctx.globalAlpha = alpha * 0.72;
        ctx.fillStyle = '#141210';
        ctx.beginPath();
        ctx.arc(0, 0, d.r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawObstacles(V, theme) {
    var obs = DG.Arena.getObstacles();
    if (!obs || obs.length === 0) return;

    var wallBase = (theme && theme.wallBase) ? theme.wallBase : V.WALL_BASE;
    var wallLight = (theme && theme.wallLight) ? theme.wallLight : V.WALL_LIGHT;
    var wallDark = (theme && theme.wallDark) ? theme.wallDark : V.WALL_DARK;

    for (var i = 0; i < obs.length; i++) {
      var b = obs[i];
      var x = b.left;
      var y = b.top;
      var w = b.w;
      var h = b.h;
      var horiz = w >= h;
      var bev = 9;

      // Hard directional double-step shadow (sun from top-left, zero shadowBlur)
      ctx.fillStyle = 'rgba(20, 18, 16, 0.22)';
      ctx.fillRect(x + 12, y + 13, w, h);
      ctx.fillStyle = 'rgba(20, 18, 16, 0.46)';
      ctx.fillRect(x + 8, y + 9, w, h);

      // Concrete base block
      ctx.fillStyle = wallBase;
      ctx.fillRect(x, y, w, h);

      // Volumetric angled bevel facets (top/left lit, bottom/right shaded)
      ctx.fillStyle = wallLight;
      drawPolygonPath([
        [x, y],
        [x + w, y],
        [x + w - bev, y + bev],
        [x + bev, y + bev]
      ]);
      ctx.fill();
      drawPolygonPath([
        [x, y],
        [x + bev, y + bev],
        [x + bev, y + h - bev],
        [x, y + h]
      ]);
      ctx.fill();

      ctx.fillStyle = wallDark;
      drawPolygonPath([
        [x, y + h],
        [x + bev, y + h - bev],
        [x + w - bev, y + h - bev],
        [x + w, y + h]
      ]);
      ctx.fill();
      drawPolygonPath([
        [x + w, y],
        [x + w, y + h],
        [x + w - bev, y + h - bev],
        [x + w - bev, y + bev]
      ]);
      ctx.fill();

      // Worn yellow-black hazard trim along upper bevel edges
      var band = 11;
      ctx.save();
      ctx.beginPath();
      if (horiz) {
        ctx.rect(x + 4, y + 4, w - 8, band);
        ctx.rect(x + 4, b.bottom - 4 - band, w - 8, band);
      } else {
        ctx.rect(x + 4, y + 4, band, h - 8);
        ctx.rect(b.right - 4 - band, y + 4, band, h - 8);
      }
      ctx.clip();

      ctx.fillStyle = V.HAZARD_YELLOW;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = V.HAZARD_DARK;
      var step = 22;
      for (var s = -h - step; s < w + h + step; s += step) {
        ctx.beginPath();
        ctx.moveTo(x + s, b.bottom);
        ctx.lineTo(x + s + h, y);
        ctx.lineTo(x + s + h + 11, y);
        ctx.lineTo(x + s + 11, b.bottom);
        ctx.closePath();
        ctx.fill();
      }
      // Subtle concrete chips wearing through the hazard stripe
      ctx.fillStyle = wallBase;
      ctx.globalAlpha = 0.7;
      for (var ch = 0; ch < 6; ch++) {
        var cx = x + 12 + ((i * 31 + ch * 29) % Math.max(12, w - 24));
        var cy = y + 5 + ((i * 17 + ch * 13) % Math.max(8, h - 10));
        ctx.fillRect(cx, cy, 4 + (ch % 3) * 2, 3);
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      // Inner armored raised concrete/steel cap with bevel highlight
      var padX = horiz ? 10 : 18;
      var padY = horiz ? 18 : 10;
      ctx.fillStyle = V.CAR_TRIM;
      ctx.fillRect(x + padX, y + padY, w - padX * 2, h - padY * 2);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(x + padX + 1, y + padY + 1, w - padX * 2 - 2, 2);
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + padX, y + padY, w - padX * 2, h - padY * 2);

      // Subtle rust accent & corner bolts
      ctx.fillStyle = V.RUST;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x + padX + 4, y + padY + 3, 14, h - padY * 2 - 6);
      ctx.globalAlpha = 1;

      ctx.fillStyle = V.CAR_METAL;
      ctx.fillRect(x + 5, y + 5, 4, 4);
      ctx.fillRect(b.right - 9, y + 5, 4, 4);
      ctx.fillRect(x + 5, b.bottom - 9, 4, 4);
      ctx.fillRect(b.right - 9, b.bottom - 9, 4, 4);

      // Bold outer border
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
    }
  }

  function drawBarrels(S, V) {
    var barrels = S.barrels;
    if (!barrels || barrels.length === 0) return;

    for (var i = 0; i < barrels.length; i++) {
      var bar = barrels[i];
      var r = bar.r;
      var flash = bar.primed && Math.floor(bar.fuseTimer * 45) % 2 === 0;
      var pulse = bar.primed ? (1.06 + Math.sin(animTime * 42) * 0.09) : 1;

      ctx.save();
      ctx.translate(bar.x, bar.y);
      ctx.scale(pulse, pulse);

      // 2.5D directional drop shadow
      ctx.fillStyle = 'rgba(20, 18, 16, 0.42)';
      ctx.beginPath();
      ctx.ellipse(4, 5.5, r * 1.02, r * 0.96, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Main red explosive drum body
      ctx.fillStyle = flash ? '#FEF08A' : '#B91C1C';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      if (!flash) {
        // Metallic upper rim ring
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(-0.5, -0.5, r - 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Top lid face shifted slightly up-left for volume
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(-0.8, -0.8, r - 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Subtle sunlit lid highlight arc
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-0.8, -0.8, r - 6, Math.PI * 0.95, Math.PI * 1.65);
        ctx.stroke();

        // Yellow-black hazard warning diamond in center
        ctx.save();
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = V.HAZARD_YELLOW;
        ctx.fillRect(-5.6, -5.6, 11.2, 11.2);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-5.6, -5.6, 11.2, 11.2);
        ctx.fillStyle = V.HAZARD_DARK;
        ctx.fillRect(-1.4, -3.5, 2.8, 4.4);
        ctx.fillRect(-1.4, 1.8, 2.8, 2);
        ctx.restore();

        // Industrial bung cap on upper-right rim
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(r * 0.42, -r * 0.42, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (bar.primed) {
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawBossTelegraphs(S, V) {
    var BA = DG.Config.BOSS_ATTACKS;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (!e.isBoss || e.hp <= 0) continue;

      if (e.bossState === 'charge_windup') {
        var ray = DG.Arena.raycast(
          e.x,
          e.y,
          Math.cos(e.chargeAngle),
          Math.sin(e.chargeAngle),
          BA.chargeCorridorLen
        );
        var len = Math.max(40, ray.dist);
        var halfW = BA.chargeCorridorWidth * 0.5;
        var locked = e.stateTimer <= BA.chargeLock;
        var pulse = locked ? (0.45 + 0.25 * Math.sin(e.stateTimer * 42)) : 0.28;

        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.chargeAngle);

        // Translucent red warning lane
        ctx.fillStyle = 'rgba(239, 68, 68, ' + pulse.toFixed(2) + ')';
        ctx.fillRect(0, -halfW, len, BA.chargeCorridorWidth);

        // Yellow-black hazard borders along corridor edges
        ctx.fillStyle = locked ? V.HAZARD_YELLOW : 'rgba(234, 179, 8, 0.78)';
        ctx.fillRect(0, -halfW, len, 5);
        ctx.fillRect(0, halfW - 5, len, 5);

        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -halfW, len, BA.chargeCorridorWidth);

        // Directional warning chevrons inside corridor
        ctx.strokeStyle = locked ? '#FEF08A' : 'rgba(254, 240, 138, 0.8)';
        ctx.lineWidth = 3;
        for (var cx = 54; cx < len - 24; cx += 56) {
          ctx.beginPath();
          ctx.moveTo(cx - 12, -16);
          ctx.lineTo(cx + 8, 0);
          ctx.lineTo(cx - 12, 16);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.bossState === 'volley_windup') {
        var progress = 1 - Math.max(0, e.stateTimer / BA.volleyWindup);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawShooterLasers(S, V) {
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (!e.isShooter || e.hp <= 0 || e.aiState !== 'aim') continue;

      var sx = e.x + Math.cos(e.aimAngle) * (e.r + 5);
      var sy = e.y + Math.sin(e.aimAngle) * (e.r + 5);
      var ex = e.laserEndX;
      var ey = e.laserEndY;

      ctx.save();
      if (e.aimLocked) {
        var blink = Math.floor(e.aimTimer * 35) % 2 === 0;
        ctx.strokeStyle = blink ? '#FEF08A' : '#EF4444';
        ctx.lineWidth = 3.2;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.72;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  function drawEnemyProjectiles(S, V) {
    var list = S.enemyProjectiles;
    if (!list || list.length === 0) return;

    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle || 0);

      // Elongated crimson plasma/tracer bolt with dark outline
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, p.r * 1.45, p.r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(p.r * 0.25, 0, p.r * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawTreadMarks(x, y, w, h, phase, color, horizontal) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    if (horizontal) {
      var step = 5;
      var off = ((phase % step) + step) % step;
      for (var tx = x + off; tx < x + w - 1; tx += step) {
        ctx.beginPath();
        ctx.moveTo(tx, y + 1);
        ctx.lineTo(tx, y + h - 1);
        ctx.stroke();
      }
    }
  }

  function drawEnemy(e, car) {
    var V = DG.Config.VISUAL;
    var kind = getEnemyKind(e);
    var eAngle = typeof e.facingAngle === 'number' ? e.facingAngle : Math.atan2(car.y - e.y, car.x - e.x);
    var isFlash = e.flash > 0;
    var treadPhase = animTime * (e.speed || 100) * 0.22;

    // 2.5D hard directional shadow matching enemy silhouette (sun from top-left)
    ctx.save();
    ctx.translate(e.x + (e.isBoss ? 6 : 3.5), e.y + (e.isBoss ? 8 : 5));
    ctx.rotate(eAngle);
    ctx.fillStyle = e.isBoss ? 'rgba(20, 18, 16, 0.44)' : 'rgba(20, 18, 16, 0.36)';
    if (kind === 'fast') {
      var sfr = e.r;
      drawPolygonPath([
        [sfr + 2, 0],
        [-sfr * 0.45, -sfr * 0.95],
        [-sfr * 0.95, 0],
        [-sfr * 0.45, sfr * 0.95]
      ]);
      ctx.fill();
    } else if (kind === 'boss' || kind === 'elite') {
      var sr0 = e.r;
      ctx.fillRect(-sr0 * 0.92, -sr0 * 0.95, sr0 * 1.88, sr0 * 1.9);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, e.r * 1.02, e.r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(eAngle);

    ctx.strokeStyle = V.OUTLINE;
    ctx.lineJoin = 'miter';

    if (kind === 'fast') {
      // Narrow wedge scrap-speeder with flickering amber thruster nozzles
      var fr = e.r;
      if (!isFlash) {
        var nozzleLen = 4.5 + Math.sin(animTime * 48 + e.x * 0.1) * 2.5 + Math.random() * 2;
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(-fr * 0.72, -fr * 0.46);
        ctx.lineTo(-fr * 0.72 - nozzleLen, -fr * 0.32);
        ctx.lineTo(-fr * 0.72, -fr * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-fr * 0.72, fr * 0.18);
        ctx.lineTo(-fr * 0.72 - nozzleLen, fr * 0.32);
        ctx.lineTo(-fr * 0.72, fr * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.moveTo(-fr * 0.72, -fr * 0.38);
        ctx.lineTo(-fr * 0.72 - nozzleLen * 0.55, -fr * 0.32);
        ctx.lineTo(-fr * 0.72, -fr * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-fr * 0.72, fr * 0.26);
        ctx.lineTo(-fr * 0.72 - nozzleLen * 0.55, fr * 0.32);
        ctx.lineTo(-fr * 0.72, fr * 0.38);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_DARK;
      ctx.lineWidth = 2.2;
      drawPolygonPath([
        [fr + 3, 0],
        [-fr * 0.45, -fr * 0.95],
        [-fr * 0.95, -fr * 0.55],
        [-fr * 0.7, 0],
        [-fr * 0.95, fr * 0.55],
        [-fr * 0.45, fr * 0.95]
      ]);
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        // Side wing fins & rivets
        ctx.fillStyle = V.ENEMY_STEEL_MID;
        ctx.fillRect(-fr * 0.75, -fr * 0.75, fr * 0.5, fr * 0.28);
        ctx.fillRect(-fr * 0.75, fr * 0.47, fr * 0.5, fr * 0.28);

        // Amber reactor core + visor slit
        ctx.fillStyle = e.color;
        drawPolygonPath([
          [fr * 0.65, 0],
          [-fr * 0.15, -fr * 0.38],
          [-fr * 0.35, 0],
          [-fr * 0.15, fr * 0.38]
        ]);
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(fr * 0.05, -1.3, fr * 0.32, 2.6);
      }
    } else if (kind === 'shooter') {
      // Steel wheeled turret-bot with crimson visor, gun barrel & aiming pulse
      var sr = e.r;
      var aimPulse = e.aiState === 'aim'
        ? (0.5 + 0.5 * Math.sin(animTime * (e.aimLocked ? 42 : 18)))
        : 0;
      ctx.lineWidth = 2.2;

      // Four rugged corner wheels with animated tread ticks
      ctx.fillStyle = isFlash ? '#FFFFFF' : '#111317';
      ctx.fillRect(-sr * 0.72, -sr - 1.5, sr * 0.56, 4.5);
      ctx.strokeRect(-sr * 0.72, -sr - 1.5, sr * 0.56, 4.5);
      ctx.fillRect(sr * 0.16, -sr - 1.5, sr * 0.56, 4.5);
      ctx.strokeRect(sr * 0.16, -sr - 1.5, sr * 0.56, 4.5);
      ctx.fillRect(-sr * 0.72, sr - 3, sr * 0.56, 4.5);
      ctx.strokeRect(-sr * 0.72, sr - 3, sr * 0.56, 4.5);
      ctx.fillRect(sr * 0.16, sr - 3, sr * 0.56, 4.5);
      ctx.strokeRect(sr * 0.16, sr - 3, sr * 0.56, 4.5);
      if (!isFlash) {
        drawTreadMarks(-sr * 0.72, -sr - 1.5, sr * 0.56, 4.5, treadPhase, '#475569', true);
        drawTreadMarks(sr * 0.16, -sr - 1.5, sr * 0.56, 4.5, treadPhase, '#475569', true);
        drawTreadMarks(-sr * 0.72, sr - 3, sr * 0.56, 4.5, treadPhase, '#475569', true);
        drawTreadMarks(sr * 0.16, sr - 3, sr * 0.56, 4.5, treadPhase, '#475569', true);
      }

      // Forward heavy gun barrel
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = isFlash ? '#FFFFFF' : (e.aiState === 'aim' && aimPulse > 0.55 ? '#94A3B8' : V.CAR_METAL);
      ctx.fillRect(sr * 0.35, -3.4, sr * 0.85, 6.8);
      ctx.strokeRect(sr * 0.35, -3.4, sr * 0.85, 6.8);

      // Chamfered steel chassis
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_DARK;
      drawPolygonPath([
        [sr * 0.72, -sr * 0.55],
        [sr * 0.72, sr * 0.55],
        [sr * 0.18, sr * 0.88],
        [-sr * 0.8, sr * 0.82],
        [-sr * 0.92, 0],
        [-sr * 0.8, -sr * 0.82],
        [sr * 0.18, -sr * 0.88]
      ]);
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = V.ENEMY_STEEL_MID;
        ctx.fillRect(-sr * 0.5, -sr * 0.5, sr * 0.82, sr);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-sr * 0.5, -sr * 0.5, sr * 0.82, sr);

        // Pulsing crimson core/visor while aiming
        ctx.fillStyle = (e.aiState === 'aim' && aimPulse > 0.6) ? '#FB7185' : e.color;
        ctx.fillRect(sr * 0.18, -sr * 0.42, sr * 0.36, sr * 0.84);
        ctx.strokeRect(sr * 0.18, -sr * 0.42, sr * 0.36, sr * 0.84);

        var tipW = e.aiState === 'aim' ? (3.5 + aimPulse * 3.5) : 3.5;
        ctx.fillStyle = e.aiState === 'aim' ? (aimPulse > 0.5 ? '#FEF08A' : '#EF4444') : '#FECACA';
        ctx.fillRect(sr + 2, -tipW * 0.5, 4, tipW);
      }
    } else if (kind === 'elite') {
      // Heavy octagonal armored drone with side shields, rivets & purple core
      var er = e.r;
      ctx.lineWidth = 2.4;

      // Side armor shields
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_LIGHT;
      ctx.fillRect(-er * 0.65, -er - 2, er * 1.3, 5);
      ctx.strokeRect(-er * 0.65, -er - 2, er * 1.3, 5);
      ctx.fillRect(-er * 0.65, er - 3, er * 1.3, 5);
      ctx.strokeRect(-er * 0.65, er - 3, er * 1.3, 5);
      if (!isFlash) {
        drawTreadMarks(-er * 0.65, -er - 2, er * 1.3, 5, treadPhase, '#1E293B', true);
        drawTreadMarks(-er * 0.65, er - 3, er * 1.3, 5, treadPhase, '#1E293B', true);
      }

      // Front ramming prongs
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.CAR_METAL;
      drawPolygonPath([
        [er * 0.65, -er * 0.52],
        [er + 4, -er * 0.32],
        [er * 0.78, -er * 0.16]
      ]);
      ctx.fill();
      ctx.stroke();
      drawPolygonPath([
        [er * 0.65, er * 0.52],
        [er + 4, er * 0.32],
        [er * 0.78, er * 0.16]
      ]);
      ctx.fill();
      ctx.stroke();

      // Main octagonal hull
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_DARK;
      drawPolygonPath([
        [er * 0.88, -er * 0.38],
        [er * 0.88, er * 0.38],
        [er * 0.38, er * 0.88],
        [-er * 0.48, er * 0.88],
        [-er * 0.9, er * 0.42],
        [-er * 0.9, -er * 0.42],
        [-er * 0.48, -er * 0.88],
        [er * 0.38, -er * 0.88]
      ]);
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = V.ENEMY_STEEL_MID;
        ctx.fillRect(-er * 0.48, -er * 0.55, er * 0.92, er * 1.1);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-er * 0.48, -er * 0.55, er * 0.92, er * 1.1);

        // Armor seam line & corner rivets
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-er * 0.82, 0);
        ctx.lineTo(-er * 0.48, 0);
        ctx.stroke();
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(-er * 0.42, -er * 0.48, 2.2, 2.2);
        ctx.fillRect(-er * 0.42, er * 0.48 - 2.2, 2.2, 2.2);
        ctx.fillRect(er * 0.28, -er * 0.48, 2.2, 2.2);
        ctx.fillRect(er * 0.28, er * 0.48 - 2.2, 2.2, 2.2);

        // Purple energy core & visor bar
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(0, 0, er * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillRect(er * 0.42, -er * 0.34, er * 0.3, er * 0.68);
        ctx.strokeRect(er * 0.42, -er * 0.34, er * 0.3, er * 0.68);

        ctx.fillStyle = '#F3E8FF';
        ctx.beginPath();
        ctx.arc(1.5, 0, er * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'boss') {
      // Heavy Juggernaut with animated twin tank treads, armor rivets & pulsing core/cannon
      var br = e.r;
      var bossWindup = e.bossState === 'charge_windup' || e.bossState === 'volley_windup';
      var bossPulse = bossWindup ? (0.5 + 0.5 * Math.sin(animTime * 28)) : 0;
      ctx.lineWidth = 2.8;

      // Twin side treads with animated moving grousers
      ctx.fillStyle = isFlash ? '#FFFFFF' : '#111317';
      ctx.fillRect(-br * 0.88, -br - 3, br * 1.76, 11);
      ctx.strokeRect(-br * 0.88, -br - 3, br * 1.76, 11);
      ctx.fillRect(-br * 0.88, br - 8, br * 1.76, 11);
      ctx.strokeRect(-br * 0.88, br - 8, br * 1.76, 11);

      if (!isFlash) {
        var treadStep = 9;
        var tOff = e.bossState === 'charging'
          ? ((animTime * 95) % treadStep)
          : ((treadPhase) % treadStep);
        ctx.strokeStyle = V.ENEMY_STEEL_LIGHT;
        ctx.lineWidth = 2;
        for (var tr = -br * 0.82 + tOff; tr <= br * 0.82; tr += treadStep) {
          ctx.beginPath();
          ctx.moveTo(tr, -br - 2);
          ctx.lineTo(tr, -br + 7);
          ctx.moveTo(tr, br - 7);
          ctx.lineTo(tr, br + 2);
          ctx.stroke();
        }
      }

      // Main armored chassis
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.8;
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_DARK;
      drawPolygonPath([
        [br * 0.92, -br * 0.45],
        [br * 0.92, br * 0.45],
        [br * 0.45, br * 0.82],
        [-br * 0.78, br * 0.82],
        [-br * 0.95, br * 0.5],
        [-br * 0.95, -br * 0.5],
        [-br * 0.78, -br * 0.82],
        [br * 0.45, -br * 0.82]
      ]);
      ctx.fill();
      ctx.stroke();

      // Angled front dozer shoulder blades
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_LIGHT;
      drawPolygonPath([
        [br * 0.3, -br * 0.95],
        [br + 5, -br * 0.45],
        [br * 0.75, -br * 0.25],
        [br * 0.15, -br * 0.68]
      ]);
      ctx.fill();
      ctx.stroke();

      drawPolygonPath([
        [br * 0.3, br * 0.95],
        [br + 5, br * 0.45],
        [br * 0.75, br * 0.25],
        [br * 0.15, br * 0.68]
      ]);
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        // Rear exhaust stacks
        ctx.fillStyle = '#475569';
        ctx.fillRect(-br - 3, -br * 0.48, 6, 7);
        ctx.strokeRect(-br - 3, -br * 0.48, 6, 7);
        ctx.fillRect(-br - 3, br * 0.48 - 7, 6, 7);
        ctx.strokeRect(-br - 3, br * 0.48 - 7, 6, 7);

        // Upper armor turret plate + welded seam lines + rust trim
        ctx.fillStyle = V.ENEMY_STEEL_MID;
        ctx.fillRect(-br * 0.48, -br * 0.48, br * 0.96, br * 0.96);
        ctx.strokeRect(-br * 0.48, -br * 0.48, br * 0.96, br * 0.96);

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-br * 0.88, -br * 0.32);
        ctx.lineTo(-br * 0.48, -br * 0.32);
        ctx.moveTo(-br * 0.88, br * 0.32);
        ctx.lineTo(-br * 0.48, br * 0.32);
        ctx.stroke();

        // Corner rivets on boss armor plate
        ctx.fillStyle = '#CBD5E1';
        var rv = br * 0.39;
        ctx.fillRect(-rv - 1.5, -rv - 1.5, 3, 3);
        ctx.fillRect(rv - 1.5, -rv - 1.5, 3, 3);
        ctx.fillRect(-rv - 1.5, rv - 1.5, 3, 3);
        ctx.fillRect(rv - 1.5, rv - 1.5, 3, 3);

        ctx.fillStyle = V.RUST;
        ctx.fillRect(-br * 0.65, -br * 0.74, br * 0.42, 5);
        ctx.fillRect(-br * 0.65, br * 0.74 - 5, br * 0.42, 5);

        // Forward short cannon barrel on volley windup
        if (e.bossState === 'volley_windup') {
          ctx.fillStyle = bossPulse > 0.5 ? '#FEF08A' : '#F43F5E';
          ctx.strokeStyle = V.OUTLINE;
          ctx.lineWidth = 2;
          ctx.fillRect(br * 0.68, -6, br * 0.46, 12);
          ctx.strokeRect(br * 0.68, -6, br * 0.46, 12);
        }

        // Pulsing crimson core & aggressive visor slit
        var coreR = br * (0.3 + bossPulse * 0.08);
        ctx.fillStyle = bossWindup && bossPulse > 0.55 ? '#FEF08A' : e.color;
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = bossWindup && bossPulse > 0.5 ? '#FEF08A' : e.color;
        ctx.fillRect(br * 0.5, -br * 0.32, br * 0.28, br * 0.64);
        ctx.strokeRect(br * 0.5, -br * 0.32, br * 0.28, br * 0.64);

        ctx.fillStyle = '#FFE4E6';
        ctx.beginPath();
        ctx.arc(2, 0, br * (0.12 + bossPulse * 0.04), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Normal scrap drone: dark steel angular chassis, animated treads, antenna, cyan visor
      var nr = e.r;
      ctx.lineWidth = 2.2;

      // Side wheels / treads
      ctx.fillStyle = isFlash ? '#FFFFFF' : '#111317';
      ctx.fillRect(-nr * 0.65, -nr - 1.5, nr * 1.25, 4.5);
      ctx.strokeRect(-nr * 0.65, -nr - 1.5, nr * 1.25, 4.5);
      ctx.fillRect(-nr * 0.65, nr - 3, nr * 1.25, 4.5);
      ctx.strokeRect(-nr * 0.65, nr - 3, nr * 1.25, 4.5);
      if (!isFlash) {
        drawTreadMarks(-nr * 0.65, -nr - 1.5, nr * 1.25, 4.5, treadPhase, '#475569', true);
        drawTreadMarks(-nr * 0.65, nr - 3, nr * 1.25, 4.5, treadPhase, '#475569', true);
      }

      // Angular steel body
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = isFlash ? '#FFFFFF' : V.ENEMY_STEEL_DARK;
      drawPolygonPath([
        [nr * 0.92, -nr * 0.34],
        [nr * 0.92, nr * 0.34],
        [nr * 0.28, nr * 0.78],
        [-nr * 0.75, nr * 0.72],
        [-nr * 0.88, 0],
        [-nr * 0.75, -nr * 0.72],
        [nr * 0.28, -nr * 0.78]
      ]);
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = V.ENEMY_STEEL_MID;
        ctx.fillRect(-nr * 0.45, -nr * 0.45, nr * 0.75, nr * 0.9);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-nr * 0.45, -nr * 0.45, nr * 0.75, nr * 0.9);

        // Short rear antenna nub
        ctx.strokeStyle = V.CAR_METAL;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-nr * 0.45, -nr * 0.25);
        ctx.lineTo(-nr * 0.96, -nr * 0.42);
        ctx.stroke();

        // Glowing cyan visor slit & core node
        ctx.strokeStyle = V.OUTLINE;
        ctx.fillStyle = e.color;
        ctx.fillRect(nr * 0.36, -nr * 0.36, nr * 0.34, nr * 0.72);
        ctx.strokeRect(nr * 0.36, -nr * 0.36, nr * 0.34, nr * 0.72);

        ctx.fillStyle = '#CFFAFE';
        ctx.fillRect(nr * 0.46, -nr * 0.16, nr * 0.14, nr * 0.32);
      }
    }

    ctx.restore();

    if (e.isBoss || e.isElite) {
      var bw = e.r * 2;
      var hpPct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = V.OUTLINE;
      ctx.fillRect(e.x - bw / 2 - 2, e.y - e.r - 15, bw + 4, 8);
      ctx.fillStyle = V.CAR_ROOF;
      ctx.fillRect(e.x - bw / 2, e.y - e.r - 13, bw, 4);
      ctx.fillStyle = e.isBoss ? '#F43F5E' : '#A855F7';
      ctx.fillRect(e.x - bw / 2, e.y - e.r - 13, bw * hpPct, 4);
    }
  }

  function drawScrapGear(x, y, V) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = V.HAZARD_YELLOW;
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (var i = 0; i < 12; i++) {
      var a = (i * Math.PI) / 6;
      var r = i % 2 === 0 ? 6.8 : 4.6;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = V.CAR_ROOF;
    ctx.beginPath();
    ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMagnetDrop(x, y, V) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#A855F7';
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2;
    drawPolygonPath([
      [0, -9.5],
      [6.8, -6.8],
      [9.5, 0],
      [6.8, 6.8],
      [0, 9.5],
      [-6.8, 6.8],
      [-9.5, 0],
      [-6.8, -6.8]
    ]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F3E8FF';
    ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
    ctx.restore();
  }

  function drawJoystick(joy) {
    if (!joy || !joy.active) return;

    var V = DG.Config.VISUAL;
    var visR = V.JOYSTICK_VISUAL_RADIUS;
    var knobR = V.JOYSTICK_KNOB_RADIUS;
    var scale = visR / DG.Config.JOYSTICK_MAX_RADIUS;
    var kx = joy.sx + (joy.cx - joy.sx) * scale;
    var ky = joy.sy + (joy.cy - joy.sy) * scale;

    ctx.save();
    ctx.globalAlpha = 0.78;

    // Compact dark muted industrial base ring
    ctx.fillStyle = 'rgba(20, 18, 16, 0.28)';
    ctx.beginPath();
    ctx.arc(joy.sx, joy.sy, visR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(joy.sx, joy.sy, visR - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Four subtle directional ticks
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(joy.sx - visR + 4, joy.sy);
    ctx.lineTo(joy.sx - visR + 9, joy.sy);
    ctx.moveTo(joy.sx + visR - 9, joy.sy);
    ctx.lineTo(joy.sx + visR - 4, joy.sy);
    ctx.moveTo(joy.sx, joy.sy - visR + 4);
    ctx.lineTo(joy.sx, joy.sy - visR + 9);
    ctx.moveTo(joy.sx, joy.sy + visR - 9);
    ctx.lineTo(joy.sx, joy.sy + visR - 4);
    ctx.stroke();

    // Compact matte steel thumb knob
    ctx.fillStyle = '#282D33';
    ctx.beginPath();
    ctx.arc(kx, ky, knobR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = V.CAR_RUST_ORANGE;
    ctx.beginPath();
    ctx.arc(kx, ky, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawShockwaves(S, V) {
    var list = S.shockwaves;
    if (!list || list.length === 0) return;

    ctx.save();
    for (var i = 0; i < list.length; i++) {
      var sw = list[i];
      var t = Math.max(0, sw.life / sw.maxLife);
      var lineW = Math.max(1.5, (sw.width || 4) * t);
      ctx.globalAlpha = Math.min(0.92, t * 1.15);
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = lineW + 2.4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = sw.color || '#F97316';
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawParticles(S, V, theme) {
    var list = S.particles;
    if (!list || list.length === 0) return;

    for (var pIdx = 0; pIdx < list.length; pIdx++) {
      var p = list[pIdx];
      var maxL = p.maxLife || 0.45;
      var lifeRatio = Math.max(0, p.life / maxL);

      if (p.kind === 'spark') {
        var sp = Math.hypot(p.vx, p.vy);
        var ang = sp > 0.01 ? Math.atan2(p.vy, p.vx) : 0;
        var len = Math.max(6, Math.min(18, sp * 0.055));
        ctx.save();
        ctx.globalAlpha = Math.min(1, lifeRatio * 1.25);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = p.r + 1.8;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(1, 0);
        ctx.stroke();
        ctx.strokeStyle = p.color || '#FEF08A';
        ctx.lineWidth = Math.max(1.4, p.r);
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(1, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'gear') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, lifeRatio * 1.4);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = p.color || '#94A3B8';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (var gi = 0; gi < 8; gi++) {
          var ga = (gi * Math.PI) / 4;
          var gr = gi % 2 === 0 ? p.r : p.r * 0.62;
          if (gi === 0) ctx.moveTo(Math.cos(ga) * gr, Math.sin(ga) * gr);
          else ctx.lineTo(Math.cos(ga) * gr, Math.sin(ga) * gr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = V.OUTLINE;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, p.r * 0.25), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'nut') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, lifeRatio * 1.4);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = p.color || '#CBD5E1';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (var ni = 0; ni < 6; ni++) {
          var na = (ni * Math.PI) / 3;
          if (ni === 0) ctx.moveTo(Math.cos(na) * p.r * 0.88, Math.sin(na) * p.r * 0.88);
          else ctx.lineTo(Math.cos(na) * p.r * 0.88, Math.sin(na) * p.r * 0.88);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = V.OUTLINE;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.9, p.r * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, lifeRatio * 1.4);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = p.color || '#64748B';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.3;
        drawPolygonPath([
          [p.r, -p.r * 0.2],
          [-p.r * 0.65, -p.r * 0.72],
          [-p.r * 0.9, p.r * 0.35],
          [p.r * 0.2, p.r * 0.6]
        ]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'casing') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, lifeRatio * 1.5);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = p.color || '#EAB308';
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1;
        ctx.fillRect(-3, -1.2, 6, 2.4);
        ctx.strokeRect(-3, -1.2, 6, 2.4);
        ctx.restore();
      } else if (p.kind === 'smoke') {
        var smR = p.r * (1.45 - lifeRatio * 0.45);
        ctx.globalAlpha = lifeRatio * 0.68;
        ctx.fillStyle = p.color || '#52525B';
        ctx.beginPath();
        ctx.arc(p.x, p.y, smR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 18, 16, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (p.isDust || p.color === 'rgba(241, 245, 249, 0.8)') {
        var puffR = p.r * (1.25 - lifeRatio * 0.35);
        ctx.globalAlpha = lifeRatio * 0.72;
        ctx.fillStyle = (pIdx % 2 === 0) ? (theme.dustLight || V.DUST_LIGHT) : (theme.dustMid || V.DUST_MID);
        ctx.beginPath();
        ctx.arc(p.x, p.y, puffR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(124, 94, 60, 0.42)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.globalAlpha = lifeRatio;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = V.OUTLINE;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedlines(S, V) {
    var car = S.car;
    if (!car || S.mode !== 'playing') return;
    if (!car.nitroActive && car.driftBoostTimer <= 0) return;

    var isNitro = Boolean(car.nitroActive);
    var count = isNitro ? 14 : 9;
    var cx = W * 0.5;
    var cy = H * 0.5;
    var maxDim = Math.hypot(W, H) * 0.5;
    var innerMin = Math.min(W, H) * 0.38;

    ctx.save();
    ctx.lineCap = 'square';
    for (var i = 0; i < count; i++) {
      var phase = animTime * (isNitro ? 16 : 12) + i * 2.17;
      var ang = (i / count) * Math.PI * 2 + Math.floor(phase) * 0.37;
      var frac = phase - Math.floor(phase);
      var rStart = innerMin + (maxDim - innerMin) * (0.25 + frac * 0.55);
      var len = (isNitro ? 42 : 28) + (i % 3) * 16;
      var rEnd = rStart + len;

      var x1 = cx + Math.cos(ang) * rStart;
      var y1 = cy + Math.sin(ang) * rStart;
      var x2 = cx + Math.cos(ang) * rEnd;
      var y2 = cy + Math.sin(ang) * rEnd;

      ctx.globalAlpha = (1 - frac) * (isNitro ? 0.52 : 0.42);
      ctx.strokeStyle = i % 3 === 0 ? (isNitro ? '#BAE6FD' : '#FEF08A') : '#F8FAFC';
      ctx.lineWidth = isNitro ? 2.4 : 1.9;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function worldToScreen(wx, wy, camX, camY, totalZoom) {
    return {
      x: (wx - camX) * totalZoom + W * 0.5,
      y: (wy - camY) * totalZoom + H * 0.5
    };
  }

  function isOnScreen(sx, sy, pad) {
    return sx >= -pad && sx <= W + pad && sy >= -pad && sy <= H + pad;
  }

  function clampToSafeRect(tx, ty, hasBoss, V) {
    var mx = V.INDICATOR_MARGIN_X || 26;
    var mt = hasBoss ? (V.INDICATOR_MARGIN_TOP_BOSS || 138) : (V.INDICATOR_MARGIN_TOP || 86);
    var isPortrait = W < H || W <= 540;
    var mb = isPortrait ? (V.INDICATOR_MARGIN_BOTTOM || 128) : (V.INDICATOR_MARGIN_BOTTOM_WIDE || 36);
    var cx = W * 0.5;
    var cy = (mt + (H - mb)) * 0.5;
    var dx = tx - cx;
    var dy = ty - cy;
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
      return { x: cx, y: mt, angle: -Math.PI * 0.5 };
    }
    var minX = mx;
    var maxX = W - mx;
    var minY = mt;
    var maxY = H - mb;
    var scaleX = dx > 0 ? (maxX - cx) / dx : (dx < 0 ? (minX - cx) / dx : Infinity);
    var scaleY = dy > 0 ? (maxY - cy) / dy : (dy < 0 ? (minY - cy) / dy : Infinity);
    var s = Math.min(scaleX, scaleY);
    var px = Math.max(minX, Math.min(maxX, cx + dx * s));
    var py = Math.max(minY, Math.min(maxY, cy + dy * s));

    // Avoid overlapping bottom-right DRIFT/NITRO button cluster on wider screens
    var rzW = V.INDICATOR_RIGHT_ZONE_W || 215;
    var rzH = V.INDICATOR_RIGHT_ZONE_H || 155;
    if (!isPortrait && px > W - rzW && py > H - rzH) {
      if (px - (W - rzW) < py - (H - rzH)) {
        px = W - rzW;
      } else {
        py = H - rzH;
      }
    }

    return {
      x: px,
      y: py,
      angle: Math.atan2(dy, dx)
    };
  }

  function drawChevronIndicator(x, y, angle, size, fillColor, accentColor, isBoss) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Hard offset shadow
    ctx.fillStyle = 'rgba(14, 15, 18, 0.55)';
    drawPolygonPath([
      [size + 2, 2],
      [-size * 0.55 + 2, -size * 0.8 + 2],
      [-size * 0.2 + 2, 2],
      [-size * 0.55 + 2, size * 0.8 + 2]
    ]);
    ctx.fill();

    // Primary industrial chevron
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = '#0E0F12';
    ctx.lineWidth = 2.6;
    drawPolygonPath([
      [size, 0],
      [-size * 0.62, -size * 0.78],
      [-size * 0.26, 0],
      [-size * 0.62, size * 0.78]
    ]);
    ctx.fill();
    ctx.stroke();

    // Secondary trailing stripe for boss / barrel contrast
    if (isBoss) {
      ctx.fillStyle = '#FEF08A';
      drawPolygonPath([
        [size * 0.48, 0],
        [-size * 0.14, -size * 0.36],
        [size * 0.04, 0],
        [-size * 0.14, size * 0.36]
      ]);
      ctx.fill();
      ctx.strokeStyle = '#0E0F12';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.strokeStyle = fillColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-size * 0.92, -size * 0.55);
      ctx.lineTo(-size * 0.48, 0);
      ctx.lineTo(-size * 0.92, size * 0.55);
      ctx.stroke();
    } else if (accentColor) {
      ctx.fillStyle = accentColor;
      drawPolygonPath([
        [size * 0.44, 0],
        [-size * 0.18, -size * 0.32],
        [size * 0.02, 0],
        [-size * 0.18, size * 0.32]
      ]);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawIndicators(S, V, camX, camY, totalZoom) {
    if (S.mode !== 'playing') return;
    var eq = V.EQUIP || {};

    var boss = null;
    for (var i = 0; i < S.enemies.length; i++) {
      if (S.enemies[i].isBoss && S.enemies[i].hp > 0) {
        boss = S.enemies[i];
        break;
      }
    }
    var hasBoss = Boolean(boss);

    // 1. Offscreen Juggernaut Boss (large pulsing crimson chevron)
    if (boss) {
      var bPos = worldToScreen(boss.x, boss.y, camX, camY, totalZoom);
      if (!isOnScreen(bPos.x, bPos.y, 12)) {
        var bClamp = clampToSafeRect(bPos.x, bPos.y, true, V);
        var pulseSize = 15 + Math.sin(animTime * 10) * 2.5;
        drawChevronIndicator(bClamp.x, bClamp.y, bClamp.angle, pulseSize, eq.IND_BOSS || '#F43F5E', '#FEF08A', true);
      }
    }

    // 2. Offscreen Magnet drops & Elite robots (compact purple chevron)
    var purpleShown = 0;
    for (var gIdx = 0; gIdx < S.gems.length && purpleShown < 3; gIdx++) {
      var g = S.gems[gIdx];
      if (g.type !== 'magnet') continue;
      var mPos = worldToScreen(g.x, g.y, camX, camY, totalZoom);
      if (!isOnScreen(mPos.x, mPos.y, 8)) {
        var mClamp = clampToSafeRect(mPos.x, mPos.y, hasBoss, V);
        drawChevronIndicator(mClamp.x, mClamp.y, mClamp.angle, 10.5, eq.IND_ELITE || '#A855F7', '#F3E8FF', false);
        purpleShown++;
      }
    }
    for (var eIdx = 0; eIdx < S.enemies.length && purpleShown < 4; eIdx++) {
      var e = S.enemies[eIdx];
      if (!e.isElite || e.hp <= 0) continue;
      var ePos = worldToScreen(e.x, e.y, camX, camY, totalZoom);
      if (!isOnScreen(ePos.x, ePos.y, 10)) {
        var eClamp = clampToSafeRect(ePos.x, ePos.y, hasBoss, V);
        drawChevronIndicator(eClamp.x, eClamp.y, eClamp.angle, 10.5, eq.IND_ELITE || '#A855F7', '#F3E8FF', false);
        purpleShown++;
      }
    }

    // 3. Nearest explosive red barrel ONLY when NO barrel is currently visible on screen
    if (S.barrels && S.barrels.length > 0) {
      var anyBarrelVisible = false;
      var nearestBarrel = null;
      var nearestDistSq = Infinity;
      for (var bi = 0; bi < S.barrels.length; bi++) {
        var bar = S.barrels[bi];
        if (!bar || bar.detonated) continue;
        var brPos = worldToScreen(bar.x, bar.y, camX, camY, totalZoom);
        if (isOnScreen(brPos.x, brPos.y, 8)) {
          anyBarrelVisible = true;
          break;
        }
        var dx = bar.x - camX;
        var dy = bar.y - camY;
        var dSq = dx * dx + dy * dy;
        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestBarrel = brPos;
        }
      }
      if (!anyBarrelVisible && nearestBarrel) {
        var brClamp = clampToSafeRect(nearestBarrel.x, nearestBarrel.y, hasBoss, V);
        drawChevronIndicator(
          brClamp.x,
          brClamp.y,
          brClamp.angle,
          9.5,
          eq.IND_BARREL_RED || '#DC2626',
          eq.IND_BARREL_YELLOW || '#EAB308',
          false
        );
      }
    }
  }

  function render() {
    if (!ctx || !DG.State.car) return;

    var S = DG.State;
    var V = DG.Config.VISUAL;
    var stage = DG.Arena.getStageConfig(S.currentStage);
    var theme = stage.theme || {};
    var car = S.car;
    var joy = DG.Input.joy;

    var nowTs = performance.now();
    var rdt = lastRenderTs > 0 ? Math.min(DG.Config.MAX_DT, Math.max(0, (nowTs - lastRenderTs) / 1000)) : 0.016;
    lastRenderTs = nowTs;
    if (S.mode === 'playing' && (!S.hitstop || S.hitstop <= 0)) {
      animTime += rdt;
    }

    var carSpeed = Math.hypot(car.vx, car.vy);
    if (S.mode === 'menu' || (S.elapsed === 0 && carSpeed < 1)) {
      camLeadX = 0;
      camLeadY = 0;
      camZoomMult = 1;
    } else if (S.mode === 'playing') {
      var leadDist = carSpeed > 10 ? Math.min(55, 48 * (carSpeed / Math.max(1, car.maxSpeed))) : 0;
      var targetLeadX = carSpeed > 10 ? (car.vx / carSpeed) * leadDist : 0;
      var targetLeadY = carSpeed > 10 ? (car.vy / carSpeed) * leadDist : 0;
      var leadLerp = 1 - Math.exp(-5.5 * rdt);
      camLeadX += (targetLeadX - camLeadX) * leadLerp;
      camLeadY += (targetLeadY - camLeadY) * leadLerp;

      var targetZoomMult = (car.isDrifting || car.nitroActive || car.driftBoostTimer > 0) ? 0.94 : 1.0;
      var zoomLerp = 1 - Math.exp(-4.5 * rdt);
      camZoomMult += (targetZoomMult - camZoomMult) * zoomLerp;
    }

    var totalZoom = zoom * camZoomMult;
    var camX = car.x + camLeadX;
    var camY = car.y + camLeadY;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Outer wasteland/factory yard backdrop outside arena perimeter
    ctx.fillStyle = theme.backdrop || V.BACKDROP;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    var sx = (Math.random() - 0.5) * S.shake;
    var sy = (Math.random() - 0.5) * S.shake;
    ctx.translate(W / 2 + sx, H / 2 + sy);
    ctx.scale(totalZoom, totalZoom);
    ctx.translate(-camX, -camY);

    drawArena();
    drawDecals(S, V);

    // Tire skid marks adapted for warm ochre ground
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var i = 0; i < S.skidMarks.length; i++) {
      var s = S.skidMarks[i];
      var isNitroMark = s.color && s.color.indexOf('14, 165, 233') !== -1;
      var alpha = Math.min(1, s.life / 2);
      if (isNitroMark) {
        ctx.globalAlpha = alpha * 0.72;
        ctx.lineWidth = (s.width || 4) + 1.5;
        ctx.strokeStyle = V.OIL_STAIN;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = alpha * 0.82;
        ctx.lineWidth = s.width || 4.5;
        ctx.strokeStyle = '#221B16';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // Boss telegraphs on ground before obstacles/units
    drawBossTelegraphs(S, V);

    // Indestructible concrete obstacle blocks
    drawObstacles(V, theme);

    // Explosive red barrels
    drawBarrels(S, V);

    // XP scrap gears / magnet drops
    for (var gIdx = 0; gIdx < S.gems.length; gIdx++) {
      var g = S.gems[gIdx];
      if (g.type === 'magnet') {
        drawMagnetDrop(g.x, g.y, V);
      } else {
        drawScrapGear(g.x, g.y, V);
      }
    }

    // Rocket & barrel explosions
    for (var exIdx = 0; exIdx < S.explosions.length; exIdx++) {
      var ex = S.explosions[exIdx];
      var maxL = ex.maxLife || 0.28;
      var tExp = 1 - Math.max(0, ex.life / maxL);
      var exR = ex.r * (0.35 + tExp * 0.72);
      var exAlpha = Math.min(0.88, (ex.life / maxL) * 0.95);
      ctx.fillStyle = 'rgba(234, 88, 12, ' + exAlpha.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, exR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 240, 138, ' + Math.min(0.85, exAlpha).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, exR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sharp expanding shockwave rings
    drawShockwaves(S, V);

    // Shooter laser telegraphs
    drawShooterLasers(S, V);

    // Enemies
    for (var eIdx = 0; eIdx < S.enemies.length; eIdx++) {
      drawEnemy(S.enemies[eIdx], car);
    }

    // Enemy projectiles
    drawEnemyProjectiles(S, V);

    // Bullets
    ctx.fillStyle = V.CAR_FLASH;
    ctx.strokeStyle = V.OUTLINE;
    ctx.lineWidth = 2;
    for (var bIdx = 0; bIdx < S.bullets.length; bIdx++) {
      var b = S.bullets[bIdx];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Rockets
    for (var rIdx = 0; rIdx < S.rockets.length; rIdx++) {
      var r = S.rockets[rIdx];
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.angle);
      ctx.fillStyle = V.ENEMY_STEEL_MID;
      ctx.fillRect(-7, -3, 14, 6);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(3, -3, 4, 6);
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-7, -3, 14, 6);
      ctx.restore();
    }

    drawCar();

    // Mechanical particles, sparks, gears/nuts/shards, casings, smoke & drift dust
    drawParticles(S, V, theme);

    // Floating combat texts with hard outline & shadow for high contrast on ochre ground
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (var tIdx = 0; tIdx < S.texts.length; tIdx++) {
      var t = S.texts[tIdx];
      ctx.globalAlpha = Math.max(0, t.life * 1.5);
      ctx.font = '900 ' + t.size + "px 'Impact', 'Arial Narrow', 'Arial Black', system-ui, sans-serif";
      ctx.fillStyle = V.OUTLINE;
      ctx.fillText(t.text, t.x + 2, t.y + 2);
      ctx.strokeStyle = V.OUTLINE;
      ctx.lineWidth = 4.2;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Screen-space speedlines during nitro / drift mini-boost
    drawSpeedlines(S, V);

    // Screen-space directional chevron indicators along safe viewport rect
    drawIndicators(S, V, camX, camY, totalZoom);

    // Screen-space virtual joystick
    drawJoystick(joy);
  }

  DG.Renderer = {
    init: init,
    resize: resize,
    getViewport: getViewport,
    render: render,
    drawCarPreview: drawCarPreview
  };
})(window.DG = window.DG || {});
