(function (DG) {
  'use strict';

  var SVG = {
    level:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="12,2 15,8.2 22,9.2 17,14 18.2,21 12,17.7 5.8,21 7,14 2,9.2 9,8.2" fill="#EAB308" stroke="#0E0F12" stroke-width="2.2" stroke-linejoin="miter"/>' +
      '</svg>',
    timer:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="9" y="2" width="6" height="3" fill="#EAB308" stroke="#0E0F12" stroke-width="2"/>' +
      '<polygon points="6,6 18,6 21,9 21,19 18,22 6,22 3,19 3,9" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polyline points="12,9 12,14 16,16" fill="none" stroke="#0E0F12" stroke-width="2.4" stroke-linecap="square"/>' +
      '</svg>',
    kills:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="5,4 19,4 21,7 21,16 17,20 7,20 3,16 3,7" fill="#94A3B8" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<rect x="6.5" y="9" width="4" height="3.5" fill="#F43F5E" stroke="#0E0F12" stroke-width="1.6"/>' +
      '<rect x="13.5" y="9" width="4" height="3.5" fill="#F43F5E" stroke="#0E0F12" stroke-width="1.6"/>' +
      '<line x1="8" y1="16" x2="16" y2="16" stroke="#0E0F12" stroke-width="2.2"/>' +
      '</svg>',
    pause:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="5" y="4" width="5" height="16" fill="#EAB308" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<rect x="14" y="4" width="5" height="16" fill="#EAB308" stroke="#0E0F12" stroke-width="2.2"/>' +
      '</svg>',
    play:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="6,4 20,12 6,20" fill="#EAB308" stroke="#0E0F12" stroke-width="2.2" stroke-linejoin="miter"/>' +
      '</svg>',
    restart:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M5 12a7 7 0 1 1 2.2 5.1" fill="none" stroke="#0E0F12" stroke-width="3.2" stroke-linecap="square"/>' +
      '<path d="M5 12a7 7 0 1 1 2.2 5.1" fill="none" stroke="#EAB308" stroke-width="1.6" stroke-linecap="square"/>' +
      '<polygon points="2,8 8.5,8 5,13.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.8"/>' +
      '</svg>',
    drift:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M2.5 21 C5.5 16.5 9.5 14 14 12.5" fill="none" stroke="#0E0F12" stroke-width="3.2" stroke-linecap="butt"/>' +
      '<path d="M2.5 21 C5.5 16.5 9.5 14 14 12.5" fill="none" stroke="#EA580C" stroke-width="1.5" stroke-linecap="butt"/>' +
      '<path d="M8 22 C11 17.5 14.8 15 19.2 13.5" fill="none" stroke="#0E0F12" stroke-width="3.2" stroke-linecap="butt"/>' +
      '<path d="M8 22 C11 17.5 14.8 15 19.2 13.5" fill="none" stroke="#EA580C" stroke-width="1.5" stroke-linecap="butt"/>' +
      '<g transform="translate(15 7.5) rotate(-32)">' +
      '<rect x="-6.5" y="-4" width="13" height="8" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2"/>' +
      '<rect x="-2" y="-3" width="4.5" height="6" fill="#0E0F12"/>' +
      '<rect x="3.5" y="-2.5" width="2.5" height="5" fill="#EAB308"/>' +
      '</g>' +
      '</svg>',
    nitro:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="14,2 5,13 11,13 9,22 19,10 13,10" fill="#06B6D4" stroke="#0E0F12" stroke-width="2.2" stroke-linejoin="miter"/>' +
      '</svg>',
    lang:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="4" width="18" height="16" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<line x1="3" y1="12" x2="21" y2="12" stroke="#0E0F12" stroke-width="2"/>' +
      '<line x1="12" y1="4" x2="12" y2="20" stroke="#0E0F12" stroke-width="2"/>' +
      '</svg>',
    bumper:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="5" width="7" height="14" fill="#94A3B8" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polygon points="10,5 21,8 10,10" fill="#EA580C" stroke="#0E0F12" stroke-width="2"/>' +
      '<polygon points="10,10 22,12 10,14" fill="#EAB308" stroke="#0E0F12" stroke-width="2"/>' +
      '<polygon points="10,14 21,16 10,19" fill="#EA580C" stroke="#0E0F12" stroke-width="2"/>' +
      '</svg>',
    saws:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="12,2 14.8,6.2 19.5,4.5 18.2,9.2 22,12 18.2,14.8 19.5,19.5 14.8,17.8 12,22 9.2,17.8 4.5,19.5 5.8,14.8 2,12 5.8,9.2 4.5,4.5 9.2,6.2" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2.1"/>' +
      '<rect x="9.5" y="9.5" width="5" height="5" fill="#F43F5E" stroke="#0E0F12" stroke-width="1.8"/>' +
      '</svg>',
    multishot:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="10" width="9" height="8" fill="#64748B" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<rect x="11" y="6" width="10" height="4.5" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2"/>' +
      '<rect x="11" y="12.5" width="10" height="4.5" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2"/>' +
      '</svg>',
    firerate:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="7" width="10" height="10" fill="#475569" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<rect x="13" y="9" width="8" height="2.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<rect x="13" y="13" width="8" height="2.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<polygon points="6,10 10,12 6,14" fill="#EA580C" stroke="#0E0F12" stroke-width="1.4"/>' +
      '</svg>',
    rocket:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="18,4 20,10 11,19 5,13 14,4" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polygon points="18,4 20,10 15,6" fill="#F43F5E" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<polygon points="5,13 3,19 9,17" fill="#EA580C" stroke="#0E0F12" stroke-width="1.8"/>' +
      '</svg>',
    turbo:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="4,16 4,9 9,6 18,6 21,11 21,16" fill="#EA580C" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<rect x="6" y="14" width="4" height="5" fill="#1F2937" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<rect x="15" y="14" width="4" height="5" fill="#1F2937" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<polygon points="9,8 14,8 12,12 16,12 10,16 11,12 8,12" fill="#EAB308" stroke="#0E0F12" stroke-width="1.2"/>' +
      '</svg>',
    magnet:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M5 4v9a7 7 0 0 0 14 0V4h-4v9a3 3 0 0 1-6 0V4H5z" fill="#F43F5E" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<rect x="5" y="4" width="4" height="4" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2"/>' +
      '<rect x="15" y="4" width="4" height="4" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2"/>' +
      '</svg>',
    armor:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="12,2 20,5 20,13 12,22 4,13 4,5" fill="#22C55E" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polygon points="10.5,7 13.5,7 13.5,10.5 17,10.5 17,13.5 13.5,13.5 13.5,17 10.5,17 10.5,13.5 7,13.5 7,10.5 10.5,10.5" fill="#F8FAFC" stroke="#0E0F12" stroke-width="1.6"/>' +
      '</svg>',
    garage:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M19.8 5.2l-3.2 3.2-2.2-.8-.8-2.2 3.2-3.2a5.2 5.2 0 0 0-6.6 6.6L3.4 15.6a2.3 2.3 0 0 0 0 3.3l1.7 1.7a2.3 2.3 0 0 0 3.3 0l6.8-6.8a5.2 5.2 0 0 0 4.6-8.6z" fill="#CBD5E1" stroke="#0E0F12" stroke-width="2" stroke-linejoin="miter"/>' +
      '<rect x="5.4" y="16.2" width="2.4" height="2.4" fill="#EA580C" stroke="#0E0F12" stroke-width="1.2"/>' +
      '</svg>',
    scrap:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7" fill="#EAB308" stroke="#0E0F12" stroke-width="2.2" stroke-linejoin="miter"/>' +
      '<polygon points="12,7 16,9.5 16,14.5 12,17 8,14.5 8,9.5" fill="#1D2024" stroke="#0E0F12" stroke-width="1.8"/>' +
      '</svg>',
    garageBumper:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="3,4 10,4 12,12 10,20 3,20" fill="#94A3B8" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polygon points="10,4 21,7 11,9.5" fill="#EA580C" stroke="#0E0F12" stroke-width="1.9"/>' +
      '<polygon points="11.5,9.5 22.5,12 11.5,14.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.9"/>' +
      '<polygon points="11,14.5 21,17 10,20" fill="#EA580C" stroke="#0E0F12" stroke-width="1.9"/>' +
      '</svg>',
    garageArmor:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="12,2 20,5 19,14 12,22 5,14 4,5" fill="#64748B" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polygon points="12,5.5 16.8,7.4 16.1,13 12,18 7.9,13 7.2,7.4" fill="#94A3B8" stroke="#0E0F12" stroke-width="1.6"/>' +
      '<rect x="10.8" y="8" width="2.4" height="6.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.2"/>' +
      '</svg>',
    garageTurret:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="13" width="18" height="7" fill="#475569" stroke="#0E0F12" stroke-width="2.1"/>' +
      '<polygon points="5,13 7,7 14,7 16,13" fill="#94A3B8" stroke="#0E0F12" stroke-width="2.1"/>' +
      '<rect x="14" y="7.5" width="8" height="2.6" fill="#CBD5E1" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<rect x="14" y="10.4" width="8" height="2.4" fill="#EAB308" stroke="#0E0F12" stroke-width="1.6"/>' +
      '</svg>',
    garageEngine:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="9" width="14" height="10" fill="#EA580C" stroke="#0E0F12" stroke-width="2.1"/>' +
      '<rect x="5" y="5" width="4" height="4" fill="#CBD5E1" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<rect x="11" y="5" width="4" height="4" fill="#CBD5E1" stroke="#0E0F12" stroke-width="1.8"/>' +
      '<polygon points="17,11 22,8.5 22,17.5 17,15" fill="#94A3B8" stroke="#0E0F12" stroke-width="2"/>' +
      '<rect x="6" y="12" width="8" height="3.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.4"/>' +
      '</svg>',
    garageNitro:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="9" y="2.5" width="6" height="3.5" fill="#EAB308" stroke="#0E0F12" stroke-width="1.9"/>' +
      '<polygon points="7,6 17,6 18.5,8.5 18.5,19.5 16.5,21.5 7.5,21.5 5.5,19.5 5.5,8.5" fill="#06B6D4" stroke="#0E0F12" stroke-width="2.1"/>' +
      '<polygon points="13,8.5 8.8,14 12,14 10.8,19 15.2,12.8 12.2,12.8" fill="#F8FAFC" stroke="#0E0F12" stroke-width="1.5"/>' +
      '</svg>',
    ad:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="2.5" y="4.5" width="19" height="15" fill="#18181B" stroke="#0E0F12" stroke-width="2.2"/>' +
      '<polygon points="9.5,8 16.5,12 9.5,16" fill="#EAB308" stroke="#0E0F12" stroke-width="1.6"/>' +
      '</svg>'
  };

  function get(name) {
    return SVG[name] || '';
  }

  function set(el, name) {
    if (el) {
      el.innerHTML = get(name);
    }
  }

  DG.Icons = {
    svg: SVG,
    get: get,
    set: set
  };
})(window.DG = window.DG || {});
