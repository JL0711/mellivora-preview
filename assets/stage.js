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
      if (time) { var sec = from[2] + Math.floor(T), min = from[1] + Math.floor(sec / 60); say(time, [from[0] + Math.floor(min / 60), min % 60, sec % 60].map(function (n) { return n < 10 ? '0' + n : '' + n; }).join(':')); }
    };
    draw.show = function (on) { alpha(g, on ? 1 : 0); };
    return draw;
  }

  /* ---- scenes: build(svg, S = step start times, D = total, uid) -> update(T) */
  var SCENES = {};

  /* ---- labels over the 3D clips -------------------------------------------------------
     The pictures are rendered videos (tools/render3d). Each clip comes with a list that says,
     frame by frame, where people and things are on a 960 x 540 picture; only text is drawn here. */
  var CLIP_NAMES = ['perimeter', 'entrance', 'deter', 'vehicle', 'evidence', 'patrol', 'analytics', 'inventory', 'aerial', 'smoking', 'speed', 'activity', 'tarp', 'ppe', 'access', 'dock'];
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

  /* text broken into lines that fit, in any language */
  function broken(text, o) {
    var words = tr(text), cjk = /[㐀-鿿]/.test(words), list = cjk ? words.match(/[0-9A-Za-z.,%:]+|[^0-9A-Za-z]/g) : words.split(' '), lines = [''];
    list.forEach(function (w) {
      var now = lines[lines.length - 1], next = now && !cjk ? now + ' ' + w : now + w;
      /* a line never starts with a closing mark */
      if (now && wide(next, o.size, o.font, o.weight) > o.width && !/^[，。；：、！？）”,.;:!?)]$/.test(w)) lines.push(w.trim()); else lines[lines.length - 1] = next;
    });
    return lines;
  }
  /* running text; returns how many lines it took */
  function para(g, x, y, text, o) {
    var lines = broken(text, o);
    lines.forEach(function (l, i) { X(g, x, y + i * (o.line || o.size * 1.4), '', o).textContent = l; });
    return lines.length;
  }
  /* running text that appears letter by letter: call it with 0..1 */
  function typed(g, x, y, text, o) {
    var lines = broken(text, o), total = lines.join('').length;
    var nodes = lines.map(function (l, i) { return X(g, x, y + i * (o.line || o.size * 1.4), '', o); });
    return function (k) {
      var left = Math.round(total * clamp(k));
      lines.forEach(function (l, i) { var part = l.slice(0, Math.max(0, left)); if (nodes[i].textContent !== part) nodes[i].textContent = part; left -= l.length; });
    };
  }

  /* the phone of the person in charge: it rises from the lower edge and shows one alert */
  function phone(parent, x, who, title, body, tag) {
    var w = 244, g = el('g', {}, parent), shell = el('g', {}, g), inner = el('g', {}, g), ink = '#131314', lines, y = 104;
    R(inner, 14, 70, w - 28, 0, '#f4f4f6', 16, {'class': 'sheet'});
    var sheet = inner.firstChild;
    R(inner, 26, 82, 24, 24, C.amber, 7); X(inner, 38, 100, tag ? 'i' : '!', {size: 17, weight: 800, anchor: 'middle', fill: ink});
    X(inner, 58, 98, tag || 'SITE ALERT', {size: 10.5, font: 'mono', weight: 700, fill: '#5c5d63'});
    X(inner, w - 27, 98, 'now', {size: 11, anchor: 'end', fill: '#7b7c82'});
    y = 126;
    lines = para(inner, 26, y, title, {size: 15, weight: 700, font: 'disp', fill: ink, width: w - 52, line: 19});
    y += lines * 19 + 1;
    lines = para(inner, 26, y, body, {size: 12.5, fill: '#37383c', width: w - 52, line: 17});
    y += lines * 17;
    sheet.setAttribute('height', y - 70);
    var tall = y + 18;
    R(shell, 0, 0, w, tall + 60, '#060607', 32, {stroke: '#85878d', 'stroke-width': 2.2});
    R(shell, 7, 7, w - 14, tall + 60, lg([[0, '#2c2d31'], [1, '#141517']]), 26);
    R(shell, w / 2 - 32, 16, 64, 15, '#000', 8);
    X(shell, w / 2, 56, who, {size: 11, font: 'mono', weight: 700, anchor: 'middle', fill: C.amber2});
    alpha(g, 0);
    return function (a, since) {
      alpha(g, a > 0 ? 1 : 0);
      var ring = since > 0 && since < 0.9 ? Math.sin(since * 70) * 2.6 * (1 - since / 0.9) : 0;
      place(g, x + ring, lerp(552, 540 - tall, a));
    };
  }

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
    var N = ui.narrow;
    var stations = [1, 2, 3].map(function (n) { return {box: follow(world, 's' + n, '', C.cyan, 6), tag: floating(world, 164, '', C.cyan)}; });
    var tick = hud(ui.tl, 'CAM 06 · PACKING LINE', '10:31:20');
    var goal = pill(ui.tr, 736, 14, 210, 'BENCHMARK: 110 BOXES / H', C.dim);
    /* how long each part of one box takes */
    var cycle = panel(ui.bl, N ? 12 : 24, 372, 296, 148, C.line);
    heading(cycle, 'STATION 1 · SECONDS PER BOX');
    var parts = [['Fold the carton', 6], ['Fill', 14], ['Close and tape', 9]].map(function (r, k) {
      var t = X(cycle, 18, 58 + k * 26, r[0], {size: 13}); R(cycle, 132, 48 + k * 26, 92, 10, C.line, 5);
      var b = R(cycle, 132, 48 + k * 26, r[1] / 16 * 92, 10, C.white, 5);
      X(cycle, 278, 58 + k * 26, r[1] + ' s', {size: 13, anchor: 'end', font: 'mono'});
      return {t: t, b: b};
    });
    X(cycle, 18, 135, 'Average: 29 s', {size: 12.5, fill: C.dim}); X(cycle, 278, 135, 'SAMPLE VALUES', {size: 10, anchor: 'end', fill: C.dim, font: 'mono'});
    var call = phone(ui.bl, N ? 14 : 26, 'SHIFT SUPERVISOR', 'Packing station 3 is falling behind', '62 boxes an hour against a benchmark of 110. It has run out of cartons.');
    var dash = panel(ui.bl, N ? 12 : 24, 346, N ? 420 : 452, 174, C.amber), bw = N ? 226 : 258;
    heading(dash, 'BOXES PER HOUR · SAMPLE VALUES');
    var rows = [['Station 1', 124], ['Station 2', 121], ['Station 3', 62]].map(function (r, k) {
      var y = 60 + k * 32;
      X(dash, 18, y, r[0], {size: 13.5}); R(dash, 112, y - 11, bw, 13, C.line, 6);
      return {v: r[1], b: R(dash, 112, y - 11, 0.1, 13, C.white, 6), t: X(dash, 112 + bw + 52, y, '', {size: 14, anchor: 'end', font: 'mono', weight: 700})};
    });
    var bx = 112 + bw * 110 / 140;
    L(dash, bx, 42, bx, 132, C.amber, 2, {'stroke-dasharray': '5 5'});
    X(dash, bx, 152, 'benchmark', {size: 11.5, anchor: 'middle', fill: C.amber, font: 'mono'});
    var ok = X(dash, 18, 152, 'Cartons restocked', {size: 12.5, fill: C.dim});
    return function (T, f) {
      var p = (f && f.p) || {}, n = (f && f.n) || {}, low = T >= S[2] - 0.2 && T < S[2] + 3.6;
      stations.forEach(function (s, k) {
        var id = 's' + (k + 1), slow = k === 2 && low, dim = (T > S[1] + 0.4 && T < S[2] && k > 0) || (T > S[2] + 0.4 && T < S[3] && k < 2);
        s.box(f, undefined, slow ? C.amber : C.cyan, dim ? 0 : slow ? 1 : 0.7);
        s.tag(p[id], dim ? 0 : ease(T, 0.4 + k * 0.2, 0.9 + k * 0.2), slow ? 'STATION 3 · BELOW BENCHMARK' : 'STATION ' + (k + 1) + ' · ' + (n[id] || 0) + ' BOXES', slow ? C.amber : C.cyan);
      });
      goal.show(1);
      alpha(cycle, ease(T, S[1] + 0.9, S[1] + 1.3) * (1 - ease(T, S[2] - 0.1, S[2] + 0.3)));
      parts.forEach(function (r, k) { var on = n.phase === k; r.b.setAttribute('fill', on ? C.amber : '#8b8d93'); r.t.setAttribute('fill', on ? C.amber2 : C.white); });
      call(ease(T, S[2] + 1.0, S[2] + 1.45) * (1 - ease(T, S[3] - 0.1, S[3] + 0.3)), T - S[2] - 1.3);
      alpha(dash, ease(T, S[3] + 0.4, S[3] + 0.9));
      rows.forEach(function (r, k) {
        var v = k === 2 ? lerp(62, 98, ease(T, S[3] + 2.0, S[3] + 3.4)) : r.v, grow = ease(T, S[3] + 0.6 + k * 0.15, S[3] + 1.5 + k * 0.15);
        r.b.setAttribute('width', Math.max(0.1, bw * v / 140 * grow)); r.b.setAttribute('fill', v < 110 ? C.amber : C.white); r.t.textContent = Math.round(v * grow);
      });
      alpha(ok, ease(T, S[3] + 1.9, S[3] + 2.3));
      tick(T);
    };
  };

  OVER.aerial = function (world, S, D, ui) {
    var hall = follow(world, 'building', 'BUILDING', C.amber);
    var cars = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return follow(world, 'car' + i, i === 5 ? 'CARS · 9' : '', C.cyan); });
    var truck = follow(world, 'truck', 'TRUCK', C.amber);
    var walkers = [follow(world, 'w1', 'PERSON', C.green), follow(world, 'w2', 'PERSON', C.green)];
    var dash = panel(ui.bl, ui.narrow ? 12 : 24, 372, 300, 148, C.amber);
    heading(dash, 'ON SITE NOW · SAMPLE VALUES');
    var rows = [['Cars', 9], ['Trucks', 1], ['People', 2]].map(function (r, k) {
      X(dash, 18, 60 + k * 32, r[0], {size: 14.5});
      return {v: r[1], t: X(dash, 282, 61 + k * 32, '', {size: 20, anchor: 'end', font: 'mono', weight: 700})};
    });
    var tick = hud(ui.tl, 'DRONE VIEW · ILLUSTRATION');
    return function (T, f) {
      hall(f); cars.forEach(function (c) { c(f); }); truck(f); walkers.forEach(function (w) { w(f); });
      alpha(dash, ease(T, S[2], S[2] + 0.5));
      rows.forEach(function (r, k) { r.t.textContent = Math.round(r.v * ease(T, S[2] + 0.3 + k * 0.2, S[2] + 1.2 + k * 0.2)); });
      tick(T);
    };
  };

  OVER.smoking = function (world, S, D, ui) {
    var N = ui.narrow;
    var a = follow(world, 'a', 'PERSON A', C.amber), b = follow(world, 'b', 'PERSON B', C.cyan);
    var cig = follow(world, 'cig', 'CIGARETTE', C.red), cup = follow(world, 'cup', 'CUP', C.cyan);
    var talk = speech(world, ['This is a no-smoking area.', 'Please put it out now.'], 240);
    var tick = hud(ui.tl, 'CAM 07 · YARD', '21:06:12');
    var status = pill(ui.tr, 736, 14, 210, 'MONITORING', C.dim);
    var check = panel(ui.br, 694, 336, 248, 184, C.line);
    heading(check, 'AI CHECK · PERSON A');
    var marks = ['Cigarette in hand', 'Glowing tip', 'Smoke', 'Hand to mouth, repeated'].map(function (t, k) {
      var g = G(check, 18, 56 + k * 25); X(g, 24, 0, t, {size: 13.5});
      P(g, 'M1 -5L6 0L14 -10', 'none', {stroke: C.red, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
      return g;
    });
    var verdict = X(check, 18, 168, 'Smoking: confirmed', {size: 14.5, weight: 700, fill: C.red, font: 'disp'});
    var call = phone(ui.br, 694, 'SITE MANAGER', 'Smoking detected in the yard', 'Person A, 21:06, next to stored goods. The speaker warning is playing now.');
    var out = card(ui.br, 642, 462, 300, 'Cigarette put out', 'Confirmed by the camera at 21:06:24', C.green);

    /* the report: verdict, findings per person, pictures from the clip */
    var rw = N ? 552 : 800, rh = N ? 396 : 430, rep = panel(N ? ui.bl : ui.w, N ? 12 : 80, N ? 136 : 62, rw, rh, C.amber);
    rep.firstChild.setAttribute('fill', 'rgba(17,18,18,.97)');
    X(rep, 24, 36, 'SMOKING DETECTION REPORT', {size: 13, fill: C.amber, font: 'mono', weight: 700});
    X(rep, rw - 24, 36, N ? 'SAMPLE' : 'CAM 07 · YARD · SAMPLE', {size: 11, fill: C.dim, font: 'mono', anchor: 'end'});
    X(rep, 24, 74, '1 of 2 people was smoking', {size: N ? 22 : 25, weight: 700, font: 'disp'});
    L(rep, 24, 92, rw - 24, 92, C.line, 1.4);
    var tw = N ? 262 : 366, c1 = 24 + tw * 0.62, c2 = 24 + tw * 0.89, ty = 120;
    X(rep, 24, ty, 'FINDING', {size: 10.5, fill: C.dim, font: 'mono'}); X(rep, c1, ty, 'PERSON A', {size: 10.5, fill: C.dim, font: 'mono', anchor: 'middle'}); X(rep, c2, ty, 'PERSON B', {size: 10.5, fill: C.dim, font: 'mono', anchor: 'middle'});
    [['Cigarette', 1, 0], ['Glowing tip', 1, 0], ['Smoke', 1, 0], ['Hand to mouth', 1, 0], ['Drink cup', 0, 1]].forEach(function (r, k) {
      var y = ty + 34 + k * 33;
      L(rep, 24, y - 21, 24 + tw, y - 21, '#2a2b2e', 1.2);
      X(rep, 24, y, r[0], {size: 13.5});
      [[c1, r[1]], [c2, r[2]]].forEach(function (m, i) {
        if (m[1]) P(rep, 'M' + (m[0] - 7) + ' ' + (y - 5) + 'l5 5l9 -11', 'none', {stroke: i ? C.cyan : C.red, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
        else L(rep, m[0] - 5, y - 5, m[0] + 5, y - 5, '#55565b', 2);
      });
    });
    var ry = ty + 34 + 5 * 33;
    L(rep, 24, ry - 21, 24 + tw, ry - 21, C.amber, 1.6);
    X(rep, 24, ry + 3, 'Result', {size: 13.5, weight: 700}); X(rep, c1, ry + 3, 'SMOKING', {size: 11.5, fill: C.red, font: 'mono', weight: 700, anchor: 'middle'}); X(rep, c2, ry + 3, 'NO', {size: 11.5, font: 'mono', weight: 700, anchor: 'middle'});
    var ix = 24 + tw + (N ? 14 : 28), gap = N ? 8 : 14, iw = (rw - 24 - ix - gap) / 2, ih = Math.round(iw * 0.62);
    var shots = [['smoke-1', '21:06:14', C.red], ['smoke-2', '21:06:16', C.red], ['smoke-3', '21:06:16', C.cyan], ['smoke-4', '21:06:24', C.white]].map(function (q, k) {
      var x = ix + (k % 2) * (iw + gap), y = 110 + Math.floor(k / 2) * (ih + gap + 18), g = G(rep, x, y);
      picture3d(g, q[0], 0, 0, iw, ih, {preserveAspectRatio: 'xMidYMid slice'});
      R(g, 0, 0, iw, ih, 'none', 4, {stroke: C.line, 'stroke-width': 1.4});
      X(g, 2, ih + 15, q[1], {size: 11, font: 'mono', fill: q[2]});
      X(g, iw, ih + 15, ['Lights up', 'Inhales', 'Only a cup', 'Put out'][k], {size: 11.5, anchor: 'end', fill: C.dim});
      return g;
    });
    L(rep, 24, rh - 48, rw - 24, rh - 48, C.line, 1.4);
    X(rep, 24, rh - 20, N ? 'Speaker and manager: 21:06:19' : 'Speaker warning and manager alert: 21:06:19 · put out after 5 seconds', {size: N ? 12 : 13, fill: C.white});

    return function (T, f) {
      var tone = T >= S[3] + 1.4 ? C.green : T >= S[2] ? C.red : C.amber;
      a(f, T >= S[2] && T < S[3] + 1.4 ? 'PERSON A · SMOKING' : 'PERSON A', tone); b(f, 'PERSON B');
      cig(f); cup(f, 'CUP · NOT SMOKING');
      status.set(T >= S[3] + 1.4 ? 'RESOLVED' : T >= S[2] + 0.2 ? 'VOICE WARNING' : T >= S[1] + 2.4 ? 'SMOKING DETECTED' : T >= S[1] + 0.8 ? 'CHECKING' : 'MONITORING',
                 T >= S[3] + 1.4 ? C.green : T >= S[1] + 2.4 ? C.red : T >= S[1] + 0.8 ? C.amber : C.dim);
      alpha(check, ease(T, S[1] + 0.8, S[1] + 1.2) * (1 - ease(T, S[2] - 0.1, S[2])));
      marks.forEach(function (m, k) { m.setAttribute('opacity', T >= S[1] + 1.2 + k * 0.4 ? 1 : 0.16); });
      alpha(verdict, ease(T, S[1] + 2.6, S[1] + 2.9));
      var on = T >= S[2] && T < S[3];
      talk(on ? ease(T, S[2] + 0.3, S[2] + 0.6) : 0, f && f.p && f.p.horn, 'left');
      call(on ? ease(T, S[2] + 0.9, S[2] + 1.35) : 0, T - S[2] - 1.2);
      out(ease(T, S[3] + 1.5, S[3] + 2.0) * (1 - ease(T, S[4] - 0.1, S[4] + 0.2)));
      alpha(rep, ease(T, S[4] + 0.2, S[4] + 0.7));
      shots.forEach(function (g, k) { alpha(g, ease(T, S[4] + 0.6 + k * 0.25, S[4] + 0.9 + k * 0.25)); });
      tick(T);
    };
  };

  OVER.speed = function (world, S, D, ui) {
    var N = ui.narrow, cutA = S[3] + 2.6;
    var one = follow(world, 'f1', 'FORKLIFT 1', C.cyan), two = follow(world, 'f2', 'FORKLIFT 2', C.cyan), foot = follow(world, 'w', 'PERSON', C.cyan);
    var runner = follow(world, 'r', 'RUNNING', C.red), auto = follow(world, 'car', 'CAR', C.red);
    var talk = speech(world, ['Forklift 2, please slow down.', 'The limit here is 5 mph.'], 240);
    var aisle = G(ui.tl), road = G(ui.tl), tickA = hud(aisle, 'CAM 08 · MAIN AISLE', '14:20:05'), tickB = hud(road, 'CAM 09 · SITE ROAD', '14:20:05');
    var status = pill(ui.tr, 736, 14, 210, 'SPEED CHECK', C.dim);
    /* the big reading */
    var dial = panel(ui.bl, N ? 12 : 24, 384, 240, 136, C.line);
    var dialT = X(dial, 18, 28, 'FORKLIFT 2', {size: 11.5, fill: C.amber, font: 'mono', weight: 700});
    var big = X(dial, 18, 88, '', {size: 54, weight: 700, font: 'disp'}), unit = X(dial, 128, 88, 'mph', {size: 18, fill: C.dim});
    R(dial, 18, 106, 204, 10, C.line, 5);
    var fill = R(dial, 18, 106, 0.1, 10, C.white, 5), tick5 = L(dial, 86, 100, 86, 122, C.amber, 2.4);
    var lim = X(dial, 222, 28, 'LIMIT 5', {size: 11.5, fill: C.dim, font: 'mono', anchor: 'end'});
    var call = phone(ui.br, 694, 'SITE MANAGER', 'Forklift 2 is speeding', '9.5 mph in the main aisle, where the limit is 5. The speaker warning is playing now.');
    var run = card(ui.br, 602, 462, 340, 'Running in a vehicle aisle', 'Speaker: “Please walk.” · manager notified', C.red);
    var out = card(ui.br, 602, 462, 340, 'Car over the site limit', 'Speaker: “Slow down.” · manager notified', C.red);
    var log = panel(N ? ui.bl : ui.w, N ? 12 : 190, N ? 336 : 330, N ? 552 : 580, 188, C.amber), lw = N ? 552 : 580;
    heading(log, 'SPEED LOG · SAMPLE DATA');
    var rows = [['14:20:12', 'Forklift 2', '9.5 mph', 5], ['14:20:16', 'Person running', '7.5 mph', '–'], ['14:20:19', 'Car', '21 mph', 10]].map(function (r, k) {
      var g = G(log, 0, 64 + k * 42);
      L(g, 18, -24, lw - 18, -24, '#2a2b2e', 1.2);
      X(g, 18, 2, r[0], {size: 13, font: 'mono', fill: C.dim}); X(g, 112, 2, r[1], {size: 15, weight: 600});
      X(g, 268, 2, r[2], {size: 15, weight: 700, font: 'mono', fill: C.red});
      X(g, lw - 18, 2, ['Warned, slowed down', 'Warned, now walking', 'Warned, slowed down'][k], {size: 13, anchor: 'end'});
      return g;
    });
    return function (T, f) {
      var n = (f && f.n) || {}, yard = !!f && f.v === 'yard', fast = T < S[3] && n.f2 > 5.4;
      one(f, 'FORKLIFT 1 · ' + (n.f1 || 0).toFixed(1) + ' MPH', C.cyan);
      two(f, 'FORKLIFT 2 · ' + (n.f2 || 0).toFixed(1) + ' MPH', fast ? C.red : C.cyan);
      foot(f, 'PERSON · ' + (n.w || 0).toFixed(1) + ' MPH');
      runner(f, 'RUNNING · ' + (n.r || 0).toFixed(1) + ' MPH');
      auto(f, 'CAR · ' + Math.round(n.car || 0) + ' MPH', n.car > 10 ? C.red : C.cyan);
      var warn = (T >= S[2] + 0.3 && T < S[3]) || (T >= S[3] + 0.8 && T < S[4]);
      status.set(T >= S[4] ? 'SPEED OK' : T >= S[2] + 2.2 && T < S[3] ? 'SLOWED DOWN' : warn ? 'VOICE WARNING' : T >= S[1] + 1 ? 'TOO FAST' : 'SPEED CHECK', T >= S[4] || (T >= S[2] + 2.2 && T < S[3]) ? C.green : T >= S[1] + 1 ? C.red : C.dim);
      var show = T >= S[1] + 0.6 && T < S[3];
      alpha(dial, show ? ease(T, S[1] + 0.6, S[1] + 1) * (1 - (N ? ease(T, S[2] + 0.6, S[2] + 0.9) : ease(T, S[3] - 0.3, S[3]))) : 0);
      if (show) {
        var v = n.f2 || 0, text = v.toFixed(1), tone = v > 5.4 ? C.red : C.white;
        big.textContent = text; big.setAttribute('fill', tone); unit.setAttribute('x', 30 + wide(text, 54, 'disp', 700));
        fill.setAttribute('width', Math.min(204, 204 * v / 15).toFixed(1)); fill.setAttribute('fill', tone);
      }
      var on = T >= S[2] && T < S[3];
      talk(on ? ease(T, S[2] + 0.35, S[2] + 0.65) * (1 - ease(T, S[3] - 0.6, S[3] - 0.3)) : 0, f && f.p && f.p.horn, 'left');
      call(on ? ease(T, S[2] + 0.9, S[2] + 1.35) : 0, T - S[2] - 1.2);
      run(T >= S[3] && T < cutA ? ease(T, S[3] + 0.8, S[3] + 1.2) : 0);
      out(T >= cutA && T < S[4] ? ease(T, cutA + 0.9, cutA + 1.3) : 0);
      alpha(log, ease(T, S[4] + 0.3, S[4] + 0.8));
      rows.forEach(function (g, k) { alpha(g, ease(T, S[4] + 0.7 + k * 0.35, S[4] + 1.0 + k * 0.35)); });
      alpha(aisle, yard ? 0 : 1); alpha(road, yard ? 1 : 0);
      tickA(T); tickB(T);
    };
  };

  OVER.activity = function (world, S, D, ui) {
    var N = ui.narrow;
    var work = [['p1', 'PICKING'], ['p2', ''], ['lift', 'FORKLIFT'], ['cart', 'MOVING GOODS'], ['lead', 'CHECKING STOCK']].map(function (w) { return follow(world, w[0], w[1], C.cyan); });
    var fall = follow(world, 'fall', 'PERSON DOWN', C.red);
    var talk = speech(world, ['Attention, please stop work.', 'Help is on the way.'], 240);
    var tick = hud(ui.tl, 'CAM 10 · WAREHOUSE FLOOR', '09:41:02');
    var status = pill(ui.tr, 736, 14, 210, 'MONITORING', C.dim);
    /* the scene in words */
    var said = 'Five people on the floor. Two are picking orders at the racks, one is pushing a cart with cartons, one is checking stock on a tablet, and one is driving a forklift with a pallet.';
    var pw = N ? 552 : 800, type = {size: N ? 14.5 : 16, width: pw - 36, line: N ? 21 : 23}, ph = 50 + broken(said, type).length * type.line;
    var tell = panel(N ? ui.bl : ui.w, N ? 12 : 80, 522 - ph, pw, ph, C.line);
    heading(tell, 'AI DESCRIPTION');
    X(tell, pw - 18, 28, 'CONFIDENCE: HIGH', {size: 11, fill: C.dim, font: 'mono', anchor: 'end'});
    var words = typed(tell, 18, 58, said, type);
    var call = phone(ui.br, 694, 'SHIFT SUPERVISOR', 'Person down on the floor', 'Someone slipped next to a cart, near the staging lanes, and has not got up.');
    /* the event wall */
    var ww = N ? 552 : 860, wh = N ? 384 : 452, wall = panel(N ? ui.bl : ui.w, N ? 12 : 50, N ? 148 : 56, ww, wh, C.amber);
    wall.firstChild.setAttribute('fill', 'rgba(17,18,18,.97)');
    R(wall, 18, 16, ww - 36, 36, '#0c0c0d', 18, {stroke: C.amber, 'stroke-width': 1.3});
    O(wall, 38, 33, 6, 'none', {stroke: C.amber, 'stroke-width': 2}); L(wall, 43, 38, 47, 42, C.amber, 2);
    var query = X(wall, 60, 39, '', {size: 15}), hits = X(wall, ww - 36, 39, '2 events found', {size: 12.5, anchor: 'end', fill: C.amber2});
    var gap = N ? 10 : 16, cw = (ww - 36 - gap * 2) / 3, ih = Math.round(cw * 0.5), ch = ih + (N ? 50 : 44);
    var events = [['floor-1', '09:41:02', 'Two people picking orders at the racks'], ['floor-2', '09:41:03', 'A person checking stock on a tablet'], ['floor-3', '09:41:06', 'A forklift carrying a pallet'],
      ['floor-4', '09:41:08', 'A person pushing a cart with cartons'], ['floor-5', '09:41:11', 'A person fell next to a cart'], ['floor-6', '09:41:16', 'A colleague helping the person who fell']].map(function (e, k) {
      var g = G(wall, 18 + (k % 3) * (cw + gap), 66 + Math.floor(k / 3) * (ch + gap)), hot = k > 3;
      R(g, 0, 0, cw, ch, '#222325', 7);
      picture3d(g, e[0], 0, 0, cw, ih, {preserveAspectRatio: 'xMidYMid slice'});
      R(g, 6, 6, wide(e[1], 10.5, 'mono') + 12, 18, 'rgba(8,8,8,.78)', 4); X(g, 12, 19, e[1], {size: 10.5, font: 'mono', fill: k === 4 ? C.red : C.white});
      para(g, 9, ih + (N ? 17 : 20), e[2], {size: N ? 11.5 : 13, width: cw - 18, line: N ? 15 : 17});
      var ring = R(g, 0, 0, cw, ch, 'none', 7, {stroke: k === 4 ? C.red : C.amber, 'stroke-width': 2.4, opacity: 0});
      return {g: g, ring: ring, hot: hot};
    });
    return function (T, f) {
      work.forEach(function (w, k) { w(f, k === 4 && T >= S[3] ? 'HELPING' : undefined); });
      fall(f);
      status.set(T >= S[3] + 2.4 ? 'HELP ON SITE' : T >= S[3] + 0.2 ? 'VOICE ALERT' : T >= S[2] + 1.1 ? 'FALL DETECTED' : 'MONITORING', T >= S[3] + 2.4 ? C.green : T >= S[2] + 1.1 ? C.red : C.dim);
      alpha(tell, ease(T, S[1] - 0.1, S[1] + 0.3) * (1 - ease(T, S[2] + 0.2, S[2] + 0.5)));
      words(lin(T, S[1] + 0.2, S[1] + 2.9));
      var on = T >= S[3] && T < S[4];
      talk(on ? ease(T, S[3] + 0.3, S[3] + 0.6) : 0, f && f.p && f.p.horn, 'left');
      call(on ? ease(T, S[3] + 0.8, S[3] + 1.25) : 0, T - S[3] - 1.1);
      alpha(wall, ease(T, S[4] + 0.2, S[4] + 0.6));
      var ask = tr('fall'), n = Math.round(ask.length * lin(T, S[4] + 1.4, S[4] + 2.1)), found = T >= S[4] + 2.3;
      query.textContent = ask.slice(0, n) + (T % 0.8 < 0.45 ? '|' : '');
      alpha(hits, found ? 1 : 0);
      events.forEach(function (e, k) { alpha(e.g, ease(T, S[4] + 0.4 + k * 0.1, S[4] + 0.7 + k * 0.1) * (found && !e.hot ? 0.25 : 1)); e.ring.setAttribute('opacity', found && e.hot ? 1 : 0); });
      tick(T);
    };
  };

  OVER.tarp = function (world, S, D, ui) {
    var N = ui.narrow;
    var stacks = [1, 2, 3, 4].map(function (k) { return follow(world, 's' + k, 'COVERED', C.cyan); });
    var gap = follow(world, 'gap', 'EXPOSED GOODS', C.red, 0, true);
    var talk = speech(world, ['Stack 3 is not fully covered.', 'Please cover it now.'], 240);
    var tick = hud(ui.tl, 'CAM 11 · OUTDOOR STORAGE', '16:05:10');
    var status = pill(ui.tr, 736, 14, 210, 'CHECKING COVERS', C.dim);
    var dial = panel(ui.bl, N ? 12 : 24, 384, 240, 136, C.line);
    X(dial, 18, 28, 'STACK 3', {size: 11.5, fill: C.amber, font: 'mono', weight: 700});
    var big = X(dial, 18, 88, '', {size: 54, weight: 700, font: 'disp'}), unit = X(dial, 150, 88, 'covered', {size: 17, fill: C.dim});
    R(dial, 18, 106, 204, 10, C.line, 5);
    var fill = R(dial, 18, 106, 204, 10, C.white, 5);
    var call = phone(ui.br, 694, 'YARD SUPERVISOR', 'Stack 3 is not fully covered', 'The sheet has come loose and goods are exposed. A reminder is playing in the yard.');
    var done = card(ui.br, 602, 462, 340, 'All four stacks are covered', 'Stack 3 closed and checked again', C.amber);
    return function (T, f) {
      var open = (f && f.n && f.n.open) || 0, bad = open > 0.25;
      stacks.forEach(function (s, k) { s(f, k === 2 && bad ? 'NOT FULLY COVERED' : 'COVERED', k === 2 && bad ? C.red : C.cyan, k === 2 && T >= S[1] + 1.4 && T < S[2] ? 0 : 1); });
      gap(f);
      status.set(T >= S[3] + 3.6 ? 'ALL COVERED' : T >= S[2] + 0.3 ? 'REMINDER SENT' : T >= S[1] + 1.3 ? 'COVER OPEN' : 'CHECKING COVERS', T >= S[3] + 3.6 ? C.green : T >= S[1] + 1.3 ? C.red : C.dim);
      var left = Math.round(100 - 24 * open), tone = left < 97 ? C.red : C.white, show = (T >= S[1] + 0.6 && T < S[2]) || (T >= S[3] + 1.2 && T < S[3] + 4);
      alpha(dial, T < S[2] ? ease(T, S[1] + 0.6, S[1] + 1) : T >= S[3] ? ease(T, S[3] + 0.6, S[3] + 1) * (1 - ease(T, S[3] + 3.4, S[3] + 3.8)) : 0);
      if (show || T >= S[1]) { big.textContent = left + '%'; big.setAttribute('fill', tone); unit.setAttribute('x', 30 + wide(left + '%', 54, 'disp', 700)); fill.setAttribute('width', (204 * left / 100).toFixed(1)); fill.setAttribute('fill', tone); }
      var on = T >= S[2] && T < S[3];
      talk(on ? ease(T, S[2] + 0.35, S[2] + 0.65) : 0, f && f.p && f.p.horn, 'left');
      call(on ? ease(T, S[2] + 0.9, S[2] + 1.35) : 0, T - S[2] - 1.2);
      done(ease(T, S[3] + 4.0, S[3] + 4.4));
      tick(T);
    };
  };

  OVER.ppe = function (world, S, D, ui) {
    var N = ui.narrow, on4 = S[3] + 2.05;
    var a = follow(world, 'a', 'FULL GEAR', C.cyan), c = follow(world, 'c', 'FULL GEAR', C.cyan), b = follow(world, 'b', 'CHECKING', C.amber);
    var hat = follow(world, 'hat', 'NO HELMET', C.red), vest = follow(world, 'vest', 'NO VEST', C.red, 0, true);
    var talk = speech(world, ['Please put on a helmet and a vest', 'before you go in.'], 270);
    var tick = hud(ui.tl, 'CAM 12 · WORK AREA ENTRANCE', '07:58:20');
    var status = pill(ui.tr, 736, 14, 210, 'GEAR CHECK', C.dim);
    var call = phone(ui.br, 694, 'SAFETY SUPERVISOR', 'Helmet and vest missing', 'One person at the work area entrance. A voice reminder is playing now.');
    var ready = card(ui.br, 642, 462, 300, 'Helmet on, vest on', 'Cleared for the work area', C.amber);
    /* the day in numbers */
    var rw = N ? 552 : 640, rep = panel(N ? ui.bl : ui.w, N ? 12 : 160, N ? 332 : 336, rw, 188, C.amber), bx = N ? 232 : 264, bw = rw - bx - 24;
    heading(rep, 'SAFETY GEAR TODAY · SAMPLE DATA');
    X(rep, 18, 102, '97%', {size: 56, weight: 700, font: 'disp'});
    X(rep, 18, 130, 'wore full gear', {size: 14, fill: C.dim});
    X(rep, 18, 160, '6 reminders, 6 corrected', {size: 13});
    var bars = [['Packing line', 99], ['Storage aisles', 97], ['Loading dock', 94]].map(function (r, k) {
      var y = 70 + k * 40;
      X(rep, bx, y, r[0], {size: 13.5}); X(rep, bx + bw, y, r[1] + '%', {size: 13.5, anchor: 'end', font: 'mono', weight: 700});
      R(rep, bx, y + 9, bw, 7, C.line, 3.5);
      return {node: R(rep, bx, y + 9, 0.1, 7, k === 2 ? C.amber : C.white, 3.5), to: r[1]};
    });
    return function (T, f) {
      var late = T >= S[4], missing = T >= 2.5;
      a(f, 'FULL GEAR'); c(f, 'FULL GEAR');
      b(f, late ? 'FULL GEAR' : missing ? 'GEAR MISSING' : 'CHECKING', late ? C.cyan : missing ? C.red : C.amber);
      var ok = T >= S[3];
      hat(f, ok ? 'HELMET ON' : 'NO HELMET', ok ? C.cyan : C.red); vest(f, ok ? 'VEST ON' : 'NO VEST', ok ? C.cyan : C.red);
      status.set(T >= on4 + 0.4 ? 'READY TO WORK' : T >= S[2] + 0.2 ? 'VOICE REMINDER' : missing ? 'GEAR MISSING' : 'GEAR CHECK', T >= on4 + 0.4 ? C.green : missing ? C.red : C.dim);
      var on = T >= S[2] && T < S[3];
      talk(on ? ease(T, S[2] + 0.35, S[2] + 0.65) : 0, f && f.p && f.p.horn, 'left');
      call(on ? ease(T, S[2] + 0.9, S[2] + 1.35) : 0, T - S[2] - 1.2);
      ready(T < S[4] ? ease(T, on4 + 0.5, on4 + 0.9) : 0);
      alpha(rep, ease(T, S[4] + 0.6, S[4] + 1.0));
      bars.forEach(function (r, k) { r.node.setAttribute('width', Math.max(0.1, bw * r.to / 100 * ease(T, S[4] + 1.0 + k * 0.2, S[4] + 1.9 + k * 0.2)).toFixed(1)); });
      tick(T);
    };
  };

  /* how someone opened the door, as a small sign */
  function way(p, kind, x, y, tone) {
    var g = G(p, x, y), line = {stroke: tone, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'};
    if (kind === 'face') {
      P(g, 'M0 6V0H6M16 0H22V6M22 16V22H16M6 22H0V16', 'none', line);
      O(g, 8, 9, 1.4, tone); O(g, 14, 9, 1.4, tone); P(g, 'M7 14Q11 18 15 14', 'none', line);
    } else if (kind === 'card') { R(g, 0, 3, 22, 16, 'none', 3, line); L(g, 1, 9, 21, 9, tone, 2.4); L(g, 4, 14, 9, 14, tone, 1.8); }
    else if (kind === 'code') { for (var k = 0; k < 9; k++) O(g, 4 + (k % 3) * 7, 4 + Math.floor(k / 3) * 7, 2, tone); }
    else if (kind === 'exit') { O(g, 11, 11, 10, 'none', line); O(g, 11, 11, 4.4, tone); }
    else P(g, 'M4 4L18 18M18 4L4 18', 'none', line);
    return g;
  }

  OVER.access = function (world, S, D, ui) {
    var N = ui.narrow;
    /* the points the reader compares */
    var mesh = G(world), PTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], JOIN = [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [6, 0], [7, 1], [8, 6], [9, 7], [10, 8], [11, 9], [10, 11], [6, 5], [7, 5]];
    var lines = JOIN.map(function () { return L(mesh, 0, 0, 0, 0, C.amber2, 1, {opacity: 0.65}); }), dots = PTS.map(function () { return O(mesh, 0, 0, 2.6, C.amber); });
    var face = follow(world, 'face', 'CHECKING', C.amber), e1 = follow(world, 'e1', 'EMPLOYEE 014', C.cyan), u = follow(world, 'u', 'UNKNOWN', C.red), e2 = follow(world, 'e2', 'EMPLOYEE 022', C.cyan), e3 = follow(world, 'e3', 'EMPLOYEE 031', C.cyan);
    var talk = speech(world, ['This door is for staff only.', 'Please go to reception.'], 240);
    var tick = hud(ui.tl, 'CAM 13 · STAFF ENTRANCE', '07:52:04');
    var status = pill(ui.tr, 736, 14, 210, 'DOOR LOCKED', C.dim);
    var ok = card(ui.br, 602, 462, 340, 'Employee 014 is in', 'Face recognized · clocked in at 07:52', C.amber);
    var call = phone(ui.br, 694, 'SITE MANAGER', 'Unknown person at the staff entrance', 'The face is not on the staff list. The door stayed locked.');
    /* recent unlocks */
    var list = panel(ui.br, 634, 252, 308, 268, C.amber);
    heading(list, 'RECENT UNLOCKS · SAMPLE DATA');
    var rows = [['face', 'Employee 031', 'Face', '07:55', S[3] + 2.95], ['card', 'Employee 022', 'Access card', '07:55', S[3] + 0.75], ['no', 'Unknown person', 'Door stayed locked', '07:53', 0], ['face', 'Employee 014', 'Face', '07:52', 0], ['code', 'Employee 009', 'Keypad code', '07:48', 0], ['exit', 'Employee 003', 'Exit button', '07:45', 0]].map(function (r) {
      var g = G(list), tone = r[0] === 'no' ? C.red : C.white, glow = R(g, 8, 2, 292, 38, 'rgba(242,141,12,.2)', 6);
      way(g, r[0], 22, 10, r[0] === 'no' ? C.red : C.amber);
      X(g, 60, 18, r[1], {size: 13.5, weight: 700, fill: tone}); X(g, 60, 34, r[2], {size: 11.5, fill: C.dim}); X(g, 290, 26, r[3], {size: 13, font: 'mono', anchor: 'end', fill: tone});
      return {g: g, glow: glow, at: r[4]};
    });
    /* attendance and how busy the door is */
    var rw = N ? 552 : 800, lw = N ? 262 : 356, sheet = panel(N ? ui.bl : ui.w, N ? 12 : 80, 264, rw, 256, C.amber), cx = lw + (N ? 18 : 30), cw = rw - cx - 18;
    sheet.firstChild.setAttribute('fill', 'rgba(17,18,18,.97)');
    heading(sheet, 'ATTENDANCE TODAY · SAMPLE DATA');
    L(sheet, lw + (N ? 2 : 8), 20, lw + (N ? 2 : 8), 236, C.line, 1);
    var staff = [['Employee 014', '07:52', 'On time'], ['Employee 022', '07:55', 'On time'], ['Employee 031', '07:55', 'On time'], ['Employee 027', '08:11', 'Late'], ['Employee 019', '—', 'Not in yet']].map(function (r, k) {
      var g = G(sheet, 0, 44 + k * 40), tone = k === 3 ? C.amber : k === 4 ? C.dim : C.white;
      if (k) L(g, 18, 0, lw - 12, 0, C.line, 1);
      X(g, 18, 25, r[0], {size: 13.5, weight: 700, fill: k === 4 ? C.dim : C.white}); X(g, N ? 128 : 170, 25, r[1], {size: 13, font: 'mono', fill: tone}); X(g, lw - 12, 25, r[2], {size: 13, fill: tone, anchor: 'end'});
      return g;
    });
    X(sheet, cx, 28, 'UNLOCK ACTIVITY', {size: 11.5, fill: C.amber, font: 'mono', weight: 700});
    var chips = ['1D', '1W', '1M', '3M'].map(function (c, k) {
      var x = rw - 18 - (4 - k) * 31, b = R(sheet, x, 14, 28, 20, 'none', 5), t = X(sheet, x + 14, 28, c, {size: 11, font: 'mono', weight: 700, anchor: 'middle', fill: C.dim});
      return {b: b, t: t};
    });
    var base = 222, high = 150;
    var graphs = [{v: [3, 14, 22, 6, 4, 3, 12, 10, 4, 3, 5, 16, 9], l: {0: '06:00', 6: '12:00', 12: '18:00'}}, {v: [112, 118, 109, 121, 104, 22, 8], l: {0: 'Mon', 1: 'Tue', 2: 'Wed', 3: 'Thu', 4: 'Fri', 5: 'Sat', 6: 'Sun'}}].map(function (o) {
      var g = G(sheet), top = Math.max.apply(null, o.v), step = cw / o.v.length;
      var bars = o.v.map(function (v, k) {
        var w = Math.min(step * 0.62, 30), x = cx + step * (k + 0.5);
        if (o.l[k]) X(g, x, base + 18, o.l[k], {size: 10.5, fill: C.dim, font: 'mono', anchor: 'middle'});
        return {r: R(g, x - w / 2, base, w, 0.1, v === top ? C.amber : '#c9ccd2', 2), h: high * v / top};
      });
      return {g: g, bars: bars};
    });
    L(sheet, cx, base, rw - 18, base, C.line, 1);
    return function (T, f) {
      var read = f && f.v === 'reader' ? ease(T, 2.3, 2.7) : 0;
      alpha(mesh, read);
      if (read) {
        var at = function (k) { return (f.p && f.p['k' + k]) || [0, 0]; };
        dots.forEach(function (d, k) { var q = at(k); d.setAttribute('cx', q[0]); d.setAttribute('cy', q[1]); });
        lines.forEach(function (l, k) { var a = at(JOIN[k][0]), b = at(JOIN[k][1]); l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]); });
      }
      var match = T >= S[1] - 0.55;
      face(f, match ? 'EMPLOYEE 014' : 'CHECKING', match ? C.cyan : C.amber);
      e1(f, T >= S[1] ? 'EMPLOYEE 014' : 'PERSON', C.cyan); u(f); e2(f); e3(f);
      var open = (T >= S[1] + 0.5 && T < S[2]) || (T >= S[3] + 0.9 && T < S[4] + 2), refuse = T >= S[2] + 1.2 && T < S[3], scan = (T >= 1.5 && T < S[1]) || (T >= S[2] + 0.5 && T < S[2] + 1.2);
      status.set(open ? 'DOOR OPEN' : refuse ? 'ACCESS DENIED' : scan ? 'CHECKING FACE' : 'DOOR LOCKED', open ? C.green : refuse ? C.red : scan ? C.amber : C.dim);
      ok(T < S[2] ? ease(T, S[1] + 0.8, S[1] + 1.2) : 0);
      var on = T >= S[2] && T < S[3];
      talk(on ? ease(T, S[2] + 1.4, S[2] + 1.7) : 0, f && f.p && f.p.horn, 'left');
      call(on ? ease(T, S[2] + 1.6, S[2] + 2.0) : 0, T - S[2] - 1.8);
      alpha(list, ease(T, S[3] + 0.2, S[3] + 0.6) * (1 - ease(T, S[4] - 0.1, S[4] + 0.2)));
      var rank = 0;
      rows.forEach(function (r) {
        var a = r.at ? ease(T, r.at, r.at + 0.4) : 1;
        place(r.g, 0, 44 + 42 * rank); alpha(r.g, a * (1 - clamp((rank - 4) * 2)));
        r.glow.setAttribute('opacity', r.at ? (1 - ease(T, r.at + 1.2, r.at + 2)).toFixed(2) : 0);
        rank += a;
      });
      alpha(sheet, ease(T, S[4] + 0.2, S[4] + 0.6));
      staff.forEach(function (g, k) { alpha(g, ease(T, S[4] + 0.5 + k * 0.12, S[4] + 0.8 + k * 0.12)); });
      var week = ease(T, S[4] + 2.2, S[4] + 2.6);
      chips.forEach(function (c, k) { var hot = k === (week > 0.5 ? 1 : 0); c.b.setAttribute('fill', hot ? C.amber : '#26272a'); c.t.setAttribute('fill', hot ? '#131314' : C.dim); });
      graphs.forEach(function (o, n) {
        var a = n ? week : 1 - week, from = S[4] + (n ? 2.3 : 0.7);
        alpha(o.g, a);
        o.bars.forEach(function (b, k) { var h = Math.max(0.1, b.h * ease(T, from + k * 0.04, from + 0.6 + k * 0.04)); b.r.setAttribute('height', h.toFixed(1)); b.r.setAttribute('y', (base - h).toFixed(1)); });
      });
      tick(T + (T < S[2] ? 0 : T < S[3] ? 60 : T < S[4] ? 180 : 2280));
    };
  };

  OVER.dock = function (world, S, D, ui) {
    var N = ui.narrow, IDS = [21, 22, 23, 24, 25, 26], in4 = S[4] - 0.7;
    var tiles = IDS.map(function (n) { return follow(world, 'd' + n, 'DOCK ' + n + ' · IN USE', C.cyan, 3, true); });
    var truck = follow(world, 'truck', 'TRUCK · ARRIVED', C.cyan), bay = follow(world, 'bay', 'DOCK 24 · FREE', C.amber);
    var talk = speech(world, ['Dock 24 is free.', 'Please back in.'], 190);
    var wall = G(ui.tl), yard = G(ui.tl);
    var tick = hud(wall, 'CAM 21–26 · LOADING DOCKS', '14:20:06'), tick2 = hud(yard, 'CAM 20 · TRUCK YARD', '14:20:06');
    var status = pill(ui.tr, 736, 14, 210, 'WATCHING 6 DOCKS', C.dim);
    var call = phone(ui.br, 694, 'TRUCK DRIVER', 'Go to Dock 24', 'It is free now. Follow the sign and back in.', 'SITE MESSAGE');
    var board = panel(ui.br, 690, 244, 252, 276, C.amber);
    heading(board, 'DOCK STATUS · SAMPLE');
    ['Unloading', 'Loading', 'Unloading', 'Free', 'Loading', 'Unloading'].forEach(function (w, k) {
      var y = 44 + k * 37, free = k === 3;
      R(board, 10, y + 2, 232, 33, free ? C.amber : '#222325', 6);
      X(board, 22, y + 24, String(IDS[k]), {size: 15, weight: 700, font: 'mono', fill: free ? '#131314' : C.white}); X(board, 230, y + 24, w, {size: 14, anchor: 'end', weight: free ? 700 : 400, fill: free ? '#131314' : C.dim});
    });
    var done = card(ui.br, 602, 462, 340, 'Dock 24 is now in use', 'The next free dock goes to the next truck', C.amber);
    return function (T, f) {
      var room = T < S[2] || T >= S[4], seen = T >= 2.4;
      tiles.forEach(function (d, k) {
        var free = k === 3 && T < S[2] && seen, near = T >= S[1] + 0.6 && T < S[2];
        d(f, 'DOCK ' + IDS[k] + (free ? ' · FREE' : T < 2.4 ? '' : ' · IN USE'), free || (k === 3 && T >= S[4]) ? C.amber : C.cyan, near && k !== 3 ? 0 : 1);
      });
      alpha(wall, room ? 1 : 0); alpha(yard, room ? 0 : 1);
      var docked = T >= in4;
      truck(f, T < S[2] + 2 ? 'TRUCK · ARRIVED' : docked ? 'DOCKED' : 'TRUCK → DOCK 24', docked || T >= S[2] + 2 ? C.amber : C.cyan);
      bay(f);
      status.set(T >= S[4] ? 'BOARD UPDATED' : docked ? 'DOCKED' : T >= S[3] ? 'BACKING IN' : T >= S[2] + 1.6 ? 'DRIVER NOTIFIED' : T >= S[2] ? 'TRUCK ARRIVED' : seen ? 'DOCK 24 IS FREE' : 'WATCHING 6 DOCKS', docked ? C.green : seen ? C.amber : C.dim);
      alpha(board, ease(T, S[1] + 0.9, S[1] + 1.3) * (1 - ease(T, S[2] - 0.15, S[2])));
      var on = T >= S[2] && T < S[3];
      call(on ? ease(T, S[2] + 1.5, S[2] + 1.95) : 0, T - S[2] - 1.8);
      talk(on ? ease(T, S[2] + 2.0, S[2] + 2.3) : 0, f && f.p && f.p.horn, 'above');
      done(ease(T, S[4] + 0.9, S[4] + 1.3));
      tick(T); tick2(T);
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
    failover: function (S) { return [[0, 480, 270, 1, 480, 270, 0.74], [S[1], 480, 215, 1.05, 480, 200, 1.45], [S[2], 480, 290, 1.05, 480, 290, 0.74], [S[3], 505, 320, 1.05, 660, 270, 1.1], [S[4] + 0.8, 480, 270, 1, 480, 270, 0.74]]; }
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
    /* a sideways row of tabs fades at its right edge while more tabs are hidden there */
    var rows = tabs.map(function (t) { return t.parentNode; }).filter(function (r, k, all) { return all.indexOf(r) === k; });
    function hint() { rows.forEach(function (r) { r.classList.toggle('more', r.scrollWidth - r.clientWidth - r.scrollLeft > 4); r.classList.toggle('less', r.scrollLeft > 4); }); }
    rows.forEach(function (r) { r.addEventListener('scroll', hint, {passive: true}); });
    window.addEventListener('resize', hint);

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
      if (tabs[at]) { var row = tabs[at].parentNode; row.scrollLeft = Math.max(0, tabs[at].offsetLeft - row.firstElementChild.offsetLeft - 24); }
      hint();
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
