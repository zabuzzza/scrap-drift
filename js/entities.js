(function (DG) {
  'use strict';

  var State = {
    mode: 'menu', // menu | playing | paused | ended
    currentStage: 1,
    unlockedStage: 1,
    elapsed: 0,
    kills: 0,
    runScrap: 0,
    reviveUsed: false,
    rerollsUsed: 0,
    doubleScrapUsed: false,
    shake: 0,
    hitstop: 0,
    hitstopCd: 0,
    damageFlash: 0,
    bossSpawned: false,
    startedMoving: false,
    car: null,
    enemies: [],
    barrels: [],
    scorchMarks: [],
    decals: [],
    shockwaves: [],
    enemyProjectiles: [],
    bullets: [],
    rockets: [],
    explosions: [],
    gems: [],
    particles: [],
    skidMarks: [],
    texts: [],
    spawnTimer: 0,
    eliteTimer: 24,
    barrelSpawnTimer: 0,
    fireTimer: 0,
    rocketTimer: 0,
    sawAngle: 0,
    prevRearL: null,
    prevRearR: null,
    lastResult: null
  };

  function getGarageUpgrades() {
    var saved = (DG.Storage && typeof DG.Storage.get === 'function') ? DG.Storage.get() : null;
    var u = (saved && saved.upgrades) ? saved.upgrades : {};
    return {
      bumper: u.bumper || 0,
      armor: u.armor || 0,
      turret: u.turret || 0,
      engine: u.engine || 0,
      nitro: u.nitro || 0
    };
  }

  function getGarageBranch(id) {
    var G = DG.Config && DG.Config.GARAGE;
    if (!G || !G.branches) return null;
    for (var i = 0; i < G.branches.length; i++) {
      if (G.branches[i].id === id) return G.branches[i];
    }
    return null;
  }

  function createCar() {
    var C = DG.Config.CAR;
    var upg = getGarageUpgrades();
    var bBumper = getGarageBranch('bumper') || { ramDmgPerLvl: 0.12, kbPerLvl: 0.06 };
    var bArmor = getGarageBranch('armor') || { maxHpPerLvl: 18 };
    var bTurret = getGarageBranch('turret') || { turretDmgPerLvl: 0.12, fireRatePerLvl: 0.05 };
    var bEngine = getGarageBranch('engine') || { maxSpeedPerLvl: 0.04, accelPerLvl: 0.06 };
    var bNitro = getGarageBranch('nitro') || { maxNitroPerLvl: 0.14, nitroGainPerLvl: 0.12 };

    var maxHp = C.maxHp + bArmor.maxHpPerLvl * upg.armor;
    var maxSpeed = Math.round(C.maxSpeed * (1 + bEngine.maxSpeedPerLvl * upg.engine));
    var accel = Math.round(C.accel * (1 + bEngine.accelPerLvl * upg.engine));
    var maxNitro = Math.round(C.maxNitro * (1 + bNitro.maxNitroPerLvl * upg.nitro));
    var startNitro = Math.round(C.nitro * (1 + bNitro.maxNitroPerLvl * upg.nitro));
    var nitroGainMult = C.nitroGainMult * (1 + bNitro.nitroGainPerLvl * upg.nitro);
    var ramDmg = Math.round(C.ramDmg * (1 + bBumper.ramDmgPerLvl * upg.bumper));
    var kbMult = C.kbMult * (1 + bBumper.kbPerLvl * upg.bumper);
    var turretDmg = Math.round(C.turretDmg * (1 + bTurret.turretDmgPerLvl * upg.turret));
    var fireRate = C.fireRate / (1 + bTurret.fireRatePerLvl * upg.turret);

    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: C.startAngle,
      moveAngle: C.startAngle,
      turretAngle: C.startAngle,
      steerVisual: 0,
      driftSlip: 0,
      driftDir: 0,
      driftTime: 0,
      driftStraightTime: 0,
      driftBoostTimer: 0,
      driftCombo: 0,
      driftComboHoldTimer: 0,
      wasDrifting: false,
      hp: maxHp,
      maxHp: maxHp,
      maxSpeed: maxSpeed,
      accel: accel,
      turnSpeed: C.turnSpeed,
      isDrifting: false,
      isBraking: false,
      nitro: startNitro,
      maxNitro: maxNitro,
      nitroActive: false,
      nitroGainMult: nitroGainMult,
      lvl: C.lvl,
      xp: C.xp,
      nextXp: C.nextXp,
      pickupR: C.pickupR,
      invuln: 0,
      ramDmg: ramDmg,
      kbMult: kbMult,
      bumperLvl: C.bumperLvl,
      saws: C.saws,
      sawDmg: C.sawDmg,
      turretDmg: turretDmg,
      fireRate: fireRate,
      multishot: C.multishot,
      rocketLvl: C.rocketLvl,
      muzzleFlash: 0,
      visualBonus: upg
    };
  }

  function trimRing(arr, maxLen) {
    if (arr.length > maxLen) {
      arr.splice(0, arr.length - maxLen);
    }
  }

  function triggerHitstop(duration, force) {
    var V = DG.Config.VISUAL;
    var maxDur = V.HITSTOP_MAX || 0.075;
    if (!force && State.hitstopCd > 0) return;
    var clamped = Math.min(maxDur, Math.max(0, duration || 0));
    if (clamped <= 0) return;
    State.hitstop = Math.min(maxDur, Math.max(State.hitstop, clamped));
    State.hitstopCd = V.HITSTOP_COOLDOWN || 0.14;
  }

  function addDecal(x, y, r, type, angle, nx, ny) {
    var V = DG.Config.VISUAL;
    var maxD = V.MAX_DECALS || 55;
    var life = type === 'oil'
      ? (V.DECAL_OIL_LIFE || 22)
      : (type === 'slam' ? (V.DECAL_SLAM_LIFE || 16) : (V.DECAL_SCORCH_LIFE || 18));
    State.decals.push({
      x: x,
      y: y,
      r: r,
      type: type || 'oil',
      life: life,
      maxLife: life,
      seed: Math.random() * 100,
      angle: angle || (Math.random() * Math.PI * 2),
      nx: nx || 0,
      ny: ny || 0
    });
    trimRing(State.decals, maxD);
  }

  function addShockwave(x, y, maxR, color, duration, width) {
    var V = DG.Config.VISUAL;
    var life = duration || 0.28;
    State.shockwaves.push({
      x: x,
      y: y,
      r: Math.max(8, maxR * 0.18),
      maxR: maxR,
      life: life,
      maxLife: life,
      color: color || '#F97316',
      width: width || 4
    });
    trimRing(State.shockwaves, V.MAX_SHOCKWAVES || 16);
  }

  function addParticles(x, y, color, count, speedMin, speedMax, size, isDust) {
    if (count === undefined) count = 6;
    if (speedMin === undefined) speedMin = 40;
    if (speedMax === undefined) speedMax = 160;
    if (size === undefined) size = 3;

    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = speedMin + Math.random() * (speedMax - speedMin);
      var maxLife = isDust ? 0.56 : 0.45;
      State.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: (isDust ? 0.34 : 0.25) + Math.random() * (isDust ? 0.22 : 0.2),
        maxLife: maxLife,
        color: color,
        r: (isDust ? 2.4 : 1.5) + Math.random() * size,
        isDust: Boolean(isDust)
      });
    }
    trimRing(State.particles, DG.Config.VISUAL.MAX_PARTICLES || 180);
  }

  function addSparkParticles(x, y, color, count, speedMin, speedMax, size, dirAngle, spread) {
    if (count === undefined) count = 6;
    if (speedMin === undefined) speedMin = 110;
    if (speedMax === undefined) speedMax = 280;
    if (size === undefined) size = 2.4;
    var hasDir = typeof dirAngle === 'number';
    var sp = typeof spread === 'number' ? spread : 0.9;

    for (var i = 0; i < count; i++) {
      var a = hasDir
        ? (dirAngle + (Math.random() - 0.5) * sp * 2)
        : (Math.random() * Math.PI * 2);
      var s = speedMin + Math.random() * (speedMax - speedMin);
      var life = 0.16 + Math.random() * 0.16;
      State.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life,
        maxLife: life,
        color: color || '#FEF08A',
        r: size,
        kind: 'spark'
      });
    }
    trimRing(State.particles, DG.Config.VISUAL.MAX_PARTICLES || 180);
  }

  function addDebrisParticles(x, y, color, count, isBoss) {
    var V = DG.Config.VISUAL;
    var eq = V.EQUIP || {};
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = (isBoss ? 110 : 75) + Math.random() * (isBoss ? 240 : 170);
      var roll = Math.random();
      var kind = roll < 0.34 ? 'gear' : (roll < 0.6 ? 'nut' : 'shard');
      var life = (isBoss ? 0.62 : 0.44) + Math.random() * 0.32;
      State.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life,
        maxLife: life,
        color: (i % 3 === 0) ? (color || eq.DEBRIS_METAL || '#94A3B8') : (i % 2 === 0 ? (eq.DEBRIS_METAL || '#94A3B8') : (eq.DEBRIS_DARK || '#475569')),
        r: (isBoss ? 4.8 : 3.2) + Math.random() * (isBoss ? 3.5 : 2.5),
        kind: kind,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 11)
      });
    }
    trimRing(State.particles, V.MAX_PARTICLES || 180);
  }

  function addSmokeParticles(x, y, color, count, speedMin, speedMax, size) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = speedMin + Math.random() * (speedMax - speedMin);
      var life = 0.42 + Math.random() * 0.36;
      State.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 14,
        life: life,
        maxLife: life,
        color: color || '#52525B',
        r: size + Math.random() * 2.5,
        kind: 'smoke'
      });
    }
    trimRing(State.particles, DG.Config.VISUAL.MAX_PARTICLES || 180);
  }

  function addShellCasing(x, y, ejectAngle) {
    var eq = DG.Config.VISUAL.EQUIP || {};
    var a = ejectAngle + (Math.random() - 0.5) * 0.55;
    var s = 85 + Math.random() * 70;
    var life = 0.34 + Math.random() * 0.14;
    State.particles.push({
      x: x,
      y: y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: life,
      maxLife: life,
      color: eq.CASING_BRASS || '#EAB308',
      r: 2.2,
      kind: 'casing',
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 10)
    });
    trimRing(State.particles, DG.Config.VISUAL.MAX_PARTICLES || 180);
  }

  function addFloatingText(x, y, text, color, size) {
    if (color === undefined) color = '#fff';
    if (size === undefined) size = 14;
    State.texts.push({ x: x, y: y, text: text, color: color, size: size, life: 0.65 });
  }

  function spawnEnemy(type, overridePos) {
    var vp = DG.Renderer.getViewport();
    var spec = DG.Config.ENEMIES[type] || DG.Config.ENEMIES.normal;
    var stage = DG.Arena.getStageConfig(State.currentStage);
    var pos = overridePos || DG.Arena.getSpawnPoint(State.car, vp, spec.r);
    var scale = 1 + State.elapsed / DG.Config.ENEMY_SCALE_DIVISOR;
    var baseHp = type === 'boss' ? (stage.bossHp || spec.hp) : Math.round(spec.hp * scale * (stage.enemyHpMult || 1));
    var speed = type === 'boss'
      ? (stage.bossSpeed || spec.speed)
      : (type === 'normal' ? (spec.speedMin + Math.random() * spec.speedRand) : spec.speed);
    var facing = State.car ? Math.atan2(State.car.y - pos.y, State.car.x - pos.x) : 0;

    var enemy = {
      type: type,
      vx: 0,
      vy: 0,
      flash: 0,
      ramCd: 0,
      bowlCd: 0,
      sawCd: 0,
      slamCd: 0,
      avoidTimer: 0,
      avoidSide: Math.random() < 0.5 ? 1 : -1,
      bowlingTimer: 0,
      facingAngle: facing,
      x: pos.x,
      y: pos.y,
      r: spec.r,
      hp: baseHp,
      maxHp: baseHp,
      speed: speed,
      dmg: spec.dmg,
      color: spec.color,
      xp: spec.xp
    };

    if (spec.isBoss) {
      enemy.isBoss = true;
      enemy.bossState = 'chase';
      enemy.attackCd = DG.Config.BOSS_ATTACKS.firstDelay;
      enemy.stateTimer = 0;
      enemy.nextAttack = 'charge';
      enemy.chargeAngle = facing;
      addFloatingText(State.car.x, State.car.y - 68, DG.t('float.boss'), '#f43f5e', 20);
      State.shake = 12;
      if (DG.Audio) DG.Audio.playBossSpawn();
    } else if (spec.isElite) {
      enemy.isElite = true;
    } else if (spec.isShooter) {
      enemy.isShooter = true;
      enemy.aiState = 'move';
      enemy.aimTimer = 0;
      enemy.aimLocked = false;
      enemy.aimAngle = facing;
      enemy.fireCd = 0.7 + Math.random() * 0.7;
      enemy.laserEndX = pos.x;
      enemy.laserEndY = pos.y;
    }

    State.enemies.push(enemy);
  }

  function spawnNormalPack(count) {
    var spec = DG.Config.ENEMIES.normal;
    var vp = DG.Renderer.getViewport();
    var center = DG.Arena.getSpawnPoint(State.car, vp, spec.r);
    var spread = DG.Config.EARLY_PACK_SPREAD || 44;

    for (var i = 0; i < count; i++) {
      if (State.enemies.length >= DG.Config.MAX_ENEMIES) break;
      var pos = { x: center.x, y: center.y };
      if (i > 0) {
        var ang = (i / Math.max(1, count - 1)) * Math.PI * 2 + Math.random() * 0.8;
        var dist = 24 + Math.random() * (spread - 24);
        pos.x += Math.cos(ang) * dist;
        pos.y += Math.sin(ang) * dist;
        DG.Arena.clampCircle(pos, spec.r);
      }
      spawnEnemy('normal', pos);
    }
  }

  function damageEnemy(e, dmg, color) {
    if (color === undefined) color = '#fef08a';
    if (e.hp <= 0) return;

    e.hp -= dmg;
    e.flash = 0.09;
    addFloatingText(e.x + (Math.random() - 0.5) * 16, e.y - e.r, Math.round(dmg), color, dmg > 35 ? 16 : 13);

    if (e.hp <= 0) {
      var V = DG.Config.VISUAL;
      State.kills++;
      var rewards = (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.scrapRewards) ? DG.Config.GARAGE.scrapRewards : null;
      var scrapGain = rewards ? (rewards[e.type] || 1) : 1;
      State.runScrap += scrapGain;
      if (DG.Audio) DG.Audio.playEnemyDeath(e.isBoss ? 'boss' : (e.isElite ? 'elite' : 'normal'));
      addDecal(e.x, e.y, e.isBoss ? 56 : (e.isElite ? 32 : 15 + Math.random() * 9), 'oil');
      addParticles(e.x, e.y, e.color, e.isBoss ? 22 : 6, 60, 220, 3.2);
      addSparkParticles(e.x, e.y, '#FEF08A', e.isBoss ? 18 : (e.isElite ? 10 : 5), 110, 290, 2.4);
      addDebrisParticles(e.x, e.y, e.color, e.isBoss ? 20 : (e.isElite ? 9 : 4), Boolean(e.isBoss));

      if (e.isBoss) {
        addShockwave(e.x, e.y, 175, '#F43F5E', 0.44, 6.5);
        addShockwave(e.x, e.y, 118, '#FEF08A', 0.3, 4);
        triggerHitstop(V.HITSTOP_BOSS, true);
      } else if (e.isElite) {
        addShockwave(e.x, e.y, 92, '#A855F7', 0.3, 4.5);
        triggerHitstop(V.HITSTOP_ELITE, false);
      }

      var gem = {
        x: e.x,
        y: e.y,
        val: e.xp,
        type: e.isElite ? 'magnet' : 'xp',
        magnetized: false
      };
      DG.Arena.clampCircle(gem, gem.type === 'magnet' ? 9 : 5);
      State.gems.push(gem);
      if (e.isBoss) {
        State.enemyProjectiles.length = 0;
        DG.Game.endGame(true);
      }
    }
  }

  function spawnBarrel() {
    var B = DG.Config.BARREL;
    if (State.barrels.length >= B.maxCount) return false;
    var pos = DG.Arena.getBarrelSpawnPoint(State.car, State.barrels);
    if (!pos) return false;
    State.barrels.push({
      x: pos.x,
      y: pos.y,
      r: B.radius,
      primed: false,
      fuseTimer: 0,
      detonated: false
    });
    return true;
  }

  function primeBarrel(barrel) {
    if (!barrel || barrel.detonated || barrel.primed) return;
    var B = DG.Config.BARREL;
    barrel.primed = true;
    barrel.fuseTimer = B.chainDelayMin + Math.random() * (B.chainDelayMax - B.chainDelayMin);
  }

  function detonateBarrel(barrel) {
    if (!barrel || barrel.detonated) return;
    barrel.detonated = true;

    var idx = State.barrels.indexOf(barrel);
    if (idx !== -1) {
      State.barrels.splice(idx, 1);
    }

    var B = DG.Config.BARREL;
    var expR = B.explosionRadius;
    State.explosions.push({
      x: barrel.x,
      y: barrel.y,
      r: expR,
      life: 0.34,
      maxLife: 0.34,
      isBarrel: true
    });

    addDecal(barrel.x, barrel.y, 44 + Math.random() * 14, 'scorch');
    addShockwave(barrel.x, barrel.y, expR * 0.98, '#F97316', 0.34, 6);
    addShockwave(barrel.x, barrel.y, expR * 0.66, '#FEF08A', 0.24, 4);

    State.shake = Math.min(11, Math.max(State.shake, 7.5));
    if (DG.Audio) DG.Audio.playExplosion(true);
    addParticles(barrel.x, barrel.y, '#f97316', 14, 70, 240, 4.2);
    addSparkParticles(barrel.x, barrel.y, '#FEF08A', 14, 150, 350, 2.8);
    addDebrisParticles(barrel.x, barrel.y, '#DC2626', 8, false);
    addSmokeParticles(barrel.x, barrel.y, '#2A231D', 6, 30, 105, 5.2);
    addFloatingText(barrel.x, barrel.y - 24, DG.t('float.boom'), '#f97316', 18);

    var hitAnyEnemy = false;
    var dmgScale = 1 + State.elapsed / 120;
    for (var i = 0; i < State.enemies.length; i++) {
      var e = State.enemies[i];
      if (e.hp <= 0) continue;
      var dx = e.x - barrel.x;
      var dy = e.y - barrel.y;
      var dist = Math.hypot(dx, dy);
      if (dist < expR + e.r) {
        hitAnyEnemy = true;
        var falloff = Math.max(0.45, 1 - (dist / (expR + e.r)) * 0.45);
        var dmg = B.baseDamage * dmgScale * (e.isBoss ? B.bossDmgMult : 1) * falloff;
        var push = B.knockback * falloff * (e.isBoss ? 0.35 : 1);
        var nx = dist > 0.01 ? dx / dist : Math.cos(i);
        var ny = dist > 0.01 ? dy / dist : Math.sin(i);
        e.vx += nx * push;
        e.vy += ny * push;
        e.bowlingTimer = e.isBoss ? 0.25 : 0.55;
        damageEnemy(e, dmg, '#f97316');
        if (State.mode === 'ended') return;
      }
    }
    if (hitAnyEnemy) {
      triggerHitstop(DG.Config.VISUAL.HITSTOP_BARREL, false);
    }

    for (var j = 0; j < State.barrels.length; j++) {
      var other = State.barrels[j];
      if (!other || other.detonated) continue;
      if (Math.hypot(other.x - barrel.x, other.y - barrel.y) < expR + other.r) {
        primeBarrel(other);
      }
    }
  }

  function updateBarrels(dt) {
    var B = DG.Config.BARREL;
    var car = State.car;

    State.barrelSpawnTimer -= dt;
    if (State.barrelSpawnTimer <= 0) {
      State.barrelSpawnTimer = B.spawnInterval;
      spawnBarrel();
    }

    var carFx = car ? Math.cos(car.angle) : 1;
    var carFy = car ? Math.sin(car.angle) : 0;
    var tailX = car ? car.x - carFx * 15 : 0;
    var tailY = car ? car.y - carFy * 15 : 0;

    for (var i = State.barrels.length - 1; i >= 0; i--) {
      var bar = State.barrels[i];
      if (!bar || bar.detonated) continue;

      var bodyTouch = car && Math.hypot(car.x - bar.x, car.y - bar.y) < DG.Config.ARENA.CAR_RADIUS + bar.r;
      var tailTouch = car && car.isDrifting && Math.hypot(tailX - bar.x, tailY - bar.y) < bar.r + 22;
      if (bodyTouch || tailTouch) {
        detonateBarrel(bar);
        if (State.mode === 'ended') return;
        continue;
      }

      if (bar.primed) {
        bar.fuseTimer -= dt;
        if (bar.fuseTimer <= 0) {
          detonateBarrel(bar);
          if (State.mode === 'ended') return;
        }
      }
    }
  }

  function triggerNitro() {
    if (State.mode !== 'playing' || !State.car) return;
    if (!State.car.nitroActive && State.car.nitro >= DG.Config.CAR.nitroMinTrigger) {
      State.car.nitroActive = true;
      State.shake = Math.max(State.shake, 5);
      addFloatingText(State.car.x, State.car.y - 34, DG.t('float.nitro'), '#38bdf8', 16);
      if (DG.Audio) DG.Audio.playNitroStart();
    }
  }

  function reviveCar() {
    var car = State.car;
    if (!car) return false;
    var adCfg = (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.ads)
      ? DG.Config.GARAGE.ads
      : { reviveHpRatio: 0.5, reviveInvuln: 2.5, revivePushRadius: 260, revivePushForce: 540 };

    car.hp = Math.max(1, Math.round(car.maxHp * (adCfg.reviveHpRatio || 0.5)));
    car.invuln = adCfg.reviveInvuln || 2.5;
    State.damageFlash = 0;
    State.shake = 10;
    State.enemyProjectiles.length = 0;

    var pushR = adCfg.revivePushRadius || 260;
    var pushF = adCfg.revivePushForce || 540;
    for (var i = 0; i < State.enemies.length; i++) {
      var e = State.enemies[i];
      if (!e || e.hp <= 0) continue;
      var dx = e.x - car.x;
      var dy = e.y - car.y;
      var dist = Math.hypot(dx, dy);
      if (dist < pushR) {
        var nx = dist > 0.01 ? dx / dist : Math.cos(i);
        var ny = dist > 0.01 ? dy / dist : Math.sin(i);
        var falloff = Math.max(0.45, 1 - dist / pushR);
        var force = pushF * falloff * (e.isBoss ? 0.35 : 1);
        e.vx += nx * force;
        e.vy += ny * force;
        e.bowlingTimer = e.isBoss ? 0.25 : 0.4;
      }
    }

    addShockwave(car.x, car.y, pushR * 0.9, '#EAB308', 0.42, 6);
    addShockwave(car.x, car.y, pushR * 0.58, '#FEF08A', 0.28, 4);
    addSparkParticles(car.x, car.y, '#FEF08A', 18, 120, 320, 2.8);
    addParticles(car.x, car.y, '#EAB308', 12, 70, 220, 3.6);
    addFloatingText(car.x, car.y - 44, DG.t('float.revive'), '#EAB308', 19);
    return true;
  }

  function reset() {
    State.mode = 'playing';
    State.elapsed = 0;
    State.kills = 0;
    State.runScrap = 0;
    State.reviveUsed = false;
    State.rerollsUsed = 0;
    State.doubleScrapUsed = false;
    State.shake = 0;
    State.hitstop = 0;
    State.hitstopCd = 0;
    State.damageFlash = 0;
    State.bossSpawned = false;
    State.spawnTimer = 0;
    State.eliteTimer = DG.Config.ELITE_FIRST_TIME;
    State.barrelSpawnTimer = DG.Config.BARREL.spawnInterval;
    State.fireTimer = 0;
    State.rocketTimer = 0;
    State.prevRearL = null;
    State.prevRearR = null;
    State.lastResult = null;

    State.car = createCar();
    State.enemies = [];
    State.barrels = [];
    State.scorchMarks = [];
    State.decals = [];
    State.shockwaves = [];
    State.enemyProjectiles = [];
    State.bullets = [];
    State.rockets = [];
    State.explosions = [];
    State.gems = [];
    State.particles = [];
    State.skidMarks = [];
    State.texts = [];

    for (var b = 0; b < DG.Config.BARREL.initialCount; b++) {
      spawnBarrel();
    }

    spawnNormalPack(3);
    spawnNormalPack(3);
  }

  function updateCar(dt) {
    var car = State.car;
    var C = DG.Config.CAR;

    if (State.shake > 0) State.shake = Math.max(0, State.shake - dt * 30);
    if (car.invuln > 0) car.invuln -= dt;
    if (car.muzzleFlash > 0) car.muzzleFlash -= dt;
    if (car.driftBoostTimer > 0) car.driftBoostTimer = Math.max(0, car.driftBoostTimer - dt);

    var move = DG.Input.getMoveVector();
    var hasInput = move.active;
    var driftHeld = DG.Input.isDriftHeld();
    var isBraking = driftHeld && !hasInput;

    if (car.nitroActive) {
      car.nitro -= dt * C.nitroDrainRate;
      if (car.nitro <= 0) {
        car.nitro = 0;
        car.nitroActive = false;
      }
    }

    var speedBefore = Math.hypot(car.vx, car.vy);
    if (speedBefore > 12) {
      car.moveAngle = Math.atan2(car.vy, car.vx);
    }

    var speed = speedBefore;
    var targetAngle = car.moveAngle;
    var diff = 0;

    if (isBraking && !car.nitroActive) {
      speed = speedBefore * Math.pow(C.brakeForwardDecay, dt);
      if (speed < 8) speed = 0;
      car.driftSlip *= Math.pow(0.001, dt);
      if (Math.abs(car.driftSlip) < 0.01) car.driftSlip = 0;
      car.driftDir = 0;
      car.driftTime = 0;
      car.driftStraightTime = 0;
      car.isDrifting = false;
      car.steerVisual *= Math.pow(0.01, dt);
    } else if (driftHeld && hasInput && speedBefore > C.driftMinSpeed) {
      targetAngle = Math.atan2(move.y, move.x);
      diff = DG.normalizeAngle(targetAngle - car.moveAngle);
      var driftTurnRate = car.turnSpeed * C.driftTurnMult;
      car.moveAngle = DG.normalizeAngle(
        car.moveAngle + Math.sign(diff) * Math.min(Math.abs(diff), driftTurnRate * dt)
      );

      if (Math.abs(diff) > 0.07) {
        car.driftDir = diff > 0 ? 1 : -1;
        car.driftStraightTime = 0;
      } else {
        car.driftStraightTime += dt;
      }

      var targetSlip = 0;
      if (car.driftDir !== 0 && car.driftStraightTime < C.driftStraightHold) {
        targetSlip = car.driftDir * C.driftMaxSlip;
      } else if (Math.abs(car.driftSlip) < 0.03) {
        car.driftDir = 0;
      }

      var slipLerp = targetSlip === 0 ? 2.4 : C.driftSlipLerp;
      car.driftSlip += (targetSlip - car.driftSlip) * Math.min(1, dt * slipLerp);

      var driftTopSpeed = car.maxSpeed * (
        car.nitroActive
          ? C.nitroSpeedMult
          : (car.driftBoostTimer > 0 ? C.driftBoostSpeedMult : 1)
      );
      var targetDriftSpeed = (car.nitroActive || car.driftBoostTimer > 0)
        ? driftTopSpeed
        : (car.maxSpeed * C.driftSpeedRetention);
      var driftAccel = car.accel * (car.nitroActive ? C.nitroAccelMult : 1.15);

      if (speedBefore < targetDriftSpeed) {
        speed = Math.min(targetDriftSpeed, speedBefore + driftAccel * dt);
      } else {
        speed = Math.max(targetDriftSpeed, speedBefore - car.accel * 0.45 * dt);
      }

      car.steerVisual = Math.max(-1, Math.min(1, diff * 1.8 - car.driftSlip * 0.65));
      car.isDrifting = true;
      car.driftTime += dt;
      car.driftComboHoldTimer = C.driftComboHold;
    } else {
      var boostTriggered = false;
      if (car.wasDrifting && !driftHeld && car.driftTime >= C.driftBoostMinTime && hasInput) {
        car.driftBoostTimer = C.driftBoostDuration;
        boostTriggered = true;
        var bfx = Math.cos(car.angle);
        var bfy = Math.sin(car.angle);
        addParticles(car.x - bfx * 24, car.y - bfy * 24, '#fef08a', 8, 60, 180, 3.4);
        addParticles(car.x - bfx * 24, car.y - bfy * 24, '#f97316', 8, 50, 160, 3.8);
        State.shake = Math.max(State.shake, 4.2);
        addFloatingText(car.x, car.y - 34, DG.t('float.boost'), '#facc15', 16);
        if (DG.Audio) DG.Audio.playDriftBoost();
      }

      car.driftTime = 0;
      car.driftStraightTime = 0;
      car.isDrifting = false;

      var speedMult = car.nitroActive
        ? (car.driftBoostTimer > 0 ? C.nitroSpeedMult * 1.06 : C.nitroSpeedMult)
        : (car.driftBoostTimer > 0 ? C.driftBoostSpeedMult : 1);
      var topSpeed = car.maxSpeed * speedMult;
      var accelEff = car.accel * (car.nitroActive ? C.nitroAccelMult : (car.driftBoostTimer > 0 ? 1.65 : 1));

      if (hasInput) {
        targetAngle = Math.atan2(move.y, move.x);
        diff = DG.normalizeAngle(targetAngle - car.moveAngle);
        car.steerVisual = Math.max(-1, Math.min(1, diff * 1.8));
        var turnRate = car.turnSpeed * (
          speedBefore < 65 ? 1.35 : (0.85 + 0.25 * Math.min(1, speedBefore / 200))
        );
        car.moveAngle = DG.normalizeAngle(
          car.moveAngle + Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt)
        );

        if (boostTriggered) {
          speed = Math.max(speedBefore, car.maxSpeed * C.driftBoostSpeedMult * 0.92);
        } else if (speedBefore <= topSpeed) {
          speed = Math.min(topSpeed, speedBefore + accelEff * dt);
        } else {
          speed = Math.max(topSpeed, speedBefore - car.accel * 0.75 * dt);
        }
      } else {
        car.steerVisual *= Math.pow(0.01, dt);
        if (car.nitroActive) {
          speed = Math.min(topSpeed, speedBefore + accelEff * dt);
        } else {
          speed = speedBefore * Math.pow(0.12, dt);
          if (speed < 4) speed = 0;
        }
      }

      car.driftSlip += (0 - car.driftSlip) * Math.min(1, dt * C.driftSlipReturnLerp);
      if (Math.abs(car.driftSlip) < 0.008) {
        car.driftSlip = 0;
        car.driftDir = 0;
      }
    }

    if (!car.isDrifting && car.driftComboHoldTimer > 0) {
      car.driftComboHoldTimer -= dt;
      if (car.driftComboHoldTimer <= 0) {
        car.driftComboHoldTimer = 0;
        car.driftCombo = 0;
      }
    }
    car.wasDrifting = car.isDrifting;

    car.vx = Math.cos(car.moveAngle) * speed;
    car.vy = Math.sin(car.moveAngle) * speed;
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    DG.Arena.resolveCarWalls(car);

    speed = Math.hypot(car.vx, car.vy);
    if (speed > 12) {
      car.moveAngle = Math.atan2(car.vy, car.vx);
    }
    car.angle = DG.normalizeAngle(car.moveAngle + car.driftSlip);
    car.isBraking = isBraking && speed > 15;

    var fx = Math.cos(car.angle);
    var fy = Math.sin(car.angle);
    var rx = -fy;
    var ry = fx;

    var rearX = car.x - fx * 12;
    var rearY = car.y - fy * 12;
    var rl = { x: rearX - rx * 13.25, y: rearY - ry * 13.25 };
    var rr = { x: rearX + rx * 13.25, y: rearY + ry * 13.25 };

    if (car.isDrifting || car.nitroActive || (isBraking && speed > 65)) {
      if (car.isDrifting) {
        var gainRate = C.nitroGainRate * car.nitroGainMult * C.driftNitroMult;
        car.nitro = Math.min(car.maxNitro, car.nitro + dt * gainRate);
      }
      if (State.prevRearL && State.prevRearR &&
          Math.hypot(rl.x - State.prevRearL.x, rl.y - State.prevRearL.y) < 65 &&
          Math.hypot(rr.x - State.prevRearR.x, rr.y - State.prevRearR.y) < 65) {
        var markColor = car.nitroActive
          ? 'rgba(14, 165, 233, 0.5)'
          : (car.isDrifting ? 'rgba(11, 13, 18, 0.78)' : 'rgba(11, 13, 18, 0.55)');
        var markWidth = (car.isDrifting && !car.nitroActive) ? 7.0 : 5.5;
        State.skidMarks.push({
          x1: State.prevRearL.x, y1: State.prevRearL.y,
          x2: rl.x, y2: rl.y,
          life: 4.8, color: markColor, width: markWidth
        });
        State.skidMarks.push({
          x1: State.prevRearR.x, y1: State.prevRearR.y,
          x2: rr.x, y2: rr.y,
          life: 4.8, color: markColor, width: markWidth
        });
        if (State.skidMarks.length > DG.Config.MAX_SKID_MARKS) {
          State.skidMarks.splice(0, 2);
        }
      }

      if (car.isDrifting) {
        var outerWheel = car.driftDir >= 0 ? rl : rr;
        var innerWheel = car.driftDir >= 0 ? rr : rl;
        addParticles(outerWheel.x, outerWheel.y, 'rgba(241, 245, 249, 0.8)', 2, 18, 65, 4.5, true);
        if (Math.random() < 0.7) {
          addParticles(innerWheel.x, innerWheel.y, 'rgba(241, 245, 249, 0.8)', 1, 12, 48, 3.8, true);
        }
        if (Math.random() < 0.42) {
          addSparkParticles(
            outerWheel.x,
            outerWheel.y,
            Math.random() < 0.5 ? '#FEF08A' : '#F97316',
            2,
            110,
            235,
            2.2,
            car.moveAngle + Math.PI,
            0.55
          );
        }
      } else if (Math.random() < 0.65) {
        var smokeCol = car.nitroActive ? '#38bdf8' : 'rgba(241, 245, 249, 0.8)';
        addParticles(rl.x, rl.y, smokeCol, 1, 10, 45, 4, !car.nitroActive);
        addParticles(rr.x, rr.y, smokeCol, 1, 10, 45, 4, !car.nitroActive);
      }
    }
    State.prevRearL = rl;
    State.prevRearR = rr;

    if (car.nitroActive || car.driftBoostTimer > 0) {
      var flameCol = car.nitroActive
        ? (Math.random() < 0.5 ? '#f97316' : '#38bdf8')
        : (Math.random() < 0.5 ? '#fef08a' : '#f97316');
      addParticles(
        car.x - fx * 24,
        car.y - fy * 24,
        flameCol,
        car.nitroActive ? 2 : 1,
        40,
        120,
        car.nitroActive ? 4 : 3
      );
    }

    // Engine smoke & sparks when car HP is low
    var hpRatio = car.maxHp > 0 ? car.hp / car.maxHp : 1;
    if (hpRatio < 0.5) {
      var hoodX = car.x + fx * 14 + (Math.random() - 0.5) * 6;
      var hoodY = car.y + fy * 14 + (Math.random() - 0.5) * 6;
      var eq = DG.Config.VISUAL.EQUIP || {};
      if (hpRatio < 0.25) {
        if (Math.random() < 0.42) {
          addSmokeParticles(hoodX, hoodY, eq.SMOKE_DARK || '#1E1B18', 1, 15, 48, 4.6);
        }
        if (Math.random() < 0.16) {
          addSparkParticles(hoodX, hoodY, Math.random() < 0.5 ? '#F97316' : '#FEF08A', 2, 70, 175, 2.0, car.moveAngle + Math.PI, 0.9);
        }
      } else if (Math.random() < 0.25) {
        addSmokeParticles(hoodX, hoodY, eq.SMOKE_LIGHT || '#52525B', 1, 14, 42, 4.0);
      }
    }

    return { fx: fx, fy: fy, rx: rx, ry: ry, speed: speed };
  }

  function countActiveShooters() {
    var count = 0;
    for (var i = 0; i < State.enemies.length; i++) {
      if (State.enemies[i].isShooter && State.enemies[i].hp > 0) count++;
    }
    return count;
  }

  function updateSpawns(dt) {
    var stage = DG.Arena.getStageConfig(State.currentStage);
    var rateMult = stage.spawnRateMult || 1;

    State.spawnTimer -= dt;
    if (State.spawnTimer <= 0 && State.enemies.length < DG.Config.MAX_ENEMIES) {
      State.spawnTimer = Math.max(
        DG.Config.SPAWN_MIN_INTERVAL,
        (DG.Config.SPAWN_BASE_INTERVAL - State.elapsed * DG.Config.SPAWN_ACCEL_PER_SEC) / rateMult
      );

      var type = 'normal';
      if (State.elapsed >= DG.Config.SHOOTER_SPAWN_TIME &&
          countActiveShooters() < (stage.maxShooters || 3) &&
          Math.random() < (stage.shooterChance || 0.16)) {
        type = 'shooter';
      } else if (State.elapsed > DG.Config.FAST_SPAWN_TIME && Math.random() < DG.Config.FAST_SPAWN_CHANCE) {
        type = 'fast';
      }
      if (type === 'normal' && State.elapsed < DG.Config.EARLY_PACK_TIME) {
        var minP = DG.Config.EARLY_PACK_MIN || 2;
        var maxP = DG.Config.EARLY_PACK_MAX || 3;
        var packSize = minP + Math.floor(Math.random() * (maxP - minP + 1));
        spawnNormalPack(packSize);
        State.spawnTimer *= 1.8;
      } else {
        spawnEnemy(type);
      }
    }

    State.eliteTimer -= dt;
    if (State.eliteTimer <= 0) {
      State.eliteTimer = DG.Config.ELITE_INTERVAL;
      spawnEnemy('elite');
    }
  }

  function fireEnemyProjectile(x, y, angle, speed, radius, dmg, life) {
    State.enemyProjectiles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: radius,
      dmg: dmg,
      life: life,
      angle: angle
    });
  }

  function steerAroundObstacle(e, hit, desiredDx, desiredDy) {
    if (!hit || !hit.isObstacle || !hit.rect) return;
    if (e.avoidTimer <= 0) {
      var rect = hit.rect;
      if (Math.abs(hit.ny) > Math.abs(hit.nx)) {
        // Hit top/bottom face: pick shorter horizontal way around
        var distLeft = Math.abs(e.x - rect.left);
        var distRight = Math.abs(rect.right - e.x);
        var horizDir = distRight < distLeft ? 1 : -1;
        // Tangent vector (tx = -ny, ty = nx)
        e.avoidSide = (-hit.ny * horizDir >= 0) ? 1 : -1;
      } else {
        // Hit left/right face: pick shorter vertical way around
        var distTop = Math.abs(e.y - rect.top);
        var distBottom = Math.abs(rect.bottom - e.y);
        var vertDir = distBottom < distTop ? 1 : -1;
        e.avoidSide = (hit.nx * vertDir >= 0) ? 1 : -1;
      }
      if (desiredDx !== undefined && desiredDy !== undefined) {
        // Keep a deterministic non-zero side if symmetric
        if (!e.avoidSide) e.avoidSide = 1;
      }
    }
    e.avoidTimer = 0.35;
  }

  function applyObstacleTangent(e, moveX, moveY, distToCar) {
    if (e.avoidTimer > 0) {
      var tx = -moveY * e.avoidSide;
      var ty = moveX * e.avoidSide;
      var blend = distToCar < 120 ? 0.55 : 0.85;
      var rx = moveX * (1 - blend) + tx * blend;
      var ry = moveY * (1 - blend) + ty * blend;
      var len = Math.hypot(rx, ry) || 1;
      return { x: rx / len, y: ry / len };
    }
    return { x: moveX, y: moveY };
  }

  function updateShooterBehavior(e, dt, car, dx, dy, dist) {
    var S_CFG = DG.Config.SHOOTER;
    var toCarAngle = Math.atan2(dy, dx);
    if (e.fireCd > 0) e.fireCd -= dt;

    if (e.bowlingTimer > 0) {
      e.aiState = 'move';
      e.aimTimer = 0;
      e.aimLocked = false;
      var dir = applyObstacleTangent(e, dx / dist, dy / dist, dist);
      e.x += (dir.x * e.speed * 0.15 + e.vx) * dt;
      e.y += (dir.y * e.speed * 0.15 + e.vy) * dt;
      e.facingAngle = toCarAngle;
      return;
    }

    if (e.aiState === 'aim') {
      e.aimTimer -= dt;
      if (e.aimTimer > S_CFG.lockDuration) {
        e.aimAngle = toCarAngle;
        e.aimLocked = false;
      } else {
        if (!e.aimLocked && DG.Audio) DG.Audio.playShooterLock();
        e.aimLocked = true;
      }
      e.facingAngle = e.aimAngle;

      var muzzleX = e.x + Math.cos(e.aimAngle) * (e.r + 5);
      var muzzleY = e.y + Math.sin(e.aimAngle) * (e.r + 5);
      var ray = DG.Arena.raycast(
        muzzleX,
        muzzleY,
        Math.cos(e.aimAngle),
        Math.sin(e.aimAngle),
        S_CFG.laserRange
      );
      e.laserEndX = ray.x;
      e.laserEndY = ray.y;

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.aimTimer <= 0) {
        fireEnemyProjectile(
          muzzleX,
          muzzleY,
          e.aimAngle,
          S_CFG.projSpeed,
          S_CFG.projRadius,
          S_CFG.projDmg,
          S_CFG.projLife
        );
        addParticles(muzzleX, muzzleY, '#ef4444', 5, 45, 130, 2.4);
        if (DG.Audio) DG.Audio.playShooterShot();
        e.aiState = 'move';
        e.aimLocked = false;
        e.fireCd = S_CFG.fireCooldown;
      }
      return;
    }

    // Move into mid-range firing position
    var dirX = dx / dist;
    var dirY = dy / dist;
    var moveSpeed = e.speed;
    if (dist > S_CFG.preferDistMax) {
      // Approach car
    } else if (dist < S_CFG.retreatDist) {
      dirX = -dirX;
      dirY = -dirY;
      moveSpeed = e.speed * 0.85;
    } else {
      // Slow strafe inside firing band
      var side = e.avoidSide || 1;
      dirX = -dirY * side;
      dirY = (dx / dist) * side;
      moveSpeed = e.speed * 0.45;
    }

    var steered = applyObstacleTangent(e, dirX, dirY, dist);
    e.x += (steered.x * moveSpeed + e.vx) * dt;
    e.y += (steered.y * moveSpeed + e.vy) * dt;
    e.facingAngle = toCarAngle;

    if (e.fireCd <= 0 &&
        dist <= S_CFG.preferDistMax + 40 &&
        dist >= 110 &&
        DG.Arena.hasLineOfSight(e.x, e.y, car.x, car.y)) {
      e.aiState = 'aim';
      e.aimTimer = S_CFG.aimDuration;
      e.aimLocked = false;
      e.aimAngle = toCarAngle;
      e.facingAngle = toCarAngle;
      var startMuzzleX = e.x + Math.cos(e.aimAngle) * (e.r + 5);
      var startMuzzleY = e.y + Math.sin(e.aimAngle) * (e.r + 5);
      var initRay = DG.Arena.raycast(
        startMuzzleX,
        startMuzzleY,
        Math.cos(e.aimAngle),
        Math.sin(e.aimAngle),
        S_CFG.laserRange
      );
      e.laserEndX = initRay.x;
      e.laserEndY = initRay.y;
    }
  }

  function updateBossBehavior(e, dt, car, dx, dy, dist) {
    var BA = DG.Config.BOSS_ATTACKS;
    var stage = DG.Arena.getStageConfig(State.currentStage);
    var toCarAngle = Math.atan2(dy, dx);

    if (e.bossState === 'charge_windup') {
      e.stateTimer -= dt;
      if (e.stateTimer > BA.chargeLock) {
        e.chargeAngle = toCarAngle;
      }
      e.facingAngle = e.chargeAngle;
      e.x += e.vx * dt * 0.25;
      e.y += e.vy * dt * 0.25;
      if (Math.random() < 0.45) {
        addParticles(e.x, e.y, '#94a3b8', 1, 20, 60, 2.8);
      }
      if (e.stateTimer <= 0) {
        e.bossState = 'charging';
        e.stateTimer = BA.chargeDuration;
        e.vx = 0;
        e.vy = 0;
      }
      return;
    }

    if (e.bossState === 'charging') {
      e.stateTimer -= dt;
      e.facingAngle = e.chargeAngle;
      e.x += Math.cos(e.chargeAngle) * BA.chargeSpeed * dt;
      e.y += Math.sin(e.chargeAngle) * BA.chargeSpeed * dt;

      if (Math.random() < 0.85) {
        addParticles(
          e.x - Math.cos(e.chargeAngle) * e.r * 0.7,
          e.y - Math.sin(e.chargeAngle) * e.r * 0.7,
          '#f97316',
          1,
          40,
          120,
          3.2
        );
      }

      if (e.stateTimer <= 0) {
        e.bossState = 'charge_recovery';
        e.stateTimer = BA.chargeRecovery;
      }
      return;
    }

    if (e.bossState === 'charge_recovery') {
      e.stateTimer -= dt;
      var recFactor = BA.chargeRecoverySpeedMult || 0.35;
      var recSteered = applyObstacleTangent(e, dx / dist, dy / dist, dist);
      e.x += (recSteered.x * e.speed * recFactor + e.vx) * dt;
      e.y += (recSteered.y * e.speed * recFactor + e.vy) * dt;
      e.facingAngle = toCarAngle;
      if (Math.random() < 0.3) {
        addParticles(e.x, e.y, '#94a3b8', 1, 15, 45, 2.5);
      }
      if (e.stateTimer <= 0) {
        e.bossState = 'chase';
        e.attackCd = BA.cooldownMin + Math.random() * (BA.cooldownMax - BA.cooldownMin);
      }
      return;
    }

    if (e.bossState === 'volley_windup') {
      e.stateTimer -= dt;
      e.facingAngle = toCarAngle;
      e.x += ((dx / dist) * e.speed * 0.2 + e.vx) * dt;
      e.y += ((dy / dist) * e.speed * 0.2 + e.vy) * dt;

      if (e.stateTimer <= 0) {
        var count = stage.bossVolleyCount || 5;
        var step = BA.volleyAngleStep || (BA.volleySpread / Math.max(1, count - 1));
        for (var k = 0; k < count; k++) {
          var offset = (k - (count - 1) * 0.5) * step;
          var a = e.facingAngle + offset;
          fireEnemyProjectile(
            e.x + Math.cos(a) * (e.r + 6),
            e.y + Math.sin(a) * (e.r + 6),
            a,
            BA.volleyProjSpeed,
            BA.volleyProjRadius,
            BA.volleyProjDmg,
            BA.volleyProjLife
          );
        }
        addParticles(e.x, e.y, '#f43f5e', 12, 60, 180, 3.2);
        State.shake = Math.min(8, Math.max(State.shake, 3.5));
        e.bossState = 'chase';
        e.attackCd = BA.cooldownMin + Math.random() * (BA.cooldownMax - BA.cooldownMin);
      }
      return;
    }

    // Default 'chase' state
    var chaseFactor = e.bowlingTimer > 0 ? 0.25 : 1;
    var steered = applyObstacleTangent(e, dx / dist, dy / dist, dist);
    e.x += (steered.x * e.speed * chaseFactor + e.vx) * dt;
    e.y += (steered.y * e.speed * chaseFactor + e.vy) * dt;
    e.facingAngle = toCarAngle;

    e.attackCd -= dt;
    if (e.attackCd <= 0 && e.bowlingTimer <= 0 && dist < 640) {
      if (e.nextAttack === 'charge') {
        e.bossState = 'charge_windup';
        e.stateTimer = BA.chargeWindup;
        e.chargeAngle = toCarAngle;
        e.nextAttack = 'volley';
        addFloatingText(e.x, e.y - e.r - 22, DG.t('float.charge'), '#ef4444', 17);
        if (DG.Audio) DG.Audio.playBossCharge();
      } else {
        e.bossState = 'volley_windup';
        e.stateTimer = BA.volleyWindup;
        e.nextAttack = 'charge';
        addFloatingText(e.x, e.y - e.r - 22, DG.t('float.volley'), '#f59e0b', 17);
      }
    }
  }

  function updateEnemies(dt, carFrame) {
    var car = State.car;
    var enemies = State.enemies;
    var C = DG.Config.CAR;
    var B = DG.Config.BARREL;
    var fx = carFrame.fx;
    var fy = carFrame.fy;
    var rx = carFrame.rx;
    var ry = carFrame.ry;
    var speed = carFrame.speed;
    var W_SLAM = DG.Config.WALL_SLAM;
    var BA = DG.Config.BOSS_ATTACKS;

    var baseHitR = C.ramBaseRadius || 16;
    var tailHitR = baseHitR * (C.driftTailHitMult || 1.5);
    var frontX = car.x + fx * 12;
    var frontY = car.y + fy * 12;
    var backX = car.x - fx * 12;
    var backY = car.y - fy * 12;
    var tailX = car.x - fx * 15;
    var tailY = car.y - fy * 15;
    var outerSign = -(car.driftDir || (car.driftSlip >= 0 ? 1 : -1));
    var flankX = car.x - fx * 4 + rx * outerSign * 10;
    var flankY = car.y - fy * 4 + ry * outerSign * 10;

    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i];
      if (e.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }

      if (e.flash > 0) e.flash -= dt;
      if (e.ramCd > 0) e.ramCd -= dt;
      if (e.bowlCd > 0) e.bowlCd -= dt;
      if (e.sawCd > 0) e.sawCd -= dt;
      if (e.slamCd > 0) e.slamCd -= dt;
      if (e.avoidTimer > 0) e.avoidTimer -= dt;
      if (e.bowlingTimer > 0) e.bowlingTimer -= dt;

      e.vx *= Math.pow(0.015, dt);
      e.vy *= Math.pow(0.015, dt);

      var dx = car.x - e.x;
      var dy = car.y - e.y;
      var dist = Math.hypot(dx, dy) || 1;

      if (e.isShooter) {
        updateShooterBehavior(e, dt, car, dx, dy, dist);
      } else if (e.isBoss) {
        updateBossBehavior(e, dt, car, dx, dy, dist);
      } else {
        var chaseFactor = e.bowlingTimer > 0 ? 0.15 : 1;
        var steered = applyObstacleTangent(e, dx / dist, dy / dist, dist);
        e.x += (steered.x * e.speed * chaseFactor + e.vx) * dt;
        e.y += (steered.y * e.speed * chaseFactor + e.vy) * dt;
        e.facingAngle = Math.atan2(dy, dx);
      }

      var preVx = e.vx;
      var preVy = e.vy;
      var flySpeed = Math.hypot(preVx, preVy);

      var arenaHit = DG.Arena.resolveEnemyArena(e, e.r);
      if (arenaHit) {
        if (e.isBoss && e.bossState === 'charging') {
          e.bossState = 'charge_recovery';
          e.stateTimer = BA.chargeRecovery;
          addParticles(arenaHit.contactX, arenaHit.contactY, '#facc15', 10, 80, 210, 3);
          State.shake = Math.min(8, Math.max(State.shake, 4.5));
        }

        if (arenaHit.isObstacle) {
          steerAroundObstacle(e, arenaHit, dx / dist, dy / dist);
        }

        var impactNormal = -(preVx * arenaHit.nx + preVy * arenaHit.ny);
        var spdThresh = e.isBoss ? W_SLAM.bossSpeedThreshold : W_SLAM.speedThreshold;
        var nrmThresh = e.isBoss ? W_SLAM.bossNormalThreshold : W_SLAM.normalThreshold;

        if (e.bowlingTimer > 0 && e.slamCd <= 0 && flySpeed > spdThresh && impactNormal > nrmThresh) {
          e.slamCd = W_SLAM.cooldown;
          var dot = preVx * arenaHit.nx + preVy * arenaHit.ny;
          if (dot < 0) {
            e.vx = (preVx - 2 * dot * arenaHit.nx) * W_SLAM.bounceFactor;
            e.vy = (preVy - 2 * dot * arenaHit.ny) * W_SLAM.bounceFactor;
          }
          var slamDmg = car.ramDmg * (e.isBoss ? W_SLAM.bossDmgMult : W_SLAM.dmgMult);
          addDecal(
            arenaHit.contactX + arenaHit.nx * 9,
            arenaHit.contactY + arenaHit.ny * 9,
            e.isBoss ? 26 : 16,
            'slam',
            Math.atan2(arenaHit.ny, arenaHit.nx),
            arenaHit.nx,
            arenaHit.ny
          );
          addShockwave(arenaHit.contactX, arenaHit.contactY, e.isBoss ? 86 : 54, '#FEF08A', 0.24, 3.6);
          addSparkParticles(arenaHit.contactX, arenaHit.contactY, '#FEF08A', 10, 120, 290, 2.6, Math.atan2(arenaHit.ny, arenaHit.nx), 1.1);
          addSparkParticles(arenaHit.contactX, arenaHit.contactY, '#F97316', 6, 90, 230, 2.3, Math.atan2(arenaHit.ny, arenaHit.nx), 1.2);
          triggerHitstop(DG.Config.VISUAL.HITSTOP_SLAM, false);
          State.shake = Math.min(9, Math.max(State.shake, 4.8));
          var slamRewards = (DG.Config && DG.Config.GARAGE && DG.Config.GARAGE.scrapRewards) ? DG.Config.GARAGE.scrapRewards : null;
          if (slamRewards && slamRewards.wallSlam > 0) {
            State.runScrap += slamRewards.wallSlam;
          }
          addFloatingText(e.x, e.y - e.r - 12, DG.t('float.slam'), '#f97316', 15);
          if (DG.Audio) DG.Audio.playWallSlam();
          damageEnemy(e, slamDmg, '#f97316');
          if (State.mode === 'ended') return false;
          if (e.hp <= 0) {
            enemies.splice(i, 1);
            continue;
          }
        } else {
          var vn = e.vx * arenaHit.nx + e.vy * arenaHit.ny;
          if (vn < 0) {
            e.vx -= 1.2 * vn * arenaHit.nx;
            e.vy -= 1.2 * vn * arenaHit.ny;
          }
        }
      }

      if (e.bowlingTimer > 0 && flySpeed > (B.bowlingMinSpeed || 115) && State.barrels.length > 0) {
        var triggerPad = B.bowlingTriggerPad || 0;
        for (var bIdx = State.barrels.length - 1; bIdx >= 0; bIdx--) {
          var bar = State.barrels[bIdx];
          if (bar && !bar.detonated && Math.hypot(bar.x - e.x, bar.y - e.y) < e.r + bar.r + triggerPad) {
            detonateBarrel(bar);
            if (State.mode === 'ended') return false;
          }
        }
        if (e.hp <= 0) {
          enemies.splice(i, 1);
          continue;
        }
      }

      if (e.bowlingTimer > 0 && flySpeed > 155) {
        for (var j = 0; j < enemies.length; j++) {
          var other = enemies[j];
          if (other === e || other.hp <= 0 || other.bowlCd > 0) continue;
          var od = Math.hypot(other.x - e.x, other.y - e.y);
          if (od < e.r + other.r) {
            other.bowlCd = 0.3;
            other.vx += e.vx * 0.65;
            other.vy += e.vy * 0.65;
            other.bowlingTimer = 0.25;
            damageEnemy(other, car.ramDmg * 0.6, '#fb923c');
            addParticles(other.x, other.y, '#fb923c', 4, 40, 130, 2.5);
            if (State.mode === 'ended') return false;
          }
        }
      }

      var dFront = Math.hypot(e.x - frontX, e.y - frontY);
      var dBack = Math.hypot(e.x - backX, e.y - backY);
      var baseContact = dFront < e.r + baseHitR || dBack < e.r + baseHitR;
      var tailContact = false;
      if (car.isDrifting && !baseContact) {
        var dTail = Math.hypot(e.x - tailX, e.y - tailY);
        var dFlank = Math.hypot(e.x - flankX, e.y - flankY);
        tailContact = dTail < e.r + tailHitR || dFlank < e.r + tailHitR;
      }

      var carCenterDist = Math.hypot(car.x - e.x, car.y - e.y);
      var bossMinSep = e.r + DG.Config.ARENA.CAR_RADIUS + 4;
      var bossBodyOverlap = e.isBoss && carCenterDist < bossMinSep;

      if (baseContact || tailContact || bossBodyOverlap) {
        var isRamming = speed > 125 || car.isDrifting || car.nitroActive;
        var bossCharging = e.isBoss && e.bossState === 'charging';
        if (isRamming && !bossCharging) {
          if (e.ramCd <= 0) {
            var driftBonus = car.isDrifting ? 1.55 : 1;
            var nitroBonus = car.nitroActive ? 1.5 : 1;
            var dmg = car.ramDmg * Math.max(0.7, speed / 220) * driftBonus * nitroBonus;

            var awayX = (e.x - car.x) / dist;
            var awayY = (e.y - car.y) / dist;
            var velDirX = car.vx / (speed || 1);
            var velDirY = car.vy / (speed || 1);
            var kbX;
            var kbY;
            if (car.isDrifting) {
              var outSign = car.driftDir || (car.driftSlip >= 0 ? 1 : -1);
              var outX = Math.sin(car.moveAngle) * outSign;
              var outY = -Math.cos(car.moveAngle) * outSign;
              kbX = awayX * 0.4 + velDirX * 0.45 + outX * 0.65;
              kbY = awayY * 0.4 + velDirY * 0.45 + outY * 0.65;
            } else {
              kbX = awayX * 0.6 + velDirX * 0.65;
              kbY = awayY * 0.6 + velDirY * 0.65;
            }
            var kbLen = Math.hypot(kbX, kbY) || 1;
            kbX /= kbLen;
            kbY /= kbLen;

            var kbForce = (280 + speed * 0.95) * car.kbMult * (e.isBoss ? 0.22 : 1);
            e.vx = kbX * kbForce;
            e.vy = kbY * kbForce;
            e.bowlingTimer = e.isBoss ? 0.22 : 0.45;
            e.ramCd = 0.25;

            if (car.isDrifting) {
              car.driftCombo += 1;
              car.driftComboHoldTimer = C.driftComboHold;
              car.nitro = Math.min(car.maxNitro, car.nitro + C.driftHitNitroBonus * car.nitroGainMult);
            }

            damageEnemy(e, dmg, car.isDrifting ? '#38bdf8' : '#fb923c');
            if (DG.Audio) DG.Audio.playRam(Math.min(1.4, speed / 220), car.isDrifting, car.driftCombo);
            var ramContactX = (car.x + e.x) * 0.5;
            var ramContactY = (car.y + e.y) * 0.5;
            addSparkParticles(ramContactX, ramContactY, '#FEF08A', car.isDrifting ? 9 : 6, 120, 290, 2.4, Math.atan2(kbY, kbX), 0.95);
            if (car.isDrifting || car.nitroActive || car.bumperLvl > 0) {
              addShockwave(ramContactX, ramContactY, car.nitroActive ? 54 : 42, car.nitroActive ? '#38BDF8' : '#F97316', 0.2, 3);
            }
            State.shake = Math.min(9, State.shake + (car.isDrifting ? 4 : 2.2));

            var slowFactor = (car.isDrifting || car.nitroActive)
              ? (e.isBoss ? 0.68 : 1.0)
              : (e.isBoss ? 0.65 : 0.94);
            if (slowFactor < 1) {
              car.vx *= slowFactor;
              car.vy *= slowFactor;
            }
            if (State.mode === 'ended') return false;
          }
          if (bossBodyOverlap) {
            var pushNx = carCenterDist > 0.01 ? (car.x - e.x) / carCenterDist : Math.cos(car.moveAngle + Math.PI);
            var pushNy = carCenterDist > 0.01 ? (car.y - e.y) / carCenterDist : Math.sin(car.moveAngle + Math.PI);
            car.x = e.x + pushNx * bossMinSep;
            car.y = e.y + pushNy * bossMinSep;
            DG.Arena.resolveCarWalls(car);
            var vnCar = car.vx * pushNx + car.vy * pushNy;
            if (vnCar < 150) {
              car.vx += pushNx * (150 - vnCar);
              car.vy += pushNy * (150 - vnCar);
            }
            if (car.invuln <= 0) {
              car.hp -= Math.round(e.dmg * 0.6);
              car.invuln = BA.carInvuln || 0.6;
              State.damageFlash = 1.0;
              State.shake = 9;
              if (DG.Audio) DG.Audio.playPlayerDamage();
            }
          }
        } else {
          if (bossBodyOverlap) {
            var bPushNx = carCenterDist > 0.01 ? (car.x - e.x) / carCenterDist : Math.cos(car.moveAngle + Math.PI);
            var bPushNy = carCenterDist > 0.01 ? (car.y - e.y) / carCenterDist : Math.sin(car.moveAngle + Math.PI);
            car.x = e.x + bPushNx * bossMinSep;
            car.y = e.y + bPushNy * bossMinSep;
            DG.Arena.resolveCarWalls(car);
            var bVnCar = car.vx * bPushNx + car.vy * bPushNy;
            if (bVnCar < 190) {
              car.vx += bPushNx * (190 - bVnCar);
              car.vy += bPushNy * (190 - bVnCar);
            }
          }
          if (car.invuln <= 0 && (!e.isBoss || bossBodyOverlap || bossCharging)) {
            var contactDmg = bossCharging ? Math.round(e.dmg * BA.chargeDmgMult) : e.dmg;
            car.hp -= contactDmg;
            car.invuln = e.isBoss ? (BA.carInvuln || 0.6) : 0.45;
            State.damageFlash = 1.0;
            State.shake = bossCharging ? 10 : 7;
            addParticles(car.x, car.y, '#ef4444', 10, 50, 160, 3);
            if (DG.Audio) DG.Audio.playPlayerDamage();
          }
        }

        if (car.hp <= 0) {
          car.hp = 0;
          DG.Game.endGame(false);
          return false;
        }
      }
    }

    return true;
  }

  function updateEnemyProjectiles(dt) {
    var car = State.car;
    var list = State.enemyProjectiles;

    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || DG.Arena.pointHitsObstacle(p.x, p.y, p.r) || DG.Arena.isOutsideArena(p.x, p.y, p.r)) {
        addParticles(p.x, p.y, '#ef4444', 4, 40, 120, 2);
        list.splice(i, 1);
        continue;
      }

      if (car && Math.hypot(car.x - p.x, car.y - p.y) < p.r + 18) {
        list.splice(i, 1);
        if (car.invuln <= 0) {
          car.hp -= p.dmg;
          car.invuln = 0.45;
          State.damageFlash = 1.0;
          State.shake = Math.max(State.shake, 7);
          addParticles(p.x, p.y, '#ef4444', 8, 50, 170, 2.8);
          if (DG.Audio) DG.Audio.playPlayerDamage();
          if (car.hp <= 0) {
            car.hp = 0;
            DG.Game.endGame(false);
            return false;
          }
        } else {
          addParticles(p.x, p.y, '#fde047', 4, 40, 120, 2);
        }
      }
    }

    return true;
  }

  function updateGems(dt) {
    var car = State.car;
    var gems = State.gems;

    for (var i = gems.length - 1; i >= 0; i--) {
      var g = gems[i];
      var dx = car.x - g.x;
      var dy = car.y - g.y;
      var dist = Math.hypot(dx, dy);
      if (dist < car.pickupR) g.magnetized = true;
      if (g.magnetized) {
        var pull = 520;
        g.x += (dx / (dist || 1)) * pull * dt;
        g.y += (dy / (dist || 1)) * pull * dt;
        DG.Arena.clampCircle(g, g.type === 'magnet' ? 9 : 5);
      }
      if (dist < 24) {
        if (DG.Audio) DG.Audio.playPickup(g.type);
        if (g.type === 'magnet') {
          for (var j = 0; j < gems.length; j++) {
            gems[j].magnetized = true;
          }
          addFloatingText(car.x, car.y - 36, DG.t('float.magnet'), '#c084fc', 16);
        }
        car.xp += g.val;
        gems.splice(i, 1);
        if (car.xp >= car.nextXp) {
          car.xp -= car.nextXp;
          car.lvl++;
          car.nextXp = Math.round(car.nextXp * 1.45 + 3);
          DG.Game.onLevelUp();
        }
      }
    }
  }

  function updateEffects(dt) {
    if (State.damageFlash > 0) {
      State.damageFlash = Math.max(0, State.damageFlash - dt * 2.8);
    }

    var skidMarks = State.skidMarks;
    for (var i = skidMarks.length - 1; i >= 0; i--) {
      skidMarks[i].life -= dt;
      if (skidMarks[i].life <= 0) skidMarks.splice(i, 1);
    }

    var scorchMarks = State.scorchMarks;
    for (var sIdx = scorchMarks.length - 1; sIdx >= 0; sIdx--) {
      scorchMarks[sIdx].life -= dt;
      if (scorchMarks[sIdx].life <= 0) scorchMarks.splice(sIdx, 1);
    }

    var decals = State.decals;
    for (var dIdx = decals.length - 1; dIdx >= 0; dIdx--) {
      decals[dIdx].life -= dt;
      if (decals[dIdx].life <= 0) decals.splice(dIdx, 1);
    }

    var shockwaves = State.shockwaves;
    for (var wIdx = shockwaves.length - 1; wIdx >= 0; wIdx--) {
      var sw = shockwaves[wIdx];
      sw.life -= dt;
      if (sw.life <= 0) {
        shockwaves.splice(wIdx, 1);
      } else {
        var t = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.r = sw.maxR * (0.18 + (1 - (1 - t) * (1 - t)) * 0.82);
      }
    }

    var particles = State.particles;
    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        var sparkDrag = Math.pow(0.06, dt);
        p.vx *= sparkDrag;
        p.vy *= sparkDrag;
      } else if (p.kind === 'gear' || p.kind === 'nut' || p.kind === 'shard' || p.kind === 'casing') {
        var debDrag = Math.pow(0.04, dt);
        p.vx *= debDrag;
        p.vy *= debDrag;
        if (p.vAngle) p.angle += p.vAngle * dt;
      } else if (p.kind === 'smoke') {
        var smokeDrag = Math.pow(0.28, dt);
        p.vx *= smokeDrag;
        p.vy *= smokeDrag;
      }
      p.life -= dt;
      if (p.life <= 0) particles.splice(j, 1);
    }

    DG.Weapons.updateExplosions(dt);

    var texts = State.texts;
    for (var k = texts.length - 1; k >= 0; k--) {
      texts[k].y -= 38 * dt;
      texts[k].life -= dt;
      if (texts[k].life <= 0) texts.splice(k, 1);
    }
  }

  DG.State = State;
  DG.Entities = {
    reset: reset,
    reviveCar: reviveCar,
    triggerNitro: triggerNitro,
    spawnEnemy: spawnEnemy,
    primeBarrel: primeBarrel,
    detonateBarrel: detonateBarrel,
    updateBarrels: updateBarrels,
    addParticles: addParticles,
    addSparkParticles: addSparkParticles,
    addDebrisParticles: addDebrisParticles,
    addSmokeParticles: addSmokeParticles,
    addShellCasing: addShellCasing,
    addDecal: addDecal,
    addShockwave: addShockwave,
    triggerHitstop: triggerHitstop,
    addFloatingText: addFloatingText,
    damageEnemy: damageEnemy,
    updateCar: updateCar,
    updateSpawns: updateSpawns,
    updateEnemies: updateEnemies,
    updateEnemyProjectiles: updateEnemyProjectiles,
    updateGems: updateGems,
    updateEffects: updateEffects
  };
})(window.DG = window.DG || {});
