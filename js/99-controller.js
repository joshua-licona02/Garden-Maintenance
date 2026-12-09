(function (APP, global) {
  'use strict';
  var D,U=APP.utils,R,C=APP.controller={};
  C.init=function(){
    APP.dom.init();D=APP.dom.refs;
    var catalog=APP.model.validateCatalog(APP.data.crops);
    APP.log(catalog.ok?'info':'error','Crop catalog self-check',catalog.rowCount+' rows; '+catalog.issues.length+' issues');
    var saved=APP.storage.load();if(saved.ok){APP.state.inputs=saved.value;APP.log('info','Loaded local plan','Browser storage');}else if(saved.error){APP.log('warn','Local plan not loaded',saved.error);}
    C.normalizeInputs();C.reconcileBeds();C.renderInputs();C.bind();C.activateTab(APP.state.ui.activeTab);if(APP.state.inputs.setupComplete)C.generate('Initial plan');C.startExperience(saved.ok&&!!APP.state.inputs.setupComplete);APP.app.init();APP.help.init();APP.collapse.init();APP.cloud.init();
  };
  C.normalizeInputs=function(){var i=APP.state.inputs,f=i.flock=i.flock||{};i.location=i.location||{};i.location.address=i.location.address||'';if(i.setupComplete===undefined)i.setupComplete=!!(i.beds&&i.beds.length||i.selectedCropIds&&i.selectedCropIds.length);i.assignments=i.assignments||{};i.cropOverrides=i.cropOverrides||{};i.plantings=i.plantings||[];i.harvests=i.harvests||[];i.plantNotes=i.plantNotes||{};i.taskStatus=i.taskStatus||{};i.soilPhByBed=i.soilPhByBed||{};i.gardens=i.gardens&&i.gardens.length?i.gardens:[{id:'garden-main',name:'Main Garden',type:'raised-beds'}];i.activeGardenId=i.activeGardenId||i.gardens[0].id;i.beds=i.beds||[];i.beds.forEach(function(bed){bed.gardenId=bed.gardenId||i.gardens[0].id;});i.selectedCropIds=i.selectedCropIds||[];i.year=U.num(i.year,APP.config.defaultYear);f.enabled=f.enabled!==false;f.acquisitionType=f.acquisitionType||'hens';f.currentBirds=f.currentBirds===undefined?Math.ceil(U.num(f.eggsPerWeekWanted,24)/Math.max(.1,U.num(f.eggsPerHenPerWeek,4.5))):f.currentBirds;f.currentAgeWeeks=f.currentAgeWeeks===undefined?(f.acquisitionType==='chicks'?1:f.acquisitionType==='pullets'?16:30):f.currentAgeWeeks;f.gardenIntegration=!!f.gardenIntegration;f.gardenVisitDays=Math.max(1,U.num(f.gardenVisitDays,14));f.manureRestDays=Math.max(90,U.num(f.manureRestDays,120));i.layout=i.layout||APP.layout.defaultState();i.layout.objects=i.layout.objects||[];i.layout.objects.forEach(function(object){if(object.type==='garden-bed'&&object.sunHours===undefined)object.sunHours=6;});i.layout.widthFt=Math.max(20,U.num(i.layout.widthFt,120));i.layout.lengthFt=Math.max(20,U.num(i.layout.lengthFt,80));APP.state.ui.activeTab=APP.state.ui.activeTab||'setup';APP.state.ui.selectedLayoutId=APP.state.ui.selectedLayoutId||((i.layout.objects[0]||{}).id||'');APP.state.ui.liveRecommendations=APP.state.ui.liveRecommendations||[];};
  C.renderInputs=function(){var i=APP.state.inputs,l=i.location,h=i.household,land=i.land,f=i.flock;
    APP.dom.value(D['property-address'],l.address);APP.dom.value(D.zip,l.zip);APP.dom.value(D.zone,l.hardinessZone);APP.dom.value(D['last-frost-50'],l.lastFrost50);APP.dom.value(D['last-frost-10'],l.lastFrost10);APP.dom.value(D['first-frost-50'],l.firstFrost50);APP.dom.value(D['first-frost-10'],l.firstFrost10);APP.dom.checked(D['dates-overridden'],l.datesOverridden);
    APP.dom.value(D.adults,h.adults);APP.dom.value(D.children,h.children);APP.dom.value(D['target-share'],h.targetSharePct);APP.dom.text(D['target-share-output'],h.targetSharePct+'%');APP.dom.value(D['planning-year'],i.year);
    APP.dom.value(D['buildable-area'],land.buildableAreaSqFt);APP.dom.value(D['garden-area'],land.gardenAreaSqFt);APP.dom.value(D['sun-exposure'],land.sunExposure);
    APP.dom.checked(D['include-hens'],f.enabled);APP.dom.value(D['bird-stage'],f.acquisitionType);APP.dom.value(D['current-birds'],f.currentBirds);APP.dom.value(D['bird-age-weeks'],f.currentAgeWeeks);APP.dom.value(D['eggs-wanted'],f.eggsPerWeekWanted);APP.dom.value(D['eggs-per-hen'],f.eggsPerHenPerWeek);APP.dom.value(D['coop-per-bird'],f.coopSqFtPerBird);APP.dom.value(D['run-per-bird'],f.runSqFtPerBird);APP.dom.checked(D['integrate-garden-flock'],f.gardenIntegration);APP.dom.value(D['garden-visit-days'],f.gardenVisitDays);APP.dom.value(D['manure-rest-days'],f.manureRestDays);APP.dom.show(D['flock-fields'],f.enabled);APP.dom.show(D['garden-flock-fields'],f.enabled&&f.gardenIntegration);
    C.renderPickers();C.renderClimateNote();C.renderLayout();
  };
  C.renderPickers=function(){var options=APP.views.harvestOptions(APP.data.crops,APP.state.inputs.beds);APP.dom.html(D['crop-picker'],APP.views.cropPicker(APP.data.crops,APP.state.inputs.selectedCropIds,APP.state.ui.cropFilter));APP.dom.text(D['crop-count'],APP.state.inputs.selectedCropIds.length+' selected');APP.dom.html(D['bed-editor'],APP.views.bedEditor(APP.state.inputs.beds,APP.state.inputs.gardens));APP.dom.html(D['harvest-crop'],options.crops);APP.dom.html(D['harvest-bed'],options.beds);if(!APP.dom.value(D['harvest-date']))APP.dom.value(D['harvest-date'],U.isoDate(new Date()));};
  C.renderClimateNote=function(){var l=APP.state.inputs.location,has=!!(l.lastFrost50&&l.firstFrost50);APP.dom.text(D['location-badge'],l.climateSource?'Calculated':l.onlineSource?'Online':has?'Manual':'Not set');APP.dom.text(D['station-note'],l.climateSource?((l.cityLabel||l.locationName||'Your location')+' · '+l.climateSource+'. Frost dates stay editable; verify them locally.'):has?'Frost dates were entered manually.':'Enter a ZIP or address and use the lookups above; frost dates are calculated from local weather history.');};
  C.applyFrost=function(lat,lon){
    var year=U.num(APP.state.inputs.year,APP.config.defaultYear);
    return APP.network.frostDates(lat,lon,year).then(function(f){var l=APP.state.inputs.location;l.lastFrost50=f.lastFrost50;l.lastFrost10=f.lastFrost10;l.firstFrost50=f.firstFrost50;l.firstFrost10=f.firstFrost10;l.datesOverridden=false;l.climateSource=f.source;l.autoDates=[f.lastFrost50,f.lastFrost10,f.firstFrost50,f.firstFrost10].join('|');l.stationId='';return f;});
  };
  C.autoFrost=function(){
    var l=APP.state.inputs.location;if(l.datesOverridden||!Number.isFinite(Number(l.latitude))||!Number.isFinite(Number(l.longitude)))return;
    C.applyFrost(l.latitude,l.longitude).then(function(f){APP.dom.value(D['last-frost-50'],f.lastFrost50);APP.dom.value(D['last-frost-10'],f.lastFrost10);APP.dom.value(D['first-frost-50'],f.firstFrost50);APP.dom.value(D['first-frost-10'],f.firstFrost10);APP.dom.checked(D['dates-overridden'],false);C.renderClimateNote();C.setNetworkStatus('good','Frost dates calculated from '+f.source+'.');APP.log('info','Frost dates calculated',f.source);if(APP.state.inputs.setupComplete)C.scheduleGenerate();}).catch(function(e){C.setNetworkStatus('warn','Could not calculate frost dates ('+e.message+'). Enter them manually below.');});
  };
  C.setNetworkStatus=function(level,text){APP.dom.text(D['online-status'],text);APP.dom.className(D['online-status'],'network-status'+(level?' '+level:''));};
  C.renderLiveClimate=function(){
    var profile=APP.state.ui.liveProfile,recommendations=APP.state.ui.liveRecommendations,zone=APP.state.inputs.location.hardinessZone;
    APP.dom.show(D['climate-live-panel'],!!profile);APP.dom.show(D['climate-recommendations'],!!recommendations.length);APP.dom.show(D['btn-apply-recommendations'],!!recommendations.length);
    if(profile)APP.dom.html(D['climate-live-panel'],APP.views.liveClimate(profile,zone));
    if(recommendations.length)APP.dom.html(D['climate-recommendations'],APP.views.climateRecommendations(recommendations,zone));
  };
  C.lookupAddress=function(){
    var address=APP.dom.value(D['property-address']).trim();if(address.length<6){C.setNetworkStatus('warn','Enter a complete street, city, and state or ZIP before finding the address.');return;}
    if(!APP.dom.isOnline()||!APP.network.available()){C.setNetworkStatus('warn','Address lookup requires an internet connection. The concept layout remains available offline.');return;}
    C.setNetworkStatus('busy','Finding the address and preparing the overhead property map…');
    APP.network.addressProfile(address).then(function(profile){
      var location=APP.state.inputs.location;location.address=profile.address;location.latitude=profile.latitude;location.longitude=profile.longitude;location.locationName=profile.place.name;location.onlineSource='OpenStreetMap address lookup';
      APP.dom.value(D['property-address'],profile.address);
      if(profile.zip){location.zip=profile.zip;APP.dom.value(D.zip,profile.zip);}
      if(profile.zone){location.hardinessZone=profile.zone.zone;APP.dom.value(D.zone,profile.zone.zone);}
      APP.state.ui.liveProfile=profile;APP.state.ui.liveRecommendations=APP.network.recommend(APP.data.crops,location.hardinessZone,profile.weather);C.renderClimateNote();C.renderLiveClimate();C.renderLayout();APP.storage.save();C.setNetworkStatus('good','Address found. Open Layout to position property objects on the map.');C.autoFrost();APP.log('info','Property address located',profile.place.name);C.renderAudit();
    }).catch(function(error){C.setNetworkStatus('warn','Address lookup failed. What to do next: add city, state, or ZIP and try again. '+error.message);});
  };
  C.lookupOnline=function(){
    var zip=APP.dom.value(D.zip).trim();if(!/^\d{5}$/.test(zip)){C.setNetworkStatus('warn','Enter a five-digit ZIP code before using online lookup.');return;}
    if(!APP.dom.isOnline()||!APP.network.available()){C.setNetworkStatus('warn','Internet access is unavailable. Enter the zone and frost dates manually.');return;}
    APP.state.ui.networkBusy=true;C.setNetworkStatus('busy','Looking up location, hardiness zone, and current weather…');
    APP.network.profileByZip(zip).then(function(profile){
      var location=APP.state.inputs.location,zone=profile.zone&&profile.zone.zone;
      if(zone)APP.dom.value(D.zone,zone);C.capture();location=APP.state.inputs.location;
      location.latitude=profile.latitude;location.longitude=profile.longitude;location.locationName=profile.place&&profile.place.name||'ZIP '+zip;location.onlineSource='Public online data';
      if(profile.zone){location.hardinessZone=profile.zone.zone;APP.dom.value(D.zone,profile.zone.zone);}
      APP.state.ui.liveProfile=profile;APP.state.ui.liveRecommendations=APP.network.recommend(APP.data.crops,location.hardinessZone,profile.weather);
      APP.state.ui.networkBusy=false;C.renderClimateNote();C.renderLiveClimate();C.setNetworkStatus('good','Online profile loaded. Review the zone, recommendations, and editable frost dates.');APP.log('info','Online climate profile loaded',zip+' · zone '+location.hardinessZone);C.autoFrost();if(APP.state.inputs.setupComplete)C.generate('Online climate profile applied');
    }).catch(function(error){APP.state.ui.networkBusy=false;C.setNetworkStatus('warn','Online lookup failed. What to do next: check your connection, try again, or use manual values. '+error.message);APP.log('warn','Online climate lookup failed',error.message);C.renderAudit();});
  };
  C.useDeviceLocation=function(){
    if(!APP.dom.isOnline()){C.setNetworkStatus('warn','Internet access is unavailable. Device weather lookup requires a connection.');return;}
    C.setNetworkStatus('busy','Requesting device location…');
    APP.dom.getCurrentPosition(function(position){
      var latitude=position.coords.latitude,longitude=position.coords.longitude;C.setNetworkStatus('busy','Location received. Loading current weather…');
      APP.network.profileByCoordinates(latitude,longitude).then(function(profile){
        APP.state.inputs.location.latitude=latitude;APP.state.inputs.location.longitude=longitude;APP.state.inputs.location.locationName='Current device location';APP.state.inputs.location.onlineSource='Device location and Open-Meteo';
        APP.state.ui.liveProfile=profile;APP.state.ui.liveRecommendations=APP.network.recommend(APP.data.crops,APP.state.inputs.location.hardinessZone,profile.weather);
        C.renderClimateNote();C.renderLiveClimate();C.setNetworkStatus('good','Device weather loaded. Enter or look up a ZIP code to update the hardiness zone.');APP.log('info','Device weather loaded','Coordinates stored locally with this plan');C.renderAudit();
      }).catch(function(error){C.setNetworkStatus('warn','Weather lookup failed. What to do next: check your connection and try again. '+error.message);});
    },function(error){C.setNetworkStatus('warn','Location was not available. What to do next: allow location access in Safari settings or use ZIP lookup. '+(error.message||''));});
  };
  C.applyRecommendations=function(){
    var recommendations=APP.state.ui.liveRecommendations;if(!recommendations.length)return;
    APP.state.inputs.selectedCropIds=recommendations.map(function(item){return item.id;});C.renderPickers();APP.log('info','Location-aware crop suggestions applied',recommendations.length+' crops');C.generate('Recommended crops applied');C.activateTab('crops');
  };
  C.networkChanged=function(){C.setNetworkStatus(APP.dom.isOnline()?'good':'warn',APP.dom.isOnline()?'Internet connection available for live location and weather lookup.':'Offline mode active. Saved plans and embedded reference data remain available.');};
  C.guideFilters=function(){return {season:APP.dom.value(D['guide-season'])||'current',skill:APP.dom.value(D['guide-skill'])||'beginner',light:APP.dom.value(D['guide-light'])||'auto',search:APP.dom.value(D['guide-search'])};};
  C.renderGuide=function(){
    if(!APP.state.results)return;
    var plan=APP.state.results.plan,inputs=APP.state.inputs,careId=APP.dom.value(D['care-crop'])||inputs.selectedCropIds[0]||(APP.data.crops[0]||{}).id,companionId=APP.dom.value(D['companion-crop'])||careId,phBedId=APP.dom.value(D['soil-ph-bed'])||(inputs.beds[0]||{}).id,care=APP.data.crops.find(function(crop){return crop.id===careId;}),issue=APP.dom.value(D['care-issue'])||'none',discover=APP.growGuide.discover(APP.data.crops,inputs,C.guideFilters(),APP.state.ui.liveProfile&&APP.state.ui.liveProfile.weather),tasks=APP.growGuide.tasks(plan,inputs),careOptions=APP.data.crops.map(function(crop){return '<option value="'+U.escape(crop.id)+'" '+(crop.id===careId?'selected':'')+'>'+U.escape(crop.name)+'</option>';}).join(''),companionOptions=APP.data.crops.map(function(crop){return '<option value="'+U.escape(crop.id)+'" '+(crop.id===companionId?'selected':'')+'>'+U.escape(crop.name)+'</option>';}).join(''),bedOptions=inputs.beds.map(function(bed){return '<option value="'+U.escape(bed.id)+'" '+(bed.id===phBedId?'selected':'')+'>'+U.escape(bed.name)+'</option>';}).join(''),phReport=APP.growGuide.phProjection(phBedId,plan,inputs);
    APP.dom.html(D['guide-discover-results'],APP.growGuide.discoverHtml(discover));APP.dom.html(D['guide-weather-alert'],APP.growGuide.weatherAlert(APP.state.ui.liveProfile));APP.dom.html(D['garden-space-list'],APP.growGuide.gardenSpacesHtml(inputs.gardens,inputs.beds));APP.dom.html(D['square-foot-plan'],APP.growGuide.squareFootHtml(plan,inputs));APP.dom.html(D['companion-crop'],companionOptions);APP.dom.html(D['companion-advice'],APP.growGuide.companionAdviceHtml(companionId,plan));APP.dom.html(D['soil-ph-bed'],bedOptions);APP.dom.value(D['soil-ph-value'],phReport?phReport.start:6.5);APP.dom.html(D['soil-ph-report'],APP.growGuide.phHtml(phReport));APP.dom.html(D['beneficial-flower-list'],APP.growGuide.flowersHtml(plan));APP.dom.html(D['care-crop'],careOptions);APP.dom.html(D['care-guide'],APP.growGuide.careHtml(APP.growGuide.careProfile(care,issue)));APP.dom.value(D['plant-note'],inputs.plantNotes[careId]||'');APP.dom.html(D['guide-task-summary'],APP.growGuide.taskSummary(tasks));APP.dom.html(D['guide-task-list'],APP.growGuide.taskHtml(tasks));APP.dom.html(D['guide-feature-audit'],APP.growGuide.featureAuditHtml());
  };
  C.bind=function(){
    C.bindSun();
    APP.dom.on(D['btn-address-lookup'],'click',C.lookupAddress);APP.dom.on(D['btn-onboarding-lookup'],'click',C.onboardingLookup);APP.dom.on(D['btn-setup-prompt'],'click',C.openOnboarding);APP.dom.on(D['btn-online-lookup'],'click',C.lookupOnline);APP.dom.on(D['btn-device-location'],'click',C.useDeviceLocation);APP.dom.on(D['btn-apply-recommendations'],'click',C.applyRecommendations);APP.dom.on(D['btn-generate'],'click',function(){C.capture();C.generate('User generated plan');});APP.dom.on(D['btn-add-bed'],'click',C.addBed);APP.dom.on(D['btn-select-none'],'click',function(){APP.state.inputs.selectedCropIds=[];C.renderPickers();C.scheduleGenerate();});
    APP.dom.on(D['crop-search'],'input',function(e){APP.state.ui.cropFilter=e.target.value;APP.dom.html(D['crop-picker'],APP.views.cropPicker(APP.data.crops,APP.state.inputs.selectedCropIds,APP.state.ui.cropFilter));});
    APP.dom.on(D['crop-picker'],'change',C.cropChange);APP.dom.on(D['bed-editor'],'input',C.bedEdit);APP.dom.on(D['bed-editor'],'change',C.bedEdit);APP.dom.on(D['bed-editor'],'click',C.removeBed);APP.dom.on(D['bed-plan-table'],'change',C.assignmentChange);APP.dom.on(D['crop-plan-table'],'change',C.cropParamChange);APP.dom.on(D['harvest-table'],'click',C.deleteHarvest);APP.dom.on(D['btn-add-harvest'],'click',C.addHarvest);APP.dom.on(D['btn-record-season'],'click',C.recordSeason);
    APP.dom.on(D['btn-guide-refresh'],'click',C.renderGuide);APP.dom.on(D['guide-season'],'change',C.renderGuide);APP.dom.on(D['guide-skill'],'change',C.renderGuide);APP.dom.on(D['guide-light'],'change',C.renderGuide);APP.dom.on(D['guide-search'],'input',U.debounce(C.renderGuide,180));APP.dom.on(D['guide-discover-results'],'click',C.toggleGuideCrop);APP.dom.on(D['btn-add-garden-space'],'click',C.addGardenSpace);APP.dom.on(D['garden-space-list'],'click',C.gardenSpaceAction);APP.dom.on(D['companion-crop'],'change',C.renderGuide);APP.dom.on(D['soil-ph-bed'],'change',C.renderGuide);APP.dom.on(D['btn-save-soil-ph'],'click',C.saveSoilPh);APP.dom.on(D['beneficial-flower-list'],'click',C.addFlowerStrip);APP.dom.on(D['care-crop'],'change',C.careSelectionChanged);APP.dom.on(D['care-issue'],'change',C.careSelectionChanged);APP.dom.on(D['btn-save-plant-note'],'click',C.savePlantNote);APP.dom.on(D['guide-task-list'],'click',C.toggleGuideTask);
    APP.dom.on(D['include-hens'],'change',function(){APP.dom.show(D['flock-fields'],D['include-hens'].checked);APP.dom.show(D['garden-flock-fields'],D['include-hens'].checked&&D['integrate-garden-flock'].checked);C.scheduleGenerate();});APP.dom.on(D['integrate-garden-flock'],'change',function(){APP.dom.show(D['garden-flock-fields'],D['integrate-garden-flock'].checked&&D['include-hens'].checked);C.scheduleGenerate();});APP.dom.on(D['bird-stage'],'change',C.birdStageChanged);APP.dom.on(D['target-share'],'input',function(){APP.dom.text(D['target-share-output'],D['target-share'].value+'%');C.scheduleGenerate();});
    ['zip','zone','last-frost-50','last-frost-10','first-frost-50','first-frost-10','dates-overridden','adults','children','planning-year','buildable-area','garden-area','sun-exposure','current-birds','bird-age-weeks','eggs-wanted','eggs-per-hen','coop-per-bird','run-per-bird','garden-visit-days','manure-rest-days'].forEach(function(id){APP.dom.on(D[id],'change',C.scheduleGenerate);});
    APP.dom.onAll(D.exportButtons,'click',C.exportTable);APP.dom.on(D['btn-export-audit'],'click',C.exportAudit);APP.dom.on(D['btn-export-plan'],'click',C.exportPlan);APP.dom.on(D['input-import-plan'],'change',C.importPlan);APP.dom.on(D['btn-reset'],'click',C.reset);
    APP.dom.on(D['btn-guided-setup'],'click',C.openOnboarding);APP.dom.on(D['btn-onboarding-skip'],'click',C.skipOnboarding);APP.dom.on(D['btn-onboarding-back'],'click',C.onboardingBack);APP.dom.on(D['btn-onboarding-next'],'click',C.onboardingNext);APP.dom.on(D['btn-onboarding-build'],'click',C.finishOnboarding);APP.dom.on(D['onboarding-crops'],'change',C.onboardingCropChange);APP.dom.onAll(D.cropProfileButtons,'click',C.onboardingProfile);
    APP.dom.onAll(D.tabButtons,'click',C.switchTab);APP.dom.on(D['btn-layout-add'],'click',C.addLayoutObject);APP.dom.on(D['btn-layout-sync-beds'],'click',C.syncLayoutBeds);APP.dom.on(D['btn-layout-reset'],'click',C.resetLayout);APP.dom.on(D['btn-map-sync'],'click',C.syncMapObjects);APP.dom.on(D['layout-property-width'],'change',C.resizeProperty);APP.dom.on(D['layout-property-height'],'change',C.resizeProperty);APP.dom.on(D['layout-canvas'],'pointerdown',C.layoutPointerDown);APP.dom.on(D['layout-inspector-content'],'change',C.layoutFieldChange);APP.dom.on(D['layout-inspector-content'],'click',C.layoutInspectorAction);APP.dom.onDocument('pointermove',C.layoutPointerMove);APP.dom.onDocument('pointerup',C.layoutPointerUp);
    APP.dom.onAll(D.scrollButtons,'click',function(e){APP.dom.scrollToId(APP.dom.currentData(e,'scroll'));});
    APP.dom.onWindow('online',C.networkChanged);APP.dom.onWindow('offline',C.networkChanged);
    APP.dom.onWindowError(function(e){APP.log('error','Unexpected runtime error',e.message||'Unknown error');C.renderAudit();});
  };
  C.scanSurroundings=function(){
    var btn=D['btn-scan'],status=D['scan-status'],say=function(t,tone){APP.dom.text(status,t);status.className='network-status'+(tone?' '+tone:'');};
    if(C._scanBusy)return;C._scanBusy=true;btn.disabled=true;
    var opts={margin:U.num(APP.dom.value(D['scan-margin'])),sensitivity:APP.dom.value(D['scan-sensitivity']),heightFt:U.num(APP.dom.value(D['scan-height'])),useTeach:!!D['scan-learn'].checked};
    APP.trees.scan(APP.state.inputs.layout,APP.state.inputs.location,opts,function(m){say(m,'busy');}).then(function(r){
      C._yearKey=null;C._sunKey=null;APP.state.ui.showScanMask=true;C.renderLayout();C.applyScanMask();C.saveLayout('Scanned real trees and buildings',r.trees+' crowns, '+r.buildings+' buildings, '+r.osmTrees+' mapped trees');
      say('Found '+r.trees+' tree crowns from imagery ('+r.canopyPct+'% canopy)'+(r.buildings?', '+r.buildings+' buildings':'')+(r.osmTrees?', '+r.osmTrees+' mapped trees':'')+(r.taught&&(r.taught.added||r.taught.removed)?' Your corrections changed '+(r.taught.added+r.taught.removed)+' cells.':'')+'. '+(r.osmOk?'':'OpenStreetMap was unreachable, so buildings are not included; add your house with Object type → House or building. ')+'Heights are estimates. The colored preview on the map shows what was counted; if a tree is missing, use Add tree on the map. Then drag your beds to their real spots.','ok');
    }).catch(function(err){say(err.message||'The scan failed.','error');}).then(function(){C._scanBusy=false;btn.disabled=false;});
  };
  C.clearScanned=function(){var n=APP.trees.clear(APP.state.inputs.layout);C._yearKey=null;C._sunKey=null;C.renderLayout();C.saveLayout('Scanned objects removed',n+' objects');APP.dom.text(D['scan-status'],n?'Removed '+n+' scanned objects.':'No scanned objects to remove.');};
  C.bindSun=function(){
    APP.dom.on(D['sun-date'],'change',C.sunControlsChanged);APP.dom.on(D['sun-hour'],'input',C.sunControlsChanged);APP.dom.on(D['sun-show-shadows'],'change',C.sunControlsChanged);APP.dom.on(D['sun-presets'],'click',C.sunPreset);APP.dom.on(D['btn-sun-play'],'click',C.sunPlay);
    APP.dom.on(D['btn-scan'],'click',C.scanSurroundings);APP.dom.on(D['btn-scan-mask'],'click',C.toggleScanMask);APP.dom.on(D['btn-scan-forget'],'click',C.forgetTeach);C.renderTeach();APP.dom.on(D['btn-scan-clear'],'click',C.clearScanned);
    APP.dom.on(D['tree-years'],'input',C.sunControlsChanged);
    APP.dom.on(D['shade-modes'],'click',function(e){var b=e.target.closest('[data-shade-mode]');if(!b)return;C.sunState().shadeMode=b.dataset.shadeMode;C.renderLayout();});
    global.document.addEventListener('click',function(e){
      var mv=e.target.closest&&e.target.closest('[data-move-crop]');if(mv){var parts=mv.dataset.moveCrop.split('|');APP.state.inputs.assignments[parts[0]]=parts[1];APP.log('info','Crop moved for sunlight',parts[0]+' → '+parts[1]);C.generate('Crop moved to a sunnier bed');return;}
      var sp=e.target.closest&&e.target.closest('[data-add-spot]');if(sp){var q=sp.dataset.addSpot.split('|');C.addLayoutObjectAt(q[0],U.num(q[1]),U.num(q[2]));}
    });
    global.document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-goto-tab]');if(b)C.activateTab(b.dataset.gotoTab);});
  };
  C.saveSoilPh=function(){var bedId=APP.dom.value(D['soil-ph-bed']),value=U.num(APP.dom.value(D['soil-ph-value']));if(!bedId||value<3.5||value>9.5){C.message('error','Enter a soil pH between 3.5 and 9.5 for a selected bed.');return;}APP.state.inputs.soilPhByBed[bedId]=U.round(value,1);APP.storage.save();APP.log('info','Bed soil pH saved',bedId+' · pH '+U.round(value,1));C.renderGuide();C.renderAudit();C.message('','Starting soil pH saved. Use a laboratory or calibrated test for amendment decisions.');};
  C.addFlowerStrip=function(e){var id=APP.dom.targetData(e,'[data-flower-layout]','flowerLayout');if(!id)return;var flower=APP.growGuide.flowers.find(function(item){return item.id===id;}),object=APP.layout.newObject('flower-strip',APP.state.inputs.layout.objects.length+1);object.label=flower?flower.name+' strip':'Beneficial flower strip';object.flowerId=id;APP.state.inputs.layout.objects.push(object);APP.state.ui.selectedLayoutId=object.id;C.saveLayout('Beneficial flower strip added',object.label);C.message('','Flower strip added to the property layout.');};
  C.toggleGuideCrop=function(e){var id=APP.dom.targetData(e,'[data-guide-crop]','guideCrop');if(!id)return;var selected=APP.state.inputs.selectedCropIds,index=selected.indexOf(id);if(index>=0)selected.splice(index,1);else selected.push(id);C.renderPickers();APP.log('info',index>=0?'Guide crop removed':'Guide crop added',id);C.generate('Garden guide crop selection updated');};
  C.addGardenSpace=function(){var name=APP.dom.value(D['garden-space-name']).trim(),type=APP.dom.value(D['garden-space-type']);if(!name){C.message('error','Enter a garden-space name before adding it.');return;}var garden={id:U.uid('garden'),name:name,type:type};APP.state.inputs.gardens.push(garden);APP.state.inputs.activeGardenId=garden.id;APP.dom.value(D['garden-space-name'],'');C.renderPickers();C.renderGuide();APP.storage.save();APP.log('info','Garden space added',name);C.renderAudit();};
  C.gardenSpaceAction=function(e){var active=APP.dom.targetData(e,'[data-garden-active]','gardenActive'),remove=APP.dom.targetData(e,'[data-garden-delete]','gardenDelete');if(active){APP.state.inputs.activeGardenId=active;APP.log('info','Active garden changed',active);C.renderAudit();return;}if(!remove)return;if(APP.state.inputs.gardens.length<=1){C.message('error','Keep at least one garden space.');return;}var fallback=APP.state.inputs.gardens.find(function(garden){return garden.id!==remove;});APP.state.inputs.gardens=APP.state.inputs.gardens.filter(function(garden){return garden.id!==remove;});APP.state.inputs.beds.forEach(function(bed){if(bed.gardenId===remove)bed.gardenId=fallback.id;});if(APP.state.inputs.activeGardenId===remove)APP.state.inputs.activeGardenId=fallback.id;C.renderPickers();C.renderGuide();APP.storage.save();APP.log('warn','Garden space removed',remove);C.renderAudit();};
  C.careSelectionChanged=function(){C.renderGuide();};
  C.savePlantNote=function(){var cropId=APP.dom.value(D['care-crop']);if(!cropId)return;APP.state.inputs.plantNotes[cropId]=APP.dom.value(D['plant-note']);APP.storage.save();APP.log('info','Plant note saved',cropId);C.renderAudit();C.message('','Plant note saved locally.');};
  C.toggleGuideTask=function(e){var id=APP.dom.targetData(e,'[data-task-toggle]','taskToggle');if(!id)return;APP.state.inputs.taskStatus[id]=!APP.state.inputs.taskStatus[id];APP.storage.save();C.renderGuide();APP.log('info',APP.state.inputs.taskStatus[id]?'Task completed':'Task reopened',id);C.renderAudit();};
  C.birdStageChanged=function(){var stage=APP.dom.value(D['bird-stage']),age=U.num(APP.dom.value(D['bird-age-weeks']));if(stage==='chicks'&&(age===30||age>20))APP.dom.value(D['bird-age-weeks'],1);if(stage==='pullets'&&(age===30||age<8||age>24))APP.dom.value(D['bird-age-weeks'],16);if(stage==='hens'&&age<20)APP.dom.value(D['bird-age-weeks'],30);C.scheduleGenerate();};
  C.syncWorkspace=function(name){name=name||APP.state.ui.activeTab;var wa=name==='dashboard'||name==='crops'||name==='guide'||name==='calendar',has=!!APP.state.results;APP.dom.show(D['plan-workspace'],wa&&has);APP.dom.show(D['setup-prompt'],wa&&!has);};
  C.switchTab=function(e){C.activateTab(APP.dom.currentData(e,'appTab'));};
  C.activateTab=function(name){
    var layoutActive=name==='layout',activityActive=name==='activity',workspaceActive=name==='dashboard'||name==='crops'||name==='guide'||name==='calendar';APP.state.ui.activeTab=name;
    D.tabButtons.forEach(function(ref){var active=ref.dataset.appTab===name;APP.dom.className(ref,'app-tab'+(active?' active':''));APP.dom.attr(ref,'aria-selected',active?'true':'false');});
    D.tabPanels.forEach(function(ref){var panel=ref.dataset.appPanel,active=layoutActive?panel==='layout':activityActive?panel==='activity':panel==='plan';APP.dom.show(ref,active);APP.dom.classToggle(ref,'active',active);if(panel==='plan')APP.dom.className(ref,'app-shell tab-panel'+(active?' active':'')+' view-'+name);});
    D.planViews.forEach(function(ref){APP.dom.show(ref,ref.dataset.planView===name);});
    C.syncWorkspace(name);
    if(APP.app)APP.app.onTab(name);
    if(layoutActive)C.renderLayout();
    if(activityActive)C.renderAudit();
    if(name==='dashboard'&&APP.state.results){C.renderDashboard();C.renderCharts();}
    if(name==='guide'&&APP.state.results)C.renderGuide();
    APP.dom.scrollTop();
  };
  C.sunState=function(){var u=APP.state.ui;if(!u.sunDate){u.sunDate=U.isoDate(new Date());u.sunHour=14;u.showShadows=true;}if(!u.shadeMode)u.shadeMode='year';if(u.treeYears===undefined)u.treeYears=0;return u;};
  C.layoutKey=function(layout){return layout.objects.map(function(o){return [o.id,o.type,o.x,o.y,o.width,o.height,o.rotation,o.heightFt,o.sunLossHrs,o.foliage,o.castsShadow,o.linkedBedId,o.label];});};
  C.computeSun=function(){
    var u=C.sunState(),inputs=APP.state.inputs,layout=inputs.layout,lat=APP.sun.latitude(inputs.location),year=U.num(inputs.year,new Date().getFullYear()),years=U.num(u.treeYears,0),rows=APP.state.results?APP.state.results.plan.cropRows:[],
      key=JSON.stringify([lat,u.sunDate,year,years,layout.widthFt,layout.lengthFt,C.layoutKey(layout)]),proj=APP.sun.project(layout,years);
    if(C._sunKey!==key){C._sunKey=key;C._sunSummaries=APP.sun.bedSummary(proj,lat,year,u.sunDate);}
    var day=APP.sun.daylight(lat,u.sunDate),hour=U.clamp(u.sunHour,Math.floor(day.sunrise*4)/4,Math.ceil(day.sunset*4)/4),pos=APP.sun.position(lat,u.sunDate,hour),items=APP.layout.shadeAnalysis(layout,rows,C._sunSummaries);
    return {lat:lat,year:year,years:years,iso:u.sunDate,hour:hour,day:day,pos:pos,shadows:u.showShadows?APP.sun.shadows(proj,pos,u.sunDate,lat):[],items:items};
  };
  // Whole-year analysis (heatmap grid, monthly sun per bed, shade sources, best spots). Cached; frozen while dragging.
  C.computeYear=function(){
    var u=C.sunState(),inputs=APP.state.inputs,layout=inputs.layout,lat=APP.sun.latitude(inputs.location),year=U.num(inputs.year,new Date().getFullYear()),years=U.num(u.treeYears,0),
      key=JSON.stringify([lat,year,years,layout.widthFt,layout.lengthFt,C.layoutKey(layout)]);
    if(C._yearKey===key||(APP.state.ui.layoutDrag&&C._year))return C._year;
    var proj=APP.sun.project(layout,years),a=APP.sun.analyze(proj,lat,year,U.clamp(Math.round(layout.widthFt/5),40,64)),beds=a.beds.map(function(b){return {label:b.label,linkedBedId:b.linkedBedId,monthly:APP.sun.bedMonthly(b,a),grow:U.round(Math.max(0,APP.sun.bedAverage(b,a,'grow')-b.loss),1),winter:U.round(Math.max(0,APP.sun.bedAverage(b,a,'winter')-b.loss),1),year:U.round(Math.max(0,APP.sun.bedAverage(b,a,'year')-b.loss),1),series:b.hours.map(function(h){return U.round(Math.max(0,h-b.loss),1);})};});
    C._yearKey=key;C._year={analysis:a,beds:beds,impact:APP.sun.impact(proj,lat,year),years:years,spots:{bed:APP.sun.bestSpot(a,proj,'grow',12,4,'sun'),shade:APP.sun.bestSpot(a,proj,'summer',24,18,'shade')},lat:lat};
    C._year.avgGrid={};['year','grow','summer','winter'].forEach(function(p){C._year.avgGrid[p]=APP.sun.gridAverage(a,p);});
    return C._year;
  };
  C.cropFit=function(model){
    var r=APP.state.results;if(!r||!model)return [];var a=model.analysis,plan=r.plan,need={full:6,part:4,shade:2.5},out=[];
    plan.cropRows.forEach(function(row){
      if(!row.bedId)return;var bed=a.beds.find(function(b){return b.linkedBedId===row.bedId;});if(!bed)return;
      var from=row.sowDate||'',to=row.harvestDate||row.fallSowDate||'9999',win=APP.sun.bedWindow(bed,a,from,to),req=need[row.shadeTolerance]||6,status=win>=req+1.5?'good':win>=req?'ok':'bad',bedRow=plan.bedRows.find(function(x){return x.bedId===row.bedId;}),move=null;
      if(status!=='good'){var best=null;a.beds.forEach(function(b){if(b.linkedBedId===row.bedId)return;var br=plan.bedRows.find(function(x){return x.bedId===b.linkedBedId;});if(!br||br.remainingSqFt<row.areaSqFt)return;var w=APP.sun.bedWindow(b,a,from,to);if(!best||w>best.w)best={w:w,b:b,br:br};});if(best&&best.w>=win+1&&best.w>=req)move={bedId:best.b.linkedBedId,text:'Move to '+best.br.name+' ('+U.round(best.w,1)+' h)'};}
      out.push({cropId:row.cropId,crop:row.name,bed:bedRow?bedRow.name:bed.label,window:U.round(win,1),need:req,status:status,move:move});
    });
    return out;
  };
  C.yearModel=function(){var y=C.computeYear();if(!y)return null;return {analysis:y.analysis,avgGrid:y.avgGrid,beds:y.beds,impact:y.impact,years:y.years,spots:y.spots,crops:C.cropFit(y)};};
  C.heatColor=function(t){var st=[[0,[49,46,129,.80]],[.3,[37,99,235,.55]],[.6,[20,184,166,.32]],[.85,[250,204,21,.16]],[1,[254,240,138,.04]]],i;t=U.clamp(t,0,1);for(i=1;i<st.length;i++){if(t<=st[i][0]){var A=st[i-1],B=st[i],f=(t-A[0])/(B[0]-A[0]);return [0,1,2,3].map(function(k){return A[1][k]+(B[1][k]-A[1][k])*f;});}}return st[st.length-1][1];};
  C.paintHeat=function(model,mode){
    var cv=global.document.getElementById('shade-heat');if(!cv||!model||mode==='off')return;var a=model.analysis,avg=model.avgGrid[mode],ctx=cv.getContext('2d'),img=ctx.createImageData(a.cols,a.rows),idx=APP.sun.inPeriod(a,mode),maxH=idx.reduce(function(s,i){return s+a.dayHours[i];},0)/Math.max(1,idx.length),i;
    for(i=0;i<avg.length;i++){var c=C.heatColor(avg[i]/Math.max(4,maxH));img.data[i*4]=c[0];img.data[i*4+1]=c[1];img.data[i*4+2]=c[2];img.data[i*4+3]=Math.round(c[3]*255);}
    ctx.putImageData(img,0,0);
  };
  C.shadeLegend=function(model,mode){
    if(mode==='off')return '<span class="legend-note">Shade map off — showing only the shadows at the selected time.</span>';
    var a=model.analysis,idx=APP.sun.inPeriod(a,mode),maxH=U.round(idx.reduce(function(s,i){return s+a.dayHours[i];},0)/Math.max(1,idx.length),0),label={year:'Whole year',grow:'Growing season (Apr–Oct)',summer:'Summer (Jun–Aug)',winter:'Winter (Nov–Feb)'}[mode];
    return '<div class="legend-bar" style="background:linear-gradient(90deg,rgba(49,46,129,.95),rgba(37,99,235,.8),rgba(20,184,166,.6),rgba(250,204,21,.4),rgba(254,240,138,.12))"></div><div class="legend-scale"><span>shady</span><span>'+label+' · avg direct sun, 0 → '+maxH+' h/day</span><span>sunny</span></div>';
  };
  C.renderYear=function(){
    var model=C.yearModel();APP.dom.html(D['year-summary'],APP.views.yearSummary(model));APP.dom.html(D['year-heat'],APP.views.yearHeat(model));APP.dom.html(D['year-crops'],APP.views.yearCrops(model?model.crops:[]));APP.dom.html(D['year-impact'],APP.views.yearImpact(model?model.impact:[]));APP.dom.html(D['year-spots'],APP.views.yearSpots(model?model.spots:{}));
    var ok=model&&model.beds.length?APP.charts.render('year',APP.dom.canvasContext(D['year-chart']),APP.charts.yearConfig(model)):false;APP.dom.show(D['year-chart'],!!ok);APP.dom.show(D['year-chart-fallback'],!ok);
    if(!ok)APP.dom.html(D['year-chart-fallback'],model&&model.beds.length?APP.charts.fallbackBars(model.beds.map(function(b){return b.label;}),model.beds.map(function(b){return b.year;}),'h/day avg'):'<div class="empty-state">No beds yet.</div>');
    return model;
  };
  C.fmtHour=function(h){var m=Math.round(h*60),hh=Math.floor(m/60),mm=m%60;return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm;};
  C.compassName=function(az){return ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(az/22.5)%16];};
  C.sunReadout=function(sun){
    var pos=sun.pos,up=pos.alt>0,R=46,az=pos.az*Math.PI/180,rr=Math.max(0,(90-Math.max(pos.alt,0))/90)*R,sx=56+Math.sin(az)*rr,sy=56-Math.cos(az)*rr,tree=pos.alt>2?U.round(24/Math.tan(pos.alt*Math.PI/180),0):null,
      W=300,H=86,dayStart=sun.day.sunrise,dayEnd=sun.day.sunset,path=[],h,p;
    for(h=dayStart;h<=dayEnd+.001;h+=.25){p=APP.sun.position(sun.lat,sun.iso,h);path.push([(h-4)/17*W,H-6-Math.max(0,p.alt)/75*(H-14)]);}
    var line=path.map(function(q,i){return (i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1);}).join(' '),area=line+' L'+path[path.length-1][0].toFixed(1)+' '+(H-6)+' L'+path[0][0].toFixed(1)+' '+(H-6)+' Z',mx=(sun.hour-4)/17*W,my=H-6-Math.max(0,pos.alt)/75*(H-14);
    var compass='<svg class="sun-compass" viewBox="0 0 112 112" role="img" aria-label="Sun position compass"><circle cx="56" cy="56" r="46" class="c-ring"/><circle cx="56" cy="56" r="23" class="c-ring dim"/><text x="56" y="11" class="c-n">N</text><text x="56" y="108" class="c-l">S</text><text x="104" y="60" class="c-l">E</text><text x="8" y="60" class="c-l">W</text>'+(up?'<line x1="56" y1="56" x2="'+(56-(sx-56)*.9).toFixed(1)+'" y2="'+(56-(sy-56)*.9).toFixed(1)+'" class="c-shadow"/><circle cx="'+sx.toFixed(1)+'" cy="'+sy.toFixed(1)+'" r="7" class="c-sun"/>':'<text x="56" y="60" class="c-night">night</text>')+'</svg>';
    var arc='<svg class="sun-arc" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="Sun height through the day"><defs><linearGradient id="arcfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbbf24" stop-opacity=".45"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#arcfill)"/><path d="'+line+'" class="arc-line"/><line x1="'+mx.toFixed(1)+'" y1="0" x2="'+mx.toFixed(1)+'" y2="'+H+'" class="arc-now"/><circle cx="'+mx.toFixed(1)+'" cy="'+my.toFixed(1)+'" r="5.5" class="arc-dot"/></svg>';
    function stat(l,v){return '<div class="sun-stat"><span>'+l+'</span><strong>'+v+'</strong></div>';}
    return compass+'<div class="sun-stats">'+stat('Sun height',up?U.round(pos.alt,0)+'°':'below horizon')+stat('Direction',up?C.compassName(pos.az)+' · '+U.round(pos.az,0)+'°':'—')+stat('Daylight',U.round(sun.day.hours,1)+' h')+stat('Sunrise → sunset',C.fmtHour(sun.day.sunrise)+' → '+C.fmtHour(sun.day.sunset))+stat('24 ft tree shadow',tree===null?'very long':tree+' ft')+stat('Latitude',U.round(sun.lat,1)+'°N')+'</div><div class="sun-arc-wrap">'+arc+'<div class="sun-arc-axis"><span>sunrise</span><span>solar noon</span><span>sunset</span></div></div>';
  };
  C.renderLayout=function(){
    var layout=APP.state.inputs.layout,u=C.sunState(),selected=layout.objects.find(function(o){return o.id===APP.state.ui.selectedLayoutId;}),mapResult,sun=C.computeSun(),sunByBed={},model=C.yearModel(),mode=u.shadeMode;
    sun.items.forEach(function(i){sunByBed[i.bedId]={hours:i.seasons.selected,season:i.sunHours};});
    APP.dom.value(D['layout-property-width'],layout.widthFt);APP.dom.value(D['layout-property-height'],layout.lengthFt);
    APP.dom.value(D['sun-date'],u.sunDate);APP.dom.checked(D['sun-show-shadows'],u.showShadows);
    D['sun-hour'].min=Math.floor(sun.day.sunrise*4)/4;D['sun-hour'].max=Math.ceil(sun.day.sunset*4)/4;APP.dom.value(D['sun-hour'],sun.hour);APP.dom.text(D['sun-time-out'],C.fmtHour(sun.hour));
    APP.dom.value(D['tree-years'],u.treeYears);APP.dom.text(D['tree-years-out'],u.treeYears?'+'+u.treeYears+' yrs':'today');
    D['shade-modes'].querySelectorAll('[data-shade-mode]').forEach(function(b){b.classList.toggle('active',b.dataset.shadeMode===mode);b.setAttribute('aria-pressed',b.dataset.shadeMode===mode?'true':'false');});
    APP.dom.html(D['shade-legend'],C.shadeLegend(model,mode));
    APP.dom.html(D['sun-readout'],C.sunReadout(sun));
    APP.dom.html(D['layout-legend'],APP.layout.legend());APP.dom.html(D['layout-canvas'],APP.layout.canvas(layout,APP.state.ui.selectedLayoutId,sun.shadows,sunByBed,mode!=='off'&&model?{cols:model.analysis.cols,rows:model.analysis.rows}:null));
    C.paintHeat(model,mode);
    APP.dom.html(D['layout-inspector-content'],APP.layout.inspector(selected));APP.dom.html(D['layout-summary'],APP.layout.summary(layout));APP.dom.html(D['shade-report'],APP.views.shadeReport(sun.items,U.formatDate(sun.iso)));
    APP.dom.text(D['layout-scale-label'],layout.widthFt+' × '+layout.lengthFt+' ft · '+U.formatDate(sun.iso)+' · '+C.fmtHour(sun.hour)+' solar time'+(u.treeYears?' · trees +'+u.treeYears+' yrs':''));
    if(!APP.state.ui.layoutDrag){var inp=APP.state.inputs,sig=C._yearKey+'|'+JSON.stringify([inp.assignments,inp.selectedCropIds,inp.cropOverrides,APP.state.results&&APP.state.results.plan.cropRows.length]);if(sig!==C._yearShownSig){C._yearShownSig=sig;C.renderYear();}}
    mapResult=APP.dom.renderPropertyMap(D['property-map'],APP.state.inputs.location,layout,{onMove:C.mapObjectMoved,onSelect:C.mapObjectSelected,onCenter:C.mapSetCenter,onTrace:C.mapTrace,onAddTree:C.mapAddTree,onBrush:C.brushClick,brushRadiusFt:function(){return (APP.state.ui.brush||{}).size||25;},brushColor:function(){return (APP.state.ui.brush||{}).mode==='notree'?'#fb7185':'#34d399';},onBrushState:C.brushState},APP.state.ui.selectedLayoutId,sun.shadows);APP.dom.text(D['property-map-status'],!mapResult.ok?mapResult.reason:(mapResult.placed?'Objects are drawn to scale around the property center, with the same shadows as the concept layout. Drag a label to move that object, or use Pin property to re-center.':'Click the map to place your property, or find an address in Setup. Use Pin property any time to re-center.'));
  };
  C.sunControlsChanged=function(){var u=C.sunState();u.sunDate=APP.dom.value(D['sun-date'])||u.sunDate;u.sunHour=U.num(APP.dom.value(D['sun-hour']),u.sunHour);u.showShadows=!!D['sun-show-shadows'].checked;u.treeYears=U.num(APP.dom.value(D['tree-years']),u.treeYears);C.renderLayout();};
  C.sunPreset=function(e){var name=APP.dom.targetData(e,'[data-sun-preset]','sunPreset');if(!name)return;var u=C.sunState(),year=U.num(APP.state.inputs.year,new Date().getFullYear());u.sunDate=name==='today'?U.isoDate(new Date()):APP.sun.keyDates(year)[name];C.renderLayout();};
  C.sunPlay=function(){
    var u=C.sunState();if(C._sunTimer){global.clearInterval(C._sunTimer);C._sunTimer=null;APP.dom.text(D['btn-sun-play'],'▶ Animate day');return;}
    APP.dom.text(D['btn-sun-play'],'❚❚ Pause');
    C._sunTimer=global.setInterval(function(){var sun=C.computeSun();u.sunHour=sun.hour+.25;if(u.sunHour>sun.day.sunset)u.sunHour=sun.day.sunrise;if(APP.state.ui.activeTab!=='layout'){global.clearInterval(C._sunTimer);C._sunTimer=null;APP.dom.text(D['btn-sun-play'],'▶ Animate day');return;}C.renderLayout();},120);
  };
  C.mapObjectMoved=function(id,x,y){var layout=APP.state.inputs.layout,object=layout.objects.find(function(item){return item.id===id;});if(!object)return;object.x=U.round(U.clamp(x,0,Math.max(0,layout.widthFt-U.num(object.width))),1);object.y=U.round(U.clamp(y,0,Math.max(0,layout.lengthFt-U.num(object.height))),1);APP.state.ui.selectedLayoutId=id;C.renderLayout();C.saveLayout('Layout object moved on map',object.label);};
  C.mapObjectSelected=function(id){if(APP.state.ui.selectedLayoutId===id)return;APP.state.ui.selectedLayoutId=id;C.renderLayout();};
  // Three clicks -> an oriented rectangle: A and B span one wall, C sets the depth on the other side.
  C.mapTrace=function(pts){
    var layout=APP.state.inputs.layout,loc=APP.state.inputs.location,lat0=Number(loc.latitude),lon0=Number(loc.longitude),fl=364000*Math.max(.2,Math.cos(lat0*Math.PI/180));
    var P=pts.map(function(p){return [(p.lng-lon0)*fl+layout.widthFt/2,-(p.lat-lat0)*364000+layout.lengthFt/2];}),A=P[0],B=P[1],Cc=P[2],vx=B[0]-A[0],vy=B[1]-A[1],w=Math.hypot(vx,vy);
    if(w<6){C.message('error','Those first two corners are too close together. Click two corners along one wall of the building.');return;}
    var ux=vx/w,uy=vy/w,nx=-uy,ny=ux,depthSigned=(Cc[0]-A[0])*nx+(Cc[1]-A[1])*ny,depth=Math.max(6,Math.abs(depthSigned)),side=depthSigned>=0?1:-1,
      cx=(A[0]+B[0])/2+nx*side*depth/2,cy=(A[1]+B[1])/2+ny*side*depth/2,rot=Math.atan2(vy,vx)*180/Math.PI,ww=w,hh=depth;
    if(rot>90)rot-=180;if(rot<-90)rot+=180;
    var n=layout.objects.filter(function(o){return o.type==='house';}).length+1,obj={id:U.uid('layout'),type:'house',label:'House '+n,x:U.round(cx-ww/2,1),y:U.round(cy-hh/2,1),width:U.round(ww,1),height:U.round(hh,1),rotation:U.round(rot,0),heightFt:24};
    layout.objects.push(obj);APP.state.ui.selectedLayoutId=obj.id;C._yearKey=null;C._sunKey=null;C.renderLayout();C.saveLayout('Building traced on map',obj.label+' '+obj.width+' × '+obj.height+' ft');
    C.message('','Added '+obj.label+' ('+Math.round(obj.width)+' × '+Math.round(obj.height)+' ft, 24 ft tall). Select it to set the real height; a one-story house is about 14 ft, two stories 24 ft.');
  };
  // ---- Add a tree by clicking it on the map ----
  C.mapAddTree=function(ll){
    var layout=APP.state.inputs.layout,loc=APP.state.inputs.location,lat0=Number(loc.latitude),lon0=Number(loc.longitude),fl=364000*Math.max(.2,Math.cos(lat0*Math.PI/180)),
      x=(ll.lng-lon0)*fl+layout.widthFt/2,y=-(ll.lat-lat0)*364000+layout.lengthFt/2;
    if(x<0||y<0||x>layout.widthFt||y>layout.lengthFt){C.message('warn','That spot is outside your site box. Make the site bigger (Layout, Site width/depth) or scan with a wider margin, then add the tree.');return;}
    C._pendingTree={x:x,y:y};var last=APP.state.ui.lastTree||{height:35,crown:18,foliage:'deciduous',again:true};
    APP.app.sheet.open('<div class="sheet-head"><h2>Add a tree</h2><p>Tell us roughly how big it is. You can change it later.</p></div><div class="addtree-form">'+
      '<label>Height · ft<input id="addtree-height" type="number" min="5" max="120" step="1" value="'+U.escape(last.height)+'"></label>'+
      '<label>Crown width · ft<input id="addtree-crown" type="number" min="4" max="80" step="1" value="'+U.escape(last.crown)+'"></label>'+
      '<label>Foliage<select id="addtree-foliage"><option value="deciduous"'+(last.foliage==='deciduous'?' selected':'')+'>Deciduous (leafs out May–Oct)</option><option value="evergreen"'+(last.foliage==='evergreen'?' selected':'')+'>Evergreen (shade all year)</option></select></label>'+
      '<label class="check"><input id="addtree-again" type="checkbox"'+(last.again?' checked':'')+'> Add another tree after this one</label>'+
      '<button type="button" class="button primary" data-addtree-confirm>Add tree</button></div>',{cls:'sheet-menu'});
  };
  C.confirmAddTree=function(){
    var p=C._pendingTree;if(!p)return;var layout=APP.state.inputs.layout,height=U.clamp(U.num(APP.dom.value(document.getElementById('addtree-height')),35),5,120),crown=U.clamp(U.num(APP.dom.value(document.getElementById('addtree-crown')),18),4,80),
      foliage=document.getElementById('addtree-foliage').value,again=!!document.getElementById('addtree-again').checked;
    APP.state.ui.lastTree={height:height,crown:crown,foliage:foliage,again:again};C._pendingTree=null;
    var n=layout.objects.filter(function(o){return APP.sun.isTree(o)&&!o.source;}).length+1,obj={id:U.uid('layout'),type:'tree',label:(foliage==='evergreen'?'Evergreen ':'Tree ')+n,x:U.round(p.x-crown/2,1),y:U.round(p.y-crown/2,1),width:crown,height:crown,rotation:0,heightFt:height,foliage:foliage};
    layout.objects.push(obj);APP.state.ui.selectedLayoutId=obj.id;APP.app.sheet.close();C._yearKey=null;C._sunKey=null;C.renderLayout();C.saveLayout('Tree added on map',obj.label+' · '+height+' ft');
    if(again&&APP.dom.mapView&&APP.dom.mapView.setAddTree)APP.dom.mapView.setAddTree(true);
  };
  // ---- Scan preview overlay (what the detector counted) ----
  C.applyScanMask=function(){
    var T=APP.trees.last,show=!!APP.state.ui.showScanMask&&!!T,btn=D['btn-scan-mask'];
    if(btn){APP.dom.text(btn,show?'Hide scan preview':'Show what the scan saw');}APP.dom.show(D['scan-legend'],show);
    if(!APP.dom.mapView)return;
    if(!show){APP.dom.setScanOverlay(null);return;}
    var box={widthFt:T.W,lengthFt:T.L},nw=APP.dom.geo.pointToLatLng(box,T.lat0,T.lon0,0,0),se=APP.dom.geo.pointToLatLng(box,T.lat0,T.lon0,T.W,T.L);
    APP.dom.setScanOverlay(T.url,[[se[0],nw[1]],[nw[0],se[1]]]);
  };
  C.toggleScanMask=function(){
    if(!APP.trees.last){C.message('warn','Run “Scan satellite & map data” first; the preview is built from the most recent scan.');return;}
    APP.state.ui.showScanMask=!APP.state.ui.showScanMask;C.applyScanMask();
  };
  // ---- Fix the scan: paint over trees the scan missed (or false ones) ----
  C.brushState=function(on){
    var u=APP.state.ui;if(on&&!APP.trees.last){C.message('warn','Run “Scan satellite & map data” first; the brush corrects the most recent scan.');if(APP.dom.mapView&&APP.dom.mapView.setBrush)global.setTimeout(function(){APP.dom.mapView.setBrush(false);},0);return;}
    if(on){u.brush=u.brush||{mode:'tree',size:25};if(!u.showScanMask){u.showScanMask=true;C.applyScanMask();}}
    APP.dom.show(D['brush-panel'],!!on);C.syncBrushPanel();
  };
  C.syncBrushPanel=function(){var b=APP.state.ui.brush||{mode:'tree',size:25};global.document.querySelectorAll('[data-brush-mode]').forEach(function(e){e.classList.toggle('on',e.dataset.brushMode===b.mode);});global.document.querySelectorAll('[data-brush-size]').forEach(function(e){e.classList.toggle('on',Number(e.dataset.brushSize)===b.size);});};
  C.brushClick=function(ll){
    var T=APP.trees,last=T.last;if(!last)return;var layout=APP.state.inputs.layout,loc=APP.state.inputs.location,lat0=Number(loc.latitude),lon0=Number(loc.longitude),fl=364000*Math.max(.2,Math.cos(lat0*Math.PI/180)),
      east=(ll.lng-lon0)*fl,south=-(ll.lat-lat0)*364000,b=APP.state.ui.brush||{mode:'tree',size:25};
    var res=T.applyBrush(layout,last,east,south,b.size,b.mode,{heightFt:U.num(APP.dom.value(D['scan-height'])),foliage:'auto'});
    if(!res.cells){C.message('',b.mode==='tree'?'Nothing to mark there: that area is already counted as trees.':'No counted trees there to remove.');global.setTimeout(function(){C.message('','');},2500);return;}
    res.added.forEach(function(o){layout.objects.push(o);});
    if(res.added.length)APP.state.ui.selectedLayoutId=res.added[res.added.length-1].id;
    C._yearKey=null;C._sunKey=null;C.renderLayout();C.applyScanMask();C.renderTeach();
    C.saveLayout('Scan corrected',(b.mode==='tree'?'marked '+res.added.length+' tree(s)':'removed '+res.removed+' tree(s)')+' · '+res.cells+' cells');
    C.message('',b.mode==='tree'?'Marked '+res.added.length+' tree'+(res.added.length===1?'':'s')+' (heights are estimates; select one to edit). The scanner will remember this.':'Removed '+res.removed+' tree'+(res.removed===1?'':'s')+'. The scanner will remember this.');
    global.setTimeout(function(){C.message('','');},3500);
  };
  C.renderTeach=function(){var t=APP.trees.teachLoad();APP.dom.text(D['scan-teach-count'],(t.pos.length||t.neg.length)?'Taught so far: '+t.pos.length+' tree and '+t.neg.length+' not-tree examples.':'No corrections taught yet.');};
  C.forgetTeach=function(){if(!global.confirm('Forget everything you taught the tree scanner? Your trees stay; only the learned examples are cleared.'))return;APP.trees.teachClear();C.renderTeach();};
  C.mapSetCenter=function(lat,lon){var l=APP.state.inputs.location;l.latitude=U.round(lat,6);l.longitude=U.round(lon,6);l.locationName=l.locationName||'Pinned on map';C.renderLayout();C.saveLayout('Property pinned on map',l.latitude+', '+l.longitude);};
  C.syncMapObjects=function(){if(APP.dom.mapView&&APP.dom.mapView.fit)APP.dom.mapView.fit();};
  C.addLayoutObjectAt=function(type,x,y){
    var layout=APP.state.inputs.layout,object=APP.layout.newObject(type,layout.objects.length+1);object.x=U.clamp(x,0,Math.max(0,layout.widthFt-object.width));object.y=U.clamp(y,0,Math.max(0,layout.lengthFt-object.height));
    if(type==='garden-bed'){C.newBedFromObject(object);C.renderPickers();C.scheduleGenerate();}
    layout.objects.push(object);APP.state.ui.selectedLayoutId=object.id;C.renderLayout();C.saveLayout('Layout object added from shade analysis',object.label+' at '+object.x+', '+object.y);C.message('','Added '+object.label+' at the suggested spot.');
  };
  C.saveLayout=function(message,detail){APP.state.dirty=true;var saved=APP.storage.save();APP.dom.text(D['save-status'],saved.ok?'Saved locally':'Save unavailable');if(message)APP.log('info',message,detail||'');C.renderAudit();if(APP.app&&APP.state.results)APP.app.renderBeds();};
  // ---- Plan beds <-> layout objects: kept 1:1 automatically. Plan bed = {widthFt: short side, lengthFt: long side}; layout box = {width: long side, height: short side}.
  C.bedObject=function(bedId){return APP.state.inputs.layout.objects.find(function(o){return o.type==='garden-bed'&&o.linkedBedId===bedId;});};
  C.freeSpot=function(w,h){
    var L=APP.state.inputs.layout,m=U.num(L.marginFt,0),boxes=L.objects.filter(function(o){return !(APP.trees&&APP.trees.isScanned(o));}),x,y;
    for(y=m+4;y+h<=L.lengthFt-m-2;y+=2)for(x=m+4;x+w<=L.widthFt-m-2;x+=2){if(!boxes.some(function(o){var ow=U.num(o.width,1),oh=U.num(o.height,1);return x<U.num(o.x)+ow+2&&x+w+2>U.num(o.x)&&y<U.num(o.y)+oh+2&&y+h+2>U.num(o.y);}))return {x:x,y:y};}
    return {x:m+4,y:m+4};
  };
  C.newBedFromObject=function(o){var i=APP.state.inputs,bed={id:U.uid('bed'),name:o.label,gardenId:i.activeGardenId||(i.gardens[0]&&i.gardens[0].id),widthFt:Math.max(1,U.num(o.height,4)),lengthFt:Math.max(1,U.num(o.width,8)),x:0,y:0};i.beds.push(bed);o.linkedBedId=bed.id;return bed;};
  C.dropBed=function(bedId){var i=APP.state.inputs;i.beds=i.beds.filter(function(b){return b.id!==bedId;});Object.keys(i.assignments).forEach(function(k){if(i.assignments[k]===bedId)delete i.assignments[k];});delete i.soilPhByBed[bedId];};
  // Make every plan bed have exactly one layout box and every layout bed box have a plan bed. For linked pairs the plan bed supplies the name and size.
  C.reconcileBeds=function(){
    var i=APP.state.inputs,layout=i.layout,changed=false;if(!layout||!layout.objects)return false;
    layout.objects=layout.objects.filter(function(o){if(o.type==='garden-bed'&&o.linkedBedId&&!i.beds.some(function(b){return b.id===o.linkedBedId;})){changed=true;return false;}return true;});
    layout.objects.forEach(function(o){if(o.type==='garden-bed'&&!o.linkedBedId){C.newBedFromObject(o);changed=true;}});
    i.beds.forEach(function(b){
      var o=C.bedObject(b.id),w=Math.max(1,U.num(b.lengthFt)),h=Math.max(1,U.num(b.widthFt));
      if(!o){var spot=C.freeSpot(w,h);layout.objects.push({id:U.uid('layout'),type:'garden-bed',label:b.name,x:spot.x,y:spot.y,width:w,height:h,rotation:0,sunHours:6,linkedBedId:b.id});changed=true;}
      else if(o.label!==b.name||Math.abs(U.num(o.width)-w)>.01||Math.abs(U.num(o.height)-h)>.01){o.label=b.name;o.width=w;o.height=h;o.x=U.clamp(U.num(o.x),0,Math.max(0,layout.widthFt-w));o.y=U.clamp(U.num(o.y),0,Math.max(0,layout.lengthFt-h));changed=true;}
    });
    if(changed){C._yearKey=null;C._sunKey=null;if(APP.state.ui.activeTab==='layout')C.renderLayout();}
    return changed;
  };
  C.sunMap=function(){var m={};try{C.computeSun().items.forEach(function(it){if(it.linkedBedId)m[it.linkedBedId]=it.sunHours;});}catch(e){/* no layout yet */}return m;};
  C.addLayoutObject=function(){
    var type=APP.dom.value(D['layout-object-type']),layout=APP.state.inputs.layout,object=APP.layout.newObject(type,layout.objects.length+1);
    if(type==='garden-bed'){C.newBedFromObject(object);C.renderPickers();C.scheduleGenerate();}
    layout.objects.push(object);APP.state.ui.selectedLayoutId=object.id;C.renderLayout();C.saveLayout('Layout object added',object.label);
  };
  C.syncLayoutBeds=function(){var changed=C.reconcileBeds();C.renderLayout();C.saveLayout('Beds and layout synchronized',changed?'Changes applied':'Already in sync');C.message('',changed?'Beds and layout are now in sync.':'Beds and layout were already in sync (this now happens automatically).');};
  C.resetLayout=function(){if(!global.confirm('Rebuild the layout from your plan’s beds and flock? Positions you set for beds, the coop and the run will be reset (scanned trees and your other objects are kept).'))return;C.buildLayout();C._yearKey=null;C._sunKey=null;C.renderLayout();C.saveLayout('Layout rebuilt from plan',APP.state.inputs.beds.length+' beds');};
  C.resizeProperty=function(){
    var layout=APP.state.inputs.layout;layout.widthFt=Math.max(20,U.num(APP.dom.value(D['layout-property-width']),layout.widthFt));layout.lengthFt=Math.max(20,U.num(APP.dom.value(D['layout-property-height']),layout.lengthFt));
    layout.objects.forEach(function(o){o.x=U.clamp(U.num(o.x),0,Math.max(0,layout.widthFt-U.num(o.width)));o.y=U.clamp(U.num(o.y),0,Math.max(0,layout.lengthFt-U.num(o.height)));});
    C.renderLayout();C.saveLayout('Property dimensions updated',layout.widthFt+' × '+layout.lengthFt+' ft');
  };
  C.layoutPointerDown=function(e){
    var id=APP.dom.targetData(e,'[data-layout-object]','layoutObject');if(!id)return;var object=APP.state.inputs.layout.objects.find(function(o){return o.id===id;});if(!object)return;
    APP.dom.prevent(e);APP.state.ui.selectedLayoutId=id;var point=APP.dom.relativePointer(e,D['layout-canvas']);APP.state.ui.layoutDrag={id:id,startX:point.x,startY:point.y,objectX:U.num(object.x),objectY:U.num(object.y),moved:false};C.renderLayout();
  };
  C.layoutPointerMove=function(e){
    var drag=APP.state.ui.layoutDrag;if(!drag)return;var layout=APP.state.inputs.layout,object=layout.objects.find(function(o){return o.id===drag.id;});if(!object)return;
    APP.dom.prevent(e);var point=APP.dom.relativePointer(e,D['layout-canvas']),nextX=drag.objectX+(point.x-drag.startX)*layout.widthFt,nextY=drag.objectY+(point.y-drag.startY)*layout.lengthFt;
    object.x=U.round(U.clamp(nextX,0,Math.max(0,layout.widthFt-object.width)),1);object.y=U.round(U.clamp(nextY,0,Math.max(0,layout.lengthFt-object.height)),1);drag.moved=true;C.renderLayout();
  };
  C.layoutPointerUp=function(){var drag=APP.state.ui.layoutDrag;if(!drag)return;APP.state.ui.layoutDrag=null;if(drag.moved){C.renderLayout();C.saveLayout('Layout object moved',drag.id);}};
  C.layoutFieldChange=function(e){
    var field=APP.dom.targetData(e,'[data-layout-field]','layoutField'),layout=APP.state.inputs.layout,object=layout.objects.find(function(o){return o.id===APP.state.ui.selectedLayoutId;});if(!field||!object)return;
    var oldType=object.type;
    if(field==='type'&&oldType==='garden-bed'&&e.target.value!=='garden-bed'&&object.linkedBedId&&!global.confirm('Changing this from a garden bed will also remove the bed “'+object.label+'” from your plan. Crops assigned to it become unassigned. Continue?')){C.renderLayout();return;}
    if(field==='castsShadow')object.castsShadow=!!e.target.checked;
    else if(field==='label'||field==='type'||field==='foliage')object[field]=e.target.value;
    else object[field]=U.num(e.target.value,object[field]);
    if(field==='type'&&oldType==='garden-bed'&&object.type!=='garden-bed'&&object.linkedBedId){C.dropBed(object.linkedBedId);delete object.linkedBedId;C.renderPickers();C.scheduleGenerate();}
    if(field==='sunHours')object.sunHours=U.clamp(object.sunHours,0,16);
    object.width=Math.max(1,object.width);object.height=Math.max(1,object.height);object.x=U.clamp(object.x,0,Math.max(0,layout.widthFt-object.width));object.y=U.clamp(object.y,0,Math.max(0,layout.lengthFt-object.height));object.rotation=U.clamp(object.rotation,-180,180);
    if(object.linkedBedId){var bed=APP.state.inputs.beds.find(function(b){return b.id===object.linkedBedId;});if(bed){bed.name=object.label;bed.lengthFt=object.width;bed.widthFt=object.height;C.renderPickers();C.scheduleGenerate();}}
    if(field==='type'&&object.type==='garden-bed'&&!object.linkedBedId){C.newBedFromObject(object);C.renderPickers();C.scheduleGenerate();}
    C.renderLayout();C.saveLayout('Layout object updated',object.label+' · '+field);
  };
  C.layoutInspectorAction=function(e){
    var object=APP.state.inputs.layout.objects.find(function(o){return o.id===APP.state.ui.selectedLayoutId;});if(!object)return;
    if(e.target.id==='btn-layout-delete'&&object.type==='garden-bed'&&object.linkedBedId){if(!global.confirm('Delete “'+object.label+'” from the layout and from your plan? Crops assigned to this bed become unassigned.'))return;C.dropBed(object.linkedBedId);C.renderPickers();C.scheduleGenerate();}
    if(e.target.id==='btn-layout-delete'){APP.state.inputs.layout.objects=APP.state.inputs.layout.objects.filter(function(o){return o.id!==object.id;});APP.state.ui.selectedLayoutId=(APP.state.inputs.layout.objects[0]||{}).id||'';C.renderLayout();C.saveLayout('Layout object deleted',object.label);}
    if(e.target.id==='btn-layout-duplicate'){var copy=U.deepCopy(object);copy.id=U.uid('layout');copy.label=object.label+' copy';copy.x=U.clamp(object.x+4,0,Math.max(0,APP.state.inputs.layout.widthFt-object.width));copy.y=U.clamp(object.y+4,0,Math.max(0,APP.state.inputs.layout.lengthFt-object.height));delete copy.linkedBedId;APP.state.inputs.layout.objects.push(copy);if(copy.type==='garden-bed'){C.newBedFromObject(copy);C.renderPickers();C.scheduleGenerate();}APP.state.ui.selectedLayoutId=copy.id;C.renderLayout();C.saveLayout('Layout object duplicated',copy.label);}
  };
  C.startExperience=function(hasSavedPlan){APP.state.ui.onboardingStep=0;if(hasSavedPlan){C.closeOnboarding();C.activateTab('dashboard');return;}C.activateTab('setup');C.openOnboarding();};
  C.openOnboarding=function(){C.syncOnboardingFields();C.setOnboardingStep(0);APP.dom.show(D.onboarding,true);APP.dom.classToggle(D.body,'onboarding-open',true);};
  C.closeOnboarding=function(){APP.dom.show(D.onboarding,false);APP.dom.classToggle(D.body,'onboarding-open',false);};
  C.skipOnboarding=function(){C.captureOnboarding();C.renderInputs();C.closeOnboarding();C.activateTab('setup');APP.log('info','Guided setup skipped','Details to be entered in Setup');C.renderAudit();};
  C.syncOnboardingFields=function(){
    var i=APP.state.inputs,l=i.location,h=i.household,f=i.flock;
    APP.dom.value(D['onboarding-address'],l.address||'');APP.dom.value(D['onboarding-zip'],l.zip||'');APP.dom.value(D['onboarding-zone'],l.hardinessZone||'');
    APP.dom.value(D['onboarding-lf50'],l.lastFrost50||'');APP.dom.value(D['onboarding-lf10'],l.lastFrost10||'');APP.dom.value(D['onboarding-ff50'],l.firstFrost50||'');APP.dom.value(D['onboarding-ff10'],l.firstFrost10||'');
    C.renderOnboardingClimate();
    APP.dom.value(D['onboarding-adults'],h.adults||'');APP.dom.value(D['onboarding-children'],h.children||'');
    APP.dom.value(D['onboarding-target-share'],String(h.targetSharePct||50));APP.dom.value(D['onboarding-garden-area'],i.land.gardenAreaSqFt||'');APP.dom.value(D['onboarding-sun'],i.land.sunExposure||'Full sun');
    APP.dom.value(D['onboarding-hens'],f.enabled?'yes':'no');APP.dom.value(D['onboarding-eggs'],f.eggsPerWeekWanted||'');APP.dom.value(D['onboarding-bird-stage'],f.acquisitionType||'hens');APP.dom.value(D['onboarding-birds'],f.currentBirds||'');
    APP.dom.html(D['onboarding-crops'],APP.views.onboardingCrops(APP.data.crops,i.selectedCropIds));
  };
  C.renderOnboardingClimate=function(){
    var l=APP.state.inputs.location,ok=l.lastFrost50&&l.firstFrost50;
    if(!ok){APP.dom.html(D['onboarding-climate'],'');return;}
    function item(a,b){return '<div class="ob-item"><span>'+a+'</span><strong>'+U.escape(b)+'</strong></div>';}
    APP.dom.html(D['onboarding-climate'],'<div class="ob-grid">'+item('Location',l.cityLabel||l.locationName||('ZIP '+l.zip))+item('Hardiness zone',l.hardinessZone||'—')+item('Last spring frost',U.formatDate(l.lastFrost50)+' (safe: '+U.formatDate(l.lastFrost10)+')')+item('First fall frost',U.formatDate(l.firstFrost50)+' (safe: '+U.formatDate(l.firstFrost10)+')')+'</div>'+(l.climateSource?'<p class="ob-src">Frost dates from '+U.escape(l.climateSource)+'. 50% is the typical date; the safe date is when frost risk is about 10%.</p>':'<p class="ob-src">Entered manually.</p>'));
  };
  C.onboardingLookup=function(){
    var addr=APP.dom.value(D['onboarding-address']).trim(),zip=APP.dom.value(D['onboarding-zip']).trim(),i=APP.state.inputs,loc=i.location,st=D['onboarding-location-status'],btn=D['btn-onboarding-lookup'];
    function say(t,tone){APP.dom.text(st,t);st.className='onboarding-note'+(tone?' '+tone:'');}
    if(!/^\d{5}$/.test(zip)&&addr.length<6){say('Enter a five-digit ZIP or a full street address first.','error');return;}
    if(!APP.dom.isOnline()||!APP.network.available()){say('You appear to be offline. Open “Enter or correct climate details manually” below and type your zone and frost dates.','error');D['onboarding-manual'].open=true;return;}
    btn.disabled=true;say('Looking up your location…');
    var base=addr.length>=6?APP.network.addressProfile(addr).then(function(p){loc.address=p.address;loc.latitude=p.latitude;loc.longitude=p.longitude;loc.locationName=p.place.name;if(p.zip){zip=p.zip;APP.dom.value(D['onboarding-zip'],zip);}return {zone:p.zone&&p.zone.zone,lat:p.latitude,lon:p.longitude};}):APP.network.profileByZip(zip).then(function(p){if(!Number.isFinite(p.latitude))throw new Error('No coordinates were found for that ZIP.');loc.address='';loc.latitude=p.latitude;loc.longitude=p.longitude;loc.locationName=p.place&&p.place.name||('ZIP '+zip);return {zone:p.zone&&p.zone.zone,lat:p.latitude,lon:p.longitude};});
    base.then(function(r){
      var valid=/^\d{5}$/.test(zip),year=U.num(i.year,APP.config.defaultYear);loc.zip=zip;loc.onlineSource='Online lookup';say('Calculating frost dates from local weather history…');
      return Promise.all([r.zone?Promise.resolve(r.zone):(valid?APP.network.zoneByZip(zip).then(function(z){return z.zone;}).catch(function(){return '';}):Promise.resolve('')),valid?APP.network.placeByZip(zip).then(function(p){return p.name;}).catch(function(){return '';}):Promise.resolve(''),APP.network.frostDates(r.lat,r.lon,year)]).then(function(v){
        var f=v[2];loc.hardinessZone=v[0]||'';loc.cityLabel=v[1]||'';loc.lastFrost50=f.lastFrost50;loc.lastFrost10=f.lastFrost10;loc.firstFrost50=f.firstFrost50;loc.firstFrost10=f.firstFrost10;loc.climateSource=f.source;loc.datesOverridden=false;loc.autoDates=[f.lastFrost50,f.lastFrost10,f.firstFrost50,f.firstFrost10].join('|');
        APP.dom.value(D['onboarding-zone'],loc.hardinessZone);APP.dom.value(D['onboarding-lf50'],f.lastFrost50);APP.dom.value(D['onboarding-lf10'],f.lastFrost10);APP.dom.value(D['onboarding-ff50'],f.firstFrost50);APP.dom.value(D['onboarding-ff10'],f.firstFrost10);
        C.renderOnboardingClimate();say((loc.hardinessZone?'':'Hardiness zone was not found: add it below. ')+'Location found'+(f.noFrost?'. This location rarely freezes, so the full year is treated as frost-free.':'. Review the dates, then continue.'),'ok');if(!loc.hardinessZone)D['onboarding-manual'].open=true;
      });
    }).catch(function(e){say('Lookup failed: '+e.message+' You can enter the zone and frost dates manually below.','error');D['onboarding-manual'].open=true;}).then(function(){btn.disabled=false;});
  };
  C.setOnboardingStep=function(step){
    var labels=['Location','Household','Goal & space','Crops','Livestock & review'],last=labels.length-1;
    APP.state.ui.onboardingStep=U.clamp(step,0,last);
    D.onboardingSteps.forEach(function(ref,index){APP.dom.show(ref,index===APP.state.ui.onboardingStep);APP.dom.className(ref,'onboarding-step'+(index===APP.state.ui.onboardingStep?' active':''));});
    APP.dom.text(D['onboarding-step-label'],'Step '+(APP.state.ui.onboardingStep+1)+' of '+labels.length+' · '+labels[APP.state.ui.onboardingStep]);
    APP.dom.attr(D['onboarding-progress-bar'],'style','width:'+((APP.state.ui.onboardingStep+1)/labels.length*100)+'%');
    APP.dom.show(D['btn-onboarding-back'],APP.state.ui.onboardingStep>0);APP.dom.show(D['btn-onboarding-next'],APP.state.ui.onboardingStep<last);
    if(APP.state.ui.onboardingStep===last){C.captureOnboarding();APP.dom.html(D['onboarding-review'],APP.views.onboardingReview(APP.state.inputs,APP.data.crops));}
  };
  C.captureOnboarding=function(){
    var i=APP.state.inputs,l=i.location,f=i.flock,prevStage=f.acquisitionType;
    l.zip=APP.dom.value(D['onboarding-zip']).trim();l.address=APP.dom.value(D['onboarding-address']).trim()||l.address||'';l.hardinessZone=APP.dom.value(D['onboarding-zone']).trim();
    l.lastFrost50=APP.dom.value(D['onboarding-lf50']);l.lastFrost10=APP.dom.value(D['onboarding-lf10']);l.firstFrost50=APP.dom.value(D['onboarding-ff50']);l.firstFrost10=APP.dom.value(D['onboarding-ff10']);
    l.datesOverridden=l.autoDates?[l.lastFrost50,l.lastFrost10,l.firstFrost50,l.firstFrost10].join('|')!==l.autoDates:true;if(l.datesOverridden)l.climateSource='';
    i.household.adults=U.num(APP.dom.value(D['onboarding-adults']));i.household.children=U.num(APP.dom.value(D['onboarding-children']));i.household.targetSharePct=U.num(APP.dom.value(D['onboarding-target-share']),50);
    i.land.gardenAreaSqFt=U.num(APP.dom.value(D['onboarding-garden-area']));i.land.buildableAreaSqFt=Math.max(U.num(i.land.buildableAreaSqFt),i.land.gardenAreaSqFt);i.land.sunExposure=APP.dom.value(D['onboarding-sun'])||'Full sun';
    f.enabled=APP.dom.value(D['onboarding-hens'])==='yes';f.eggsPerWeekWanted=U.num(APP.dom.value(D['onboarding-eggs']));f.acquisitionType=APP.dom.value(D['onboarding-bird-stage'])||'hens';
    var birds=U.num(APP.dom.value(D['onboarding-birds']));f.currentBirds=birds>0?birds:Math.ceil(f.eggsPerWeekWanted/Math.max(.1,U.num(f.eggsPerHenPerWeek,4.5)));
    if(f.currentAgeWeeks===undefined||prevStage!==f.acquisitionType)f.currentAgeWeeks=f.acquisitionType==='chicks'?1:f.acquisitionType==='pullets'?16:30;
  };

  C.onboardingNext=function(){
    C.captureOnboarding();
    var i=APP.state.inputs,step=APP.state.ui.onboardingStep,l=i.location;
    if(step===0){
      if(!/^\d{5}$/.test(l.zip)){C.message('error','Enter your five-digit ZIP code to continue.');return;}
      if(!l.hardinessZone||!['lastFrost50','lastFrost10','firstFrost50','firstFrost10'].every(function(k){return U.parseDate(l[k]);})){C.message('error','Look up your location, or open “Enter or correct climate details manually” and fill in your zone and all four frost dates.');D['onboarding-manual'].open=true;return;}
    }
    if(step===1&&APP.model.people(i.household)<=0){C.message('error','Add at least one adult or child to continue.');return;}
    if(step===2&&i.land.gardenAreaSqFt<16){C.message('error','Enter your planting area in square feet (at least 16).');return;}
    if(step===3&&!i.selectedCropIds.length){C.message('error','Choose at least one crop to continue.');return;}
    C.message('','');C.setOnboardingStep(step+1);
  };
  C.onboardingBack=function(){C.message('','');C.setOnboardingStep(APP.state.ui.onboardingStep-1);};
  C.onboardingProfile=function(e){
    var profile=APP.dom.currentData(e,'cropProfile'),profiles={
      easy:['tomato','green-bean','cucumber','zucchini','lettuce','carrot','kale'],
      salad:['tomato','pepper','cucumber','lettuce','spinach','carrot','green-bean'],
      staples:['potato','onion','garlic','green-bean','sweet-corn','winter-squash','cabbage']
    };
    APP.state.inputs.selectedCropIds=profile==='all'?APP.data.crops.map(function(c){return c.id;}):(profiles[profile]||[]);
    APP.dom.html(D['onboarding-crops'],APP.views.onboardingCrops(APP.data.crops,APP.state.inputs.selectedCropIds));
  };
  C.onboardingCropChange=function(e){var hit=APP.dom.closestData(e,'[data-onboarding-crop]','onboardingCrop');if(!hit)return;var ids=APP.state.inputs.selectedCropIds,index=ids.indexOf(hit.value);if(hit.checked&&index<0)ids.push(hit.value);if(!hit.checked&&index>=0)ids.splice(index,1);};
  C.finishOnboarding=function(){
    C.captureOnboarding();var i=APP.state.inputs;
    if(!i.selectedCropIds.length){C.setOnboardingStep(3);C.message('error','Choose at least one crop before building the plan.');return;}
    if(i.flock.enabled&&!(i.flock.eggsPerWeekWanted>0||i.flock.currentBirds>0)){C.message('error','Enter the eggs you want each week or the number of birds, or choose “No hens for now”.');return;}
    var area=i.land.gardenAreaSqFt,have=U.sum(i.beds,APP.model.bedArea);
    if(i.beds.length&&Math.abs(have-area)/Math.max(1,area)>.05&&!global.confirm('Your garden beds will be rebuilt to match '+area+' ft² of planting area. Any bed names, sizes and layout positions you set will be replaced. Continue?'))return;
    i.setupComplete=true;
    if(!i.beds.length||Math.abs(have-area)/Math.max(1,area)>.05)C.buildBeds(area);
    C.buildLayout();C.renderInputs();C.closeOnboarding();C.activateTab('dashboard');APP.log('info','Guided setup completed',i.selectedCropIds.length+' crops · '+i.beds.length+' beds · '+(i.flock.enabled?'with hens':'no hens'));C.generate('Guided setup completed');global.setTimeout(function(){if(APP.help)APP.help.offer();},1400);
  };
  // Beds are generated to fill the planting area the user entered: 4 ft wide, as long as needed (about 12 ft max).
  C.buildBeds=function(area){
    var i=APP.state.inputs,n=Math.max(1,Math.ceil(area/48)),len=Math.max(4,Math.round(area/(4*n)*2)/2),gardenId=i.gardens[0].id;
    i.beds=[];for(var k=0;k<n;k+=1)i.beds.push({id:U.uid('bed'),name:'Bed '+(k+1),gardenId:gardenId,widthFt:4,lengthFt:len,x:0,y:0});
    i.soilPhByBed={};i.assignments={};i.layout.objects=i.layout.objects.filter(function(o){return o.type!=='garden-bed';});
  };
  // Lay beds out in rows, then the coop and run sized from the flock. Scanned trees/buildings and your own other objects are kept.
  C.buildLayout=function(){
    var i=APP.state.inputs,layout=i.layout,m=U.num(layout.marginFt,0),f=i.flock,gap=3,x0=m+10,x=x0,y=m+10,rowH=0;
    layout.objects=layout.objects.filter(function(o){return o.type!=='garden-bed'&&o.type!=='coop'&&o.type!=='run';});
    var longest=i.beds.reduce(function(mx,b){return Math.max(mx,U.num(b.lengthFt));},0);if(longest+20+m*2>layout.widthFt)layout.widthFt=Math.ceil(longest+20+m*2);
    i.beds.forEach(function(b){var w=U.num(b.lengthFt),d=U.num(b.widthFt);if(x>x0&&x+w>layout.widthFt-m-10){x=x0;y+=rowH+gap;rowH=0;}layout.objects.push({id:U.uid('layout'),type:'garden-bed',label:b.name,x:x,y:y,width:w,height:d,rotation:0,sunHours:6,linkedBedId:b.id});x+=w+gap;rowH=Math.max(rowH,d);});
    var bottom=y+rowH;
    if(f.enabled&&f.currentBirds>0){
      var cArea=f.currentBirds*U.num(f.coopSqFtPerBird,4),rArea=f.currentBirds*U.num(f.runSqFtPerBird,10),cw=Math.max(4,Math.ceil(Math.sqrt(cArea*1.4))),ch=Math.max(3,Math.ceil(cArea/cw)),rw=Math.max(8,Math.ceil(Math.sqrt(rArea*1.4))),rh=Math.max(6,Math.ceil(rArea/rw)),py=bottom+gap+4;
      layout.objects.push({id:U.uid('layout'),type:'coop',label:'Chicken coop',x:x0,y:py,width:cw,height:ch,rotation:0},{id:U.uid('layout'),type:'run',label:'Chicken run',x:x0+cw+gap,y:py,width:rw,height:rh,rotation:0});
      bottom=py+Math.max(ch,rh);
    }
    layout.lengthFt=Math.max(layout.lengthFt,Math.ceil(bottom+10+m));
    APP.state.ui.selectedLayoutId=layout.objects.length?layout.objects[0].id:'';
  };
  C.scheduleGenerate=U.debounce(function(){C.capture();C.generate('Inputs updated');},250);
  C.capture=function(){
    var i=APP.state.inputs;
    i.location={
      address:APP.dom.value(D['property-address']).trim(),
      zip:APP.dom.value(D.zip).trim(), hardinessZone:APP.dom.value(D.zone).trim(),
      lastFrost50:APP.dom.value(D['last-frost-50']), lastFrost10:APP.dom.value(D['last-frost-10']),
      firstFrost50:APP.dom.value(D['first-frost-50']), firstFrost10:APP.dom.value(D['first-frost-10']),
      stationId:i.location.stationId||'MANUAL', stationDistanceMi:i.location.stationDistanceMi||0,
      datesOverridden:APP.dom.checked(D['dates-overridden']),
      latitude:i.location.latitude,longitude:i.location.longitude,locationName:i.location.locationName,onlineSource:i.location.onlineSource,cityLabel:i.location.cityLabel,climateSource:i.location.climateSource,autoDates:i.location.autoDates
    };
    i.household={
      adults:U.num(APP.dom.value(D.adults)), children:U.num(APP.dom.value(D.children)),
      targetSharePct:U.num(APP.dom.value(D['target-share']))
    };
    i.land={
      buildableAreaSqFt:U.num(APP.dom.value(D['buildable-area'])),
      gardenAreaSqFt:U.num(APP.dom.value(D['garden-area'])),
      sunExposure:APP.dom.value(D['sun-exposure'])
    };
    i.year=U.num(APP.dom.value(D['planning-year']),APP.config.defaultYear);
    i.flock={
      enabled:APP.dom.checked(D['include-hens']),
      acquisitionType:APP.dom.value(D['bird-stage']),
      currentBirds:U.num(APP.dom.value(D['current-birds'])),
      currentAgeWeeks:U.num(APP.dom.value(D['bird-age-weeks'])),
      eggsPerWeekWanted:U.num(APP.dom.value(D['eggs-wanted'])),
      eggsPerHenPerWeek:U.num(APP.dom.value(D['eggs-per-hen'])),
      coopSqFtPerBird:U.num(APP.dom.value(D['coop-per-bird'])),
      runSqFtPerBird:U.num(APP.dom.value(D['run-per-bird'])),
      gardenIntegration:APP.dom.checked(D['integrate-garden-flock']),
      gardenVisitDays:U.num(APP.dom.value(D['garden-visit-days']),14),
      manureRestDays:U.num(APP.dom.value(D['manure-rest-days']),120)
    };
    APP.state.dirty=true;
  };
  C.validate=function(){var i=APP.state.inputs,issues=[];if(!/^\d{5}$/.test(i.location.zip))issues.push('Enter a five-digit ZIP code.');['lastFrost50','lastFrost10','firstFrost50','firstFrost10'].forEach(function(k){if(!U.parseDate(i.location[k]))issues.push('Enter all four frost dates.');});if(APP.model.people(i.household)<=0)issues.push('Set the household to at least one person.');if(i.land.gardenAreaSqFt<0)issues.push('Garden area cannot be negative.');return issues;};
  C.generate=function(reason){
    var issues=C.validate();if(issues.length){C.message('error',issues.join(' What to do next: correct the highlighted inputs and generate again.'));APP.log('error','Plan validation failed',issues.length+' issue(s)');C.renderAudit();return;}
    C.message('', 'Processing plan in small chunks…');setTimeout(function(){try{APP.model.sunByBed=C.sunMap();var plan=APP.model.buildPlan(APP.state.inputs),quality=APP.analytics.evaluate(plan,APP.state.inputs);APP.state.results={plan:plan,quality:quality};APP.state.inputs.setupComplete=true;APP.state.inputs.assignments=plan.assignments;APP.state.lastRun=new Date().toISOString();APP.log('info',reason,plan.cropRows.length+' crops; '+plan.bedRows.length+' beds; '+quality.warnings+' warnings');C.renderResults();C.syncWorkspace();var saved=APP.storage.save();APP.dom.text(D['save-status'],saved.ok?'Saved locally':'Save unavailable');if(!saved.ok)APP.log('warn','Local save unavailable',saved.error);APP.state.dirty=false;C.message('', '');}catch(err){C.message('error','The plan could not be generated. What to do next: review numeric inputs, then try again. '+err.message);APP.log('error','Generation failed',err.message);C.renderAudit();}},0);
  };
  C.renderResults=function(){var p=APP.state.results.plan,q=APP.state.results.quality,i=APP.state.inputs;APP.dom.text(D['plan-title'],(i.location.cityLabel||'ZIP '+i.location.zip)+' · '+i.year+' plan');APP.dom.text(D['plan-subtitle'],p.people+' people · '+i.household.targetSharePct+'% target · zone '+i.location.hardinessZone+(i.location.datesOverridden?' · manual frost dates':''));APP.dom.html(D['readiness-ring'],'<strong>'+q.readiness+'%</strong><span>ready</span>');C.renderDashboard();APP.dom.html(D['crop-plan-table'],APP.tables.cropPlan(p));APP.dom.html(D['bed-plan-table'],APP.tables.bedPlan(p,i));APP.dom.html(D['harvest-summary'],APP.views.harvestSummary(p));APP.dom.html(D['harvest-table'],APP.tables.harvests(p));APP.dom.html(D['calendar-table'],APP.tables.calendar(p));APP.dom.html(D['flock-table'],APP.tables.flock(p));APP.dom.html(D['flock-advice'],APP.views.flockAdvice(p.flock));APP.dom.html(D['coop-timeline-table'],APP.tables.coopTimeline(p));APP.dom.html(D['findings-list'],APP.views.findings(q.findings));C.renderGuide();C.renderLayout();C.renderCharts();C.renderAudit();if(APP.app)APP.app.render();};
  C.todayIso=function(){return U.isoDate(new Date());};
  C.renderDashboard=function(){
    var r=APP.state.results;if(!r)return;var p=r.plan,q=r.quality,today=C.todayIso(),sun=C.computeSun(),next=APP.views.nextEvent(p,today),beds=APP.state.inputs.beds;
    APP.dom.html(D['kpi-grid'],APP.views.kpis(p,q,{sunItems:sun.items,next:next}));
    APP.dom.html(D['dash-upnext'],APP.views.upNext(next,today,function(id){return APP.analytics.bedName(id,beds);}));
    APP.dom.html(D['dash-sun'],APP.views.dashSun(sun.items));
    APP.dom.html(D['dash-findings'],APP.views.dashFindings(q.findings));
  };
  C.renderCharts=function(){
    var p=APP.state.results.plan,sun=C.computeSun(),sunByBed={};sun.items.forEach(function(i){if(i.linkedBedId)sunByBed[i.linkedBedId]=i.sunHours;});
    var ch=APP.charts,specs=[
      ['area','area-chart',ch.areaConfig(p),function(){var rows=p.cropRows.slice().sort(function(a,b){return b.areaSqFt-a.areaSqFt;}).slice(0,10);return ch.fallbackBars(rows.map(function(r){return r.name;}),rows.map(function(r){return r.areaSqFt;}),'ft²');}],
      ['calendar','calendar-chart',ch.calendarConfig(p),function(){var m=ch.monthSeries(p.cropRows);return ch.fallbackBars(m.sow.map(function(_,x){return U.monthName(x);}),m.sow,'sowings');}],
      ['family','family-chart',ch.familyConfig(p),function(){var f=ch.familyData(p);return ch.fallbackBars(f.labels,f.values,'lb');}],
      ['bed','bed-chart',ch.bedConfig(p,sunByBed),function(){var d=ch.bedData(p,sunByBed);return ch.fallbackBars(d.labels,d.used,'ft² planted');}]
    ],anyMissing=false;
    specs.forEach(function(sp){var ok=ch.render(sp[0],APP.dom.canvasContext(D[sp[1]]),sp[2]);APP.dom.show(D[sp[1]],ok);APP.dom.show(D[sp[1]+'-fallback'],!ok);if(!ok){anyMissing=true;APP.dom.html(D[sp[1]+'-fallback'],sp[3]());}});
    if(anyMissing)APP.log('warn','Chart library unavailable','HTML chart fallbacks are active.');
  };
  C.renderAudit=function(){var p=APP.state.results&&APP.state.results.plan,q=APP.state.results&&APP.state.results.quality;APP.dom.html(D['audit-summary'],APP.views.auditSummary(APP.analytics.auditSummary(p,q)));APP.dom.html(D['audit-log'],APP.views.audit(APP.state.audit));};
  C.cropChange=function(e){var hit=APP.dom.closestData(e,'[data-crop]','crop');if(!hit)return;var ids=APP.state.inputs.selectedCropIds,id=hit.value,index=ids.indexOf(id);if(hit.checked&&index<0)ids.push(id);if(!hit.checked&&index>=0)ids.splice(index,1);APP.dom.text(D['crop-count'],ids.length+' selected');C.scheduleGenerate();};
  C.addBed=function(){APP.state.inputs.beds.push({id:U.uid('bed'),name:'New Bed',gardenId:APP.state.inputs.activeGardenId,widthFt:4,lengthFt:8,x:0,y:0});C.reconcileBeds();C.renderPickers();APP.log('info','Bed added','4 × 8 ft · '+APP.state.inputs.activeGardenId);C.scheduleGenerate();};
  C.removeBed=function(e){var hit=APP.dom.closestData(e,'[data-remove-bed]','removeBed');if(!hit)return;APP.state.inputs.beds=APP.state.inputs.beds.filter(function(b){return b.id!==hit.value;});Object.keys(APP.state.inputs.assignments).forEach(function(k){if(APP.state.inputs.assignments[k]===hit.value)delete APP.state.inputs.assignments[k];});C.reconcileBeds();C.renderPickers();APP.log('warn','Bed removed',hit.value);C.scheduleGenerate();};
  C.bedEdit=function(e){var info=APP.dom.bedEditInfo(e);if(!info||!info.field)return;var bed=APP.state.inputs.beds.find(function(b){return b.id===info.bedId;});if(bed)bed[info.field]=info.field==='name'||info.field==='gardenId'?info.value:U.num(info.value);C.reconcileBeds();C.scheduleGenerate();};
  C.cropParamChange=function(e){var hit=APP.dom.closestData(e,'[data-crop-param]','cropParam');if(!hit)return;var parts=hit.value.split('|'),id=parts[0],field=parts[1];APP.state.inputs.cropOverrides[id]=APP.state.inputs.cropOverrides[id]||{};APP.state.inputs.cropOverrides[id][field]=Math.max(.01,U.num(hit.inputValue));APP.log('info','Crop assumption updated',id+' · '+field);C.generate('Crop assumption updated');};
  C.addHarvest=function(){
    var cropId=APP.dom.value(D['harvest-crop']),bedId=APP.dom.value(D['harvest-bed']),date=APP.dom.value(D['harvest-date']),weight=U.num(APP.dom.value(D['harvest-weight'])),plants=Math.floor(U.num(APP.dom.value(D['harvest-plants'])));
    if(!cropId||!U.parseDate(date)||weight<=0||plants<=0){C.message('error','Harvest entry needs a crop, date, positive weight, and at least one contributing plant.');return;}
    APP.state.inputs.harvests.push({id:U.uid('harvest'),cropId:cropId,bedId:bedId,date:date,weightLbs:weight,plantCount:plants});APP.dom.value(D['harvest-weight'],'');APP.log('info','Harvest recorded',cropId+' · '+weight+' lb from '+plants+' plant(s)');C.generate('Harvest data recalculated plan');
  };
  C.deleteHarvest=function(e){var id=APP.dom.targetData(e,'[data-delete-harvest]','deleteHarvest');if(!id)return;APP.state.inputs.harvests=APP.state.inputs.harvests.filter(function(log){return log.id!==id;});APP.log('warn','Harvest entry removed',id);C.generate('Harvest data recalculated plan');};
  // Move the whole plan to another year: save this season for crop rotation, then shift frost dates and any custom planting dates.
  C.setPlanYear=function(y){
    var i=APP.state.inputs,old=i.year;y=Math.round(Number(y));if(!y||y===old)return;
    if(APP.state.results){i.plantings=i.plantings.filter(function(p){return p.year!==old;});APP.state.results.plan.cropRows.forEach(function(r){if(r.bedId)i.plantings.push({id:U.uid('planting'),bedId:r.bedId,cropId:r.cropId,year:old,season:r.coolSeason?'spring':'summer',plantCount:r.plants,sowDate:r.sowDate,harvestDate:r.harvestDate});});}
    function shift(iso){return U.parseDate(iso)?y+String(iso).slice(4):iso;}
    var l=i.location,keys=['lastFrost50','lastFrost10','firstFrost50','firstFrost10'];keys.forEach(function(k){l[k]=shift(l[k]);});if(l.autoDates)l.autoDates=keys.map(function(k){return l[k];}).join('|');
    Object.keys(i.cropOverrides||{}).forEach(function(id){var o=i.cropOverrides[id];if(o&&o.sowDate)o.sowDate=shift(o.sowDate);});
    i.year=y;if(APP.app){APP.app._monthChosen=false;}
    APP.log('info','Planning year changed',old+' → '+y+' (season '+old+' saved for rotation)');C.renderInputs();C.generate('Planning year changed to '+y);
    C.message('','Now planning '+y+'. Your '+old+' bed assignments were saved so crop rotation is checked.');global.setTimeout(function(){C.message('','');},4000);
  };
  C.recordSeason=function(){if(!APP.state.results)return;if(!global.confirm('Record the current bed assignments for '+APP.state.inputs.year+'? Existing records for that year will be replaced.'))return;var year=APP.state.inputs.year;APP.state.inputs.plantings=APP.state.inputs.plantings.filter(function(p){return p.year!==year;});APP.state.results.plan.cropRows.forEach(function(r){if(r.bedId)APP.state.inputs.plantings.push({id:U.uid('planting'),bedId:r.bedId,cropId:r.cropId,year:year,season:r.coolSeason?'spring':'summer',plantCount:r.plants,sowDate:r.sowDate,harvestDate:r.harvestDate});});APP.log('info','Season recorded',year+' · '+APP.state.inputs.plantings.filter(function(p){return p.year===year;}).length+' plantings');APP.storage.save();C.renderAudit();C.message('','Season '+year+' recorded. Change the planning year to evaluate next season rotation.');};
  C.assignmentChange=function(e){var hit=APP.dom.closestData(e,'[data-assignment]','assignment');if(!hit)return;APP.state.inputs.assignments[hit.value]=hit.inputValue;APP.log('info','Bed assignment changed',hit.value+' → '+(hit.inputValue||'unassigned'));C.generate('Assignment updated');};
  C.exportTable=function(e){if(!APP.state.results)return;var kind=APP.dom.currentData(e,'export'),rows=APP.tables.csvRows(kind,APP.state.results.plan,APP.state.results.quality,APP.state.inputs);APP.dom.download('homestead-'+kind+'-'+APP.state.inputs.year+'.csv','text/csv;charset=utf-8',U.csv(rows));APP.log('info','Table exported',kind);C.renderAudit();};
  C.exportAudit=function(){var rows=[['Timestamp','Level','Message','Detail']].concat(APP.state.audit.map(function(x){return [x.ts,x.level,x.message,x.detail];}));APP.dom.download('homestead-audit-log.csv','text/csv;charset=utf-8',U.csv(rows));};
  C.exportPlan=function(){var payload={app:'Homestead Planner',version:APP.config.version,schemaVersion:APP.config.schemaVersion,exportedAt:new Date().toISOString(),inputs:APP.state.inputs,results:APP.state.results};APP.dom.download('homestead-plan-'+APP.state.inputs.year+'.json','application/json;charset=utf-8',JSON.stringify(payload,null,2));APP.log('info','Plan exported','JSON');C.renderAudit();};
  C.importPlan=function(e){var file=APP.dom.fileFromEvent(e);if(!file)return;APP.dom.readFile(file,function(text){var parsed=U.safeJson(text);if(!parsed.ok||!parsed.value.inputs){C.message('error','Import failed. What to do next: choose a Homestead Planner JSON export.');return;}APP.state.inputs=parsed.value.inputs;C.normalizeInputs();C.renderInputs();APP.log('info','Plan imported',file.name);C.generate('Imported plan');},function(){C.message('error','The file could not be read. What to do next: verify file access and try again.');});};
  C.reset=function(){if(!global.confirm('Clear all plan data and start the guided setup again?'))return;APP.storage.clear();global.location.reload();};
  C.message=function(level,text){APP.dom.text(D['global-message'],text);APP.dom.className(D['global-message'],'global-message'+(level?' '+level:''));APP.dom.show(D['global-message'],!!text);};
  APP.dom.ready(C.init);
}(window.APP,window));
