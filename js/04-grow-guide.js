(function (APP) {
  'use strict';
  var U=APP.utils,G=APP.growGuide={};
  G.easy=['tomato','green-bean','cucumber','zucchini','lettuce','kale','chard','pea','radish'];
  G.companions={
    tomato:['carrot','lettuce','onion'],pepper:['carrot','onion'],carrot:['onion','pea','lettuce','tomato'],onion:['carrot','beet','lettuce','tomato','pepper'],lettuce:['carrot','cucumber','onion','pea'],cucumber:['green-bean','lettuce','pea'],broccoli:['onion','beet','celery'],cabbage:['onion','beet','celery'],kale:['onion','beet'],pea:['carrot','cucumber','lettuce'],beet:['onion','broccoli','cabbage'],celery:['broccoli','cabbage'],spinach:['pea'],chard:['onion']
  };
  G.phRanges={
    tomato:[6,6.8],pepper:[6,6.8],eggplant:[5.8,6.8],potato:[5,6], 'green-bean':[6,7],pea:[6,7.5],cucumber:[6,6.8],zucchini:[6,7],'winter-squash':[6,7],watermelon:[6,7],broccoli:[6,7.5],cabbage:[6,7.5],kale:[6,7.5],cauliflower:[6,7.5],'brussels-sprout':[6,7.5],carrot:[6,6.8],celery:[6,7],lettuce:[6,7],spinach:[6.5,7.5],beet:[6,7.5],chard:[6,7.5],onion:[6,7],garlic:[6,7],'sweet-corn':[5.8,7],okra:[6,6.8]
  };
  G.flowers=[
    {id:'nasturtium',name:'Nasturtium',targets:['broccoli','cabbage','cauliflower','brussels-sprout','zucchini','winter-squash','cucumber'],benefit:'May reduce pressure from some cabbage caterpillars, squash bugs, and cucumber beetles while providing flowers for pollinators.',placement:'Use along bed edges or nearby containers so trailing growth does not cover young vegetables.',evidence:'Some university field support',caution:'Can attract aphids and may spread aggressively in favorable conditions; monitor rather than assuming protection.'},
    {id:'marigold',name:'Marigold',targets:['pepper','cabbage','zucchini','winter-squash','cucumber'],benefit:'Provides a long bloom period and may contribute to a more diverse beneficial-insect habitat. Some studies found reduced damage in specific crop-and-pest combinations.',placement:'Use simple-flowered types at bed ends, borders, and sunny path edges.',evidence:'Mixed and crop-specific',caution:'Broad claims that marigolds repel every pest are not supported. Effects vary by species, cultivar, pest, and placement.'},
    {id:'sweet-alyssum',name:'Sweet alyssum',targets:['lettuce','broccoli','cabbage','kale','chard'],benefit:'Small exposed flowers provide accessible nectar and pollen for hover flies and small beneficial wasps that may help suppress aphids and caterpillars.',placement:'Plant short strips near bed edges without crowding crop airflow.',evidence:'Beneficial-insect habitat',caution:'Observe local reseeding behavior and avoid plants treated with systemic insecticides.'},
    {id:'calendula',name:'Calendula',targets:['tomato','pepper','lettuce','carrot','onion'],benefit:'Extends floral diversity and can provide pollen and nectar for pollinators and predatory insects.',placement:'Use in sunny borders with enough spacing to maintain airflow around vegetables.',evidence:'Habitat support',caution:'It is not a stand-alone pesticide and can develop its own pest or disease problems.'},
    {id:'dill-cilantro',name:'Dill or flowering cilantro',targets:['carrot','onion','broccoli','cabbage','kale'],benefit:'Umbel flowers are accessible to parasitoid wasps, hover flies, lacewings, and other small beneficial insects.',placement:'Allow several plants to flower near—but not directly over—short crops.',evidence:'Beneficial-insect habitat',caution:'Dill can become tall and shade nearby crops; cilantro bolts quickly in heat.'},
    {id:'native-strip',name:'Locally appropriate native flower strip',targets:[],benefit:'A sequence of simple native flowers from spring through fall can support diverse pollinators and natural enemies of garden pests.',placement:'Place beside the garden with access, water management, and mature plant size in mind.',evidence:'Strong habitat principle',caution:'Choose species appropriate to the site and region; verify invasiveness, mature size, and livestock or pet concerns.'}
  ];
  G.preservation={
    tomato:'Freeze, dry, roast, sauce, or use a tested canning recipe.',pepper:'Freeze, dry, pickle, or preserve with a tested recipe.',potato:'Cure and store in a cool, dark, ventilated place.',onion:'Cure thoroughly, then store dry with airflow.',garlic:'Cure, braid or trim, and store dry with airflow.','green-bean':'Blanch and freeze, pickle, or use a tested pressure-canning recipe.',cucumber:'Refrigerate fresh or use a tested pickle recipe.',zucchini:'Freeze shredded portions, dehydrate, or use in baked goods.','winter-squash':'Cure and store cool and dry; freeze cooked flesh.',broccoli:'Blanch and freeze.',cabbage:'Refrigerate, ferment, or use a tested preservation recipe.',kale:'Blanch and freeze or dehydrate.',carrot:'Refrigerate, cellar under suitable conditions, or blanch and freeze.',lettuce:'Use fresh; succession planting is more useful than long storage.',spinach:'Blanch and freeze.',beet:'Refrigerate, pickle with a tested recipe, or cellar.',chard:'Blanch and freeze.',pea:'Blanch and freeze.','sweet-corn':'Blanch and freeze or use a tested pressure-canning recipe.'
  };
  G.issueAdvice={
    none:'No issue selected. Inspect leaves, stems, soil moisture, roots, flowers, and nearby plants regularly.',
    yellowing:'Check watering, drainage, root health, nutrient balance, normal aging, and whether symptoms begin on old or new leaves before treating.',
    wilting:'Check soil moisture several inches deep, heat exposure, stem damage, roots, and vascular disease signs. Do not assume every wilted plant needs more water.',
    holes:'Inspect leaf undersides and plants at different times of day. Identify the pest before using barriers, hand-picking, biological controls, or any labeled treatment.',
    spots:'Remove badly affected debris, avoid splashing foliage, improve airflow, rotate plant families, and compare symptoms with a current local diagnostic source.',
    'poor-growth':'Check soil temperature, compaction, drainage, sunlight, root competition, pH, and nutrient testing before adding fertilizer.',
    'poor-fruit':'Check pollination, temperature extremes, excess nitrogen, water stress, plant maturity, and whether the crop requires multiple plants or pollinators.'
  };
  G.season=function(value){
    if(value!=='current')return value;
    var month=new Date().getMonth();return month<=1||month===11?'winter':month<=4?'spring':month<=7?'summer':'fall';
  };
  G.light=function(inputs,value){
    if(value!=='auto')return value;
    return inputs.land.sunExposure==='Full sun'?'full':inputs.land.sunExposure==='Part sun'?'part':'shade';
  };
  G.discover=function(crops,inputs,filters,weather){
    var season=G.season(filters.season),light=G.light(inputs,filters.light),query=String(filters.search||'').toLowerCase(),temperature=weather&&Number(weather.temperatureF);
    return crops.filter(function(crop){return !query||crop.name.toLowerCase().indexOf(query)>=0||crop.family.toLowerCase().indexOf(query)>=0;}).map(function(crop){
      var score=50,reasons=[],selected=inputs.selectedCropIds.indexOf(crop.id)>=0;
      if(filters.skill==='beginner'&&G.easy.indexOf(crop.id)>=0){score+=15;reasons.push('beginner-friendly');}
      if(filters.skill==='beginner'&&G.easy.indexOf(crop.id)<0)score-=8;
      if((season==='spring'||season==='fall')&&crop.coolSeason){score+=18;reasons.push('fits the selected cool season');}
      if(season==='summer'&&!crop.coolSeason){score+=15;reasons.push('fits warm-season planning');}
      if(season==='winter'&&crop.daysToMaturity<70){score+=4;reasons.push('shorter maturity window');}
      if(light==='shade'&&crop.shadeTolerance==='shade'){score+=20;reasons.push('more tolerant of limited light');}
      if(light==='shade'&&crop.shadeTolerance==='full')score-=25;
      if(light==='part'&&crop.shadeTolerance!=='full'){score+=12;reasons.push('works with part sun');}
      if(temperature>=85&&crop.heatSensitive)score-=12;
      if(temperature<=40&&crop.frostTender)score-=15;
      if(crop.yieldLbsPerPlant>=5){score+=5;reasons.push('productive starter estimate');}
      return {crop:crop,score:score,reasons:reasons,selected:selected};
    }).sort(function(a,b){return b.score-a.score||a.crop.name.localeCompare(b.crop.name);}).slice(0,12);
  };
  G.discoverHtml=function(items){
    return items.map(function(item){var crop=item.crop,tags=[crop.family,crop.coolSeason?'cool season':'warm season',crop.shadeTolerance+' light'];return '<article class="guide-crop-card '+(item.selected?'selected':'')+'"><div><span class="guide-score">'+item.score+' fit</span><h4>'+U.escape(crop.name)+'</h4></div><p>'+U.escape(item.reasons.slice(0,2).join(' · ')||'General catalog option')+'</p><div class="guide-tags">'+tags.map(function(tag){return '<span class="guide-tag">'+U.escape(tag)+'</span>';}).join('')+'</div><button class="button '+(item.selected?'secondary':'primary')+' compact" type="button" data-guide-crop="'+U.escape(crop.id)+'">'+(item.selected?'Remove from plan':'Add to plan')+'</button></article>';}).join('')||'<div class="empty-state">No crops match these filters.</div>';
  };
  G.careProfile=function(crop,issue){
    if(!crop)return null;
    var fruiting=['Nightshade','Cucurbit','Legume','Grass','Mallow'].indexOf(crop.family)>=0,root=['Apiaceae','Amaryllidaceae'].indexOf(crop.family)>=0,light=crop.shadeTolerance==='shade'?'Tolerates roughly 3–4 hours of direct sun, though brighter conditions usually improve yield.':crop.shadeTolerance==='part'?'Aim for at least 4–6 hours of direct sun.':'Aim for at least 6–8 hours of direct sun.';
    return {
      crop:crop,
      light:light,
      soil:root?'Use loose, stone-free, well-drained soil; avoid excessive fresh nitrogen that can favor tops over roots.':'Use well-drained soil with organic matter and a pH appropriate to the crop; test before making major amendments.',
      water:fruiting?'Water deeply and consistently near the root zone. Avoid repeated drought-to-soak swings during flowering and fruit development.':'Keep moisture even while establishing, then water based on soil feel, weather, mulch, and root depth rather than a fixed daily schedule.',
      feed:fruiting?'Use soil-test results and avoid excessive nitrogen after flowering begins.':'Base fertilizer on a soil test; leafy crops generally respond more to nitrogen than mature root crops.',
      timing:'Starter estimate: sow '+Math.abs(crop.sowOffsetDaysFromFrost)+' days '+(crop.sowOffsetDaysFromFrost<0?'before':'after')+' the reference frost date; approximately '+crop.daysToMaturity+' days to maturity.',
      spacing:crop.spacingIn+' inches between plants; approximately '+G.densityLabel(crop)+' in a square-foot layout.',
      issue:G.issueAdvice[issue]||G.issueAdvice.none,
      harvest:'Harvest at the crop’s usable maturity and continue at the appropriate interval. Record weight and contributing plants to recalibrate future plans.',
      preserve:G.preservation[crop.id]||'Use fresh, refrigerate appropriately, or follow a current tested preservation recipe for this crop.'
    };
  };
  G.densityLabel=function(crop){var spacing=U.num(crop.spacingIn);if(spacing>12)return '1 plant per '+Math.max(1,Math.round(Math.pow(spacing/12,2)))+' ft²';return Math.max(1,Math.floor(144/Math.pow(Math.max(1,spacing),2)))+' plants per ft²';};
  G.careHtml=function(profile){
    if(!profile)return '<div class="empty-state">Select a crop to view its guide.</div>';
    return [['Light',profile.light],['Soil',profile.soil],['Water',profile.water],['Fertilizer',profile.feed],['Timing',profile.timing],['Spacing',profile.spacing],['Issue review',profile.issue],['Harvest',profile.harvest],['Preservation',profile.preserve]].map(function(item,index){return '<article class="care-card '+(index===6?'warn':'')+'"><h4>'+U.escape(item[0])+'</h4><p>'+U.escape(item[1])+'</p></article>';}).join('');
  };
  G.compatibility=function(rows){
    var warnings=[];
    rows.forEach(function(row,index){rows.slice(index+1).forEach(function(other){if(row.bedId&&row.bedId===other.bedId&&row.family===other.family)warnings.push(row.name+' and '+other.name+' share the '+row.family+' family in one bed');});});
    return warnings;
  };
  G.squareFootHtml=function(plan,inputs){
    return plan.bedRows.map(function(bed){var crops=plan.cropRows.filter(function(row){return row.bedId===bed.bedId;}),garden=inputs.gardens.find(function(item){return item.id===(inputs.beds.find(function(source){return source.id===bed.bedId;})||{}).gardenId;}),cards=crops.map(function(row){var crop=APP.data.crops.find(function(item){return item.id===row.cropId;}),companions=(G.companions[row.cropId]||[]).filter(function(id){return crops.some(function(other){return other.cropId===id;});}),sameFamily=crops.filter(function(other){return other.cropId!==row.cropId&&other.family===row.family;});return '<div class="square-crop '+(sameFamily.length?'warn':'')+'"><strong>'+U.escape(row.name)+'</strong><span>'+U.escape(G.densityLabel(crop))+'</span><span>'+row.areaSqFt+' ft² · '+row.plants+' plants</span><span>'+(companions.length?'Companions here: '+U.escape(companions.map(function(id){var found=APP.data.crops.find(function(item){return item.id===id;});return found?found.name:id;}).join(', ')):sameFamily.length?'Review same-family clustering':'No modeled compatibility alert')+'</span></div>';}).join('');return '<article class="square-bed"><div class="square-bed-header"><div><strong>'+U.escape(bed.name)+'</strong><p>'+U.escape(garden?garden.name:'Main Garden')+' · '+bed.widthFt+' × '+bed.lengthFt+' ft</p></div><span class="badge '+(bed.remainingSqFt<0?'bad':'good')+'">'+bed.remainingSqFt+' ft² left</span></div><div class="square-crops">'+(cards||'<div class="empty-state">No crops assigned.</div>')+'</div></article>';}).join('');
  };
  G.cropPhRange=function(cropId){return G.phRanges[cropId]||[6,7];};
  G.companionAdviceHtml=function(cropId,plan){
    var crop=APP.data.crops.find(function(item){return item.id===cropId;}),recommended=(G.companions[cropId]||[]).map(function(id){return APP.data.crops.find(function(item){return item.id===id;});}).filter(Boolean),row=plan.cropRows.find(function(item){return item.cropId===cropId;}),bedMates=row?plan.cropRows.filter(function(item){return item.bedId&&item.bedId===row.bedId&&item.cropId!==cropId;}):[],present=bedMates.filter(function(item){return recommended.some(function(option){return option.id===item.cropId;});}),sameFamily=bedMates.filter(function(item){return crop&&item.family===crop.family;}),physical=[];
    if(crop&&crop.spacingIn>=36)physical.push('Allow extra room so sprawling growth does not cover smaller neighbors.');
    if(crop&&crop.frostTender)physical.push('Pair only with crops that can tolerate the same seasonal timing or plan separate succession windows.');
    if(crop&&crop.shadeTolerance==='full')physical.push('Avoid placing it north of taller crops or under dense trellises where direct sun will be reduced.');
    return '<article class="companion-card good"><h4>Suggested neighbors for '+U.escape(crop?crop.name:'crop')+'</h4><p>These combinations may improve use of space, root depth, canopy layers, bloom diversity, or monitoring—not necessarily yield.</p><div class="companion-list">'+(recommended.length?recommended.map(function(item){return '<span class="companion-chip">'+U.escape(item.name)+'</span>';}).join(''):'<span class="companion-chip">No catalog pair listed</span>')+'</div></article><article class="companion-card"><h4>Already sharing the assigned bed</h4><p>'+(present.length?'Modeled companion opportunities: '+U.escape(present.map(function(item){return item.name;}).join(', '))+'.':'No listed companion is currently assigned to the same bed.')+'</p><p>'+(bedMates.length?'Other bed neighbors: '+U.escape(bedMates.map(function(item){return item.name;}).join(', '))+'.':'Assign the crop to a bed to compare current neighbors.')+'</p></article><article class="companion-card warn"><h4>Review before planting</h4><p>'+(sameFamily.length?'Same-family neighbors can concentrate shared pest and disease pressure: '+U.escape(sameFamily.map(function(item){return item.name;}).join(', '))+'.':'No same-family neighbor is currently modeled in the assigned bed.')+'</p><p>'+U.escape(physical.join(' ')||'Check mature height, spread, root competition, water needs, harvest access, and airflow.')+'</p></article>';
  };
  G.phProjection=function(bedId,plan,inputs){
    var bed=inputs.beds.find(function(item){return item.id===bedId;}),rows=plan.cropRows.filter(function(row){return row.bedId===bedId;}),measured=inputs.soilPhByBed[bedId]!==undefined&&inputs.soilPhByBed[bedId]!==''&&inputs.soilPhByBed[bedId]!==null,start=U.clamp(U.num(inputs.soilPhByBed[bedId],6.5),3.5,9.5),ranges=rows.map(function(row){return G.cropPhRange(row.cropId);}),targetLow=ranges.length?Math.max.apply(null,ranges.map(function(range){return range[0];})):6,targetHigh=ranges.length?Math.min.apply(null,ranges.map(function(range){return range[1];})):7,heavy=rows.filter(function(row){return ['Nightshade','Cucurbit','Brassica','Grass'].indexOf(row.family)>=0;}).length,drift=Math.min(.18,.04+heavy*.025),center=U.round(start-drift,2),low=U.round(center-.15,1),high=U.round(center+.15,1),compatible=targetLow<=targetHigh&&start>=targetLow&&start<=targetHigh;
    var overlapExists=targetLow<=targetHigh;
    if(targetLow>targetHigh){targetLow=6;targetHigh=7;}
    return {measured:measured,overlapExists:overlapExists,bed:bed,rows:rows,start:start,projectedLow:low,projectedHigh:high,targetLow:targetLow,targetHigh:targetHigh,compatible:compatible,heavyFeeders:heavy,testAction:'Collect a representative post-harvest soil sample from the bed before changing pH. Compare the laboratory result with the next crop’s target and use a lime-requirement or local recommendation rather than pH alone.'};
  };
  G.phHtml=function(report){
    if(!report||!report.bed)return '<div class="empty-state">Select a garden bed to review soil pH.</div>';
    var crops=report.rows.length?report.rows.map(function(row){return row.name;}).join(', '):'No crops assigned';
    if(!report.measured)return '<div class="empty-state">No soil pH entered for '+U.escape(report.bed.name)+' yet. Enter a measured or estimated value above to compare it with the assigned crops.</div>';
    return '<article class="soil-ph-card"><h4>Starting value</h4><strong>'+report.start+'</strong><p>Stored measurement or user estimate for '+U.escape(report.bed.name)+'.</p></article><article class="soil-ph-card '+(report.compatible?'':'warn')+'"><h4>Assigned crop target overlap</h4><strong>'+report.targetLow+'–'+report.targetHigh+'</strong><p>'+U.escape(crops)+'. '+(report.compatible?'The starting value is inside the modeled overlap.':'The starting value or crop mix needs review.')+'</p></article><article class="soil-ph-card warn"><h4>Post-harvest screening range</h4><strong>'+report.projectedLow+'–'+report.projectedHigh+'</strong><p>Illustrative drift range only; crop removal, rainfall, irrigation water, nitrogen sources, amendments, parent soil, and buffering can produce a different result.</p></article><article class="soil-ph-card"><h4>Next action</h4><p>'+U.escape(report.testAction)+'</p></article>';
  };
  G.soilRows=function(plan,inputs){return inputs.beds.map(function(bed){return G.phProjection(bed.id,plan,inputs);});};
  G.soilRisks=function(plan,inputs){return G.soilRows(plan,inputs).filter(function(report){return report.measured&&report.rows.length&&!report.compatible;});};
  G.flowerRows=function(plan){
    var selected=plan.cropRows.map(function(row){return row.cropId;});
    return G.flowers.map(function(flower){var matches=flower.targets.filter(function(id){return selected.indexOf(id)>=0;}),names=matches.map(function(id){var crop=APP.data.crops.find(function(item){return item.id===id;});return crop?crop.name:id;});return {id:flower.id,name:flower.name,benefit:flower.benefit,placement:flower.placement,evidence:flower.evidence,caution:flower.caution,matchedCrops:names};});
  };
  G.flowersHtml=function(plan){return G.flowerRows(plan).map(function(flower){return '<article class="flower-advice-card"><h4>'+U.escape(flower.name)+'</h4><span class="flower-evidence">'+U.escape(flower.evidence)+'</span><p><b>Potential role:</b> '+U.escape(flower.benefit)+'</p><p><b>Placement:</b> '+U.escape(flower.placement)+'</p><p><b>Plan match:</b> '+U.escape(flower.matchedCrops.length?flower.matchedCrops.join(', '):'General beneficial-insect habitat')+'</p><p><b>Caution:</b> '+U.escape(flower.caution)+'</p><button class="button secondary compact" type="button" data-flower-layout="'+U.escape(flower.id)+'">Add flower strip to layout</button></article>';}).join('');};
  G.tasks=function(plan,inputs){
    var tasks=[];
    plan.cropRows.forEach(function(row){
      tasks.push({id:'prepare-'+row.cropId+'-'+row.year,date:U.addDays(row.sowDate,-14),category:'Prepare',title:'Prepare for '+row.name,detail:'Confirm seed, soil, labels, spacing, bed assignment, and current local guidance.'});
      tasks.push({id:'sow-'+row.cropId+'-'+row.year,date:row.sowDate,category:'Plant',title:'Sow or transplant '+row.name,detail:'Use the current calendar and adjust for observed soil and weather conditions.'});
      tasks.push({id:'care-'+row.cropId+'-'+row.year,date:U.addDays(row.sowDate,21),category:'Care',title:'Review '+row.name+' growth',detail:'Check water, weeds, pests, support, thinning, mulch, and nutrient symptoms.'});
      tasks.push({id:'harvest-'+row.cropId+'-'+row.year,date:row.harvestDate,category:'Harvest',title:'Begin checking '+row.name+' for harvest',detail:'Harvest when ready and record weight plus contributing plants.'});
    });
    var road=APP.season?APP.season.roadmap(plan,inputs):{tasks:[]},cat={prep:'Prepare',start:'Start seeds',harden:'Harden off',fall:'Plant'};
    road.tasks.forEach(function(t){if(cat[t.kind])tasks.push({id:t.id,date:t.from,category:cat[t.kind],title:t.title,detail:t.detail,cropId:t.cropId||''});});
    return tasks.sort(function(a,b){return a.date.localeCompare(b.date);}).map(function(task){task.done=!!inputs.taskStatus[task.id];return task;});
  };
  G.taskHtml=function(tasks){return tasks.map(function(task){return '<article class="guide-task '+(task.done?'done':'')+'"><time>'+U.formatDate(task.date)+'</time><div><strong>'+U.escape(task.title)+'</strong><p>'+U.escape(task.category+' · '+task.detail)+'</p></div><button class="button '+(task.done?'secondary':'primary')+' compact" type="button" data-task-toggle="'+U.escape(task.id)+'">'+(task.done?'Reopen':'Done')+'</button></article>';}).join('')||'<div class="empty-state">Generate a crop plan to create tasks.</div>';};
  G.taskSummary=function(tasks){var done=tasks.filter(function(task){return task.done;}).length,upcoming=tasks.filter(function(task){return !task.done&&task.date>=U.isoDate(new Date());}).length,overdue=tasks.filter(function(task){return !task.done&&task.date<U.isoDate(new Date());}).length;return [['Total',tasks.length],['Completed',done],['Upcoming',upcoming],['Past due',overdue]].map(function(item){return '<div class="guide-task-stat"><strong>'+item[1]+'</strong><span>'+item[0]+'</span></div>';}).join('');};
  G.weatherAlert=function(profile){var weather=profile&&profile.weather;if(!weather)return '<div class="guide-alert">Live weather is not loaded. Use the location tools in Setup for weather-aware suggestions.</div>';if(weather.sevenDayLowF<=32)return '<div class="guide-alert warn">Freeze risk in the 7-day forecast: protect tender plants and delay exposed warm-season planting.</div>';if(weather.sevenDayHighF>=90)return '<div class="guide-alert warn">High heat in the 7-day forecast: check soil moisture, mulch, transplant stress, and shade needs.</div>';return '<div class="guide-alert">No freeze or 90°F heat threshold was detected in the loaded 7-day forecast.</div>';};
  G.gardenSpacesHtml=function(gardens,beds){return gardens.map(function(garden){var count=beds.filter(function(bed){return bed.gardenId===garden.id;}).length;return '<article class="garden-space-card"><h4>'+U.escape(garden.name)+'</h4><p>'+U.escape(garden.type.replace(/-/g,' '))+' · '+count+' bed'+(count===1?'':'s')+'</p><div class="garden-space-actions"><button class="button secondary compact" type="button" data-garden-active="'+U.escape(garden.id)+'">Use for new beds</button><button class="button danger compact" type="button" data-garden-delete="'+U.escape(garden.id)+'">Delete</button></div></article>';}).join('');};
  G.featureAuditHtml=function(){return [['Personalized discovery','Season, light, experience, climate, space, and current selections'],['Garden planner','Multiple spaces, bed assignments, square-foot density, map, and layout'],['Compatibility','Companion opportunities, physical-layout advice, family cautions, and rotation'],['Soil follow-up','Stored bed pH, crop target overlap, screening ranges, and soil-test actions'],['Beneficial flowers','Pollinator habitat, natural-enemy resources, crop matches, evidence notes, and cautions'],['Growing library','Light, soil, water, fertilizer, timing, spacing, issues, and harvest'],['Seasonal care','Weather thresholds and generated crop tasks'],['Tracking','Plant notes, completed tasks, planting history, and harvest logs'],['Harvest use','Yield recalculation plus preservation suggestions'],['Offline behavior','Core planning remains local when map, weather, or CDN resources are blocked']].map(function(item){return '<div class="guide-feature"><strong>'+item[0]+'</strong><span>'+item[1]+'</span></div>';}).join('');};
}(window.APP));
