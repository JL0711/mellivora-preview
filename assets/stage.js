/* Animated scenarios.
   Eight of them are rendered 3D clips (tools/render3d) with live labels drawn on top in SVG; the
   other three are interface and wiring diagrams drawn entirely in SVG.
   Step titles, explanations and durations live in the HTML (written by build.py).
   Every scene is a pure function of time, so it can be paused and scrubbed to any step. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var C = {amber: '#f28d0c', amber2: '#ffb454', cyan: '#e8e9ec', green: '#f6f6f7', red: '#ff5a5a',
           white: '#f2f2f4', dim: '#a1a3aa', ink: '#0e0e0e', panel: '#171819', line: '#37373a'};

  /* ---- language: build.py sets window.MV, assets/i18n/<lang>.js holds the words.
     The scenes are written in English; every text passes through tr() on its way to the screen. */
  var MV = window.MV || {lang: 'en', base: '', signed: []};
  function tr(s) {
    s = '' + s;
    if (MV.lang === 'en') return s;
    var words = window.MV_TEXT || {}, rules = window.MV_PATTERNS || [];
    if (words[s] !== undefined) return words[s];
    for (var i = 0; i < rules.length; i++) if (rules[i][0].test(s)) return s.replace(rules[i][0], rules[i][1]);
    /* kept for the checks: English that reached the screen of another language */
    if (/[A-Za-z]{2}/.test(s) && !/^(DE(MO?)?|TEST|SMPL)( |\||$)/.test(s)) (window.MV_MISSED = window.MV_MISSED || {})[s] = 1;
    return s;
  }
  /* how wide a text will be, so boxes can be sized for any language */
  var ruler = null;
  function wide(text, size, font, weight) {
    ruler = ruler || document.createElement('canvas').getContext('2d');
    var family = getComputedStyle(document.documentElement).getPropertyValue(font === 'mono' ? '--mono' : font === 'disp' ? '--display' : '--body').trim();
    ruler.font = (weight || 500) + ' ' + size + 'px ' + (family || 'sans-serif');
    return Math.ceil(ruler.measureText(text).width);
  }

  /* ---- drawing */
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function G(p, x, y) { return el('g', x || y ? {transform: 'translate(' + (x || 0) + ' ' + (y || 0) + ')'} : {}, p); }
  function R(p, x, y, w, h, fill, rx, extra) { return el('rect', Object.assign({x: x, y: y, width: w, height: h, fill: fill, rx: rx || 0}, extra || {}), p); }
  function O(p, cx, cy, r, fill, extra) { return el('circle', Object.assign({cx: cx, cy: cy, r: r, fill: fill}, extra || {}), p); }
  function E(p, cx, cy, rx, ry, fill, extra) { return el('ellipse', Object.assign({cx: cx, cy: cy, rx: rx, ry: ry, fill: fill}, extra || {}), p); }
  function P(p, d, fill, extra) { return el('path', Object.assign({d: d, fill: fill || 'none'}, extra || {}), p); }
  function L(p, x1, y1, x2, y2, stroke, w, extra) {
    return el('line', Object.assign({x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, 'stroke-width': w || 2, 'stroke-linecap': 'round'}, extra || {}), p);
  }
  function X(p, x, y, str, o) {
    o = o || {};
    var n = el('text', {x: x, y: y, fill: o.fill || C.white, 'font-size': o.size || 16, 'text-anchor': o.anchor || 'start',
                        'font-weight': o.weight || 500, 'class': o.font || ''}, p);
    n.textContent = tr(str);
    return n;
  }
  function say(n, str) { str = tr(str); if (n.textContent !== str) n.textContent = str; }
  function alpha(n, v) { n.style.display = v < 0.005 ? 'none' : ''; n.setAttribute('opacity', v > 0.995 ? 1 : v.toFixed(3)); }
  function place(n, x, y, s, r) {
    n.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' +
      (r ? ' rotate(' + r.toFixed(1) + ')' : '') + (s !== undefined && s !== 1 ? ' scale(' + s + ')' : ''));
  }

  /* ---- time */
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lin(T, a, b) { return clamp((T - a) / (b - a)); }
  function ease(T, a, b) { var p = lin(T, a, b); return p * p * (3 - 2 * p); }
  function lerp(a, b, p) { return a + (b - a) * p; }

  /* ---- light: gradients live in the scene's own <defs>, set by the player before each build */
  var DEFS = null, gid = 0;
  var VIEW = {x: 0, w: 960, k: 1};
  var TAGS = [];   /* bracket tags already placed in this frame, so two never print over each other */
  function grad(tag, attrs, list) {
    attrs.id = 'st-g' + (++gid);
    var g = el(tag, attrs, DEFS);
    list.forEach(function (s) { el('stop', {offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] === undefined ? 1 : s[2]}, g); });
    return 'url(#' + attrs.id + ')';
  }
  /* top to bottom, or any direction given in the shape's own box */
  function lg(list, x2, y2) { return grad('linearGradient', {x1: 0, y1: 0, x2: x2 || 0, y2: y2 === undefined ? 1 : y2}, list); }
  function rg(list) { return grad('radialGradient', {}, list); }
  function glow(p, cx, cy, rx, ry, color, a) { return E(p, cx, cy, rx, ry, rg([[0, color, a], [0.45, color, a * 0.45], [1, color, 0]])); }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); });
    return '#' + ((1 << 24) + (c[0] << 16) + (c[1] << 8) + c[2]).toString(16).slice(1);
  }

  /* ---- actors: feet on y = 0, facing right, about 114 tall */
  function person(parent, o) {
    o = o || {};
    var skin = o.skin || '#cdcfd8', shirt = o.shirt || '#6e6f74', pants = o.pants || '#333436', hair = o.hair || '#2d2320';
    var root = el('g', {}, parent);
    E(root, 0, 2, 30, 7, rg([[0, '#000000', 0.55], [1, '#000000', 0]]));
    var body = el('g', {}, root), upper;
    function leg(tone) {
      var hip = el('g', {}, body);
      L(hip, 0, 0, 0, 23, shade(pants, tone), 11.5);
      var knee = el('g', {}, hip);
      L(knee, 0, 0, 0, 20, shade(pants, tone), 9.5);
      P(knee, 'M-5.5 18H2.5C8 18 13 20 13 24.5V26H-5.5Z', '#141415');
      L(knee, -4.5, 26, 12, 26, '#414245', 1.6);
      return {hip: hip, knee: knee};
    }
    function arm(into, tone) {
      var sh = el('g', {}, into);
      L(sh, 0, 0, 0, 18, shade(shirt, tone), 9.5);
      var elbow = el('g', {}, sh);
      L(elbow, 0, 0, 0, 14, shade(shirt, tone), 8);
      O(elbow, 0, 19.5, 4.6, shade(skin, tone));
      return {sh: sh, elbow: elbow};
    }
    var armB, legB = leg(-0.3);
    upper = el('g', {}, body);
    armB = arm(upper, -0.3);
    var legF = leg(0);
    body.appendChild(upper);                         /* the torso covers the tops of both legs */
    P(upper, 'M-9 -48L-13 -76Q-14 -86 -4 -86H6Q15 -85 14 -76L11 -48Q1 -44 -9 -48Z', shirt);
    P(upper, 'M-9 -48L-13 -76Q-14 -85 -6 -86Q-3 -68 -2 -46Q-6 -46 -9 -48Z', shade(shirt, -0.22));
    P(upper, 'M9 -84Q14 -80 13.5 -74L12 -62Q10 -76 5 -85Z', shade(shirt, 0.16));
    L(upper, -8.5, -48, 10.5, -48, '#1c1c1d', 4.5);
    if (o.vest) {
      P(upper, 'M-12 -76Q-12 -83 -6 -84L-2 -72L2 -84H8Q13 -82 13 -76L11 -52H-9Z', o.vest);
      L(upper, -9.5, -62, 11.5, -62, '#f7f9fc', 3.2);
    }
    var head = el('g', {}, upper);
    R(head, -3, -92, 8, 9, shade(skin, -0.16), 3);
    var face2 = G(head, 1.5, -100);
    E(face2, 0, 0, 12.5, 14, skin);
    P(face2, 'M-12.5 0C-12.5 9 -6 14 0 14C-6 9 -8 3 -8 -6Z', shade(skin, -0.14));
    O(face2, -2.5, 1.5, 3.2, shade(skin, -0.08));
    if (o.hood) P(face2, 'M-9 14C-24 6 -22 -22 1 -21C13 -21 18 -11 14 -2L10 -8C6 -15 -6 -15 -8 -5C-10 3 -7 9 -4 14Z', o.hood);
    else if (o.cap) { P(face2, 'M-13.5 -4C-14 -21 14 -21 13.5 -5Z', o.cap); R(face2, 8, -8.5, 14, 4.5, shade(o.cap, -0.2), 2); P(face2, 'M-13 -4Q-14 2 -10 6L-8 -4Z', hair); }
    else { P(face2, 'M-13 4C-18 -18 8 -24 14 -9C8 -11 0 -9 -3 -5C-4 -1 -6 2 -9 1Z', hair); P(face2, 'M-6 -15Q4 -19 11 -11', 'none', {stroke: shade(hair, 0.28), 'stroke-width': 1.4, 'stroke-linecap': 'round'}); }
    if (o.bun) O(face2, -12, -11, 7.5, hair);
    if (!o.noface) {
      L(face2, 2.5, -4.5, 6, -5, shade(hair, 0.1), 1.4); L(face2, 8.5, -5, 11.5, -4.5, shade(hair, 0.1), 1.4);
      O(face2, 4.5, -1, 1.7, '#1a1a1b'); O(face2, 10, -1, 1.7, '#1a1a1b');
      P(face2, 'M12 0Q14.5 4 11.5 4.5', 'none', {stroke: shade(skin, -0.3), 'stroke-width': 1.3, 'stroke-linecap': 'round'});
      P(face2, 'M4.5 8Q7.5 10 10.5 8', 'none', {stroke: '#8a4b38', 'stroke-width': 1.5, 'stroke-linecap': 'round'});
    }
    if (o.headset) { P(face2, 'M-9 -9C-6 -20 8 -20 11 -10', 'none', {stroke: C.amber, 'stroke-width': 3}); R(face2, -6.5, -5, 7, 11, C.amber, 3); P(face2, 'M-3 5Q0 11 8 9', 'none', {stroke: C.amber, 'stroke-width': 2}); }
    var armF = arm(upper, 0);

    function turn(node, x, y, deg) { node.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + deg.toFixed(1) + ')'); }
    return function (x, y, st) {
      st = st || {};
      var s = st.s || 1, dir = st.dir || 1;
      root.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (dir * s) + ' ' + s + ')');
      var moving = st.walk !== undefined && st.walk !== null, crouch = st.crouch || 0;
      var p = moving ? st.walk / 13 : 0, swing = moving ? Math.sin(p) : 0, lift = moving ? Math.cos(p) : 0;
      var drop = crouch * 20 + (moving ? -Math.abs(lift) * 2.4 + 1.2 : 0);
      body.setAttribute('transform', 'translate(0 ' + drop.toFixed(1) + ')');
      function legPose(l, hipX, a, bend, rest) {
        turn(l.hip, hipX, -46, (moving ? -a * 27 : rest) - crouch * 66);
        turn(l.knee, 0, 23, (moving ? Math.max(0, bend) * 48 + 4 : 2) + crouch * 116);
      }
      legPose(legF, 3, swing, lift, -3);
      legPose(legB, -3, -swing, -lift, 4);
      var lean = (moving ? 4 : 0) + crouch * 16;
      upper.setAttribute('transform', 'rotate(' + lean.toFixed(1) + ' 0 -46)');
      var f = st.armF !== undefined ? st.armF : moving ? swing * 26 - 2 : -4;
      var b = st.armB !== undefined ? st.armB : moving ? -swing * 26 - 2 : 6;
      turn(armF.sh, 4, -79, f); turn(armF.elbow, 0, 18, st.armF !== undefined ? (f < -60 ? -10 : -26) : -12 - Math.max(0, -swing) * 20);
      turn(armB.sh, -3, -79, b); turn(armB.elbow, 0, 18, st.armB !== undefined ? -18 : -12 - Math.max(0, swing) * 20);
      if (st.alpha !== undefined) alpha(root, st.alpha);
    };
  }



  /* detection brackets with a label */
  function bracket(parent, label, color, inside) {
    var g = el('g', {}, parent), halo = P(g, '', 'none', {stroke: color, 'stroke-width': 8, opacity: 0.2}),
        /* a dark line under the corners keeps a white bracket readable on a white car or wall */
        under = P(g, '', 'none', {stroke: '#000000', 'stroke-width': 5.4, opacity: 0.55}),
        frame = P(g, '', 'none', {stroke: color, 'stroke-width': 2.8}), tag = el('g', {}, g);
    if (!label) tag.style.display = 'none';
    var bg = R(tag, 0, -23, 10, 20, color, 3), t = X(tag, 7, -9, label, {fill: C.ink, size: 12, weight: 700, font: 'mono'});
    function size(s) { bg.setAttribute('width', s ? wide(tr(s), 12, 'mono', 700) + 14 : 14); }
    size(label); alpha(g, 0);
    return function (x, y, w, h, a, text, tone) {
      /* a bracket whose subject has left the picture goes with it, instead of leaving its tag in a corner */
      if (w > 0 && h > 0) {
        var across = Math.max(0, Math.min(x + w, VIEW.x + VIEW.w) - Math.max(x, VIEW.x)),
            down = Math.max(0, Math.min(y + h, 540) - Math.max(y, 0));
        a *= clamp((across * down / (w * h) - 0.2) / 0.25);
      }
      alpha(g, a);
      if (a < 0.005) return;
      var c = Math.min(16, w / 3), grow = (1 - a) * 8;
      x -= grow; y -= grow; w += grow * 2; h += grow * 2;
      var d = 'M' + x + ' ' + (y + c) + 'V' + y + 'H' + (x + c) + 'M' + (x + w - c) + ' ' + y + 'H' + (x + w) + 'V' + (y + c) +
        'M' + (x + w) + ' ' + (y + h - c) + 'V' + (y + h) + 'H' + (x + w - c) + 'M' + (x + c) + ' ' + (y + h) + 'H' + x + 'V' + (y + h - c);
      frame.setAttribute('d', d); halo.setAttribute('d', d); under.setAttribute('d', d);
      if (text !== undefined) { say(t, text); size(text); }
      var span = (+bg.getAttribute('width')) * VIEW.k, tx = Math.max(VIEW.x + 4, Math.min(VIEW.x + VIEW.w - span - 4, x));
      /* near the top the tag moves inside the box, and never under the recorder header */
      var ty = Math.min(536, Math.max(48 + 23 * VIEW.k, inside || y < 50 + 23 * VIEW.k ? y + 23 * VIEW.k + 4 : y));
      if (t.textContent) {
        var high = 23 * VIEW.k + 2;
        TAGS.forEach(function (o) {
          if (tx < o.x + o.w && tx + span > o.x && Math.abs(ty - o.y) < high) ty = o.y - high >= 48 + 23 * VIEW.k ? o.y - high : o.y + high;
        });
        TAGS.push({x: tx, y: ty, w: span});
      }
      tag.setAttribute('transform', 'translate(' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ') scale(' + VIEW.k + ')');
      if (tone) { frame.setAttribute('stroke', tone); halo.setAttribute('stroke', tone); bg.setAttribute('fill', tone); }
    };
  }

  /* alert / status card that slides in */
  /* a card keeps its right edge and grows to the left when its words need more room */
  function card(parent, x, y, w, title, sub, color) {
    var g = el('g', {}, parent), need = Math.max(w, wide(tr(title), 15.5, 'disp', 700) + 34, wide(tr(sub), 12.5) + 34);
    x -= need - w; w = need;
    R(g, 0, 0, w, 62, 'rgba(17,18,18,.95)', 7, {stroke: color, 'stroke-width': 1.4});
    R(g, 0, 8, 4, 46, color, 2);
    var t = X(g, 18, 27, title, {size: 15.5, weight: 700, font: 'disp'}), s = X(g, 18, 47, sub, {size: 12.5, fill: C.dim});
    alpha(g, 0);
    return function (a, title2, sub2) {
      alpha(g, a); place(g, x + (1 - a) * 40, y);
      if (title2) say(t, title2);
      if (sub2) say(s, sub2);
    };
  }
  /* a pill is at least w wide; at the right edge of the picture it grows leftwards, elsewhere both ways */
  function pill(parent, x, y, w, text, color) {
    var g = G(parent, x, y), right = x + w > 900;
    var bg = R(g, 0, 0, w, 28, 'rgba(12,12,12,.85)', 14, {stroke: color, 'stroke-width': 1.3});
    var t = X(g, w / 2, 19, text, {size: 12.5, anchor: 'middle', font: 'mono'});
    var me = {node: g, width: w, left: 0, show: function (a) { alpha(g, a); }};
    function fit() {
      me.width = Math.max(w, wide(t.textContent, 12.5, 'mono') + 24);
      me.left = right ? w - me.width : (w - me.width) / 2;
      bg.setAttribute('x', me.left); bg.setAttribute('width', me.width); t.setAttribute('x', me.left + me.width / 2);
    }
    me.set = function (s, tone) {
      if (tr(s) !== t.textContent) { say(t, s); fit(); }
      if (tone) bg.setAttribute('stroke', tone);
    };
    fit();
    return me;
  }
  function hud(parent, label, start) {
    var g = el('g', {}, parent), clock = /^CAM/.test(label), w = wide(tr(label), 12.5, 'mono') + 44;
    var from = (start || '22:41:05').split(':').map(Number);
    R(g, 14, 14, w + (clock ? 78 : 0), 28, 'rgba(8,8,8,.74)', 4);
    var dot = O(g, 28, 28, 5, C.red);
    X(g, 40, 32.5, label, {size: 12.5, font: 'mono'});
    var time = clock ? X(g, 14 + w + 2, 32.5, '', {size: 12.5, font: 'mono', fill: C.amber2}) : null;
    var draw = function (T) {
      dot.setAttribute('opacity', (T % 1.2) < 0.75 ? 1 : 0.25);
      if (time) { var sec = from[2] + Math.floor(T); say(time, [from[0], from[1] + Math.floor(sec / 60), sec % 60].map(function (n) { return n < 10 ? '0' + n : '' + n; }).join(':')); }
    };
    draw.show = function (on) { alpha(g, on ? 1 : 0); };
    return draw;
  }

  /* ---- scenes: build(svg, S = step start times, D = total, uid) -> update(T) */
  var SCENES = {};

  /* ---- labels over the 3D clips -------------------------------------------------------
     The pictures are rendered videos (tools/render3d). Each clip comes with a list that says,
     frame by frame, where people and things are on a 960 x 540 picture; only text is drawn here. */
  var CLIP_NAMES = ['perimeter', 'entrance', 'deter', 'vehicle', 'evidence', 'patrol', 'analytics', 'inventory'];
  var OVER = {};

  /* a bracket that follows one tracked box */
  function follow(world, id, label, color, inset, inside) {
    var draw = bracket(world, label, color, inside), m = inset || 0;
    return function (f, text, tone, strength) {
      var b = f && f.b && f.b[id];
      if (!b) { draw(0, 0, 0, 0, 0); return 0; }
      draw(b[0] + m, b[1] + m, b[2] - m * 2, b[3] - m * 2, b[4] * (strength === undefined ? 1 : strength), text, tone);
      return b[4];
    };
  }
  /* a small name tag that floats at a tracked point and stays inside the frame */
  function floating(world, width, text, color, drop) {
    var p = pill(world, 0, 0, width, text, color);
    return function (point, a, label, tone) {
      /* a tag whose subject has left the picture goes with it */
      if (point && (point[0] < VIEW.x - 30 || point[0] > VIEW.x + VIEW.w + 30)) point = null;
      p.show(point ? a : 0);
      if (!point) return;
      if (label !== undefined) p.set(label, tone);
      var span = p.width * VIEW.k, from = Math.max(VIEW.x + 6, Math.min(VIEW.x + VIEW.w - span - 6, point[0] - span / 2));
      place(p.node, from - p.left * VIEW.k, Math.max(50, Math.min(536 - 30 * VIEW.k, point[1] - 30 * VIEW.k + (drop || 0))), VIEW.k);
    };
  }
  function panel(parent, x, y, w, h, stroke) {
    var g = G(parent, x, y);
    R(g, 0, 0, w, h, 'rgba(17,18,18,.94)', 9, stroke ? {stroke: stroke, 'stroke-width': 1.4} : {});
    return g;
  }
  function heading(g, text) { X(g, 18, 28, text, {size: 11.5, fill: C.amber, font: 'mono', weight: 700}); }

  OVER.perimeter = function (world, S, D, ui) {
    var who = follow(world, 'person', 'PERSON', C.amber);
    var tick = hud(ui.tl, 'CAM 01 · PERIMETER');
    var mode = pill(ui.tr, 760, 14, 186, 'NIGHT VIEW', C.dim);
    var alert = card(ui.br, 586, 462, 356, 'Activity near irrigation equipment', 'Operator alerted · clip marked for review', C.amber);
    return function (T, f) {
      who(f, T >= S[2] ? 'PERSON · TRACKING' : 'PERSON');
      mode.set(T >= S[2] + 0.2 ? 'COLOR · 1.5× ZOOM' : 'NIGHT VIEW', T >= S[2] ? C.amber : C.dim);
      alert(ease(T, S[3], S[3] + 0.6));
      tick(T);
    };
  };

  OVER.entrance = function (world, S, D, ui) {
    var one = follow(world, 'p1', 'PERSON 1', C.amber), two = follow(world, 'p2', 'PERSON 2', C.cyan);
    var tick = hud(ui.tl, 'CAM 02 · ENTRANCE', '17:24:08');
    var count = pill(ui.tr, 756, 14, 190, 'PEOPLE IN VIEW: 0', C.amber);
    var log = panel(ui.br, 656, 354, 286, 112);
    heading(log, 'ARRIVAL LOG');
    var rows = ['Person 1 · gate, east side', 'Person 2 · walkway, west side'].map(function (t, k) {
      var g = G(log, 0, 54 + k * 28); O(g, 21, -4, 4, k ? C.cyan : C.amber); X(g, 34, 0, t, {size: 13.5}); return g;
    });
    var bar = G(ui.w, 30, 482);
    R(bar, 0, 0, 900, 42, 'rgba(17,18,18,.94)', 8);
    R(bar, 20, 19, 860, 5, C.line, 2);
    R(bar, 330, 16, 210, 11, C.amber, 5); R(bar, 560, 16, 120, 11, C.cyan, 5);
    var head = R(bar, 20, 9, 4, 25, C.white, 2);
    X(bar, 878, 14, 'SAVED · SEARCHABLE', {size: 10.5, anchor: 'end', fill: C.dim, font: 'mono'});
    return function (T, f) {
      var a = one(f), b = two(f);
      count.set('PEOPLE IN VIEW: ' + ((a > 0.5 ? 1 : 0) + (b > 0.5 ? 1 : 0)));
      alpha(log, ease(T, S[2], S[2] + 0.5));
      alpha(rows[0], ease(T, S[2] + 0.3, S[2] + 0.7)); alpha(rows[1], ease(T, S[2] + 1.1, S[2] + 1.5));
      alpha(bar, ease(T, S[3], S[3] + 0.5));
      head.setAttribute('x', 20 + 640 * ease(T, S[3] + 0.4, D - 0.4));
      tick(T);
    };
  };

  /* what the guard says: a white speech bubble whose tail ends on a tracked point */
  function speech(world, lines, w) {
    var g = el('g', {}, world), h = 22 + lines.length * 21;
    w = lines.reduce(function (most, l) { return Math.max(most, wide(tr(l), 15, '', 700) + 30); }, w);
    R(g, 0, 0, w, h, '#fff', 12);
    var tail = P(g, '', '#fff');
    lines.forEach(function (l, i) { X(g, w / 2, 29 + i * 21, l, {fill: C.ink, size: 15, weight: 700, anchor: 'middle'}); });
    alpha(g, 0);
    return function (a, tip, side) {
      alpha(g, tip ? a : 0);
      if (!tip) return;
      var x, y;
      var k = VIEW.k > 1 ? 1.2 : 1;
      x = Math.max(VIEW.x + 8, Math.min(VIEW.x + VIEW.w - w * k - 8, side === 'left' ? tip[0] - (w + 46) * k : tip[0] - (w - 4) * k));
      y = Math.max(52, Math.min(430, side === 'left' ? tip[1] - 24 * k : tip[1] - (h + 52) * k));
      place(g, x, y, k);
      var tx = Math.max(6, (tip[0] - x) / k - (side === 'left' ? 30 : 14)), ty = (tip[1] - y) / k - (side === 'left' ? 0 : 16);
      tail.setAttribute('d', side === 'left' ? 'M' + (w - 2) + ' ' + (h / 2 - 11) + 'L' + Math.max(w, tx) + ' ' + ty.toFixed(1) + 'L' + (w - 2) + ' ' + (h / 2 + 11) + 'Z'
        : 'M' + (w - 62) + ' ' + (h - 2) + 'L' + tx.toFixed(1) + ' ' + Math.max(h, ty).toFixed(1) + 'L' + (w - 32) + ' ' + (h - 2) + 'Z');
    };
  }

  OVER.deter = function (world, S, D, ui) {
    var crew = [1, 2, 3].map(function (n) { return follow(world, 'p' + n, 'PERSON ' + n, C.amber); });
    var talk = speech(world, ['You are on camera.', 'Please leave the area now.'], 270);
    var tick = hud(ui.tl, 'CAM 03 · YARD · AFTER HOURS');
    var room = G(ui.tl); var live = hud(room, 'REMOTE GUARD · LIVE VIEW');
    var status = pill(ui.tr, 756, 14, 190, 'MONITORING', C.dim);
    var done = card(ui.br, 586, 462, 356, 'Area clear', 'Event recorded with video and time', C.green);
    return function (T, f) {
      var inside = !!f && f.v === 'room';
      var tone = T >= S[3] + 1.2 ? C.green : T >= S[1] ? C.red : C.amber;
      crew.forEach(function (c) { c(f, undefined, tone); });
      status.set(T >= S[4] ? 'RESOLVED' : T >= S[3] ? 'ALARM ACTIVE' : T >= S[2] ? 'VOICE WARNING' : T >= S[1] ? 'ALERT: 3 PEOPLE' : 'MONITORING',
                 T >= S[4] ? C.green : T >= S[1] ? C.red : C.dim);
      var talking = ease(T, S[2] + 1.1, S[2] + 1.5) * (1 - ease(T, S[3] + 0.1, S[3] + 0.5));
      talk(talking, f && f.p && f.p.bubble, inside ? 'above' : 'left');
      done(ease(T, S[4] + 1, S[4] + 1.6));
      alpha(room, inside ? 1 : 0);
      tick(T); live(T);
      tick.show(!inside);
    };
  };

  OVER.vehicle = function (world, S, D, ui) {
    var vbox = follow(world, 'vehicle', 'VEHICLE · PARKED', C.cyan), pbox = follow(world, 'person', 'PERSON', C.amber);
    var tick = hud(ui.tl, 'CAM 04 · SIDE DRIVEWAY', '19:12:31');
    var room = G(ui.tl); var live = hud(room, 'OPERATOR · LIVE VIEW');
    var check = panel(ui.bl, 24, 366, 232, 154, C.amber);
    heading(check, 'HUMAN VERIFICATION');
    X(check, 18, 56, 'Is this expected?', {size: 16, weight: 700, font: 'disp'});
    var a1 = G(check, 18, 70); var a1b = R(a1, 0, 0, 196, 30, C.panel, 6, {stroke: C.line}); X(a1, 12, 20, 'Yes: log the visit', {size: 13});
    var a2 = G(check, 18, 108); R(a2, 0, 0, 196, 30, C.panel, 6, {stroke: C.line}); X(a2, 12, 20, 'No: warn by speaker', {size: 13});
    var tap = O(check, 0, 0, 11, 'rgba(255,255,255,.35)', {stroke: '#fff', 'stroke-width': 2});
    var done = card(ui.br, 586, 462, 356, 'Visit verified and recorded', 'Vehicle, person and time kept together', C.green);
    return function (T, f) {
      var inside = !!f && f.v === 'room';
      vbox(f);
      pbox(f, T >= S[2] ? 'PERSON · TRACKING' : 'PERSON', T >= S[3] + 2.1 ? C.green : C.amber);
      alpha(check, ease(T, S[3], S[3] + 0.5) * (1 - ease(T, S[4], S[4] + 0.4)));
      var press = ease(T, S[3] + 0.9, S[3] + 1.9);
      place(tap, lerp(120, 188, press), lerp(150, 85, press));
      a1b.setAttribute('fill', T >= S[3] + 2 ? '#3d3e41' : C.panel);
      done(ease(T, S[4] + 0.2, S[4] + 0.8));
      alpha(room, inside ? 1 : 0);
      tick(T); live(T);
      tick.show(!inside);
    };
  };

  OVER.evidence = function (world, S, D, ui) {
    var i;
    var who = follow(world, 'person', 'PERSON', C.amber), gap = follow(world, 'wall', 'ITEMS MISSING', C.red);
    var tick = hud(ui.tl, 'CAM 05 · FRONT ENTRANCE', '23:17:42');
    var flag = card(ui.br, 612, 462, 330, 'Property damage flagged', 'Recording continues · operator notified', C.red);
    var tl = G(ui.w, 30, 428);
    R(tl, 0, 0, 900, 96, 'rgba(17,18,18,.95)', 10);
    X(tl, 20, 27, 'EVIDENCE · FRONT ENTRANCE', {size: 12, fill: C.amber, font: 'mono', weight: 700});
    R(tl, 20, 55, 640, 8, C.line, 4);
    for (i = 0; i <= 16; i++) L(tl, 20 + i * 40, 69, 20 + i * 40, 75, C.line, 2);
    var seg = R(tl, 270, 50, 0.1, 18, C.red, 5), head = R(tl, 20, 43, 4, 32, C.white, 2);
    var btn = G(tl, 700, 34); var bbg = R(btn, 0, 0, 176, 44, C.amber, 6); var bt = X(btn, 88, 28, 'Export clip', {anchor: 'middle', size: 15, weight: 700, fill: C.ink});
    return function (T, f) {
      who(f, 'PERSON', T >= S[1] + 2.2 ? C.red : C.amber);
      gap(f);
      flag(ease(T, S[2], S[2] + 0.5) * (1 - ease(T, S[3], S[3] + 0.4)));
      alpha(tl, ease(T, S[3], S[3] + 0.5));
      var p = ease(T, S[3] + 0.5, S[3] + 2);
      head.setAttribute('x', 20 + 250 * ease(T, S[3] + 0.4, S[3] + 1.2) + 200 * ease(T, S[3] + 1.3, S[3] + 2.6));
      seg.setAttribute('width', Math.max(0.1, 200 * p));
      var saved = T >= S[3] + 2.8;
      bbg.setAttribute('fill', saved ? C.green : C.amber);
      say(bt, saved ? 'Clip saved ✓' : 'Export clip');
      tick(T);
    };
  };

  OVER.patrol = function (world, S, D, ui) {
    var blind = floating(world, 214, 'NOT SEEN BY FIXED CAMERAS', C.red);
    var dog = floating(world, 124, 'ROBOT PATROL', C.cyan), bird = floating(world, 74, 'DRONE', C.amber);
    var who = follow(world, 'person', 'PERSON', C.red);
    var tick = hud(ui.tl, 'SITE VIEW · PATROL');
    var legend = pill(ui.tr, 718, 14, 228, 'FIXED CAMERAS', C.amber);
    var alert = card(ui.br, 578, 462, 364, 'Patrol finding: person in the east yard', 'Robot and drone views sent to the operator', C.red);
    return function (T, f) {
      var p = (f && f.p) || {};
      blind(p.blind, ease(T, 1.0, 1.6) * (1 - ease(T, S[2], S[2] + 0.6)));
      dog(p.dog, ease(T, S[1] + 0.3, S[1] + 0.7) * (1 - ease(T, S[3], S[3] + 0.4)));
      bird(p.drone, ease(T, S[2] + 0.3, S[2] + 0.7) * (1 - ease(T, S[3], S[3] + 0.4)));
      who(f);
      legend.set(T < S[1] ? 'FIXED CAMERAS' : T < S[2] ? '+ ROBOT PATROL' : '+ ROBOT + DRONE', T < S[1] ? C.amber : C.cyan);
      alert(ease(T, S[3] + 1, S[3] + 1.6));
      tick(T);
    };
  };

  OVER.analytics = function (world, S, D, ui) {
    var rate = [0.62, 0.5, 0.24];
    var stations = [1, 2, 3].map(function (n) { return {box: follow(world, 's' + n, '', C.cyan, 16), tag: floating(world, 164, '', C.cyan, 28)}; });
    var bench = card(ui.br, 576, 462, 366, 'Station 3 is below the benchmark', 'Worth a look: workflow, stock or equipment', C.amber);
    var hall = follow(world, 'building', 'BUILDING', C.amber);
    var cars = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return follow(world, 'car' + i, i === 5 ? 'CARS · 9' : '', C.cyan); });
    var truck = follow(world, 'truck', 'TRUCK', C.amber);
    var walkers = [follow(world, 'w1', 'PERSON', C.green), follow(world, 'w2', 'PERSON', C.green)];
    var dash = panel(ui.bl, 24, 358, 380, 164, C.amber);
    heading(dash, 'DASHBOARD · SAMPLE VALUES');
    var bars = [['Station 1', 0.9, C.green], ['Station 2', 0.74, C.green], ['Station 3', 0.36, C.amber], ['Vehicles on site', 0.62, C.cyan]].map(function (r, k) {
      X(dash, 18, 56 + k * 29, r[0], {size: 13}); R(dash, 146, 46 + k * 29, 214, 11, C.line, 5);
      return {r: R(dash, 146, 46 + k * 29, 0.1, 11, r[2], 5), v: r[1]};
    });
    var tick = hud(ui.tl, 'AI ANALYTICS · ILLUSTRATION');
    return function (T, f) {
      var p = (f && f.p) || {}, cafe = !!f && f.v === 'cafe';
      stations.forEach(function (s, k) {
        var n = Math.min(8, Math.floor(Math.min(T, S[2]) * rate[k] * 1.9) + 1);
        var tone = k === 2 && T >= S[1] ? C.amber : C.cyan;
        s.box(f, undefined, tone, k === 2 && T >= S[1] ? 1 : 0.55);
        s.tag(cafe ? p['s' + (k + 1)] : null, ease(T, 0.4 + k * 0.2, 0.9 + k * 0.2), 'STATION ' + (k + 1) + ' · ' + n + (n === 1 ? ' CUP' : ' CUPS'), tone);
      });
      bench(cafe ? ease(T, S[1], S[1] + 0.6) : 0);
      hall(f); cars.forEach(function (c) { c(f); }); truck(f); walkers.forEach(function (w) { w(f); });
      alpha(dash, ease(T, S[3], S[3] + 0.5));
      bars.forEach(function (b, i) { b.r.setAttribute('width', Math.max(0.1, 214 * b.v * ease(T, S[3] + 0.3 + i * 0.15, S[3] + 1.4 + i * 0.15))); });
      tick(T);
    };
  };

  OVER.inventory = function (world, S, D, ui) {
    var item = follow(world, 'item', 'SWITCH', C.amber), who = follow(world, 'person', 'TECHNICIAN 07', C.cyan), short = follow(world, 'low', 'LOW STOCK', C.red, 0, true);
    /* a low strip, so the technician and the shelves stay in view */
    var list = panel(ui.bl, ui.narrow ? 12 : 24, 430, 552, 94, C.line);
    heading(list, 'INVENTORY · SAMPLE DATA');
    var logs = ['Check-out · Technician 07 took 1 switch', 'Check-in · Technician 07 returned 1 switch', 'Report · Dashboard updated'].map(function (t, j) {
      return X(list, 534, 28, t, {size: 12.5, anchor: 'end', fill: j === 2 ? C.green : C.white});
    });
    var counts = ['A · Cameras', 'B · Cables', 'C · Switches'].map(function (n, j) {
      R(list, 18 + j * 175, 42, 166, 40, '#262628', 8); X(list, 30 + j * 175, 67, n, {size: 13.5});
      return X(list, 172 + j * 175, 69, '', {size: 20, weight: 700, anchor: 'end', font: 'mono'});
    });
    var low = pill(list, 282, 48, 42, 'LOW', C.red);
    var tick = hud(ui.tl, 'STOCK ROOM · ILLUSTRATION');
    return function (T, f) {
      var sweep = lin(T, 0.3, 2.4), out = T >= S[1] + 1.9 && T < S[3] + 1.9;
      item(f); who(f); short(f);
      say(counts[0], sweep > 0.3 || T >= S[1] ? '6' : '–');
      say(counts[1], sweep > 0.6 || T >= S[1] ? '2' : '–');
      say(counts[2], sweep > 0.9 || T >= S[1] ? (out ? '5' : '6') : '–');
      counts[2].setAttribute('fill', (T >= S[2] && T < S[2] + 2) ? C.amber : C.white);
      low.show(ease(T, S[2] + 0.8, S[2] + 1.2));
      /* only the newest entry is shown */
      var from = [S[2], S[3] + 2, S[3] + 3];
      logs.forEach(function (l, j) { alpha(l, ease(T, from[j] - 0.05, from[j] + 0.1) * (j < 2 && T >= from[j + 1] - 0.05 ? 0 : 1)); });
      tick(T);
    };
  };

  /* pictures rendered from the same 3D people and cars as the clips (tools/render3d/stills.mjs) */
  function picture3d(parent, name, x, y, w, h, extra) {
    var a = {href: MV.base + 'assets/img/scenes/' + name + '.webp', x: x, y: y, width: w, height: h};
    for (var k in extra || {}) a[k] = extra[k];
    return el('image', a, parent);
  }

  SCENES.search = function (svg, S, D, uid, ui) {
    var plates = ['DEMO 104', 'DEMO 217', 'DEMO 482', 'DEMO 530', 'TEST 061', 'TEST 288', 'SMPL 735', 'SMPL 902'];
    /* an upright phone gets the same screen drawn narrower, so nothing is cut off */
    var N = !!ui.narrow;
    var gx = N ? 150 : 66, cw = N ? 108 : 126, gap = N ? 118 : 140, sx = N ? 622 : 640, sw = N ? 188 : 254, fw = N ? 660 : 828;
    function mx(x) { return gx + (x - 66) * fw / 828; }
    R(svg, -200, -200, 1360, 940, '#0f0f0f');
    glow(svg, 480, 40, 620, 330, '#65666b', 0.2);
    R(svg, N ? 130 : 40, 30, N ? 700 : 880, 480, lg([[0, '#202022'], [1, '#151516']]), 14, {stroke: C.line});
    X(svg, gx, 68, 'Recognition & footage search', {size: 19, weight: 700, font: 'disp'});
    var tabs = ['Faces', 'License plates', 'Footage'].map(function (t, i) {
      var g = G(svg, gx + i * 156, 86);
      return {bg: R(g, 0, 0, 146, 32, 'transparent', 16, {stroke: C.line}), t: X(g, 73, 21, t, {anchor: 'middle', size: 13.5, weight: 600})};
    });
    var faces = G(svg), fsel = [];
    [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (i) {
      var x = gx + (i % 4) * gap, y = 138 + Math.floor(i / 4) * 172, side = Math.min(120, cw - 4);
      R(faces, x, y, cw, 156, '#262628', 10);
      picture3d(faces, 'face-' + (i + 1), x + (cw - side) / 2, y + 126 - side, side, side);
      X(faces, x + cw / 2, y + 142, 'Visitor ' + (i + 1), {anchor: 'middle', size: 12.5, fill: C.dim});
      fsel.push(R(faces, x, y, cw, 156, 'none', 10, {stroke: C.amber, 'stroke-width': 3, opacity: 0}));
    });
    var visits = G(faces, sx, 138);
    R(visits, 0, 0, sw, 328, C.panel, 10);
    picture3d(visits, 'face-3', sw / 2 - 55, 6, 110, 110);
    X(visits, sw / 2, 134, 'Visitor 3', {anchor: 'middle', size: 17, weight: 700, font: 'disp'});
    X(visits, sw / 2, 156, 'Seen 3 times in this demo', {anchor: 'middle', size: 12.5, fill: C.dim});
    var vrows = [['09:12', 'Entrance camera'], ['11:47', 'Loading dock'], ['16:05', 'Parking lot']].map(function (v, i) {
      var g = G(visits, N ? 9 : 18, 178 + i * 46); R(g, 0, 0, N ? 170 : 218, 36, '#262628', 7);
      X(g, N ? 8 : 12, 23, v[0], {size: 13, fill: C.amber, font: 'mono'}); X(g, N ? 56 : 72, 23, v[1], {size: N ? 12.5 : 13}); return g;
    });
    var pl = G(svg), psel = [];
    var box = G(pl, sx, 138); R(box, 0, 0, sw, 42, '#101111', 8, {stroke: C.amber});
    var typed = X(box, 16, 27, '', {size: 16, font: 'mono'});
    X(pl, sx, 206, 'Search by plate number', {size: 12.5, fill: C.dim});
    plates.forEach(function (n, i) {
      var x = gx + (i % 4) * gap, y = 138 + Math.floor(i / 4) * 172;
      var g = G(pl);
      R(g, x, y, cw, 156, '#262628', 10);
      picture3d(g, 'car-' + (i + 1), x - 12, y + 56 - (cw + 24) / 3, cw + 24, (cw + 24) * 2 / 3);
      R(g, x + cw / 2 - 49, y + 108, 98, 30, '#f7f9fc', 5); X(g, x + cw / 2, y + 129, n, {anchor: 'middle', size: 14, weight: 700, fill: C.ink, font: 'mono'});
      psel.push({g: g, ring: R(pl, x, y, cw, 156, 'none', 10, {stroke: C.amber, 'stroke-width': 3, opacity: 0})});
    });
    var foot = G(svg);
    /* the lot, and the car from the same camera: its wheels touch the ground 22 units above the lower edge */
    picture3d(foot, 'lot', gx, 138, fw, 268, {preserveAspectRatio: 'xMidYMid slice'});
    R(foot, gx, 138, fw, 268, 'none', 3, {stroke: C.line, 'stroke-width': 2});
    var tg = G(foot);
    el('ellipse', {cx: 0, cy: -1, rx: 84, ry: 6, fill: '#070707', opacity: 0.5}, tg);
    picture3d(tg, 'car-side', -130, -77.8, 260, 100);
    var tbox = bracket(foot, 'DEMO 482', C.amber);
    R(foot, gx, 428, fw, 56, C.panel, 10);
    R(foot, mx(90), 453, 780 * fw / 828, 6, C.line, 3);
    [[190, 40], [360, 22], [520, 130], [742, 36]].forEach(function (m, i) { R(foot, mx(m[0]), 449, m[1] * fw / 828, 14, i === 2 ? C.amber : '#58595d', 4); });
    var head = R(foot, mx(90), 440, 4, 32, C.white, 2);
    var tap = O(svg, 0, 0, 13, 'rgba(255,255,255,.3)', {stroke: '#fff', 'stroke-width': 2});
    var tick = pill(svg, N ? 616 : 700, 48, 194, 'SAMPLE DATA ONLY', C.dim);
    return function (T) {
      var view = T < S[2] ? 0 : T < S[3] ? 1 : 2;
      tabs.forEach(function (t, i) { t.bg.setAttribute('fill', i === view ? C.amber : 'transparent'); t.t.setAttribute('fill', i === view ? C.ink : C.white); });
      alpha(faces, view === 0 ? 1 : 0); alpha(pl, view === 1 ? ease(T, S[2], S[2] + 0.3) : 0); alpha(foot, view === 2 ? ease(T, S[3], S[3] + 0.3) : 0);
      var picked = T >= S[1] + 0.9;
      fsel.forEach(function (r, i) { r.setAttribute('opacity', view === 0 && ((T < S[1] && Math.floor(T * 3) % 8 === i) || (picked && i === 2)) ? 1 : 0); });
      alpha(visits, ease(T, S[1] + 1, S[1] + 1.4));
      vrows.forEach(function (r, i) { alpha(r, ease(T, S[1] + 1.5 + i * 0.35, S[1] + 1.8 + i * 0.35)); });
      var n = Math.floor(lin(T, S[2] + 0.7, S[2] + 2.2) * 8);
      say(typed, 'DEMO 482'.slice(0, n) + (T % 0.8 < 0.45 ? '|' : ''));
      psel.forEach(function (p, i) { var hit = n >= 8 && i === 2; p.g.setAttribute('opacity', n >= 8 && i !== 2 ? 0.28 : 1); p.ring.setAttribute('opacity', hit ? 1 : 0); });
      var drive = ease(T, S[3] + 1, S[3] + 3.2), tx = lerp(mx(N ? 170 : 150), mx(600), drive);
      tg.setAttribute('transform', 'translate(' + tx.toFixed(2) + ' 384)');
      tbox(tx - 90, 320, 180, 70, ease(T, S[3] + 1.2, S[3] + 1.6));
      head.setAttribute('x', mx(90 + 430 * ease(T, S[3] + 0.3, S[3] + 1) + 125 * drive));
      /* the fingertip */
      var from = mx(120), third = gx + 2 * gap + cw - (N ? 9 : 20), tabX = gx + 284, rail = mx(590);
      var pts = T < S[1] ? [from, 480] : T < S[2] ? [lerp(from, third, ease(T, S[1], S[1] + 0.8)), lerp(480, 276, ease(T, S[1], S[1] + 0.8))]
        : T < S[3] ? [lerp(third, tabX, ease(T, S[2], S[2] + 0.5)), lerp(276, 118, ease(T, S[2], S[2] + 0.5))]
        : [lerp(tabX, rail, ease(T, S[3], S[3] + 0.4)), lerp(118, 470, ease(T, S[3], S[3] + 0.4))];
      place(tap, pts[0], pts[1]);
      tick.show(1);
    };
  };

  SCENES.decision = function (svg, S, D, uid, ui) {
    var i;
    R(svg, -200, -200, 1360, 940, lg([[0, '#111212'], [1, '#212123']]));
    glow(svg, 392, 246, 230, 200, '#f28d0c', 0.13); glow(svg, 706, 190, 330, 220, '#65666b', 0.18);
    R(svg, -200, 492, 1360, 250, '#28282a'); L(svg, -200, 492, 1160, 492, '#404144', 2);
    var sources = [['Cameras', 96], ['Sensors', 216], ['Business systems', 336]], wires = [], dots = [];
    sources.forEach(function (s, k) {
      var w = P(svg, 'M214 ' + (s[1] + 30) + 'C280 ' + (s[1] + 30) + ' 270 246 332 246', 'none', {stroke: C.line, 'stroke-width': 3});
      wires.push(w);
      R(svg, 34, s[1], 180, 60, '#262628', 10, {stroke: C.line});
      X(svg, 124, s[1] + 36, s[0], {anchor: 'middle', size: 15, weight: 600});
      for (i = 0; i < 3; i++) dots.push({w: w, o: O(svg, 0, 0, 5, C.amber), off: i / 3 + k * 0.11});
    });
    var ring = O(svg, 392, 246, 62, 'none', {stroke: C.amber, 'stroke-width': 3, 'stroke-dasharray': '26 14'});
    O(svg, 392, 246, 50, '#262628');
    X(svg, 392, 252, 'Analysis', {anchor: 'middle', size: 17, weight: 700, font: 'disp'});
    R(svg, 486, 60, 440, 262, 'rgba(17,18,18,.96)', 12, {stroke: C.line});
    X(svg, 508, 90, 'THROUGHPUT VS. BENCHMARK · SAMPLE', {size: 11.5, fill: C.amber, font: 'mono', weight: 700});
    for (i = 0; i < 4; i++) L(svg, 510, 130 + i * 52, 902, 130 + i * 52, '#2b2c2e', 1.5);
    var bench = L(svg, 510, 172, 902, 172, C.cyan, 2.5, {'stroke-dasharray': '9 8'});
    var benchT = X(svg, 902, 164, 'benchmark', {anchor: 'end', size: 11.5, fill: C.cyan, font: 'mono'});
    var line = P(svg, 'M510 190L552 178L594 182L636 164L678 170L720 160L762 262L804 256L846 188L902 168', 'none', {stroke: C.white, 'stroke-width': 3.5, 'stroke-linejoin': 'round'});
    var len = line.getTotalLength(); line.setAttribute('stroke-dasharray', len);
    var spot = G(svg, 762, 262); var halo = O(spot, 0, 0, 14, 'none', {stroke: C.red, 'stroke-width': 3}); O(spot, 0, 0, 6, C.red);
    var spotT = X(svg, 762, 300, 'dip in aisle 3', {anchor: 'middle', size: 12.5, fill: '#ffb0b0', font: 'mono'});
    var sug = G(svg, 486, 340);
    R(sug, 0, 0, 440, 162, '#212123', 12, {stroke: C.amber, 'stroke-width': 1.6});
    X(sug, 22, 32, 'SUGGESTED ACTION', {size: 11.5, fill: C.amber, font: 'mono', weight: 700});
    X(sug, 22, 62, 'Check aisle 3: restock timing and', {size: 17, weight: 700, font: 'disp'});
    X(sug, 22, 86, 'a possible blocked lane.', {size: 17, weight: 700, font: 'disp'});
    var ok = G(sug, 22, 106); var okb = R(ok, 0, 0, 150, 38, C.amber, 7); var okt = X(ok, 75, 25, 'Approve', {anchor: 'middle', size: 14.5, weight: 700, fill: C.ink});
    var no = G(sug, 184, 106); R(no, 0, 0, 120, 38, 'transparent', 7, {stroke: C.line}); X(no, 60, 25, 'Dismiss', {anchor: 'middle', size: 14.5});
    glow(svg, 372, 420, 130, 100, '#b2b3bc', 0.16);
    el('ellipse', {cx: 352, cy: 494, rx: 106, ry: 9, fill: '#070707', opacity: 0.45}, svg);
    var typing = picture3d(svg, 'desk', 190, 304, 304, 206.6), reaching = picture3d(svg, 'desk-reach', 190, 304, 304, 206.6);
    var tap = O(svg, 0, 0, 12, 'rgba(255,255,255,.3)', {stroke: '#fff', 'stroke-width': 2});
    var tick = hud(ui.tl, 'DECISION SUPPORT · ILLUSTRATION');
    return function (T) {
      dots.forEach(function (d) { var l = d.w.getTotalLength(), p = d.w.getPointAtLength(((T * 0.55 + d.off) % 1) * l); d.o.setAttribute('cx', p.x); d.o.setAttribute('cy', p.y); });
      ring.setAttribute('transform', 'rotate(' + (T * 50) % 360 + ' 392 246)');
      line.setAttribute('stroke-dashoffset', len * (1 - ease(T, S[1] + 0.2, S[2] + 0.8)));
      alpha(bench, ease(T, S[1], S[1] + 0.4)); alpha(benchT, ease(T, S[1], S[1] + 0.4));
      var a = ease(T, S[2] + 0.6, S[2] + 1);
      alpha(spot, a); alpha(spotT, a);
      halo.setAttribute('r', 11 + (T * 18) % 14);
      alpha(sug, ease(T, S[3], S[3] + 0.5));
      var press = ease(T, S[3] + 1.2, S[3] + 2.4), done = T >= S[3] + 2.5;
      alpha(tap, ease(T, S[3] + 1, S[3] + 1.3) * (1 - ease(T, S[3] + 2.9, S[3] + 3.1)));
      place(tap, lerp(380, 582, press), lerp(500, 466, press));
      okb.setAttribute('fill', done ? C.green : C.amber); say(okt, done ? 'Approved ✓' : 'Approve');
      var reach = ease(T, S[3] + 1.05, S[3] + 1.3) * (1 - ease(T, S[3] + 2.75, S[3] + 3.0));
      alpha(typing, reach < 0.5 ? 1 : 0); alpha(reaching, reach < 0.5 ? 0 : 1);
      tick(T);
    };
  };

  SCENES.failover = function (svg, S, D, uid, ui) {
    R(svg, -200, -200, 1360, 940, lg([[0, '#101111'], [1, '#202022']]));
    for (var q = -5; q < 29; q++) L(svg, q * 40, -200, q * 40, 740, '#1f2021', 1);
    for (q = -5; q < 19; q++) L(svg, -200, q * 40, 1160, q * 40, '#1f2021', 1);
    glow(svg, 140, 255, 190, 150, '#ffd48a', 0.16); glow(svg, 830, 255, 190, 150, '#65666b', 0.28);
    function building(x, y, w, h, name, kind) {
      var g = G(svg, x, y);
      R(g, 8, 10, w, h, 'rgba(0,0,0,.34)', 10);
      R(g, 0, 0, w, h, lg([[0, '#323234'], [1, '#212123']]), 10, {stroke: '#58595d', 'stroke-width': 2});
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) R(g, 22 + i * ((w - 62) / 2), 20 + j * 28, 18, 14, kind ? '#4d4d51' : '#f4d9ab', 2);
      X(g, w / 2, h - 14, name, {anchor: 'middle', size: 15, weight: 700, font: 'disp'});
      return g;
    }
    var top = P(svg, 'M220 232C340 96 620 96 740 232', 'none', {stroke: C.amber, 'stroke-width': 7, 'stroke-linecap': 'round'});
    var low = P(svg, 'M220 272C340 372 620 372 740 272', 'none', {stroke: '#58595d', 'stroke-width': 5, 'stroke-dasharray': '13 11'});
    var dr = P(svg, 'M830 322C830 430 700 448 574 448', 'none', {stroke: '#58595d', 'stroke-width': 4, 'stroke-dasharray': '5 9'});
    building(60, 188, 160, 134, 'Office'); building(740, 188, 180, 134, 'Server room', 1);
    var site = building(398, 394, 176, 112, 'Recovery site', 1);
    var t1 = X(svg, 480, 90, 'Primary: fiber link', {anchor: 'middle', size: 14, fill: C.amber, font: 'mono'});
    var t2 = X(svg, 480, 326, 'Backup path, on standby', {anchor: 'middle', size: 14, fill: C.dim, font: 'mono'});
    var t3 = X(svg, 740, 480, 'copies of data', {anchor: 'middle', size: 13, fill: C.dim, font: 'mono'});
    var packets = [], copies = [], i;
    for (i = 0; i < 7; i++) packets.push(O(svg, 0, 0, 8, '#fff', {stroke: C.amber, 'stroke-width': 3}));
    for (i = 0; i < 4; i++) copies.push(R(svg, -7, -9, 14, 18, C.cyan, 3));
    var cut = G(svg, 480, 130);
    O(cut, 0, 0, 25, '#2a0f14', {stroke: C.red, 'stroke-width': 3}); L(cut, -10, -10, 10, 10, C.red, 5); L(cut, 10, -10, -10, 10, C.red, 5);
    var sparks = [0, 1, 2, 3, 4, 5].map(function () { return L(cut, 0, 0, 0, 0, C.amber2, 3); });
    var tick = hud(ui.tl, 'HIGH AVAILABILITY · ILLUSTRATION');
    var status = pill(ui.tr, 710, 14, 236, 'NORMAL', C.green);
    var tl = top.getTotalLength(), ll = low.getTotalLength(), dl = dr.getTotalLength();
    return function (T) {
      var broken = T >= S[1] && T < S[4] + 0.8, switched = T >= S[2] && T < S[4] + 1.4;
      top.setAttribute('stroke', broken ? C.red : C.amber); top.setAttribute('stroke-dasharray', broken ? '30 22' : 'none');
      low.setAttribute('stroke', switched ? C.green : '#58595d'); low.setAttribute('stroke-dasharray', switched ? 'none' : '13 11');
      say(t1, broken ? 'Primary link down' : 'Primary: fiber link'); t1.setAttribute('fill', broken ? C.red : C.amber);
      say(t2, switched ? 'Backup path carrying traffic' : 'Backup path, on standby'); t2.setAttribute('fill', switched ? C.green : C.dim);
      var route = switched ? low : top, len = switched ? ll : tl;
      packets.forEach(function (p, i) {
        var f = (T * 0.34 + i / packets.length) % 1;
        var stalled = broken && !switched;
        var q = route.getPointAtLength((stalled ? Math.min(f, 0.44 - i * 0.035) : f) * len);
        p.setAttribute('cx', q.x); p.setAttribute('cy', q.y);
        p.setAttribute('stroke', switched ? C.green : stalled ? C.red : C.amber);
      });
      alpha(cut, broken ? 1 : 0);
      sparks.forEach(function (s, i) {
        var a = i * 1.05 + T * 3, r = 32 + ((T * 40 + i * 9) % 14);
        s.setAttribute('x1', Math.cos(a) * 29); s.setAttribute('y1', Math.sin(a) * 29); s.setAttribute('x2', Math.cos(a) * r); s.setAttribute('y2', Math.sin(a) * r);
      });
      var saving = ease(T, S[3], S[3] + 0.4);
      dr.setAttribute('stroke', saving > 0.5 ? C.cyan : '#58595d');
      copies.forEach(function (c, i) {
        var f = (T * 0.42 + i / 4) % 1, q = dr.getPointAtLength(f * dl);
        place(c, q.x, q.y); alpha(c, saving);
      });
      t3.setAttribute('fill', saving > 0.5 ? C.cyan : C.dim);
      status.set(T >= S[4] + 1.4 ? 'RESTORED' : switched ? 'RUNNING ON BACKUP' : broken ? 'FAULT DETECTED' : 'NORMAL', switched && T < S[4] + 1.4 ? C.amber : broken ? C.red : C.green);
      tick(T);
    };
  };

  /* ---- camera moves
     [time, x, y, zoom] on wide screens, then the same three for upright phones (a 4:3 frame) */
  var SHOTS = {
    search: function (S) { return [[0, 480, 270, 1, 480, 270, 1], [S[1] + 1, 505, 268, 1.07, 480, 270, 1], [S[2] + 0.2, 480, 255, 1.1, 480, 270, 1], [S[3], 480, 270, 1.03, 480, 270, 1]]; },
    decision: function (S) { return [[0, 480, 270, 1, 290, 280, 1], [S[1], 480, 266, 1.02, 707, 220, 1.42], [S[2] + 0.7, 482, 262, 1.04, 707, 225, 1.42], [S[3], 480, 270, 1, 707, 313, 1.42]]; },
    failover: function (S) { return [[0, 480, 270, 1, 480, 270, 0.82], [S[1], 480, 215, 1.05, 480, 200, 1.45], [S[2], 480, 290, 1.05, 480, 290, 0.82], [S[3], 505, 320, 1.05, 660, 270, 1.1], [S[4] + 0.8, 480, 270, 1, 480, 270, 0.82]]; }
  };
  /* where the camera is at time T; it eases into each new shot */
  function shotAt(list, T, narrow) {
    var o = narrow ? 4 : 1, i = 0;
    while (i + 1 < list.length && T >= list[i + 1][0]) i++;
    var a = list[Math.max(0, i - 1)], b = list[i], k = i ? ease(T, b[0], b[0] + 1.5) : 1;
    return [lerp(a[o], b[o], k), lerp(a[o + 1], b[o + 1], k), lerp(a[o + 2], b[o + 2], k)];
  }
  /* keep the frame inside the drawing; a frame wider than the drawing is centred */
  function hold(v, half, size) { return half * 2 >= size ? size / 2 : Math.max(half, Math.min(size - half, v)); }

  /* ---- the player */
  var uid = 0;
  var tall = window.matchMedia ? window.matchMedia('(max-width: 640px) and (orientation: portrait)') : {matches: false};
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* phones, and visitors who asked to save data, get the 720p copy of each clip */
  var small = (window.matchMedia && window.matchMedia('(max-width: 640px), (max-height: 520px)').matches) || !!(navigator.connection && navigator.connection.saveData);

  /* label positions for a clip, fetched once, only when the clip is first shown */
  var waiting = {};
  function tracks(name, then) {
    if (window.CLIPS && window.CLIPS[name]) { then(window.CLIPS[name]); return; }
    if (waiting[name]) { waiting[name].push(then); return; }
    waiting[name] = [then];
    var s = document.createElement('script');
    s.src = MV.base + 'assets/clips/' + name + '.js';
    s.onload = function () { var list = waiting[name]; delete waiting[name]; list.forEach(function (fn) { fn(window.CLIPS[name]); }); };
    s.onerror = function () { delete waiting[name]; };
    document.head.appendChild(s);
  }

  /* where a clip's picture lives: sets with words painted in them exist once per language */
  function picture(name) { return MV.base + 'assets/clips/' + (MV.lang !== 'en' && MV.signed.indexOf(name) >= 0 ? MV.lang + '/' : '') + name; }

  function player(root) {
    var stage = root.querySelector('.story-stage'), svg = stage.querySelector('svg');
    var infos = Array.prototype.slice.call(root.querySelectorAll('.scene-info'));
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var playBtn = root.querySelector('.story-play'), bar = root.querySelector('.story-bar b'), badge = root.querySelector('.story-badge');
    var auto = root.hasAttribute('data-auto');
    var T = 0, S = [], D = 1, update = null, at = 0, step = -1, visible = false, seen = false, playing = !calm, raf = 0, last = 0, items = [];
    var W = 960, world = null, ui = null, shade2 = null, shots = null;
    var caption = root.querySelector('.story-caption'), fullBtn = root.querySelector('.story-full');
    var video = null, clip = null, track = null, shown = -1;

    /* the video sits under the drawing; it is muted and inline so phones let it play by itself */
    function makeVideo() {
      var v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
      v.disablePictureInPicture = true; v.setAttribute('disableremoteplayback', '');
      stage.insertBefore(v, svg);
      v.addEventListener('seeked', function () { shown = v.currentTime; if (!playing || !visible) paint(); });
      v.addEventListener('loadeddata', function () { if (!playing || !visible) paint(); });
      return v;
    }
    /* the exact frame on screen, so labels never run ahead of the picture */
    function watch() {
      if (!video || !video.requestVideoFrameCallback) return;
      var v = video;
      v.requestVideoFrameCallback(function onFrame(now, meta) { shown = meta.mediaTime; v.requestVideoFrameCallback(onFrame); });
    }
    function fetchClip() {
      if (!clip || !video || video.getAttribute('data-clip') === clip) return;
      video.setAttribute('data-clip', clip);
      video.preload = 'auto';
      video.src = picture(clip) + (small ? '-s' : '') + '.mp4';
      shown = -1;
      if (T > 0.05) seekVideo(T);
      var name = clip;
      tracks(name, function (data) { if (clip === name) { track = data; paint(); } });
    }
    function seekVideo(t) {
      if (!video || !clip) return;
      var want = Math.max(0, Math.min(D - 0.04, t));
      shown = -1;
      if (video.readyState >= 1) video.currentTime = want;
      else video.addEventListener('loadedmetadata', function () { video.currentTime = want; }, {once: true});
    }
    function sync() {
      if (!video || !clip) return;
      var go = playing && visible && T < D - 0.05;
      if (!go) { if (!video.paused) video.pause(); return; }
      if (video.paused) {
        var p = video.play();
        if (p && p.catch) p.catch(function (err) { if (err && err.name === 'NotAllowedError') { playing = false; playBtn.textContent = tr('Play'); } });
      }
    }

    /* phones held upright get a 4:3 frame and larger labels */
    function layout() {
      W = tall.matches ? 720 : 960;
      svg.setAttribute('viewBox', '0 0 ' + W + ' 540');
      if (!ui) return;
      var k = W < 960 ? 1.25 : 1, f = W / 960, right = W - 960 * k, low = 540 * (1 - k);
      ui.tl.setAttribute('transform', 'scale(' + k + ')');
      ui.tr.setAttribute('transform', 'translate(' + right + ' 0) scale(' + k + ')');
      ui.bl.setAttribute('transform', 'translate(0 ' + low + ') scale(' + k + ')');
      ui.br.setAttribute('transform', 'translate(' + right + ' ' + low + ') scale(' + k + ')');
      ui.w.setAttribute('transform', 'translate(0 ' + (540 * (1 - f)) + ') scale(' + f + ')');
      if (shade2) shade2.setAttribute('width', W);
    }

    function paint() {
      var t = Math.min(T, D - 0.001);
      TAGS.length = 0;
      if (clip) {
        var pic = playing && shown >= 0 && T < D ? shown : t;
        var f = track ? track.frames[Math.max(0, Math.min(track.frames.length - 1, Math.round(pic * track.fps)))] : null;
        var crop = W < 960 ? Math.max(0, Math.min(960 - W, (f ? f.f : 480) - W / 2)) : 0;
        VIEW.x = crop; VIEW.w = W; VIEW.k = W < 960 ? 1.4 : 1;
        video.style.objectPosition = W < 960 ? (crop / (960 - W) * 100).toFixed(2) + '% 50%' : '50% 50%';
        world.setAttribute('transform', 'translate(' + (-crop).toFixed(2) + ' 0)');
        update(t, f);
      } else {
        VIEW.x = 0; VIEW.w = 960; VIEW.k = 1;
        update(t);
        var c = shotAt(shots, t, W < 960), z = c[2];
        var x = hold(c[0], W / 2 / z, 960), y = hold(c[1], 270 / z, 540);
        world.setAttribute('transform', 'translate(' + (W / 2) + ' 270) scale(' + z.toFixed(4) + ') translate(' + (-x).toFixed(2) + ' ' + (-y).toFixed(2) + ')');
      }
      var i = 0;
      while (i + 1 < S.length && T >= S[i + 1]) i++;
      if (i !== step) {
        step = i;
        items.forEach(function (li, k) { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); li.firstElementChild.setAttribute('aria-current', k === i ? 'step' : 'false'); });
        if (caption && items[i]) {
          caption.firstElementChild.textContent = (i + 1) + ' / ' + items.length + ' · ' + items[i].querySelector('strong').textContent;
          caption.lastElementChild.textContent = items[i].querySelector('em').textContent;
        }
      }
      bar.style.transform = 'scaleX(' + Math.min(1, T / D) + ')';
    }
    /* jump to a moment: the picture and the labels move together */
    function jump(t) { T = t; step = -1; seekVideo(t); paint(); }
    function load(n) {
      at = (n + infos.length) % infos.length;
      var info = infos[at], name = info.getAttribute('data-scene');
      infos.forEach(function (x, k) { x.hidden = k !== at; });
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === at ? 'true' : 'false'); });
      /* keep the chosen tab in view in the sideways list, without moving the page */
      if (tabs[at]) tabs[at].parentNode.scrollLeft = Math.max(0, tabs[at].offsetLeft - tabs[0].offsetLeft - 24);
      items = Array.prototype.slice.call(info.querySelectorAll('.story-steps li'));
      S = []; D = 0;
      items.forEach(function (li) { S.push(D); D += parseFloat(li.getAttribute('data-dur')); });
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('aria-label', info.querySelector('h3').textContent + tr(' (animation)'));
      badge.textContent = info.getAttribute('data-label');
      DEFS = el('defs', {}, svg);
      world = el('g', {}, svg);
      var isClip = CLIP_NAMES.indexOf(name) >= 0;
      shade2 = isClip ? null : R(svg, 0, 0, W, 540, rg([[0.55, '#040404', 0], [1, '#040404', 0.5]]), 0, {'pointer-events': 'none'});
      ui = {w: el('g', {}, svg), bl: el('g', {}, svg), br: el('g', {}, svg), tl: el('g', {}, svg), tr: el('g', {}, svg)};
      ui.narrow = tall.matches;
      T = calm ? Math.max(0, (S[1] || D) - 0.05) : 0; step = -1;
      stage.classList.toggle('is-clip', isClip);
      if (video && !video.paused) video.pause();
      if (isClip) {
        if (!video) { video = makeVideo(); watch(); }
        clip = name; track = (window.CLIPS && window.CLIPS[name]) || null; shown = -1;
        video.removeAttribute('data-clip'); video.removeAttribute('src'); video.load();
        video.poster = picture(name) + '.jpg';
        update = OVER[name](world, S, D, ui);
        shots = null;
        layout();
        if (seen) fetchClip();
        video.classList.remove('in'); video.getBoundingClientRect(); video.classList.add('in');
      } else {
        clip = null; track = null;
        if (video) { video.removeAttribute('data-clip'); video.removeAttribute('src'); video.removeAttribute('poster'); video.load(); }
        update = SCENES[name](world, S, D, 'st' + (++uid), ui);
        shots = SHOTS[name](S, D);
        layout();
      }
      svg.classList.remove('in'); svg.getBoundingClientRect(); svg.classList.add('in');
      paint();
    }
    function frame(stamp) {
      raf = 0;
      if (!visible || !playing) return;
      var dt = last ? Math.min(0.1, (stamp - last) / 1000) : 0;
      last = stamp;
      if (clip && T < D - 0.05 && !(video && video.error)) {
        /* the video keeps the time; while it is still loading, everything waits for it */
        if (video.readyState >= 2 && !video.seeking) T = video.ended ? D - 0.05 : Math.max(0, video.currentTime);
        sync();
      } else {
        T += dt;
      }
      if (T > D + 1.6) {
        if (auto && infos.length > 1) { load(at + 1); }
        else { jump(0); }
      }
      paint();
      raf = requestAnimationFrame(frame);
    }
    function run() {
      playBtn.textContent = tr(playing ? 'Pause' : 'Play');
      sync();
      if (visible && playing && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    }
    playBtn.addEventListener('click', function () { playing = !playing; if (playing && clip && T < D - 0.05 && Math.abs(video.currentTime - T) > 0.2) seekVideo(T); run(); });
    function full(on) {
      root.classList.toggle('is-full', on);
      document.documentElement.classList.toggle('story-open', on);
      if (fullBtn) { fullBtn.textContent = tr(on ? 'Close' : 'Full screen'); fullBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
      if (on) { playing = true; visible = true; seen = true; fetchClip(); run(); }
    }
    if (fullBtn) {
      fullBtn.addEventListener('click', function () { full(!root.classList.contains('is-full')); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('is-full')) full(false); });
    }
    /* turning the phone redraws the labels for the new frame, at the same moment */
    var relayout = function () {
      if (!!ui.narrow === !!tall.matches) { layout(); paint(); return; }
      var t = T; load(at); jump(t); run();
    };
    if (tall.addEventListener) tall.addEventListener('change', relayout);
    window.addEventListener('resize', function () { if ((tall.matches ? 720 : 960) !== W) relayout(); });
    root.querySelector('.story-replay').addEventListener('click', function () { playing = true; jump(0); run(); });
    tabs.forEach(function (t, k) {
      t.addEventListener('click', function () { auto = false; load(k); playing = !calm; run(); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        var n = (k + d + tabs.length) % tabs.length;
        e.preventDefault(); tabs[n].focus(); tabs[n].click();
      });
    });
    infos.forEach(function (info) {
      Array.prototype.slice.call(info.querySelectorAll('.story-steps button')).forEach(function (b, k) {
        b.addEventListener('click', function () {
          auto = false; seen = true; fetchClip();
          /* paused: show the step finished; playing: start it from the top */
          jump(playing ? S[k] + 0.01 : (k + 1 < S.length ? S[k + 1] : D) - 0.05);
          run();
        });
      });
    });
    load(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { seen = true; fetchClip(); } run(); }, {threshold: 0.25}).observe(stage);
    } else { visible = true; seen = true; fetchClip(); }
    run();
    /* used by links such as page.html#scene-deter, and for testing */
    root.stage = {
      open: function (name) { for (var k = 0; k < infos.length; k++) if (infos[k].getAttribute('data-scene') === name) { auto = false; load(k); run(); return true; } return false; },
      seek: function (t) { playing = false; seen = true; fetchClip(); jump(t); run(); },
      names: infos.map(function (x) { return x.getAttribute('data-scene'); }),
      total: function () { return D; },
      steps: function () { return S.slice(); },
      state: function () { return {T: T, clip: clip, playing: playing, visible: visible, video: video && {t: video.currentTime, ready: video.readyState, paused: video.paused, error: video.error && video.error.code}, track: !!track}; }
    };
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-stories]')).forEach(player);
  function openScene(name, how) {
    var roots = document.querySelectorAll('[data-stories]');
    for (var i = 0; i < roots.length; i++) {
      if (roots[i].stage.open(name)) {
        (roots[i].querySelector('.story-tabs') || roots[i].querySelector('.story')).scrollIntoView({block: 'start', behavior: how || 'auto'});
        return true;
      }
    }
    return false;
  }
  function fromHash(how) {
    var m = /^#scene-([a-z]+)$/.exec(location.hash);
    if (m) openScene(m[1], how);
  }
  /* a second click on the same link changes no hash, so handle same-page links directly */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="#scene-"]');
    if (!a || a.pathname !== location.pathname || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var name = a.hash.slice(7);
    if (openScene(name)) { e.preventDefault(); history.replaceState(null, '', a.hash); }
  });
  window.addEventListener('hashchange', function () { fromHash(); });
  /* on arrival jump straight there; a smooth scroll gets cut off while the page is still settling */
  window.addEventListener('load', function () { setTimeout(function () { fromHash('instant'); }, 60); });
})();
