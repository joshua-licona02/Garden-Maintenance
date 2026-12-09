(function (APP) {
  'use strict';
  var U=APP.utils,L=APP.layout={};
  L.types={
    'garden-bed':{label:'Garden bed',icon:'▦',color:'#63d79b',fill:'rgba(42,168,115,.45)',width:12,height:4},
    coop:{label:'Chicken coop',icon:'⌂',color:'#f0bd64',fill:'rgba(150,94,28,.62)',width:12,height:10},
    run:{label:'Chicken run',icon:'◇',color:'#e9a55e',fill:'rgba(137,86,38,.28)',width:24,height:18},
    tree:{label:'Tree',icon:'●',color:'#79db75',fill:'rgba(47,131,54,.68)',width:8,height:8},
    orchard:{label:'Orchard block',icon:'● ●',color:'#9bd86f',fill:'rgba(67,123,47,.42)',width:28,height:20},
    'flower-strip':{label:'Beneficial flower strip',icon:'✿',color:'#d99af2',fill:'rgba(170,87,196,.38)',width:18,height:4},
    greenhouse:{label:'Greenhouse',icon:'⌂',color:'#8bd9cf',fill:'rgba(79,157,150,.42)',width:20,height:10},
    compost:{label:'Compost area',icon:'♻',color:'#b99368',fill:'rgba(103,73,45,.62)',width:10,height:8},
    house:{label:'House or building',icon:'⌂',color:'#cbd5e1',fill:'rgba(148,163,184,.55)',width:36,height:28},
    shed:{label:'Shed or barn',icon:'■',color:'#d68b72',fill:'rgba(124,62,45,.64)',width:16,height:12},
    water:{label:'Water source',icon:'●',color:'#72b7f2',fill:'rgba(45,113,168,.68)',width:7,height:7},
    fence:{label:'Fence or boundary',icon:'—',color:'#d1c4a5',fill:'transparent',width:35,height:3}
  };
  L.defaultState=function(){return {widthFt:120,lengthFt:80,objects:[]};};
  L.definition=function(type){return L.types[type]||L.types['garden-bed'];};
  L.newObject=function(type,index){var d=L.definition(type),o={id:U.uid('layout'),type:type,label:d.label+' '+index,x:6+(index*7)%55,y:6+(index*9)%45,width:d.width,height:d.height,rotation:0};if(type==='house')o.castsShadow=true;return o;};
  L.object=function(object,layout,selected,sun){
    var d=L.definition(object.type),left=U.clamp(U.num(object.x)/layout.widthFt*100,0,100),top=U.clamp(U.num(object.y)/layout.lengthFt*100,0,100),width=U.clamp(U.num(object.width)/layout.widthFt*100,.5,100),height=U.clamp(U.num(object.height)/layout.lengthFt*100,.5,100);
    return '<button type="button" class="layout-object type-'+U.escape(object.type)+(object.source?' scanned':'')+(selected?' selected':'')+(sun?(sun.season>=6?' sun-good':sun.season>=4?' sun-warn':' sun-bad'):'')+'" data-layout-object="'+U.escape(object.id)+'" style="--layout-left:'+left+'%;--layout-top:'+top+'%;--layout-width:'+width+'%;--layout-height:'+height+'%;--layout-rotation:'+U.num(object.rotation)+'deg;--layout-color:'+d.color+';--layout-fill:'+d.fill+'" aria-label="Select and move '+U.escape(object.label)+'"><span>'+U.escape(d.icon)+'<small>'+U.escape(object.label)+'</small>'+(sun?'<em class="sun-badge">☀ '+sun.hours+'h</em>':'')+'</span></button>';
  };
  L.shadowSvg=function(layout,shadows){
    if(!shadows||!shadows.length)return '';
    return '<svg class="shadow-layer" viewBox="0 0 '+layout.widthFt+' '+layout.lengthFt+'" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="shadow-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="'+Math.max(.25,layout.widthFt/220)+'"/></filter></defs><g filter="url(#shadow-soft)">'+shadows.map(function(sh){return '<polygon style="fill-opacity:'+(0.62*(sh.w===undefined?1:sh.w)).toFixed(2)+'" points="'+sh.points.map(function(p){return p[0].toFixed(2)+','+p[1].toFixed(2);}).join(' ')+'"/>';}).join('')+'</g></svg>';
  };
  L.heatCanvas=function(heat){return heat?'<canvas class="shade-heat" id="shade-heat" width="'+heat.cols+'" height="'+heat.rows+'" aria-hidden="true"></canvas>':'';};
  L.canvas=function(layout,selectedId,shadows,sunByBed,heat){
    if(!layout.objects.length)return '<div class="layout-empty">No objects yet. Choose an object type and select Add object.</div>';
    sunByBed=sunByBed||{};
    return L.heatCanvas(heat)+L.shadowSvg(layout,shadows)+layout.objects.map(function(o){return L.object(o,layout,o.id===selectedId,sunByBed[o.id]);}).join('');
  };
  L.legend=function(){return Object.keys(L.types).map(function(key){var d=L.types[key];return '<div class="layout-legend-item"><i class="layout-legend-swatch" style="color:'+d.color+';background:'+d.fill+'"></i><span>'+U.escape(d.label)+'</span></div>';}).join('');};
  L.inspector=function(object){
    if(!object)return '<div class="empty-state">Select an object on the property map to edit it.</div>';
    var options=Object.keys(L.types).map(function(key){return '<option value="'+key+'" '+(object.type===key?'selected':'')+'>'+U.escape(L.types[key].label)+'</option>';}).join('');
    return '<div class="layout-inspector-fields"><label>Name<input data-layout-field="label" value="'+U.escape(object.label)+'"></label><label>Type<select data-layout-field="type">'+options+'</select></label><div class="layout-inspector-grid"><label>Left · ft<input type="number" step="1" min="0" data-layout-field="x" value="'+U.escape(object.x)+'"></label><label>Top · ft<input type="number" step="1" min="0" data-layout-field="y" value="'+U.escape(object.y)+'"></label><label>Width · ft<input type="number" step="1" min="1" data-layout-field="width" value="'+U.escape(object.width)+'"></label><label>Depth · ft<input type="number" step="1" min="1" data-layout-field="height" value="'+U.escape(object.height)+'"></label></div><label>Rotation · degrees<input type="number" step="5" min="-180" max="180" data-layout-field="rotation" value="'+U.escape(object.rotation)+'"></label>'+(object.type==='tree'||object.type==='orchard'?'<label>Foliage<select data-layout-field="foliage"><option value="deciduous"'+(object.foliage==='evergreen'?'':' selected')+'>Deciduous (leafs out May–Oct)</option><option value="evergreen"'+(object.foliage==='evergreen'?' selected':'')+'>Evergreen (shade all year)</option></select></label>':'')+(APP.sun.heights[object.type]>0||object.heightFt>0?'<label class="check shadow-toggle"><input type="checkbox" data-layout-field="castsShadow" '+(APP.sun.shadowOn(object)?'checked':'')+'> Casts a shadow</label>':'')+(APP.sun.heights[object.type]>0||object.heightFt>0?'<label>Height · ft (casts shadow)<input type="number" step=".5" min="0" max="120" data-layout-field="heightFt" value="'+U.escape(APP.sun.heightOf(object))+'"></label>':'')+(object.type==='garden-bed'?'<label>Hours lost to off-site shade (house, neighbors)<input type="number" step=".5" min="0" max="12" data-layout-field="sunLossHrs" value="'+U.escape(object.sunLossHrs||0)+'"></label>':'')+'</div>'+(object.linkedBedId?'<p class="layout-linked-note">This object is linked to a plan garden bed. Width and depth changes update that bed.</p>':'')+'<div class="layout-inspector-actions"><button id="btn-layout-duplicate" class="button secondary" type="button">Duplicate</button><button id="btn-layout-delete" class="button danger" type="button">Delete</button></div>';
  };
  L.summary=function(layout){var areas=layout.objects.reduce(function(out,o){out[o.type]=(out[o.type]||0)+1;return out;},{});return '<span><strong>'+layout.objects.length+'</strong>objects</span><span><strong>'+(areas['garden-bed']||0)+'</strong>beds</span><span><strong>'+((areas.coop||0)+(areas.run||0))+'</strong>poultry areas</span><span><strong>'+((areas.tree||0)+(areas.orchard||0))+'</strong>tree areas</span>';};
  L.shadeAnalysis=function(layout,rows,summaries){
    var shadeCrops=APP.data.crops.filter(function(c){return c.shadeTolerance==='shade';}).map(function(c){return c.name;}),partCrops=APP.data.crops.filter(function(c){return c.shadeTolerance==='part';}).map(function(c){return c.name;});
    return (summaries||[]).map(function(sm){
      var loss=U.clamp(U.num(sm.bed.sunLossHrs,0),0,12),eff=function(v){return U.round(Math.max(0,v-loss),1);},effective=eff(sm.season),category=effective>=6?'Full sun':effective>=4?'Part sun':'Shade',assigned=rows.filter(function(row){return row.bedId===sm.bed.linkedBedId;}),risks=assigned.filter(function(row){return effective<6&&row.shadeTolerance==='full';});
      return {bedId:sm.bed.id,linkedBedId:sm.bed.linkedBedId,bedName:sm.bed.label,sunHours:effective,category:category,seasons:{winter:eff(sm.winter.hours),equinox:eff(sm.equinox.hours),summer:eff(sm.summer.hours),selected:eff(sm.today.hours)},possible:sm.summer.possible,shadedBy:sm.culprits,assigned:assigned.map(function(row){return row.name;}),risks:risks.map(function(row){return row.name;}),suggestions:effective<4?shadeCrops:effective<6?shadeCrops.concat(partCrops).slice(0,10):[]};
    });
  };
}(window.APP));
