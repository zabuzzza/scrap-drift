(function (DG) {
  'use strict';

  DG.normalizeAngle = function (a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  DG.Config = {
    TARGET_TIME: 120,
    BOSS_SPAWN_TIME: 90,
    MAX_ENEMIES: 115,
    INITIAL_ENEMIES: 6,

    SPAWN_BASE_INTERVAL: 0.95,
    SPAWN_MIN_INTERVAL: 0.2,
    SPAWN_ACCEL_PER_SEC: 0.0065,
    FAST_SPAWN_TIME: 30,
    FAST_SPAWN_CHANCE: 0.28,
    ELITE_FIRST_TIME: 24,
    ELITE_INTERVAL: 26,
    ENEMY_SCALE_DIVISOR: 70,

    JOYSTICK_MAX_RADIUS: 52,
    JOYSTICK_DEADZONE: 5,

    MAX_SKID_MARKS: 480,
    MAX_DT: 0.05,
    MAX_DPR: 2,
    SHOOTER_SPAWN_TIME: 35,
    EARLY_PACK_TIME: 30,
    EARLY_PACK_MIN: 2,
    EARLY_PACK_MAX: 3,
    EARLY_PACK_SPREAD: 44,

    STAGES: [
      {
        id: 1,
        codeKey: 'stage.1.code',
        nameKey: 'stage.1.name',
        enemyHpMult: 1.0,
        spawnRateMult: 1.0,
        shooterChance: 0.16,
        maxShooters: 3,
        bossHp: 900,
        bossSpeed: 112,
        bossVolleyCount: 5,
        theme: {
          seed: 0x5C4A9D1F,
          style: 'wasteland',
          backdrop: '#2B2520',
          floorBase: '#B8986E',
          floorAlt: '#A8875D',
          floorLight: '#C8AA80',
          floorCrack: '#8E6E46',
          floorCrackDark: '#6E5233',
          dustLight: '#D8BC92',
          dustMid: '#C2A074',
          wallBase: '#524B44',
          wallLight: '#6A6158',
          wallDark: '#38322D'
        },
        obstacles: [
          { x: -420, y: -390, w: 156, h: 56 },
          { x: 420, y: -390, w: 156, h: 56 },
          { x: -420, y: 390, w: 156, h: 56 },
          { x: 420, y: 390, w: 156, h: 56 }
        ]
      },
      {
        id: 2,
        codeKey: 'stage.2.code',
        nameKey: 'stage.2.name',
        enemyHpMult: 1.3,
        spawnRateMult: 1.16,
        shooterChance: 0.2,
        maxShooters: 5,
        bossHp: 1220,
        bossSpeed: 120,
        bossVolleyCount: 7,
        theme: {
          seed: 0x7A31E90B,
          style: 'factory',
          backdrop: '#23262A',
          floorBase: '#8D867C',
          floorAlt: '#7D766D',
          floorLight: '#A0998E',
          floorCrack: '#625C54',
          floorCrackDark: '#47423C',
          dustLight: '#B4ADA3',
          dustMid: '#9A9389',
          wallBase: '#484D52',
          wallLight: '#636970',
          wallDark: '#2E3236'
        },
        obstacles: [
          { x: -420, y: -440, w: 160, h: 56 },
          { x: 420, y: -440, w: 160, h: 56 },
          { x: -420, y: 440, w: 160, h: 56 },
          { x: 420, y: 440, w: 160, h: 56 },
          { x: -480, y: 0, w: 58, h: 172 },
          { x: 480, y: 0, w: 58, h: 172 }
        ]
      }
    ],

    SHOOTER: {
      preferDistMin: 275,
      preferDistMax: 355,
      retreatDist: 210,
      aimDuration: 0.85,
      lockDuration: 0.25,
      fireCooldown: 2.1,
      projSpeed: 300,
      projRadius: 6,
      projDmg: 14,
      projLife: 2.4,
      laserRange: 540
    },

    WALL_SLAM: {
      speedThreshold: 175,
      normalThreshold: 135,
      bossSpeedThreshold: 115,
      bossNormalThreshold: 90,
      dmgMult: 0.85,
      bossDmgMult: 0.35,
      bounceFactor: 0.42,
      cooldown: 0.35
    },

    BARREL: {
      radius: 17,
      initialCount: 6,
      maxCount: 9,
      spawnInterval: 4.5,
      minCarDist: 260,
      minBarrelDist: 125,
      wallMargin: 90,
      bowlingTriggerPad: 10,
      bowlingMinSpeed: 115,
      explosionRadius: 175,
      baseDamage: 125,
      bossDmgMult: 0.65,
      knockback: 540,
      chainDelayMin: 0.08,
      chainDelayMax: 0.12,
      maxScorchMarks: 24,
      scorchLife: 18
    },

    BOSS_ATTACKS: {
      firstDelay: 2.4,
      cooldownMin: 3.2,
      cooldownMax: 4.2,
      chargeWindup: 0.85,
      chargeLock: 0.24,
      chargeDuration: 0.65,
      chargeRecovery: 0.65,
      chargeRecoverySpeedMult: 0.35,
      chargeSpeed: 490,
      chargeCorridorLen: 360,
      chargeCorridorWidth: 74,
      chargeDmgMult: 1.25,
      volleyWindup: 0.65,
      volleySpread: 1.05,
      volleyAngleStep: 0.28,
      volleyProjSpeed: 285,
      volleyProjRadius: 8,
      volleyProjDmg: 16,
      volleyProjLife: 3.2,
      carInvuln: 0.6
    },

    VISUAL: {
      BACKDROP: '#2B2520',
      OUTLINE: '#141210',
      FLOOR_BASE: '#B8986E',
      FLOOR_ALT: '#A8875D',
      FLOOR_SAND_LIGHT: '#C8AA80',
      FLOOR_CRACK: '#8E6E46',
      FLOOR_CRACK_DARK: '#6E5233',
      OIL_STAIN: '#2A231D',
      WALL_BASE: '#524B44',
      WALL_LIGHT: '#6A6158',
      WALL_DARK: '#38322D',
      RUST: '#9A3412',
      HAZARD_YELLOW: '#EAB308',
      HAZARD_DARK: '#18181B',
      CAR_STEEL: '#272B30',
      CAR_ROOF: '#1D2024',
      CAR_TRIM: '#464C54',
      CAR_RUST_ORANGE: '#EA580C',
      CAR_METAL: '#94A3B8',
      CAR_FLASH: '#FEF08A',
      CAR_EXHAUST: '#F97316',
      ENEMY_STEEL_DARK: '#1E293B',
      ENEMY_STEEL_MID: '#334155',
      ENEMY_STEEL_LIGHT: '#64748B',
      DUST_LIGHT: '#D8BC92',
      DUST_MID: '#C2A074',
      DUST_EDGE: '#7C5E3C',
      JOYSTICK_VISUAL_RADIUS: 34,
      JOYSTICK_KNOB_RADIUS: 13,
      MAX_DECALS: 55,
      DECAL_OIL_LIFE: 22,
      DECAL_SCORCH_LIFE: 18,
      DECAL_SLAM_LIFE: 16,
      MAX_PARTICLES: 180,
      MAX_SHOCKWAVES: 16,
      HITSTOP_MAX: 0.075,
      HITSTOP_COOLDOWN: 0.14,
      HITSTOP_SLAM: 0.028,
      HITSTOP_ROCKET: 0.032,
      HITSTOP_BARREL: 0.044,
      HITSTOP_ELITE: 0.045,
      HITSTOP_BOSS: 0.075,
      INDICATOR_MARGIN_X: 26,
      INDICATOR_MARGIN_TOP: 86,
      INDICATOR_MARGIN_TOP_BOSS: 138,
      INDICATOR_MARGIN_BOTTOM: 128,
      INDICATOR_MARGIN_BOTTOM_WIDE: 36,
      INDICATOR_RIGHT_ZONE_W: 215,
      INDICATOR_RIGHT_ZONE_H: 155,
      EQUIP: {
        BUMPER_PLATE: '#94A3B8',
        BUMPER_DARK: '#475569',
        ARMOR_RAIL: '#64748B',
        ARMOR_BOLT: '#CBD5E1',
        TURRET_CASING: '#334155',
        TURRET_BARREL: '#CBD5E1',
        AMMO_BOX: '#52525B',
        ROCKET_POD: '#3F3F46',
        ROCKET_TIP: '#EF4444',
        CASING_BRASS: '#EAB308',
        NITRO_FLAME_OUTER: '#0EA5E9',
        NITRO_FLAME_INNER: '#F8FAFC',
        BOOST_FLAME_OUTER: '#F97316',
        BOOST_FLAME_INNER: '#FEF08A',
        SMOKE_LIGHT: '#52525B',
        SMOKE_DARK: '#1E1B18',
        DEBRIS_METAL: '#94A3B8',
        DEBRIS_DARK: '#475569',
        IND_BOSS: '#F43F5E',
        IND_ELITE: '#A855F7',
        IND_BARREL_RED: '#DC2626',
        IND_BARREL_YELLOW: '#EAB308'
      }
    },

    ARENA: {
      WIDTH: 1800,
      HEIGHT: 1800,
      HALF_W: 900,
      HALF_H: 900,
      WALL_THICKNESS: 48,
      HAZARD_STRIPE_WIDTH: 16,
      CAR_RADIUS: 22,
      SPAWN_MARGIN: 60,
      WALL_SPARK_SPEED: 115
    },

    CAR: {
      startAngle: -Math.PI / 2,
      hp: 120,
      maxHp: 120,
      maxSpeed: 310,
      accel: 540,
      turnSpeed: 4.4,
      nitro: 55,
      maxNitro: 100,
      nitroMinTrigger: 20,
      nitroDrainRate: 36,
      nitroGainRate: 24,
      nitroGainMult: 1,
      nitroSpeedMult: 1.55,
      nitroAccelMult: 2.0,
      nitroLateralGrip: 0.045,
      normalLateralGrip: 0.11,
      handbrakeTurnMult: 1.45,
      handbrakeLateralGrip: 0.032,
      handbrakeNitroLateralGrip: 0.024,
      handbrakeDriftSpeed: 110,
      handbrakeNitroMult: 1.5,
      brakeForwardDecay: 0.008,
      brakeLateralDecay: 0.015,
      driftLatThreshold: 68,
      driftSpeedThreshold: 135,
      driftMinSpeed: 95,
      driftTurnMult: 0.9,
      driftSpeedRetention: 0.95,
      driftMaxSlip: 0.52,
      driftSlipLerp: 9.5,
      driftSlipReturnLerp: 11,
      driftStraightHold: 0.45,
      driftNitroMult: 1.65,
      driftHitNitroBonus: 4.5,
      driftBoostMinTime: 0.7,
      driftBoostDuration: 0.45,
      driftBoostSpeedMult: 1.32,
      driftComboHold: 0.4,
      ramBaseRadius: 16,
      driftTailHitMult: 1.5,
      lvl: 1,
      xp: 0,
      nextXp: 4,
      pickupR: 90,
      ramDmg: 26,
      kbMult: 1,
      bumperLvl: 0,
      saws: 0,
      sawDmg: 20,
      sawRadius: 54,
      sawHitRadius: 13,
      sawSpeed: 4.5,
      sawCooldown: 0.28,
      turretDmg: 12,
      turretRange: 450,
      fireRate: 0.42,
      multishot: 1,
      rocketLvl: 0
    },

    ENEMIES: {
      normal: { r: 14, hp: 28, speedMin: 95, speedRand: 20, dmg: 11, color: '#06B6D4', xp: 1 },
      fast: { r: 11, hp: 16, speed: 158, dmg: 9, color: '#F59E0B', xp: 2 },
      shooter: { r: 15, hp: 34, speed: 108, dmg: 10, color: '#EF4444', xp: 3, isShooter: true },
      elite: { r: 22, hp: 115, speed: 96, dmg: 16, color: '#A855F7', xp: 8, isElite: true },
      boss: { r: 36, hp: 900, speed: 112, dmg: 24, color: '#F43F5E', xp: 35, isBoss: true }
    },

    UPGRADES: [
      {
        id: 'bumper',
        iconKey: 'bumper',
        titleKey: 'upg.bumper.title',
        descKey: 'upg.bumper.desc',
        apply: function (car) {
          car.bumperLvl += 1;
          car.ramDmg = Math.round(car.ramDmg * 1.45);
          car.kbMult *= 1.2;
        }
      },
      {
        id: 'saws',
        iconKey: 'saws',
        titleKey: 'upg.saws.title',
        descKey: 'upg.saws.desc',
        apply: function (car) {
          car.saws += 1;
        }
      },
      {
        id: 'multishot',
        iconKey: 'multishot',
        titleKey: 'upg.multishot.title',
        descKey: 'upg.multishot.desc',
        apply: function (car) {
          car.multishot += 1;
        }
      },
      {
        id: 'firerate',
        iconKey: 'firerate',
        titleKey: 'upg.firerate.title',
        descKey: 'upg.firerate.desc',
        apply: function (car) {
          car.fireRate = Math.max(0.11, car.fireRate * 0.78);
          car.turretDmg = Math.round(car.turretDmg * 1.15);
        }
      },
      {
        id: 'rocket',
        iconKey: 'rocket',
        titleKey: 'upg.rocket.title',
        descKey: 'upg.rocket.desc',
        apply: function (car) {
          car.rocketLvl += 1;
        }
      },
      {
        id: 'turbo',
        iconKey: 'turbo',
        titleKey: 'upg.turbo.title',
        descKey: 'upg.turbo.desc',
        apply: function (car) {
          car.maxSpeed = Math.round(car.maxSpeed * 1.15);
          car.accel = Math.round(car.accel * 1.18);
          car.nitroGainMult *= 1.35;
        }
      },
      {
        id: 'magnet',
        iconKey: 'magnet',
        titleKey: 'upg.magnet.title',
        descKey: 'upg.magnet.desc',
        apply: function (car) {
          car.pickupR = Math.round(car.pickupR * 1.45);
        }
      },
      {
        id: 'armor',
        iconKey: 'armor',
        titleKey: 'upg.armor.title',
        descKey: 'upg.armor.desc',
        apply: function (car) {
          car.maxHp += 30;
          car.hp = car.maxHp;
        }
      }
    ],

    GARAGE: {
      maxLevel: 5,
      costs: [40, 90, 170, 290, 460],
      scrapRewards: {
        normal: 1,
        fast: 2,
        shooter: 3,
        elite: 8,
        boss: 40,
        wallSlam: 1,
        victoryStage1: 50,
        victoryStage2: 90
      },
      branches: [
        {
          id: 'bumper',
          iconKey: 'garageBumper',
          nameKey: 'garage.bumper.name',
          bonusKey: 'garage.bumper.bonus',
          ramDmgPerLvl: 0.12,
          kbPerLvl: 0.06
        },
        {
          id: 'armor',
          iconKey: 'garageArmor',
          nameKey: 'garage.armor.name',
          bonusKey: 'garage.armor.bonus',
          maxHpPerLvl: 18
        },
        {
          id: 'turret',
          iconKey: 'garageTurret',
          nameKey: 'garage.turret.name',
          bonusKey: 'garage.turret.bonus',
          turretDmgPerLvl: 0.12,
          fireRatePerLvl: 0.05
        },
        {
          id: 'engine',
          iconKey: 'garageEngine',
          nameKey: 'garage.engine.name',
          bonusKey: 'garage.engine.bonus',
          maxSpeedPerLvl: 0.04,
          accelPerLvl: 0.06
        },
        {
          id: 'nitro',
          iconKey: 'garageNitro',
          nameKey: 'garage.nitro.name',
          bonusKey: 'garage.nitro.bonus',
          maxNitroPerLvl: 0.14,
          nitroGainPerLvl: 0.12
        }
      ],
      ads: {
        reviveMaxPerRun: 1,
        rerollMaxPerRun: 2,
        reviveHpRatio: 0.5,
        reviveInvuln: 2.5,
        revivePushRadius: 260,
        revivePushForce: 540,
        mockDurationMs: 1200,
        interstitialCooldownSec: 60
      }
    }
  };
})(window.DG = window.DG || {});
