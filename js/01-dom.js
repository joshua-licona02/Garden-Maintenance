(function (APP, document) {
  'use strict';
  var ids = ['brush-panel','scan-learn','scan-teach-count','btn-scan-forget','btn-scan-mask','scan-legend','onboarding-address','btn-onboarding-lookup','onboarding-location-status','onboarding-climate','onboarding-manual','onboarding-zone','onboarding-lf50','onboarding-lf10','onboarding-ff50','onboarding-ff10','onboarding-sun','onboarding-bird-stage','onboarding-birds','setup-prompt','btn-setup-prompt','scan-margin','scan-sensitivity','scan-height','btn-scan','btn-scan-clear','scan-status','shade-modes','tree-years','tree-years-out','shade-legend','year-summary','year-heat','year-chart','year-chart-fallback','year-crops','year-impact','year-spots','sun-show-shadows','sun-date','sun-presets','sun-hour','sun-time-out','btn-sun-play','sun-readout','family-chart','family-chart-fallback','bed-chart','bed-chart-fallback','dash-upnext','dash-sun','dash-findings','save-status','global-message','property-address','btn-address-lookup','zip','zone','btn-online-lookup','btn-device-location','online-status','climate-live-panel','climate-recommendations','btn-apply-recommendations','station-note','location-badge','last-frost-50','last-frost-10','first-frost-50','first-frost-10','dates-overridden','adults','children','target-share','target-share-output','planning-year','buildable-area','garden-area','sun-exposure','crop-count','crop-search','btn-select-none','crop-picker','btn-add-bed','bed-editor','include-hens','flock-fields','bird-stage','current-birds','bird-age-weeks','eggs-wanted','eggs-per-hen','coop-per-bird','run-per-bird','integrate-garden-flock','garden-flock-fields','garden-visit-days','manure-rest-days','btn-generate','btn-export-plan','input-import-plan','btn-reset','plan-title','plan-subtitle','readiness-ring','kpi-grid','area-chart','area-chart-fallback','calendar-chart','calendar-chart-fallback','crop-plan-table','bed-plan-table','harvest-crop','harvest-bed','harvest-date','harvest-weight','harvest-plants','btn-add-harvest','harvest-summary','harvest-table','guide-season','guide-skill','guide-light','guide-search','btn-guide-refresh','guide-weather-alert','guide-discover-results','garden-space-name','garden-space-type','btn-add-garden-space','garden-space-list','square-foot-plan','companion-crop','companion-advice','soil-ph-bed','soil-ph-value','btn-save-soil-ph','soil-ph-report','beneficial-flower-list','care-crop','care-issue','care-guide','plant-note','btn-save-plant-note','guide-task-summary','guide-task-list','guide-feature-audit','calendar-table','flock-table','flock-advice','coop-timeline-table','findings-list','audit-summary','audit-log','btn-export-audit','btn-record-season','btn-guided-setup','onboarding','onboarding-step-label','onboarding-progress-bar','btn-onboarding-skip','btn-onboarding-back','btn-onboarding-next','btn-onboarding-build','onboarding-zip','onboarding-adults','onboarding-children','onboarding-target-share','onboarding-garden-area','onboarding-crops','onboarding-hens','onboarding-eggs','onboarding-review','plan-workspace','layout-panel','layout-object-type','btn-layout-add','btn-layout-sync-beds','btn-layout-reset','btn-map-sync','property-map','property-map-status','shade-report','layout-property-width','layout-property-height','layout-legend','layout-summary','layout-scale-label','layout-canvas','layout-inspector-content'];
  APP.dom = { refs:{} };
  APP.dom.init = function () {
    ids.forEach(function (id) { APP.dom.refs[id] = document.getElementById(id); });
    APP.dom.refs.exportButtons = Array.prototype.slice.call(document.querySelectorAll('[data-export]'));
    APP.dom.refs.scrollButtons = Array.prototype.slice.call(document.querySelectorAll('[data-scroll]'));
    APP.dom.refs.onboardingSteps = Array.prototype.slice.call(document.querySelectorAll('[data-onboarding-step]'));
    APP.dom.refs.cropProfileButtons = Array.prototype.slice.call(document.querySelectorAll('[data-crop-profile]'));
    APP.dom.refs.tabButtons = Array.prototype.slice.call(document.querySelectorAll('[data-app-tab]'));
    APP.dom.refs.tabPanels = Array.prototype.slice.call(document.querySelectorAll('[data-app-panel]'));
    APP.dom.refs.planViews = Array.prototype.slice.call(document.querySelectorAll('[data-plan-view]'));
    APP.dom.refs.body = document.body;
  };
  APP.dom.on = function (ref, eventName, handler) { if (ref) { ref.addEventListener(eventName, handler); } };
  APP.dom.onAll = function (refs, eventName, handler) { (refs||[]).forEach(function(ref){ref.addEventListener(eventName,handler);}); };
  APP.dom.html = function (ref, value) { if (ref) { ref.innerHTML = value; } };
  APP.dom.text = function (ref, value) { if (ref) { ref.textContent = value; } };
  APP.dom.value = function (ref, value) { if (ref && value !== undefined) { ref.value = value; } return ref ? ref.value : ''; };
  APP.dom.checked = function (ref, value) { if (ref && value !== undefined) { ref.checked = !!value; } return ref ? ref.checked : false; };
  APP.dom.attr = function (ref, name, value) { if (!ref) { return; } if (value === null) { ref.removeAttribute(name); } else { ref.setAttribute(name,value); } };
  APP.dom.show = function (ref, visible) { if (ref) { ref.hidden = !visible; } };
  APP.dom.className = function (ref, value) { if (ref) { ref.className = value; } };
  APP.dom.classToggle = function (ref, name, active) { if (ref) { ref.classList.toggle(name,!!active); } };
  APP.dom.closestData = function (event, selector, key) { var el=event.target.closest(selector); return el ? {value:el.dataset[key],inputValue:el.value,checked:!!el.checked} : null; };
  APP.dom.bedEditInfo = function (event) { var row=event.target.closest('[data-bed-row]'); return row ? {bedId:row.dataset.bedRow,field:event.target.dataset.bedField,value:event.target.value} : null; };
  APP.dom.currentData = function (event, key) { return event.currentTarget ? event.currentTarget.dataset[key] : ''; };
  APP.dom.targetData = function (event, selector, key) { var el=event.target.closest(selector);return el?el.dataset[key]:''; };
  APP.dom.relativePointer = function (event, ref) { var rect=ref.getBoundingClientRect();return {x:(event.clientX-rect.left)/Math.max(1,rect.width),y:(event.clientY-rect.top)/Math.max(1,rect.height)}; };
  APP.dom.onDocument = function (eventName, handler) { document.addEventListener(eventName,handler); };
  APP.dom.prevent = function (event) { if(event&&event.preventDefault)event.preventDefault(); };
  APP.dom.fileFromEvent = function (event) { return event.target.files && event.target.files[0] ? event.target.files[0] : null; };
  APP.dom.canvasContext = function (ref) { return ref && ref.getContext ? ref.getContext('2d') : null; };
  /* Geospatial property map.
     Single source of truth is the concept layout (x/y/width/height in feet, measured from the property's
     top-left). The map draws each object to scale around the property center (location.latitude/longitude),
     so dragging on either the map or the concept canvas moves the same object. */
  APP.dom.geo = (function () {
    var FT_PER_DEG_LAT = 364000;
    function ftPerDegLon(lat) { return FT_PER_DEG_LAT * Math.max(0.2, Math.cos(lat * Math.PI / 180)); }
    function corners(object, layout, lat0, lon0) {
      var w = Number(object.width) || 1, h = Number(object.height) || 1, th = (Number(object.rotation) || 0) * Math.PI / 180,
        cx = (Number(object.x) || 0) + w / 2 - layout.widthFt / 2, cy = (Number(object.y) || 0) + h / 2 - layout.lengthFt / 2,
        cos = Math.cos(th), sin = Math.sin(th), fl = ftPerDegLon(lat0);
      var pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(function (p) {
        return [lat0 - (cy + p[0] * sin + p[1] * cos) / FT_PER_DEG_LAT, lon0 + (cx + p[0] * cos - p[1] * sin) / fl];
      });
      return { points: pts, center: [lat0 - cy / FT_PER_DEG_LAT, lon0 + cx / fl] };
    }
    function toConcept(latlng, object, layout, lat0, lon0) {
      var east = (latlng.lng - lon0) * ftPerDegLon(lat0), south = (lat0 - latlng.lat) * FT_PER_DEG_LAT, w = Number(object.width) || 1, h = Number(object.height) || 1;
      return { x: east + layout.widthFt / 2 - w / 2, y: south + layout.lengthFt / 2 - h / 2 };
    }
    function boundary(layout, lat0, lon0) {
      var fl = ftPerDegLon(lat0), dy = layout.lengthFt / 2 / FT_PER_DEG_LAT, dx = layout.widthFt / 2 / fl;
      return [[lat0 + dy, lon0 - dx], [lat0 + dy, lon0 + dx], [lat0 - dy, lon0 + dx], [lat0 - dy, lon0 - dx]];
    }
    function pointToLatLng(layout, lat0, lon0, x, y) { return [lat0 - (y - layout.lengthFt / 2) / FT_PER_DEG_LAT, lon0 + (x - layout.widthFt / 2) / ftPerDegLon(lat0)]; }
    return { corners: corners, toConcept: toConcept, boundary: boundary, pointToLatLng: pointToLatLng };
  }());

  APP.dom.mapView = null;
  // Show (or clear, with url=null) the scan-preview picture over the property; bounds = [[south, west], [north, east]].
  APP.dom.setScanOverlay = function (url, bounds) {
    var v = APP.dom.mapView, Lf = window.L; if (!v || !Lf) return false;
    v.scanLayer.clearLayers(); if (url && bounds) Lf.imageOverlay(url, bounds, { opacity: 1, interactive: false, className: 'scan-mask' }).addTo(v.scanLayer);
    return true;
  };
  APP.dom.renderPropertyMap = function (ref, location, layout, handlers, selectedId, shadows) {
    var Lf = window.L, geo = APP.dom.geo, view = APP.dom.mapView;
    if (!ref || !Lf) { return { ok: false, reason: 'Map library unavailable (check your connection). The concept layout still works offline.' }; }
    var lat0 = Number(location.latitude), lon0 = Number(location.longitude), placed = Number.isFinite(lat0) && Number.isFinite(lon0) && !(lat0 === 0 && lon0 === 0);

    if (view && view.ref !== ref) { view.map.remove(); view = APP.dom.mapView = null; }
    if (!view) {
      var map = Lf.map(ref, { zoomControl: true, attributionControl: true, maxZoom: 21 }).setView([39.5, -98.35], 4);
      var sat = Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 21, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }),
        streets = Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, maxZoom: 21, attribution: '© OpenStreetMap contributors' });
      sat.addTo(map);
      Lf.control.layers({ 'Satellite': sat, 'Streets': streets }, null, { position: 'topright', collapsed: true }).addTo(map);
      Lf.control.scale({ imperial: true, metric: false, position: 'bottomleft' }).addTo(map);
      view = APP.dom.mapView = { ref: ref, map: map, scanLayer: Lf.layerGroup().addTo(map), brushLayer: Lf.layerGroup().addTo(map), traceLayer: Lf.layerGroup().addTo(map), trace: null, group: Lf.layerGroup().addTo(map), pin: false, key: '', handlers: handlers, placed: placed };
      var Tools = Lf.Control.extend({
        options: { position: 'topleft' },
        onAdd: function () {
          var box = Lf.DomUtil.create('div', 'leaflet-bar map-tools');
          function btn(text, title, fn) { var a = Lf.DomUtil.create('a', 'map-tool-btn', box); a.href = '#'; a.textContent = text; a.title = title; a.setAttribute('role', 'button'); Lf.DomEvent.disableClickPropagation(a); Lf.DomEvent.on(a, 'click', function (e) { Lf.DomEvent.preventDefault(e); fn(a); }); return a; }
          view.pinBtn = btn('⌖ Pin property', 'Click, then click the map to set the property center', function () { if (view.trace) setTrace(false); setPin(!view.pin); });
          view.brushBtn = btn('🖌 Fix scan', 'Paint over missed trees (or false ones) in the scan preview', function () { setBrush(!view.brush); });
          view.treeBtn = btn('🌳 Add tree', 'Click a tree on the map to place it, then set its size', function () { setAddTree(!view.addTree); });
          view.traceBtn = btn('▭ Trace building', 'Click three corners of a building: two along one wall, then one on the opposite wall', function () { setTrace(!view.trace); });
          btn('⤢ Fit', 'Zoom to the property boundary', function () { fit(); });
          return box;
        }
      });
      new Tools().addTo(map);
      function density() { view.ref.classList.toggle('compact', map.getZoom() < 21); }
      map.on('zoomend resize', density); window.setTimeout(density, 0);
      map.on('mousemove', function (e) { if (view.brush && view.handlers.brushRadiusFt) { var m = view.handlers.brushRadiusFt() * 0.3048; if (!view.brushCircle) view.brushCircle = Lf.circle(e.latlng, { radius: m, color: '#ffffff', weight: 2, fillColor: view.handlers.brushColor ? view.handlers.brushColor() : '#34d399', fillOpacity: .2, interactive: false }).addTo(view.brushLayer); else { view.brushCircle.setLatLng(e.latlng); view.brushCircle.setRadius(m); view.brushCircle.setStyle({ fillColor: view.handlers.brushColor ? view.handlers.brushColor() : '#34d399' }); } } });
      map.on('click', function (e) {
        if (view.brush) { if (view.handlers.onBrush) view.handlers.onBrush(e.latlng); return; }
        if (view.addTree) { setAddTree(false); if (view.handlers.onAddTree) view.handlers.onAddTree(e.latlng); return; }
        if (view.trace) {
          view.trace.push(e.latlng); view.traceLayer.addLayer(Lf.circleMarker(e.latlng, { radius: 5, color: '#fff', weight: 2, fillColor: '#38bdf8', fillOpacity: 1, interactive: false }));
          if (view.trace.length > 1) { if (view.traceLine) view.traceLayer.removeLayer(view.traceLine); view.traceLine = Lf.polyline(view.trace, { color: '#38bdf8', weight: 3, dashArray: '5 5', interactive: false }).addTo(view.traceLayer); }
          view.traceBtn.textContent = '▭ Click corner ' + (view.trace.length + 1) + ' of 3…';
          if (view.trace.length === 3) { var pts = view.trace.slice(); setTrace(false); if (view.handlers.onTrace) view.handlers.onTrace(pts); }
          return;
        }
      });
      map.on('click', function (e) { if (view.pin && view.handlers.onCenter) { setPin(false); view.handlers.onCenter(e.latlng.lat, e.latlng.lng); } });
    }
    function setBrush(on) {
      if (on) { setPin(false); setAddTree(false); if (view.trace) setTrace(false); }
      view.brush = !!on; view.ref.classList.toggle('pin-mode', !!on || view.pin || !!view.trace || view.addTree);
      if (!on && view.brushCircle) { view.brushLayer.clearLayers(); view.brushCircle = null; }
      if (view.brushBtn) { view.brushBtn.classList.toggle('active', !!on); view.brushBtn.textContent = on ? '🖌 Fixing… (tap Done)' : '🖌 Fix scan'; }
      if (view.handlers && view.handlers.onBrushState) view.handlers.onBrushState(!!on);
    }
    function setAddTree(on) {
      if (on) { setPin(false); setBrush(false); if (view.trace) setTrace(false); }
      view.addTree = !!on; view.ref.classList.toggle('pin-mode', !!on || view.pin || !!view.trace);
      if (view.treeBtn) { view.treeBtn.classList.toggle('active', !!on); view.treeBtn.textContent = on ? '🌳 Click the tree…' : '🌳 Add tree'; }
    }
    function setTrace(on) {
      if (on) { setPin(false); setAddTree(false); setBrush(false); }
      view.trace = on ? [] : null; view.traceLine = null; view.traceLayer.clearLayers();
      view.ref.classList.toggle('pin-mode', !!on || view.pin);
      if (view.traceBtn) { view.traceBtn.classList.toggle('active', !!on); view.traceBtn.textContent = on ? '▭ Click corner 1 of 3…' : '▭ Trace building'; }
    }
    function setPin(on) { if (on && view.addTree) setAddTree(false); if (on && view.brush) setBrush(false); view.pin = on; view.ref.classList.toggle('pin-mode', on); if (view.pinBtn) { view.pinBtn.classList.toggle('active', on); view.pinBtn.textContent = on ? '⌖ Click map…' : '⌖ Pin property'; } }
    function fit() { if (!view.placed) return; view.map.fitBounds(Lf.latLngBounds(geo.boundary(view.layout, view.lat0, view.lon0)), { padding: [28, 28], maxZoom: 20 }); }
    view.handlers = handlers; view.layout = layout; view.lat0 = lat0; view.lon0 = lon0; view.placed = placed; view.fit = fit; view.setPin = setPin; view.setAddTree = setAddTree; view.setBrush = setBrush;
    if (!placed) { view.group.clearLayers(); view.key = ''; if (!view.pin) { setPin(true); view.pinAuto = true; } return { ok: true, placed: false }; }
    if (view.pin && view.pinAuto) { setPin(false); view.pinAuto = false; }

    view.group.clearLayers();
    Lf.polygon(geo.boundary(layout, lat0, lon0), { color: '#ffffff', weight: 2, dashArray: '8 6', fill: false, interactive: false }).addTo(view.group);
    Lf.marker([lat0, lon0], { interactive: false, icon: Lf.divIcon({ className: 'map-center-wrap', html: '<div class="map-center"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) }).addTo(view.group);
    (shadows || []).forEach(function (sh) { Lf.polygon(sh.points.map(function (p) { return geo.pointToLatLng(layout, lat0, lon0, p[0], p[1]); }), { stroke: false, fillColor: '#050816', fillOpacity: 0.55, interactive: false }).addTo(view.group); });
    var types = APP.layout.types;
    layout.objects.forEach(function (object) {
      var def = types[object.type] || types['garden-bed'], c = geo.corners(object, layout, lat0, lon0), sel = object.id === selectedId, scanned = !!object.source;
      if (APP.sun.isTree(object)) { c.points = APP.sun.footprint(object).map(function (p) { return geo.pointToLatLng(layout, lat0, lon0, p[0], p[1]); }); }
      var poly = Lf.polygon(c.points, { color: sel ? '#ffffff' : def.color, weight: sel ? 3 : (scanned ? 1.5 : 2), fillColor: def.color, fillOpacity: object.type === 'fence' ? 0 : (scanned ? 0.16 : (object.type === 'run' ? 0.25 : 0.55)), dashArray: object.type === 'fence' || object.type === 'run' ? '6 5' : null }).addTo(view.group);
      poly.on('click', function () { if (!view.pin && view.handlers.onSelect) view.handlers.onSelect(object.id); });
      if (scanned && !sel) { poly.bindTooltip(APP.utils.escape(object.label), { sticky: true }); return; }
      var marker = Lf.marker(c.center, { draggable: true, title: object.label, icon: Lf.divIcon({ className: 'map-label-wrap', html: '<div class="map-label' + (sel ? ' selected' : '') + '" style="--c:' + def.color + '"><i>' + APP.utils.escape(def.icon) + '</i><span class="txt">' + APP.utils.escape(object.label) + '</span></div>', iconSize: [0, 0] }) }).addTo(view.group);
      poly.on('click', function () { if (!view.pin && view.handlers.onSelect) view.handlers.onSelect(object.id); });
      marker.on('click', function () { if (view.handlers.onSelect) view.handlers.onSelect(object.id); });
      marker.on('drag', function () {
        var p = geo.toConcept(marker.getLatLng(), object, layout, lat0, lon0), probe = { x: p.x, y: p.y, width: object.width, height: object.height, rotation: object.rotation };
        poly.setLatLngs(geo.corners(probe, layout, lat0, lon0).points);
      });
      marker.on('dragend', function () {
        var p = geo.toConcept(marker.getLatLng(), object, layout, lat0, lon0);
        if (view.handlers.onMove) view.handlers.onMove(object.id, p.x, p.y);
      });
    });
    var key = [lat0, lon0, layout.widthFt, layout.lengthFt].join('|');
    if (key !== view.key) { view.key = key; fit(); }
    window.setTimeout(function () { view.map.invalidateSize(); }, 50);
    return { ok: true, placed: true };
  };
  APP.dom.ready = function (handler) { if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',handler);}else{handler();} };
  APP.dom.onWindowError = function (handler) { window.addEventListener('error',handler); };
  APP.dom.onWindow = function (eventName, handler) { window.addEventListener(eventName,handler); };
  APP.dom.isOnline = function () { return navigator.onLine !== false; };
  APP.dom.getCurrentPosition = function (onSuccess,onError) { if(!navigator.geolocation){onError({message:'Location services are not available in this browser.'});return;}navigator.geolocation.getCurrentPosition(onSuccess,onError,{enableHighAccuracy:false,timeout:12000,maximumAge:300000}); };
  APP.dom.scrollTop = function () { window.scrollTo({top:0,behavior:'smooth'}); };
  APP.dom.scrollToId = function (id) { var ref=document.getElementById(id); if(ref){ref.scrollIntoView({behavior:'smooth',block:'start'});} };
  APP.dom.download = function (filename, mime, content) {
    var blob=new Blob([content],{type:mime}), url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url;a.download=filename;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(function(){URL.revokeObjectURL(url);},250);
  };
  APP.dom.readFile = function (file, onLoad, onError) { var r=new FileReader();r.onload=function(){onLoad(r.result);};r.onerror=onError;r.readAsText(file); };
}(window.APP, document));
