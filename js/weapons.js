(function (DG) {
  'use strict';

  function updateTurret(dt) {
    var S = DG.State;
    var car = S.car;
    var enemies = S.enemies;

    var nearest = null;
    var minDist = DG.Config.CAR.turretRange;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var d = Math.hypot(e.x - car.x, e.y - car.y);
      if (d < minDist) {
        minDist = d;
        nearest = e;
      }
    }

    if (nearest) {
      var targetTurret = Math.atan2(nearest.y - car.y, nearest.x - car.x);
      var tDiff = DG.normalizeAngle(targetTurret - car.turretAngle);
      car.turretAngle += tDiff * Math.min(1, dt * 16);
    }

    S.fireTimer -= dt;
    if (S.fireTimer <= 0 && nearest) {
      S.fireTimer = car.fireRate;
      car.muzzleFlash = 0.06;
      if (DG.Audio) DG.Audio.playShot(car.multishot);
      var ejectA = car.turretAngle + Math.PI * 0.55;
      DG.Entities.addShellCasing(
        car.x - Math.sin(car.turretAngle) * 7,
        car.y + Math.cos(car.turretAngle) * 7,
        ejectA
      );
      DG.Entities.addSmokeParticles(
        car.x + Math.cos(car.turretAngle) * 19,
        car.y + Math.sin(car.turretAngle) * 19,
        '#D4D4D8',
        1,
        18,
        42,
        2.1
      );
      var spread = 0.14;
      for (var m = 0; m < car.multishot; m++) {
        var offset = (m - (car.multishot - 1) / 2) * spread;
        var a = car.turretAngle + offset;
        S.bullets.push({
          x: car.x + Math.cos(a) * 14,
          y: car.y + Math.sin(a) * 14,
          vx: Math.cos(a) * 580 + car.vx * 0.2,
          vy: Math.sin(a) * 580 + car.vy * 0.2,
          r: 4,
          life: 1.0,
          dmg: car.turretDmg
        });
      }
    }
  }

  function updateRockets(dt) {
    var S = DG.State;
    var car = S.car;
    var enemies = S.enemies;

    if (car.rocketLvl <= 0) return;

    S.rocketTimer -= dt;
    if (S.rocketTimer <= 0 && enemies.length > 0) {
      S.rocketTimer = Math.max(1.4, 3.2 - car.rocketLvl * 0.35);
      var count = Math.min(3, 1 + Math.floor((car.rocketLvl - 1) / 2));
      if (DG.Audio) DG.Audio.playRocketLaunch();
      for (var i = 0; i < count; i++) {
        var target = enemies[Math.floor(Math.random() * enemies.length)];
        var launchA = car.turretAngle + (i - 0.5) * 0.5;
        S.rockets.push({
          x: car.x,
          y: car.y,
          angle: launchA,
          speed: 380,
          life: 2.2,
          target: target,
          dmg: 38 + car.rocketLvl * 14
        });
        DG.Entities.addSmokeParticles(
          car.x - Math.cos(launchA) * 12,
          car.y - Math.sin(launchA) * 12,
          '#CBD5E1',
          2,
          20,
          65,
          3.2
        );
        DG.Entities.addSparkParticles(
          car.x - Math.cos(launchA) * 10,
          car.y - Math.sin(launchA) * 10,
          '#FEF08A',
          3,
          80,
          170,
          1.8,
          launchA + Math.PI,
          0.5
        );
      }
    }
  }

  function updateSaws(dt) {
    var S = DG.State;
    var car = S.car;
    if (car.saws <= 0) return;

    S.sawAngle += dt * DG.Config.CAR.sawSpeed;
    var sawR = DG.Config.CAR.sawRadius;
    var sawHitR = DG.Config.CAR.sawHitRadius;

    for (var i = 0; i < car.saws; i++) {
      var a = S.sawAngle + (i * Math.PI * 2) / car.saws;
      var sx = car.x + Math.cos(a) * sawR;
      var sy = car.y + Math.sin(a) * sawR;
      for (var j = 0; j < S.enemies.length; j++) {
        var e = S.enemies[j];
        if (e.hp > 0 && e.sawCd <= 0 && Math.hypot(e.x - sx, e.y - sy) < e.r + sawHitR) {
          if (DG.Audio) DG.Audio.playSawHit();
          DG.Entities.damageEnemy(e, car.sawDmg, '#e2e8f0');
          DG.Entities.addParticles(sx, sy, '#fde047', 4, 50, 140, 2);
          e.sawCd = DG.Config.CAR.sawCooldown;
          if (S.mode === 'ended') return;
        }
      }
      if (S.barrels && S.barrels.length > 0) {
        for (var bIdx = S.barrels.length - 1; bIdx >= 0; bIdx--) {
          var bar = S.barrels[bIdx];
          if (bar && !bar.detonated && Math.hypot(bar.x - sx, bar.y - sy) < bar.r + sawHitR) {
            if (DG.Audio) DG.Audio.playSawHit();
            DG.Entities.addParticles(sx, sy, '#fde047', 5, 50, 140, 2.2);
            DG.Entities.detonateBarrel(bar);
            if (S.mode === 'ended') return;
          }
        }
      }
    }
  }

  function updateBullets(dt) {
    var S = DG.State;
    var bullets = S.bullets;
    var enemies = S.enemies;

    for (var i = bullets.length - 1; i >= 0; i--) {
      var b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      var hit = b.life <= 0;

      if (!hit && (DG.Arena.pointHitsObstacle(b.x, b.y, b.r) || DG.Arena.isOutsideArena(b.x, b.y, b.r))) {
        DG.Entities.addSparkParticles(b.x, b.y, '#FEF08A', 4, 80, 210, 1.9, Math.atan2(-b.vy, -b.vx), 0.9);
        hit = true;
      }

      if (!hit && S.barrels && S.barrels.length > 0) {
        for (var bIdx = S.barrels.length - 1; bIdx >= 0; bIdx--) {
          var bar = S.barrels[bIdx];
          if (bar && !bar.detonated && Math.hypot(bar.x - b.x, bar.y - b.y) < bar.r + b.r) {
            DG.Entities.detonateBarrel(bar);
            hit = true;
            if (S.mode === 'ended') {
              bullets.splice(i, 1);
              return;
            }
            break;
          }
        }
      }

      if (!hit) {
        for (var j = 0; j < enemies.length; j++) {
          var e = enemies[j];
          if (e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
            if (DG.Audio) DG.Audio.playHit(Boolean(e.isBoss || e.isElite));
            DG.Entities.damageEnemy(e, b.dmg, '#fde047');
            DG.Entities.addSparkParticles(b.x, b.y, '#FEF08A', 3, 90, 220, 2.0, Math.atan2(-b.vy, -b.vx), 0.85);
            hit = true;
            if (S.mode === 'ended') {
              bullets.splice(i, 1);
              return;
            }
            break;
          }
        }
      }
      if (hit) bullets.splice(i, 1);
    }
  }

  function updateRocketProjectiles(dt) {
    var S = DG.State;
    var rockets = S.rockets;
    var enemies = S.enemies;

    for (var i = rockets.length - 1; i >= 0; i--) {
      var r = rockets[i];
      r.life -= dt;
      if (r.target && r.target.hp > 0) {
        var desired = Math.atan2(r.target.y - r.y, r.target.x - r.x);
        r.angle += DG.normalizeAngle(desired - r.angle) * Math.min(1, dt * 6);
      }
      r.x += Math.cos(r.angle) * r.speed * dt;
      r.y += Math.sin(r.angle) * r.speed * dt;
      if (Math.random() < 0.6) {
        DG.Entities.addParticles(r.x, r.y, '#fb923c', 1, 10, 40, 3);
      }

      var explode = r.life <= 0 ||
        DG.Arena.pointHitsObstacle(r.x, r.y, 6) ||
        DG.Arena.isOutsideArena(r.x, r.y, 6);

      if (!explode && S.barrels && S.barrels.length > 0) {
        for (var bi = 0; bi < S.barrels.length; bi++) {
          var bar = S.barrels[bi];
          if (bar && !bar.detonated && Math.hypot(bar.x - r.x, bar.y - r.y) < bar.r + 10) {
            explode = true;
            break;
          }
        }
      }

      if (!explode) {
        for (var j = 0; j < enemies.length; j++) {
          var e = enemies[j];
          if (e.hp > 0 && Math.hypot(e.x - r.x, e.y - r.y) < e.r + 10) {
            explode = true;
            break;
          }
        }
      }

      if (explode) {
        if (DG.Audio) DG.Audio.playExplosion(false);
        S.explosions.push({ x: r.x, y: r.y, r: 85, life: 0.28, maxLife: 0.28 });
        S.shake = Math.min(10, S.shake + 5);
        DG.Entities.addDecal(r.x, r.y, 28 + Math.random() * 8, 'scorch');
        DG.Entities.addShockwave(r.x, r.y, 92, '#F97316', 0.28, 4.5);
        DG.Entities.addShockwave(r.x, r.y, 58, '#FEF08A', 0.2, 3);
        DG.Entities.addParticles(r.x, r.y, '#f97316', 10, 60, 210, 3.8);
        DG.Entities.addSparkParticles(r.x, r.y, '#FEF08A', 10, 130, 290, 2.4);
        DG.Entities.addDebrisParticles(r.x, r.y, '#F43F5E', 5, false);
        DG.Entities.addSmokeParticles(r.x, r.y, '#2A231D', 4, 24, 90, 4.2);

        var hitCount = 0;
        for (var k = 0; k < enemies.length; k++) {
          var targetEnemy = enemies[k];
          var d = Math.hypot(targetEnemy.x - r.x, targetEnemy.y - r.y);
          if (targetEnemy.hp > 0 && d < 85 + targetEnemy.r) {
            hitCount++;
            DG.Entities.damageEnemy(targetEnemy, r.dmg, '#fb923c');
            var push = targetEnemy.isBoss ? 80 : 280;
            targetEnemy.vx += ((targetEnemy.x - r.x) / (d || 1)) * push;
            targetEnemy.vy += ((targetEnemy.y - r.y) / (d || 1)) * push;
            if (!targetEnemy.isBoss) {
              targetEnemy.bowlingTimer = Math.max(targetEnemy.bowlingTimer || 0, 0.4);
            }
            if (S.mode === 'ended') {
              rockets.splice(i, 1);
              return;
            }
          }
        }
        if (hitCount >= 2) {
          DG.Entities.triggerHitstop(DG.Config.VISUAL.HITSTOP_ROCKET, false);
        }
        if (S.barrels && S.barrels.length > 0) {
          for (var bk = 0; bk < S.barrels.length; bk++) {
            var nearbyBarrel = S.barrels[bk];
            if (nearbyBarrel && !nearbyBarrel.detonated && Math.hypot(nearbyBarrel.x - r.x, nearbyBarrel.y - r.y) < 85 + nearbyBarrel.r) {
              DG.Entities.primeBarrel(nearbyBarrel);
            }
          }
        }
        rockets.splice(i, 1);
      }
    }
  }

  function updateExplosions(dt) {
    var explosions = DG.State.explosions;
    for (var i = explosions.length - 1; i >= 0; i--) {
      explosions[i].life -= dt;
      if (explosions[i].life <= 0) explosions.splice(i, 1);
    }
  }

  function update(dt) {
    updateTurret(dt);
    updateRockets(dt);
    updateSaws(dt);
    updateBullets(dt);
    updateRocketProjectiles(dt);
  }

  DG.Weapons = {
    update: update,
    updateExplosions: updateExplosions
  };
})(window.DG = window.DG || {});
