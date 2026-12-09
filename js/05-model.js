(function (APP) {
  'use strict';
  var U=APP.utils,M=APP.model={};
  M.validateCatalog=function(crops){
    var missing=[],ids={};
    crops.forEach(function(c,i){
      APP.config.requiredCropColumns.forEach(function(k){if(c[k]===undefined||c[k]===null||c[k]===''){missing.push('row '+(i+1)+': '+k);}});
      if(ids[c.id])missing.push('duplicate id: '+c.id);ids[c.id]=true;
    });
    return {ok:missing.length===0,rowCount:crops.length,issues:missing};
  };
  M.people=function(h){return Math.max(0,U.num(h.adults)+U.num(h.children));};
  M.bedArea=function(b){return Math.max(0,U.num(b.widthFt)*U.num(b.lengthFt));};
  M.requiredPlants=function(crop,people,share){return Math.ceil((people*crop.lbsPerPersonPerYear*share)/Math.max(.01,crop.yieldLbsPerPlant));};
  M.requiredArea=function(crop,plants){return plants*Math.pow(crop.spacingIn/12,2);};
  M.rotationConflict=function(bedId,family,year,plantings){
    var min=year-APP.config.rotationYears;
    return plantings.some(function(p){var c=APP.data.crops.find(function(x){return x.id===p.cropId;});return p.bedId===bedId&&p.year>=min&&p.year<year&&c&&c.family===family;});
  };
  M.assignBeds=function(rows,beds,priorAssignments,plantings,year){
    var capacity={},out={},sun=M.sunByBed||{};beds.forEach(function(b){capacity[b.id]=M.bedArea(b);});
    rows.slice().sort(function(a,b){return b.areaSqFt-a.areaSqFt;}).forEach(function(row){
      var preferred=priorAssignments[row.cropId],choices=beds.slice().sort(function(a,b){
        var ac=M.rotationConflict(a.id,row.family,year,plantings)?1:0,bc=M.rotationConflict(b.id,row.family,year,plantings)?1:0;
        if(ac!==bc)return ac-bc;
        var sa=sun[a.id],sb=sun[b.id];
        if(sa!==undefined&&sb!==undefined&&Math.abs(sa-sb)>.5){ // sun lovers take the sunniest bed that fits; shade-tolerant crops leave sunny beds free
          if(row.shadeTolerance==='full')return sb-sa;if(row.shadeTolerance==='shade')return sa-sb;}
        return capacity[b.id]-capacity[a.id];
      }),fits=choices.filter(function(b){return capacity[b.id]>=row.areaSqFt;}),pool=fits.length?fits:choices,
      chosen=preferred&&capacity[preferred]>=Math.min(row.areaSqFt,capacity[preferred])?preferred:(pool[0]?pool[0].id:'');
      out[row.cropId]=chosen;if(chosen)capacity[chosen]-=row.areaSqFt;
    });return out;
  };
  M.cropRows=function(inputs){
    var people=M.people(inputs.household),share=U.num(inputs.household.targetSharePct)/100,year=inputs.year;
    return APP.data.crops.filter(function(c){return inputs.selectedCropIds.indexOf(c.id)>=0;}).map(function(c){
      var o=(inputs.cropOverrides&&inputs.cropOverrides[c.id])||{},effective={},logs=(inputs.harvests||[]).filter(function(log){return log.cropId===c.id;}),actualWeight=U.sum(logs,'weightLbs'),actualPlants=U.sum(logs,'plantCount'),observedYield=actualPlants>0?actualWeight/actualPlants:0;Object.keys(c).forEach(function(k){effective[k]=c[k];});
      ['yieldLbsPerPlant','lbsPerPersonPerYear','spacingIn'].forEach(function(k){if(o[k]!==undefined)effective[k]=Math.max(.01,U.num(o[k],c[k]));});
      if(observedYield>0)effective.yieldLbsPerPlant=observedYield;
      var plants=M.requiredPlants(effective,people,share),area=M.requiredArea(effective,plants),base=effective.frostTender?inputs.location.lastFrost10:inputs.location.lastFrost50;
      var sow=U.addDays(base,effective.sowOffsetDaysFromFrost),fall='';if(o.sowDate&&U.parseDate(o.sowDate))sow=o.sowDate;var harvest=U.addDays(sow,effective.daysToMaturity);
      if(effective.coolSeason){fall=U.addDays(effective.frostTender?inputs.location.firstFrost10:inputs.location.firstFrost50,-effective.daysToMaturity-14);}
      return {cropId:c.id,name:c.name,family:c.family,plants:plants,areaSqFt:U.round(area,1),yieldLbs:U.round(plants*effective.yieldLbsPerPlant,1),yieldPerSqFt:area?U.round((plants*effective.yieldLbsPerPlant)/area,1):0,lbsPerPersonPerYear:effective.lbsPerPersonPerYear,yieldLbsPerPlant:U.round(effective.yieldLbsPerPlant,2),observedYieldLbsPerPlant:observedYield?U.round(observedYield,2):0,actualHarvestLbs:U.round(actualWeight,1),harvestLogCount:logs.length,spacingIn:effective.spacingIn,sowDate:sow,harvestDate:harvest,fallSowDate:fall,sourceLabel:observedYield?'Your harvest log':c.sourceLabel,formula:plants+' plants = ceil('+people+' people × '+effective.lbsPerPersonPerYear+' lb × '+U.round(share,2)+' ÷ '+U.round(effective.yieldLbsPerPlant,2)+' lb/plant)',heatSensitive:effective.heatSensitive,coolSeason:effective.coolSeason,shadeTolerance:effective.shadeTolerance||'full',year:year};
    });
  };
  M.harvestRows=function(inputs,rows){
    return (inputs.harvests||[]).map(function(log){
      var crop=APP.data.crops.find(function(c){return c.id===log.cropId;}),bed=inputs.beds.find(function(b){return b.id===log.bedId;}),planned=rows.find(function(row){return row.cropId===log.cropId;}),actualPerPlant=U.num(log.plantCount)>0?U.num(log.weightLbs)/U.num(log.plantCount):0;
      return {id:log.id,date:log.date,cropId:log.cropId,cropName:crop?crop.name:log.cropId,bedName:bed?bed.name:'Unassigned',weightLbs:U.round(U.num(log.weightLbs),1),plantCount:U.num(log.plantCount),actualYieldPerPlant:U.round(actualPerPlant,2),priorYieldPerPlant:planned?planned.yieldLbsPerPlant:0};
    }).sort(function(a,b){return b.date.localeCompare(a.date);});
  };
  M.flock=function(f){
    if(!f.enabled)return null;
    var stage=f.acquisitionType||'hens',rate=Math.max(.1,U.num(f.eggsPerHenPerWeek,4.5)),wanted=Math.max(0,U.num(f.eggsPerWeekWanted)),targetBirds=Math.ceil(wanted/rate),owned=Math.max(0,Math.floor(U.num(f.currentBirds))),birds=owned||targetBirds,age=Math.max(0,U.num(f.currentAgeWeeks)),layAge=20,weeksToLay=stage==='hens'?0:Math.max(0,layAge-age),laying=stage==='hens'||age>=layAge,expectedNow=laying?birds*rate:0,expectedFull=birds*rate,weeksProducing=Math.max(0,52-weeksToLay),stageLabel=stage==='chicks'?'Chicks':stage==='pullets'?'Started pullets':'Laying hens',advice=[];
    if(stage==='chicks'){advice.push({tone:'primary',title:'Brooder phase',text:'Plan supplemental heat near 90–95°F at chick level initially, then reduce it gradually as birds feather and show comfort.'});advice.push({tone:'warn',title:'Egg timing',text:'Expect little or no egg output until approximately 20 weeks of age; breed, health, nutrition, season, and daylight can shift this.'});advice.push({tone:'',title:'Feed transition',text:'Use an age-appropriate chick starter, then a grower ration before changing to layer feed when laying begins.'});}
    if(stage==='pullets'){advice.push({tone:'primary',title:'Prepare the laying home',text:'Move pullets into their permanent coop roughly 2–4 weeks before expected lay so they can adjust before production starts.'});advice.push({tone:'warn',title:'Production ramp',text:'The first eggs may be small or irregular. Output normally increases after the flock begins laying.'});advice.push({tone:'',title:'Check development',text:'Confirm age, vaccination history, health, body condition, and feed program with the seller before purchase.'});}
    if(stage==='hens'){advice.push({tone:'primary',title:'Current output',text:'Established hens may produce immediately, but a move, molt, heat, illness, age, or changing daylight can temporarily reduce output.'});advice.push({tone:'warn',title:'New-bird biosecurity',text:'If adding purchased hens to an existing flock, use a separate observation period and a gradual introduction plan appropriate to your site.'});advice.push({tone:'',title:'Layer support',text:'Provide a complete layer ration, clean water, nest space, ventilation, predator protection, and a separate calcium source as appropriate.'});}
    return {birds:birds,currentBirds:owned,targetBirds:targetBirds,stage:stage,stageLabel:stageLabel,currentAgeWeeks:age,weeksToLay:weeksToLay,estimatedLayDate:weeksToLay?U.addDays(U.isoDate(new Date()),weeksToLay*7):'',eggsPerWeekWanted:wanted,eggsPerHenPerWeek:rate,expectedEggsNow:U.round(expectedNow,1),expectedEggsAtFullLay:U.round(expectedFull,1),estimatedFirstYearEggs:U.round(expectedFull*weeksProducing,0),weeklyShortfallAtFullLay:U.round(Math.max(0,wanted-expectedFull),1),coopSqFt:U.round(birds*U.num(f.coopSqFtPerBird),1),runSqFt:U.round(birds*U.num(f.runSqFtPerBird),1),gardenIntegration:!!f.gardenIntegration,gardenVisitDays:Math.max(1,U.num(f.gardenVisitDays,14)),manureRestDays:Math.max(90,U.num(f.manureRestDays,120)),advice:advice};
  };
  M.gardenTimeline=function(inputs,rows,flock){
    if(!flock||!flock.gardenIntegration)return [];
    return inputs.beds.map(function(bed){
      var assigned=rows.filter(function(row){return row.bedId===bed.id&&row.harvestDate;}),latest='';
      assigned.forEach(function(row){if(!latest||row.harvestDate>latest)latest=row.harvestDate;});
      if(!latest)return null;
      var enter=U.addDays(latest,1),leave=U.addDays(enter,flock.gardenVisitDays),safeHarvest=U.addDays(leave,flock.manureRestDays);
      return {bedId:bed.id,bedName:bed.name,crops:assigned.map(function(row){return row.name;}).join(', '),lastHarvestDate:latest,chickenEntryDate:enter,chickenExitDate:leave,nextConservativeHarvestDate:safeHarvest,visitDays:flock.gardenVisitDays,restDays:flock.manureRestDays,action:'Remove crop residue and hazards, provide secure supervised access, prevent escape and predation, then remove birds and keep the bed out of edible harvest until the selected interval has passed.'};
    }).filter(Boolean).sort(function(a,b){return a.chickenEntryDate.localeCompare(b.chickenEntryDate);});
  };
  M.buildPlan=function(inputs){
    var rows=M.cropRows(inputs),assignments=M.assignBeds(rows,inputs.beds,inputs.assignments,inputs.plantings,inputs.year);
    rows.forEach(function(r){r.bedId=assignments[r.cropId]||'';r.rotationConflict=r.bedId?M.rotationConflict(r.bedId,r.family,inputs.year,inputs.plantings):false;});
    var bedRows=inputs.beds.map(function(b){var assigned=rows.filter(function(r){return r.bedId===b.id;}),used=U.sum(assigned,'areaSqFt'),area=M.bedArea(b);return {bedId:b.id,name:b.name,widthFt:b.widthFt,lengthFt:b.lengthFt,areaSqFt:area,usedSqFt:U.round(used,1),remainingSqFt:U.round(area-used,1),crops:assigned.map(function(r){return r.name;}).join(', '),conflicts:assigned.filter(function(r){return r.rotationConflict;}).length};});
    var flock=M.flock(inputs.flock);
    return {cropRows:rows,bedRows:bedRows,harvestRows:M.harvestRows(inputs,rows),assignments:assignments,flock:flock,gardenTimeline:M.gardenTimeline(inputs,rows,flock),people:M.people(inputs.household),requiredAreaSqFt:U.round(U.sum(rows,'areaSqFt'),1),bedAreaSqFt:U.round(U.sum(inputs.beds,M.bedArea),1),gardenAreaSqFt:U.num(inputs.land.gardenAreaSqFt)};
  };
}(window.APP));
