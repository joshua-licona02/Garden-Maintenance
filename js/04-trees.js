(function (APP, global) {
  'use strict';
  /* Real-world tree and building registration.
     1. Satellite canopy detection: stitches Esri World Imagery tiles around the property, classifies dark/textured
        green pixels as canopy, then packs circles into the canopy mask to get individual crowns.
     2. OpenStreetMap (Overpass): building footprints (-> oriented rectangles) and mapped trees, when reachable.
     Everything is placed in the layout's feet coordinates (x east, y south from the box's top-left), with the box
     centered on location.latitude/longitude, so it lines up with the map and casts shadows like any other object. */
  var U = APP.utils, T = APP.trees = {};
  var FT_LAT = 364000, ZOOM = 19, M2FT = 3.28084;
  function ftLon(lat) { return FT_LAT * Math.max(0.2, Math.cos(lat * Math.PI / 180)); }
  function toLatLng(layout, lat0, lon0, x, y) { return [lat0 - (y - layout.lengthFt / 2) / FT_LAT, lon0 + (x - layout.widthFt / 2) / ftLon(lat0)]; }
  function toWorld(lat, lon) { var n = Math.pow(2, ZOOM) * 256, s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; }
  T.isScanned = function (o) { return o && (o.source === 'satellite' || o.source === 'osm'); };

  // ---------------- Layout box helpers ----------------
  // Grow the layout box evenly on every side (keeps the center, so real-world positions are unchanged).
  T.ensureMargin = function (layout, margin) {
    var have = U.num(layout.marginFt, 0), add = margin - have;
    if (add <= 0) return 0;
    layout.widthFt += 2 * add; layout.lengthFt += 2 * add; layout.marginFt = margin;
    layout.objects.forEach(function (o) { o.x = U.num(o.x) + add; o.y = U.num(o.y) + add; });
    return add;
  };
  T.clear = function (layout) { var n = layout.objects.length; layout.objects = layout.objects.filter(function (o) { return !T.isScanned(o); }); return n - layout.objects.length; };

  // ---------------- Imagery ----------------
  function loadTile(z, x, y) {
    return new Promise(function (resolve) {
      var img = new global.Image(); img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); }; img.onerror = function () { resolve(null); };
      img.src = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x;
    });
  }
  T.fetchImagery = function (layout, lat0, lon0) {
    var a = toLatLng(layout, lat0, lon0, 0, 0), b = toLatLng(layout, lat0, lon0, layout.widthFt, layout.lengthFt),
      p0 = toWorld(a[0], a[1]), p1 = toWorld(b[0], b[1]), x0 = Math.floor(p0[0] / 256), x1 = Math.floor(p1[0] / 256), y0 = Math.floor(p0[1] / 256), y1 = Math.floor(p1[1] / 256);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 36) return Promise.reject(new Error('The site is too large to scan. Reduce the site width/depth or the scan margin.'));
    var canvas = global.document.createElement('canvas'); canvas.width = (x1 - x0 + 1) * 256; canvas.height = (y1 - y0 + 1) * 256;
    var ctx = canvas.getContext('2d', { willReadFrequently: true }), jobs = [], loaded = 0, total = 0, tx, ty;
    for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) (function (X, Y) { total++; jobs.push(loadTile(ZOOM, X, Y).then(function (img) { if (img) { ctx.drawImage(img, (X - x0) * 256, (Y - y0) * 256); loaded++; } })); }(tx, ty));
    return Promise.all(jobs).then(function () {
      if (!loaded) throw new Error('Satellite imagery could not be loaded (offline, or the tile service is blocked).');
      var data;
      try { data = ctx.getImageData(0, 0, canvas.width, canvas.height); } catch (e) { throw new Error('The browser blocked reading the imagery pixels.'); }
      return { data: data.data, width: canvas.width, height: canvas.height, originX: x0 * 256, originY: y0 * 256, loaded: loaded, total: total, ftPerPx: 1 / (Math.pow(2, ZOOM) * 256 / (360 * ftLon(lat0))) };
    });
  };

  // ---------------- Canopy detection ----------------
  var SENS = { strict: { lum: 82, tex: 20 }, normal: { lum: 102, tex: 15 }, loose: { lum: 124, tex: 11 } };
  function distanceTransform(mask, cols, rows) {
    var d = new Float32Array(cols * rows), INF = 1e6, i, x, y, v;
    for (i = 0; i < d.length; i++) d[i] = mask[i] ? INF : 0;
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) { i = y * cols + x; if (!d[i]) continue; v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1); if (y > 0) { v = Math.min(v, d[i - cols] + 1); if (x > 0) v = Math.min(v, d[i - cols - 1] + 1.414); if (x < cols - 1) v = Math.min(v, d[i - cols + 1] + 1.414); } d[i] = v; }
    for (y = rows - 1; y >= 0; y--) for (x = cols - 1; x >= 0; x--) { i = y * cols + x; if (!d[i]) continue; v = d[i];
      if (x < cols - 1) v = Math.min(v, d[i + 1] + 1); if (y < rows - 1) { v = Math.min(v, d[i + cols] + 1); if (x < cols - 1) v = Math.min(v, d[i + cols + 1] + 1.414); if (x > 0) v = Math.min(v, d[i + cols - 1] + 1.414); } d[i] = v; }
    return d;
  }
  T.detect = function (layout, lat0, lon0, img, opts) {
    opts = opts || {};
    var cell = 2, cols = Math.ceil(layout.widthFt / cell), rows = Math.ceil(layout.lengthFt / cell), s = SENS[opts.sensitivity] || SENS.normal,
      mask = new Uint8Array(cols * rows), lum = new Float32Array(cols * rows), x, y, i, canopyCells = 0;
    function px(ftx, fty) { var ll = toLatLng(layout, lat0, lon0, ftx, fty), w = toWorld(ll[0], ll[1]); return [w[0] - img.originX, w[1] - img.originY]; }
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      var p = px((x + .5) * cell, (y + .5) * cell), cx = Math.round(p[0]), cy = Math.round(p[1]);
      if (cx < 1 || cy < 1 || cx >= img.width - 1 || cy >= img.height - 1) continue;
      var r = 0, g = 0, b = 0, ls = [], dx, dy, k;
      for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { k = ((cy + dy) * img.width + cx + dx) * 4; r += img.data[k]; g += img.data[k + 1]; b += img.data[k + 2]; ls.push(.299 * img.data[k] + .587 * img.data[k + 1] + .114 * img.data[k + 2]); }
      r /= 9; g /= 9; b /= 9; var l = ls.reduce(function (a, v) { return a + v; }, 0) / 9, sd = Math.sqrt(ls.reduce(function (a, v) { return a + (v - l) * (v - l); }, 0) / 9);
      i = y * cols + x; lum[i] = l;
      if (g > r * 1.03 && g > b * 1.06 && g > 28 && (l < s.lum || sd > s.tex)) { mask[i] = 1; canopyCells++; }
    }
    // Majority filter: drop specks, fill pinholes.
    var m2 = new Uint8Array(mask.length);
    for (y = 1; y < rows - 1; y++) for (x = 1; x < cols - 1; x++) { var n = 0, dy2, dx2; for (dy2 = -1; dy2 <= 1; dy2++) for (dx2 = -1; dx2 <= 1; dx2++) if ((dx2 || dy2) && mask[(y + dy2) * cols + x + dx2]) n++; m2[y * cols + x] = mask[y * cols + x] ? (n >= 3 ? 1 : 0) : (n >= 6 ? 1 : 0); }
    // Greedy circle packing on the distance transform -> one circle per crown.
    var minR = Math.max(2, (opts.minDiameterFt || 8) / 2 / cell), trees = [], cap = opts.max || 260, guard = 0;
    while (trees.length < cap && guard++ < cap * 3) {
      var dt = distanceTransform(m2, cols, rows), best = 0, bi = -1;
      for (i = 0; i < dt.length; i++) if (dt[i] > best) { best = dt[i]; bi = i; }
      if (bi < 0 || best < minR) break;
      var bx = bi % cols, by = Math.floor(bi / cols), maxR = (opts.maxDiameterFt || 34) / 2 / cell, rad = Math.min(best, maxR) * 1.08, yy, xx;
      for (yy = Math.max(0, Math.floor(by - rad - 1)); yy <= Math.min(rows - 1, Math.ceil(by + rad + 1)); yy++) for (xx = Math.max(0, Math.floor(bx - rad - 1)); xx <= Math.min(cols - 1, Math.ceil(bx + rad + 1)); xx++) if ((xx - bx) * (xx - bx) + (yy - by) * (yy - by) <= rad * rad) m2[yy * cols + xx] = 0;
      var sum = 0, cnt = 0;
      var avgR = Math.min(best, maxR); for (yy = Math.max(0, Math.floor(by - avgR)); yy <= Math.min(rows - 1, Math.ceil(by + avgR)); yy++) for (xx = Math.max(0, Math.floor(bx - avgR)); xx <= Math.min(cols - 1, Math.ceil(bx + avgR)); xx++) if ((xx - bx) * (xx - bx) + (yy - by) * (yy - by) <= avgR * avgR) { sum += lum[yy * cols + xx]; cnt++; }
      trees.push({ cx: (bx + .5) * cell, cy: (by + .5) * cell, d: 2 * Math.min(best, maxR) * cell, lum: cnt ? sum / cnt : 100 });
    }
    return { trees: trees, canopyPct: Math.round(canopyCells / (cols * rows) * 100), cols: cols, rows: rows };
  };

  // ---------------- OpenStreetMap ----------------
  var MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  function timeoutFetch(url, opts, ms) {
    return new Promise(function (resolve, reject) { var t = global.setTimeout(function () { reject(new Error('timeout')); }, ms); global.fetch(url, opts).then(function (r) { global.clearTimeout(t); resolve(r); }, function (e) { global.clearTimeout(t); reject(e); }); });
  }
  T.fetchOsm = function (layout, lat0, lon0) {
    var a = toLatLng(layout, lat0, lon0, 0, 0), b = toLatLng(layout, lat0, lon0, layout.widthFt, layout.lengthFt), bbox = [b[0], a[1], a[0], b[1]].map(function (v) { return v.toFixed(6); }).join(','),
      q = '[out:json][timeout:15];(node["natural"="tree"](' + bbox + ');way["building"](' + bbox + '););out geom;';
    return new Promise(function (resolve) {
      var pending = MIRRORS.length, done = false;
      function fail() { pending--; if (!pending && !done) resolve(null); }
      MIRRORS.forEach(function (url) {
        timeoutFetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q) }, 9000).then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); }).then(function (j) { if (!done) { done = true; resolve(j); } }).catch(fail);
      });
    });
  };
  function ftHeight(tag) { if (!tag) return 0; var m = parseFloat(String(tag).replace(',', '.')); return Number.isFinite(m) ? (/ft|'/.test(tag) ? m : m * M2FT) : 0; }
  // Minimum-area oriented rectangle of a polygon given in feet.
  function obb(pts) {
    var best = null, ang, c = Math.cos, s = Math.sin;
    for (ang = 0; ang < 90; ang += 2) {
      var th = ang * Math.PI / 180, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      pts.forEach(function (p) { var u = p[0] * c(th) + p[1] * s(th), v = -p[0] * s(th) + p[1] * c(th); if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; });
      var area = (x1 - x0) * (y1 - y0);
      if (!best || area < best.area) best = { area: area, th: th, x0: x0, x1: x1, y0: y0, y1: y1 };
    }
    var cu = (best.x0 + best.x1) / 2, cv = (best.y0 + best.y1) / 2, cx = cu * c(best.th) - cv * s(best.th), cy = cu * s(best.th) + cv * c(best.th);
    return { cx: cx, cy: cy, w: best.x1 - best.x0, h: best.y1 - best.y0, rot: best.th * 180 / Math.PI };
  }
  T.osmObjects = function (osm, layout, lat0, lon0) {
    var out = [], fl = ftLon(lat0), n = 0, t = 0;
    (osm && osm.elements || []).forEach(function (e) {
      if (e.type === 'node' && e.tags && e.tags.natural === 'tree') {
        var x = (e.lon - lon0) * fl + layout.widthFt / 2, y = -(e.lat - lat0) * FT_LAT + layout.lengthFt / 2, d = ftHeight(e.tags.diameter_crown) || 18, h = ftHeight(e.tags.height) || 30;
        t++; out.push({ id: U.uid('osm'), type: 'tree', label: 'Tree (OSM ' + t + ')', x: x - d / 2, y: y - d / 2, width: d, height: d, rotation: 0, heightFt: Math.round(h), foliage: /needle|evergreen/.test((e.tags.leaf_type || '') + (e.tags.leaf_cycle || '')) ? 'evergreen' : 'deciduous', source: 'osm' });
      } else if (e.type === 'way' && e.tags && e.tags.building && e.geometry && e.geometry.length > 2) {
        var pts = e.geometry.map(function (g) { return [(g.lon - lon0) * fl + layout.widthFt / 2, -(g.lat - lat0) * FT_LAT + layout.lengthFt / 2]; }), r = obb(pts);
        if (r.w < 6 || r.h < 6) return;
        var levels = parseFloat(e.tags['building:levels']), h = ftHeight(e.tags.height) || (Number.isFinite(levels) ? levels * 10 + 4 : (e.tags.building === 'shed' || e.tags.building === 'garage' ? 10 : 24));
        n++; out.push({ id: U.uid('osm'), type: 'house', label: (e.tags.name || (e.tags.building === 'house' || e.tags.building === 'yes' ? 'Building' : e.tags.building)) + ' ' + n, x: r.cx - r.w / 2, y: r.cy - r.h / 2, width: r.w, height: r.h, rotation: Math.round(r.rot > 45 ? r.rot - 90 : r.rot), heightFt: Math.round(h), castsShadow: true, source: 'osm' });
      }
    });
    return out;
  };

  // ---------------- Orchestration ----------------
  // Scan and merge into the layout. Existing scanned objects are replaced; your own objects are never touched.
  T.scan = function (layout, location, opts, progress) {
    var lat0 = Number(location.latitude), lon0 = Number(location.longitude);
    if (!Number.isFinite(lat0) || !Number.isFinite(lon0) || (lat0 === 0 && lon0 === 0)) return Promise.reject(new Error('Pin your property first: find your address in Setup or use Pin property on the map.'));
    opts = opts || {};
    var removed = T.clear(layout), added = T.ensureMargin(layout, opts.margin || 0);
    progress('Fetching satellite imagery…');
    return T.fetchImagery(layout, lat0, lon0).then(function (img) {
      progress('Detecting tree crowns…');
      var det = T.detect(layout, lat0, lon0, img, opts);
      progress('Checking OpenStreetMap for buildings and mapped trees…');
      return T.fetchOsm(layout, lat0, lon0).then(function (osm) {
        var osmObjs = T.osmObjects(osm, layout, lat0, lon0), osmTrees = osmObjs.filter(function (o) { return o.type === 'tree'; }), buildings = osmObjs.filter(function (o) { return o.type === 'house'; }), user = layout.objects.filter(function (o) { return !T.isScanned(o); });
        function inBox(o, x, y) { var w = U.num(o.width, 1), h = U.num(o.height, 1), cx = U.num(o.x) + w / 2, cy = U.num(o.y) + h / 2, r = Math.max(w, h) / 2 + 1; return Math.abs(x - cx) <= r && Math.abs(y - cy) <= r; }
        var blockers = user.filter(function (o) { return !APP.sun.isTree(o) && o.type !== 'fence'; }).concat(buildings), trees = [], skipped = 0;
        det.trees.forEach(function (t) {
          if (blockers.some(function (o) { return inBox(o, t.cx, t.cy); })) { skipped++; return; }
          if (osmTrees.concat(user.filter(APP.sun.isTree)).some(function (o) { var cx = U.num(o.x) + U.num(o.width, 1) / 2, cy = U.num(o.y) + U.num(o.height, 1) / 2; return Math.hypot(cx - t.cx, cy - t.cy) < Math.max(U.num(o.width, 8), t.d) / 2; })) { skipped++; return; }
          var h = opts.heightFt > 0 ? opts.heightFt : U.clamp(10 + 1.2 * t.d, 15, 65);
          trees.push({ id: U.uid('scan'), type: 'tree', label: 'Tree ' + (trees.length + 1), x: t.cx - t.d / 2, y: t.cy - t.d / 2, width: U.round(t.d, 1), height: U.round(t.d, 1), rotation: 0, heightFt: Math.round(h), foliage: t.lum < 58 ? 'evergreen' : 'deciduous', source: 'satellite' });
        });
        var all = buildings.concat(osmTrees, trees);
        all.forEach(function (o) { layout.objects.push(o); });
        return { trees: trees.length, osmTrees: osmTrees.length, buildings: buildings.length, canopyPct: det.canopyPct, skipped: skipped, removed: removed, expanded: added, osmOk: !!osm, tiles: img.loaded + '/' + img.total };
      });
    });
  };
}(window.APP, window));
