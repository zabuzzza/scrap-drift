(function (DG) {
  'use strict';

  var currentLang = 'en';

  var STRINGS = {
    en: {
      'game.title': 'SCRAP DRIFT',
      'menu.subtitle': 'DRIFT • RAM • SURVIVE',
      'menu.play': 'PLAY',
      'menu.garage': 'GARAGE',
      'menu.scrap': 'SCRAP',
      'menu.best': 'BEST: {kills} KILLS • {time}',
      'menu.controls': 'DRAG / WASD • SHIFT DRIFT • SPACE NITRO',
      'menu.stageLabel': 'ZONE',
      'menu.locked': 'LOCKED',
      'stage.1.code': 'STAGE 1',
      'stage.1.name': 'RUSTY WASTELAND',
      'stage.2.code': 'STAGE 2',
      'stage.2.name': 'FACTORY YARD',
      'hud.lvl': 'LVL',
      'hud.kills': 'KILLS',
      'hud.scrap': 'SCRAP',
      'hud.driftBadge': 'DRIFT x1.5',
      'hud.combo': 'COMBO',
      'hud.driftCombo': 'DRIFT x1.5 • COMBO x{count}',
      'hud.driftBtn': 'DRIFT',
      'hud.pause': 'PAUSE',
      'hud.hint': 'DRAG / WASD • SHIFT DRIFT • SPACE NITRO',
      'hud.nitro': 'NITRO',
      'hud.bossName': 'JUGGERNAUT',
      'pause.title': 'PAUSED',
      'pause.resume': 'RESUME',
      'pause.restart': 'RESTART',
      'pause.menu': 'MENU',
      'pause.sfxOn': 'SFX ON',
      'pause.sfxOff': 'SFX OFF',
      'pause.musicOn': 'MUSIC ON',
      'pause.musicOff': 'MUSIC OFF',
      'lang.label': 'LANG',
      'levelup.title': 'TUNING BOX!',
      'levelup.sub': 'CHOOSE 1 OF 3 UPGRADES FOR YOUR RIDE',
      'levelup.reroll': 'REROLL ({left})',
      'end.victory': 'ARENA CLEARED!',
      'end.defeat': 'WRECKED TO SCRAP',
      'end.stats': 'TIME: {time} • KILLS: {kills} • LVL: {lvl}',
      'end.scrapEarned': '+{earned} SCRAP • TOTAL: {total}',
      'end.scrapDoubled': '+{earned} SCRAP (x2) • TOTAL: {total}',
      'end.reviveBtn': 'SECOND CHANCE',
      'end.doubleBtn': 'x2 SCRAP (+{amt})',
      'end.doubleDone': 'x2 CLAIMED',
      'end.restart': 'NEW RUN',
      'end.nextStage': 'NEXT STAGE',
      'end.menu': 'MENU',
      'end.unlocked': 'STAGE 2 UNLOCKED: FACTORY YARD',
      'garage.title': 'GARAGE',
      'garage.back': 'BACK',
      'garage.buy': 'BUY',
      'garage.max': 'MAX',
      'garage.lvlShort': 'LV {lvl}/5',
      'garage.bumper.name': 'RAM PLOW',
      'garage.bumper.bonus': '+{val}% RAM',
      'garage.armor.name': 'ARMOR',
      'garage.armor.bonus': '+{val} HP',
      'garage.turret.name': 'TURRET',
      'garage.turret.bonus': '+{dmg}% DMG • +{rate}% ROF',
      'garage.engine.name': 'ENGINE',
      'garage.engine.bonus': '+{spd}% SPD • +{acc}% ACC',
      'garage.nitro.name': 'NITRO',
      'garage.nitro.bonus': '+{cap}% CAP • +{chg}% CHG',
      'ad.tag': 'AD',
      'ad.title': 'AD SIMULATION',
      'ad.placement.revive': 'SECOND CHANCE',
      'ad.placement.reroll': 'TUNING REROLL',
      'ad.placement.double_scrap': 'DOUBLE SCRAP',
      'ad.cancel': 'CANCEL',
      'ad.wait': 'REWARD IN {sec}S',
      'float.revive': 'REVIVED!',
      'float.nitro': 'NITRO!',
      'float.boss': 'BOSS!',
      'float.magnet': 'MAGNET!',
      'float.slam': 'SLAM!',
      'float.boom': 'BOOM!',
      'float.charge': 'CHARGE!',
      'float.volley': 'VOLLEY!',
      'float.boost': 'BOOST!',
      'upg.bumper.title': 'Spiked Ram',
      'upg.bumper.desc': '+45% ram damage and enemy knockback force',
      'upg.saws.title': 'Side Saws',
      'upg.saws.desc': '+1 spinning circular saw orbiting the car',
      'upg.multishot.title': 'Twin Barrel',
      'upg.multishot.desc': '+1 projectile per roof turret volley',
      'upg.firerate.title': 'Gatling Turret',
      'upg.firerate.desc': 'Roof turret fires 25% faster and hits harder',
      'upg.rocket.title': 'Roof Rocket Pod',
      'upg.rocket.desc': 'Launches homing rockets with area explosion',
      'upg.turbo.title': 'Turbo Engine',
      'upg.turbo.desc': '+15% speed and +35% Nitro charge in drift',
      'upg.magnet.title': 'Scrap Magnet',
      'upg.magnet.desc': '+45% pickup radius for XP gears',
      'upg.armor.title': 'Repair Kit + Armor',
      'upg.armor.desc': '+30 max armor and full car repair'
    },
    ru: {
      'game.title': 'SCRAP DRIFT',
      'menu.subtitle': 'ДРИФТ • ТАРАН • ВЫЖИВАЙ',
      'menu.play': 'ИГРАТЬ',
      'menu.garage': 'ГАРАЖ',
      'menu.scrap': 'ЛОМ',
      'menu.best': 'РЕКОРД: {kills} СБИТО • {time}',
      'menu.controls': 'ТЯНИ / WASD • SHIFT ДРИФТ • ПРОБЕЛ НИТРО',
      'menu.stageLabel': 'ЗОНА',
      'menu.locked': 'ЗАКРЫТО',
      'stage.1.code': 'ЗОНА 1',
      'stage.1.name': 'РЖАВАЯ ПУСТОШЬ',
      'stage.2.code': 'ЗОНА 2',
      'stage.2.name': 'ЗАВОДСКОЙ ДВОР',
      'hud.lvl': 'УР.',
      'hud.kills': 'СБИТО',
      'hud.scrap': 'ЛОМ',
      'hud.driftBadge': 'ДРИФТ x1.5',
      'hud.combo': 'КОМБО',
      'hud.driftCombo': 'ДРИФТ x1.5 • КОМБО x{count}',
      'hud.driftBtn': 'ДРИФТ',
      'hud.pause': 'ПАУЗА',
      'hud.hint': 'ТЯНИ / WASD • SHIFT ДРИФТ • ПРОБЕЛ НИТРО',
      'hud.nitro': 'НИТРО',
      'hud.bossName': 'ДЖАГГЕРНАУТ',
      'pause.title': 'ПАУЗА',
      'pause.resume': 'ПРОДОЛЖИТЬ',
      'pause.restart': 'ЗАНОВО',
      'pause.menu': 'МЕНЮ',
      'pause.sfxOn': 'ЗВУК ВКЛ',
      'pause.sfxOff': 'ЗВУК ВЫКЛ',
      'pause.musicOn': 'МУЗЫКА ВКЛ',
      'pause.musicOff': 'МУЗЫКА ВЫКЛ',
      'lang.label': 'ЯЗЫК',
      'levelup.title': 'ТЮНИНГ-БОКС!',
      'levelup.sub': 'ВЫБЕРИ 1 ИЗ 3 УЛУЧШЕНИЙ ДЛЯ ТАЧКИ',
      'levelup.reroll': 'РЕРОЛЛ ({left})',
      'end.victory': 'АРЕНА ЗАЧИЩЕНА!',
      'end.defeat': 'ТАЧКА В ХЛАМ',
      'end.stats': 'ВРЕМЯ: {time} • СБИТО: {kills} • УР.: {lvl}',
      'end.scrapEarned': '+{earned} ЛОМА • ВСЕГО: {total}',
      'end.scrapDoubled': '+{earned} ЛОМА (x2) • ВСЕГО: {total}',
      'end.reviveBtn': 'ВТОРОЙ ШАНС',
      'end.doubleBtn': 'x2 ЛОМА (+{amt})',
      'end.doubleDone': 'x2 ПОЛУЧЕНО',
      'end.restart': 'НОВЫЙ ЗАЕЗД',
      'end.nextStage': 'СЛЕДУЮЩАЯ ЗОНА',
      'end.menu': 'МЕНЮ',
      'end.unlocked': 'ОТКРЫТА ЗОНА 2: ЗАВОДСКОЙ ДВОР',
      'garage.title': 'ГАРАЖ',
      'garage.back': 'НАЗАД',
      'garage.buy': 'КУПИТЬ',
      'garage.max': 'МАКС',
      'garage.lvlShort': 'УР {lvl}/5',
      'garage.bumper.name': 'ОТВАЛ',
      'garage.bumper.bonus': '+{val}% ТАРАН',
      'garage.armor.name': 'БРОНЯ',
      'garage.armor.bonus': '+{val} ХП',
      'garage.turret.name': 'ТУРЕЛЬ',
      'garage.turret.bonus': '+{dmg}% УРОН • +{rate}% ТЕМП',
      'garage.engine.name': 'ДВИЖОК',
      'garage.engine.bonus': '+{spd}% СКР • +{acc}% РАЗГ',
      'garage.nitro.name': 'НИТРО',
      'garage.nitro.bonus': '+{cap}% БАК • +{chg}% ЗАР',
      'ad.tag': 'AD',
      'ad.title': 'ТЕСТ РЕКЛАМЫ',
      'ad.placement.revive': 'ВТОРОЙ ШАНС',
      'ad.placement.reroll': 'РЕРОЛЛ КАРТОЧЕК',
      'ad.placement.double_scrap': 'x2 ЛОМА',
      'ad.cancel': 'ОТМЕНА',
      'ad.wait': 'НАГРАДА ЧЕРЕЗ {sec}С',
      'float.revive': 'В СТРОЮ!',
      'float.nitro': 'НИТРО!',
      'float.boss': 'БОСС!',
      'float.magnet': 'МАГНИТ!',
      'float.slam': 'В СТЕНУ!',
      'float.boom': 'БУМ!',
      'float.charge': 'РЫВОК!',
      'float.volley': 'ЗАЛП!',
      'float.boost': 'РЫВОК!',
      'upg.bumper.title': 'Шипастый отвал',
      'upg.bumper.desc': '+45% к урону тараном и силе отбрасывания врагов',
      'upg.saws.title': 'Бортовые пилы',
      'upg.saws.desc': '+1 вращающаяся дисковая пила вокруг машины',
      'upg.multishot.title': 'Двойной ствол',
      'upg.multishot.desc': '+1 снаряд в залпе авто-турели на крыше',
      'upg.firerate.title': 'Пулемёт Гатлинга',
      'upg.firerate.desc': 'Авто-турель стреляет на 25% быстрее и бьёт сильнее',
      'upg.rocket.title': 'Ракетница на крыше',
      'upg.rocket.desc': 'Пускает самонаводящиеся ракеты со взрывом по толпе',
      'upg.turbo.title': 'Турбо-движок',
      'upg.turbo.desc': '+15% к скорости и +35% к набору Нитро в дрифте',
      'upg.magnet.title': 'Магнит лома',
      'upg.magnet.desc': '+45% к радиусу сбора шестерёнок опыта',
      'upg.armor.title': 'Ремкомплект + Броня',
      'upg.armor.desc': '+30 к макс. броне и полная починка машины'
    }
  };

  DG.t = function (key, params) {
    var dict = STRINGS[currentLang] || STRINGS.en;
    var text = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (Object.prototype.hasOwnProperty.call(STRINGS.en, key) ? STRINGS.en[key] : key);

    if (params) {
      text = text.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match;
      });
    }
    return text;
  };

  DG.setLang = function (lang) {
    if (!Object.prototype.hasOwnProperty.call(STRINGS, lang)) {
      return currentLang;
    }
    currentLang = lang;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = lang;
    }
    if (DG.UI && typeof DG.UI.applyTranslations === 'function') {
      DG.UI.applyTranslations();
    }
    return currentLang;
  };

  DG.getLang = function () {
    return currentLang;
  };

  DG.I18n = {
    t: DG.t,
    setLang: DG.setLang,
    getLang: DG.getLang,
    strings: STRINGS
  };
})(window.DG = window.DG || {});
