(function (APP) {
  'use strict';
  /* Sun & shadow model.
     Coordinates are the concept layout's feet: x east, y south (north is up). Time is local SOLAR time
     (12:00 = sun due south), so no timezone/DST lookup is required. Shadows are the swept footprint of each
     object translated along the shadow vector (flat ground). Each shadow carries a weight 0..1 for how much
     light it blocks: solid structures 1.0, evergreens 0.85, deciduous trees 0.25 leaf-off to 1.0 leaf-on. */
  var U = APP.utils, S = APP.sun = {};
  var RAD = Math.PI / 180;

  // Default obstruction heights (ft). Per-object `heightFt` overrides these.
  S.heights = { house: 24, tree: 24, orchard: 14, coop: 6, greenhouse: 9, shed: 11, fence: 5, compost: 4, 'flower-strip': 1.5, 'garden-bed': 0, run: 0, water: 0 };
  S.heightOf = function (o) { var h = Number(o.heightFt); return Number.isFinite(h) && o.heightFt !== '' && o.heightFt !== null && o.heightFt !== undefined ? Math.max(0, h) : (S.heights[o.type] || 0); };
  // Trees cast shadows by default; any other object casts one only when its `castsShadow` setting is turned on.
  S.shadowOn = function (o) { return o.castsShadow === true || (o.castsShadow !== false && S.isTree(o)); };
  S.castsShadow = function (o) { return S.heightOf(o) > 0.4 && S.shadowOn(o); };
  S.isTree = function (o) { return o.type === 'tree' || o.type === 'orchard'; };

  // ---- Foliage -------------------------------------------------------------------------------------------
  S.LEAF_OFF = 0.25; S.EVERGREEN = 0.85;
  S.leafFactor = function (doy) { if (doy <= 105 || doy >= 315) return 0; if (doy < 140) return (doy - 105) / 35; if (doy <= 280) return 1; return (315 - doy) / 35; };
  S.weight = function (o, doy, lat) {
    if (!S.isTree(o)) return 1;
    if (o.foliage === 'evergreen') return S.EVERGREEN;
    var d = lat < 0 ? (doy + 182) % 365 : doy;
    return S.LEAF_OFF + (1 - S.LEAF_OFF) * S.leafFactor(d);
  };

  // ---- Tree growth ---------------------------------------------------------------------------------------
  S.grow = function (o, years) {
    if (!years || !S.isTree(o)) return o;
    var h = S.heightOf(o) || 1, rate = o.type === 'tree' ? 1.8 : 1.2, mature = Math.max(h, Number(o.matureHeightFt) || (o.type === 'tree' ? 40 : 20)), nh = Math.min(mature, h + rate * years), f = nh / h;
    var w = U.num(o.width, 1) * f, d = U.num(o.height, 1) * f, c = Object.assign({}, o);
    c.width = w; c.height = d; c.x = U.num(o.x) - (w - U.num(o.width, 1)) / 2; c.y = U.num(o.y) - (d - U.num(o.height, 1)) / 2; c.heightFt = nh;
    return c;
  };
  S.project = function (layout, years) { return years ? Object.assign({}, layout, { objects: layout.objects.map(function (o) { return S.grow(o, years); }) }) : layout; };

  // ---- Solar geometry ------------------------------------------------------------------------------------
  S.dayOfYear = function (iso) { var d = new Date(iso + 'T12:00:00'); return Math.round((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
  S.declination = function (n) { return 23.44 * Math.sin(RAD * (360 / 365) * (284 + n)); };
  S.daylight = function (lat, iso) {
    var d = S.declination(S.dayOfYear(iso)), c = -Math.tan(lat * RAD) * Math.tan(d * RAD), H0 = Math.acos(U.clamp(c, -1, 1)) / RAD;
    return { sunrise: 12 - H0 / 15, sunset: 12 + H0 / 15, hours: 2 * H0 / 15, declination: d };
  };
  S.position = function (lat, iso, h) {
    var d = S.declination(S.dayOfYear(iso)) * RAD, f = lat * RAD, H = (h - 12) * 15 * RAD;
    var alt = Math.asin(U.clamp(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H), -1, 1));
    var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(d) * Math.cos(f)) / RAD + 180;
    return { alt: alt / RAD, az: (az + 360) % 360 };
  };

  // ---- Geometry helpers ----------------------------------------------------------------------------------
  function footprint(o) {
    var w = U.num(o.width, 1), h = U.num(o.height, 1), cx = U.num(o.x) + w / 2, cy = U.num(o.y) + h / 2, th = U.num(o.rotation) * RAD, pts = [], i;
    if (S.isTree(o)) { for (i = 0; i < 14; i++) { var a = i / 14 * 2 * Math.PI; pts.push([cx + Math.cos(a) * w / 2, cy + Math.sin(a) * h / 2]); } return pts; }
    [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].forEach(function (p) { pts.push([cx + p[0] * Math.cos(th) - p[1] * Math.sin(th), cy + p[0] * Math.sin(th) + p[1] * Math.cos(th)]); });
    return pts;
  }
  S.footprint = footprint;
  function bbox(points) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; points.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); return [x0, y0, x1, y1]; }
  S.bbox = bbox;
  function hull(points) {
    var p = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }), lower = [], upper = [], i;
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    for (i = 0; i < p.length; i++) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p[i]) <= 0) lower.pop(); lower.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p[i]) <= 0) upper.pop(); upper.push(p[i]); }
    upper.pop(); lower.pop(); return lower.concat(upper);
  }
  function inside(poly, x, y) {
    var sign = 0, n = poly.length, i;
    for (i = 0; i < n; i++) { var a = poly[i], b = poly[(i + 1) % n], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c !== 0) { var s = c > 0 ? 1 : -1; if (sign && s !== sign) return false; sign = s; } }
    return true;
  }

  // Shadow polygons at (alt, az) on date `iso`. Returns [{id,label,type,points,w,bb}].
  S.shadows = function (layout, pos, iso, lat) {
    if (!pos || pos.alt < 2) return [];
    var out = [], t = Math.tan(pos.alt * RAD), doy = iso ? S.dayOfYear(iso) : 200;
    layout.objects.forEach(function (o) {
      if (!S.castsShadow(o)) return;
      var ht = S.heightOf(o), base = footprint(o), sx = -Math.sin(pos.az * RAD), sy = Math.cos(pos.az * RAD), pts;
      function shifted(len) { var l = Math.min(len, ht * 6); return base.map(function (p) { return [p[0] + sx * l, p[1] + sy * l]; }); }
      // Trees: an elevated crown (bottom ~30% of the height), so ground right under a high-sun tree is shaded but the trunk zone is not a solid wall.
      pts = S.isTree(o) ? hull(shifted(ht * 0.3 / t).concat(shifted(ht / t))) : hull(base.concat(shifted(ht / t)));
      out.push({ id: o.id, label: o.label, type: o.type, points: pts, w: S.weight(o, doy, lat === undefined ? 38 : lat), bb: bbox(pts) });
    });
    return out;
  };
  // Light reaching (x,y): 1 minus the strongest covering shadow. Optionally reports that shadow.
  function lit(shadows, x, y, skipId, hit, skipId2) {
    var m = 0, who = null, i, s;
    for (i = 0; i < shadows.length; i++) {
      s = shadows[i]; if (s.id === skipId || s.id === skipId2 || s.w <= m) continue;
      if (x < s.bb[0] || x > s.bb[2] || y < s.bb[1] || y > s.bb[3]) continue;
      if (inside(s.points, x, y)) { m = s.w; who = s; }
    }
    if (hit) hit.who = who;
    return 1 - m;
  }

  function samples(bed) {
    var w = U.num(bed.width, 1), h = U.num(bed.height, 1), cx = U.num(bed.x) + w / 2, cy = U.num(bed.y) + h / 2, th = U.num(bed.rotation) * RAD, out = [], i, j;
    for (i = 0; i < 7; i++) for (j = 0; j < 3; j++) {
      var lx = (i / 6 - .5) * w * .92, ly = (j / 2 - .5) * h * .8;
      out.push([cx + lx * Math.cos(th) - ly * Math.sin(th), cy + lx * Math.sin(th) + ly * Math.cos(th)]);
    }
    return out;
  }

  // Direct-sun hours for several beds on one date; shadows are computed once per time step.
  S.bedsSun = function (layout, beds, lat, iso) {
    var day = S.daylight(lat, iso), step = .5, h, hit = {}, res = beds.map(function (b) { return { hours: 0, possible: 0, cul: {}, pts: samples(b), bed: b, profile: [] }; });
    for (h = Math.ceil(day.sunrise * 2) / 2; h <= day.sunset; h += step) {
      var pos = S.position(lat, iso, h);
      if (pos.alt < 5) continue;
      var shadows = S.shadows(layout, pos, iso, lat);
      res.forEach(function (r) {
        var total = 0, n = r.pts.length;
        r.pts.forEach(function (p) { var l = lit(shadows, p[0], p[1], r.bed.id, hit); total += l; if (hit.who && l < 1) r.cul[hit.who.label] = (r.cul[hit.who.label] || 0) + step / n * (1 - l); });
        r.hours += total / n * step; r.possible += step; r.profile.push({ hour: h, lit: total / n });
      });
    }
    return res.map(function (r) { return { hours: U.round(r.hours, 1), possible: U.round(r.possible, 1), culprits: Object.keys(r.cul).filter(function (k) { return r.cul[k] >= .4; }).sort(function (a, b) { return r.cul[b] - r.cul[a]; }), profile: r.profile }; });
  };
  S.bedSun = function (layout, bed, lat, iso) { return S.bedsSun(layout, [bed], lat, iso)[0]; };

  S.keyDates = function (year) { return { winter: year + '-12-21', equinox: year + '-03-20', summer: year + '-06-21' }; };
  S.growDates = function (year) { return [year + '-04-20', year + '-05-20', year + '-06-21', year + '-07-20', year + '-08-20', year + '-09-20']; };
  S.latitude = function (location) { var l = Number(location && location.latitude); return Number.isFinite(l) && l !== 0 ? l : 38.03; };

  S.bedSummary = function (layout, lat, year, selectedIso) {
    var keys = S.keyDates(year), grow = S.growDates(year), beds = layout.objects.filter(function (o) { return o.type === 'garden-bed'; }), cache = {};
    function run(iso) { return cache[iso] || (cache[iso] = S.bedsSun(layout, beds, lat, iso)); }
    return beds.map(function (bed, i) {
      var growRuns = grow.map(function (d) { return run(d)[i]; }), season = growRuns.reduce(function (a, r) { return a + r.hours; }, 0) / growRuns.length, culprits = {};
      growRuns.concat([run(selectedIso)[i]]).forEach(function (r) { r.culprits.forEach(function (c) { culprits[c] = 1; }); });
      return { bed: bed, today: run(selectedIso)[i], summer: run(keys.summer)[i], equinox: run(keys.equinox)[i], winter: run(keys.winter)[i], season: U.round(season, 1), culprits: Object.keys(culprits) };
    });
  };

  // ---- Whole-year analysis -------------------------------------------------------------------------------
  S.PERIODS = { year: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], grow: [3, 4, 5, 6, 7, 8, 9], winter: [10, 11, 0, 1], summer: [5, 6, 7] };
  S.yearDates = function (year, n) {
    n = n || 24; var out = [], i;
    for (i = 0; i < n; i++) { var d = new Date(year, 0, 1 + Math.round((i + .5) * 365 / n)); out.push(U.isoDate(d)); }
    return out;
  };
  // Direct-sun hours/day for every bed and every ground cell on ~24 dates spread through the year.
  S.analyze = function (layout, lat, year, cols) {
    cols = cols || 40;
    var W = layout.widthFt, L = layout.lengthFt, rows = U.clamp(Math.round(cols * L / W), 10, 64), cw = W / cols, ch = L / rows, dates = S.yearDates(year, 24),
      beds = layout.objects.filter(function (o) { return o.type === 'garden-bed'; }), bedPts = beds.map(samples), grid = [], bedHours = beds.map(function () { return []; }), months = [], dayHours = [];
    dates.forEach(function (iso) {
      var day = S.daylight(lat, iso), g = new Float32Array(cols * rows), bh = beds.map(function () { return 0; }), h, step = .5;
      for (h = Math.ceil(day.sunrise * 2) / 2; h <= day.sunset; h += step) {
        var pos = S.position(lat, iso, h);
        if (pos.alt < 5) continue;
        var shadows = S.shadows(layout, pos, iso, lat), mx = new Float32Array(cols * rows), cx, cy, idx;
        shadows.forEach(function (sh) { // rasterize each shadow over only the cells under its bounding box
          var gx0 = Math.max(0, Math.floor(sh.bb[0] / cw)), gx1 = Math.min(cols - 1, Math.floor(sh.bb[2] / cw)), gy0 = Math.max(0, Math.floor(sh.bb[1] / ch)), gy1 = Math.min(rows - 1, Math.floor(sh.bb[3] / ch));
          for (cy = gy0; cy <= gy1; cy++) for (cx = gx0; cx <= gx1; cx++) { idx = cy * cols + cx; if (sh.w > mx[idx] && inside(sh.points, (cx + .5) * cw, (cy + .5) * ch)) mx[idx] = sh.w; }
        });
        for (idx = 0; idx < g.length; idx++) g[idx] += (1 - mx[idx]) * step;
        beds.forEach(function (b, k) { var t = 0; bedPts[k].forEach(function (p) { t += lit(shadows, p[0], p[1], b.id); }); bh[k] += t / bedPts[k].length * step; });
      }
      grid.push(g); bh.forEach(function (v, k) { bedHours[k].push(U.round(v, 2)); }); months.push(new Date(iso + 'T12:00:00').getMonth()); dayHours.push(U.round(day.hours, 1));
    });
    return { cols: cols, rows: rows, W: W, L: L, cw: cw, ch: ch, dates: dates, months: months, dayHours: dayHours, grid: grid, beds: beds.map(function (b, k) { return { id: b.id, label: b.label, linkedBedId: b.linkedBedId, loss: U.num(b.sunLossHrs, 0), hours: bedHours[k] }; }) };
  };
  S.inPeriod = function (a, period) { var set = S.PERIODS[period] || S.PERIODS.year; return a.months.map(function (m, i) { return set.indexOf(m) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; }); };
  S.gridAverage = function (a, period) {
    var idx = S.inPeriod(a, period), out = new Float32Array(a.cols * a.rows), n = Math.max(1, idx.length), i, j;
    idx.forEach(function (d) { for (j = 0; j < out.length; j++) out[j] += a.grid[d][j]; });
    for (i = 0; i < out.length; i++) out[i] /= n; return out;
  };
  S.bedAverage = function (bedRow, a, period) { var idx = S.inPeriod(a, period); return idx.length ? idx.reduce(function (s, i) { return s + bedRow.hours[i]; }, 0) / idx.length : 0; };
  S.bedMonthly = function (bedRow, a) { var sums = new Array(12).fill(0), n = new Array(12).fill(0); a.months.forEach(function (m, i) { sums[m] += bedRow.hours[i]; n[m] += 1; }); return sums.map(function (s, m) { return n[m] ? U.round(Math.max(0, s / n[m] - bedRow.loss), 1) : 0; }); };
  // Average over dates between two ISO days (inclusive); falls back to the growing season.
  S.bedWindow = function (bedRow, a, fromIso, toIso) {
    var idx = a.dates.map(function (d, i) { return d >= fromIso && d <= toIso ? i : -1; }).filter(function (i) { return i >= 0; });
    if (!idx.length) return Math.max(0, S.bedAverage(bedRow, a, 'grow') - bedRow.loss);
    return Math.max(0, idx.reduce(function (s, i) { return s + bedRow.hours[i]; }, 0) / idx.length - bedRow.loss);
  };

  // Which objects steal the most growing-season sun from beds? Shadows are computed once per time step; each candidate
  // is then simply left out when testing the bed sample points.
  S.impact = function (layout, lat, year) {
    var beds = layout.objects.filter(function (o) { return o.type === 'garden-bed'; }), dates = S.growDates(year), step = .5,
      cands = layout.objects.filter(function (o) { return S.castsShadow(o) && o.type !== 'flower-strip'; }).sort(function (a, b) { return S.heightOf(b) * Math.sqrt(U.num(b.width, 1) * U.num(b.height, 1)) - S.heightOf(a) * Math.sqrt(U.num(a.width, 1) * U.num(a.height, 1)); }).slice(0, 14);
    if (!beds.length || !cands.length) return [];
    var pts = beds.map(samples), base = beds.map(function () { return 0; }), without = cands.map(function () { return beds.map(function () { return 0; }); });
    dates.forEach(function (iso) {
      var day = S.daylight(lat, iso), h;
      for (h = Math.ceil(day.sunrise * 2) / 2; h <= day.sunset; h += step) {
        var pos = S.position(lat, iso, h);
        if (pos.alt < 5) continue;
        var shadows = S.shadows(layout, pos, iso, lat), k = 1 / dates.length * step;
        beds.forEach(function (b, i) {
          var tb = 0, tw = cands.map(function () { return 0; }), n = pts[i].length;
          pts[i].forEach(function (p) { tb += lit(shadows, p[0], p[1], b.id); cands.forEach(function (c, j) { tw[j] += lit(shadows, p[0], p[1], b.id, null, c.id); }); });
          base[i] += tb / n * k; cands.forEach(function (c, j) { without[j][i] += tw[j] / n * k; });
        });
      }
    });
    var out = [];
    cands.forEach(function (o, j) {
      var gains = [];
      beds.forEach(function (b, i) { var d = without[j][i] - base[i]; if (d >= 0.15) gains.push({ bed: b.label, base: U.round(base[i], 1), after: U.round(without[j][i], 1), delta: U.round(d, 1) }); });
      if (gains.length) out.push({ id: o.id, label: o.label, type: o.type, gains: gains.sort(function (a, b) { return b.delta - a.delta; }), total: U.round(gains.reduce(function (s, g) { return s + g.delta; }, 0), 1) });
    });
    return out.sort(function (a, b) { return b.total - a.total; });
  };

  // Best open w x h spot by average sun ('sun') or shade ('shade') over a period. Skips occupied ground.
  S.bestSpot = function (a, layout, period, w, h, mode) {
    var avg = S.gridAverage(a, period), cols = a.cols, rows = a.rows, wc = Math.min(cols, Math.max(1, Math.ceil(w / a.cw))), hc = Math.min(rows, Math.max(1, Math.ceil(h / a.ch))), sat = new Float64Array((cols + 1) * (rows + 1)), x, y;
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) sat[(y + 1) * (cols + 1) + x + 1] = avg[y * cols + x] + sat[y * (cols + 1) + x + 1] + sat[(y + 1) * (cols + 1) + x] - sat[y * (cols + 1) + x];
    var boxes = layout.objects.filter(function (o) { return o.type !== 'fence'; }).map(function (o) { var b = bbox(footprint(o)); return [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1]; }), best = null;
    for (y = 0; y + hc <= rows; y++) for (x = 0; x + wc <= cols; x++) {
      var px0 = x * a.cw, py0 = y * a.ch, px1 = (x + wc) * a.cw, py1 = (y + hc) * a.ch, clash = boxes.some(function (b) { return px0 < b[2] && px1 > b[0] && py0 < b[3] && py1 > b[1]; });
      if (clash) continue;
      var sum = sat[(y + hc) * (cols + 1) + x + wc] - sat[y * (cols + 1) + x + wc] - sat[(y + hc) * (cols + 1) + x] + sat[y * (cols + 1) + x], mean = sum / (wc * hc), score = mode === 'shade' ? -mean : mean;
      if (!best || score > best.score) best = { score: score, hours: U.round(mean, 1), x: U.round(px0, 0), y: U.round(py0, 0) };
    }
    return best;
  };
}(window.APP));
