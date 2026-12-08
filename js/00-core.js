(function (global) {
  'use strict';
  var APP = global.APP = global.APP || {};
  var year = new Date().getFullYear();
  APP.config = {
    version: '2.0.0', storageKey: 'homestead-planner-v1', schemaVersion: 2,
    requiredCropColumns: ['id','name','family','yieldLbsPerPlant','lbsPerPersonPerYear','spacingIn','daysToMaturity','sowOffsetDaysFromFrost','frostTender','coolSeason','heatSensitive','sourceLabel'],
    defaultYear: year, maxAuditEntries: 120, rotationYears: 3,
    networkTimeoutMs: 10000
  };
  // Nothing here is sample data: a new plan starts empty and is filled in by the guided setup.
  APP.state = {
    inputs: {
      setupComplete: false,
      location: { address:'', zip:'', hardinessZone:'', lastFrost50:'', lastFrost10:'', firstFrost50:'', firstFrost10:'', stationId:'', stationDistanceMi:0, datesOverridden:false },
      household: { adults:0, children:0, targetSharePct:50 },
      land: { buildableAreaSqFt:0, gardenAreaSqFt:0, sunExposure:'Full sun' },
      cropOverrides:{},
      selectedCropIds:[],
      gardens:[ {id:'garden-main',name:'Main Garden',type:'raised-beds'} ],
      beds:[],
      plantings:[], harvests:[], plantNotes:{}, taskStatus:{}, soilPhByBed:{}, assignments:{}, year:year,
      // Modeling assumptions (editable in Setup) are kept; counts and ages come from the guided setup.
      flock:{enabled:false,acquisitionType:'hens',eggsPerWeekWanted:0,eggsPerHenPerWeek:4.5,coopSqFtPerBird:4,runSqFtPerBird:10,gardenIntegration:false,gardenVisitDays:14,manureRestDays:120},
      layout:{ widthFt:120, lengthFt:80, objects:[] }
    },
    results:null, audit:[], dirty:false, lastRun:null, ui:{cropFilter:'',activeTab:'setup',selectedLayoutId:'',layoutDrag:null,liveProfile:null,liveRecommendations:[],networkBusy:false}
  };
  APP.setState = function (path, value) {
    var parts = path.split('.'), ref = APP.state, i;
    for (i=0;i<parts.length-1;i+=1) { ref = ref[parts[i]]; }
    ref[parts[parts.length-1]] = value;
    APP.state.dirty = true;
  };
  APP.log = function (level, message, detail) {
    APP.state.audit.push({ts:new Date().toISOString(),level:level,message:message,detail:detail||''});
    if (APP.state.audit.length > APP.config.maxAuditEntries) { APP.state.audit.shift(); }
  };
}(window));
