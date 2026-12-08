(function (APP, global) {
  'use strict';
  var N=APP.network={};
  N.available=function(){return typeof global.fetch==='function';};
  N.fetchJson=function(url){
    if(!N.available())return Promise.reject(new Error('Internet requests are not supported by this browser.'));
    var timeout=new Promise(function(_,reject){global.setTimeout(function(){reject(new Error('The online request timed out.'));},APP.config.networkTimeoutMs);});
    var request=global.fetch(url,{method:'GET',mode:'cors',cache:'no-store'}).then(function(response){if(!response.ok)throw new Error('Online service returned '+response.status+'.');return response.json();});
    return Promise.race([request,timeout]);
  };
  N.placeByZip=function(zip){
    return N.fetchJson('https://api.zippopotam.us/us/'+encodeURIComponent(zip)).then(function(data){
      var place=data.places&&data.places[0];if(!place)throw new Error('No location was returned for that ZIP code.');
      return {name:place['place name']+', '+place['state abbreviation'],latitude:Number(place.latitude),longitude:Number(place.longitude),source:'Zippopotam.us'};
    });
  };
  N.zoneByZip=function(zip){
    return N.fetchJson('https://phzmapi.org/'+encodeURIComponent(zip)+'.json').then(function(data){
      if(!data.zone)throw new Error('No hardiness zone was returned for that ZIP code.');
      return {zone:data.zone,temperatureRange:data.temperature_range||'',latitude:Number(data.coordinates&&data.coordinates.lat),longitude:Number(data.coordinates&&data.coordinates.lon),source:'PHZM API · USDA 2023-derived community dataset'};
    });
  };
  N.weather=function(latitude,longitude){
    var url='https://api.open-meteo.com/v1/forecast?latitude='+encodeURIComponent(latitude)+'&longitude='+encodeURIComponent(longitude)+'&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=7';
    return N.fetchJson(url).then(function(data){
      var current=data.current||{},daily=data.daily||{},highs=daily.temperature_2m_max||[],lows=daily.temperature_2m_min||[],rain=daily.precipitation_probability_max||[];
      return {temperatureF:current.temperature_2m,humidityPct:current.relative_humidity_2m,precipitationIn:current.precipitation,windMph:current.wind_speed_10m,sevenDayHighF:highs.length?Math.max.apply(null,highs):null,sevenDayLowF:lows.length?Math.min.apply(null,lows):null,rainChancePct:rain.length?Math.max.apply(null,rain):null,source:'Open-Meteo'};
    });
  };
  // Frost dates computed from ~10 years of daily minimum temperatures at the location (Open-Meteo archive).
  // Last spring frost = last day <= 32 F before July 1; first fall frost = first day <= 32 F from July 1 on.
  // The 50% date is the median across years; the 10% date is the 90th percentile of last frosts / 10th percentile of first frosts.
  N.frostDates=function(latitude,longitude,year){
    var end=new Date().getFullYear()-1,start=end-9,url='https://archive-api.open-meteo.com/v1/archive?latitude='+encodeURIComponent(latitude)+'&longitude='+encodeURIComponent(longitude)+'&start_date='+start+'-01-01&end_date='+end+'-12-31&daily=temperature_2m_min&temperature_unit=fahrenheit&timezone=auto';
    return N.fetchJson(url).then(function(data){
      var t=data.daily&&data.daily.time,m=data.daily&&data.daily.temperature_2m_min;if(!t||!m||t.length<2000)throw new Error('Weather history was not available for this location.');
      var lastSpring={},firstFall={};
      t.forEach(function(iso,i){if(m[i]===null||m[i]===undefined||m[i]>32)return;var y=iso.slice(0,4),mo=Number(iso.slice(5,7)),doy=Math.round((new Date(iso+'T12:00:00')-new Date(Number(y),0,0))/864e5);if(mo<7){if(!lastSpring[y]||doy>lastSpring[y])lastSpring[y]=doy;}else if(!firstFall[y]||doy<firstFall[y])firstFall[y]=doy;});
      var spring=Object.keys(lastSpring).map(function(k){return lastSpring[k];}).sort(function(a,b){return a-b;}),fall=Object.keys(firstFall).map(function(k){return firstFall[k];}).sort(function(a,b){return a-b;});
      function pct(arr,p){if(!arr.length)return null;var idx=(arr.length-1)*p,lo=Math.floor(idx),hi=Math.ceil(idx);return Math.round(arr[lo]+(arr[hi]-arr[lo])*(idx-lo));}
      function iso(doy){if(doy===null)return '';var d=new Date(year,0,doy);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
      // A location that never freezes has no frost dates: use a safe whole-year window.
      var none=!spring.length&&!fall.length;
      return {lastFrost50:none?year+'-01-01':iso(pct(spring,.5)),lastFrost10:none?year+'-01-01':iso(pct(spring,.9)),firstFrost50:none?year+'-12-31':iso(pct(fall,.5)),firstFrost10:none?year+'-12-31':iso(pct(fall,.1)),years:end-start+1,noFrost:none,source:'Open-Meteo weather history, '+start+'–'+end+' ('+(end-start+1)+' winters)'};
    });
  };
  N.profileByZip=function(zip){
    var placePromise=N.placeByZip(zip).catch(function(){return null;}),zonePromise=N.zoneByZip(zip).catch(function(){return null;});
    return Promise.all([placePromise,zonePromise]).then(function(values){
      var place=values[0],zone=values[1],latitude=place?place.latitude:(zone&&zone.latitude),longitude=place?place.longitude:(zone&&zone.longitude);
      if(!place&&!zone)throw new Error('No online location or zone data was available for that ZIP code.');
      if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return {place:place,zone:zone,weather:null};
      return N.weather(latitude,longitude).catch(function(){return null;}).then(function(weather){return {place:place,zone:zone,weather:weather,latitude:latitude,longitude:longitude};});
    });
  };
  N.addressProfile=function(address){
    var url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&countrycodes=us&q='+encodeURIComponent(address);
    return N.fetchJson(url).then(function(results){
      var result=results&&results[0],details=result&&result.address||{},zip=String(details.postcode||'').slice(0,5);
      if(!result)throw new Error('No matching address was found.');
      var place={name:result.display_name,latitude:Number(result.lat),longitude:Number(result.lon),source:'OpenStreetMap Nominatim',zip:zip};
      var zonePromise=/^\d{5}$/.test(zip)?N.zoneByZip(zip).catch(function(){return null;}):Promise.resolve(null);
      return zonePromise.then(function(zone){return N.weather(place.latitude,place.longitude).catch(function(){return null;}).then(function(weather){return {place:place,zone:zone,weather:weather,latitude:place.latitude,longitude:place.longitude,address:result.display_name,zip:zip};});});
    });
  };
  N.profileByCoordinates=function(latitude,longitude){
    return N.weather(latitude,longitude).then(function(weather){return {place:{name:'Current device location',latitude:latitude,longitude:longitude,source:'Device location'},zone:null,weather:weather,latitude:latitude,longitude:longitude};});
  };
  N.recommend=function(crops,zone,weather){
    var zoneNumber=parseInt(String(zone||'7').match(/\d+/),10)||7,temp=weather&&Number(weather.temperatureF),month=new Date().getMonth(),coolMonths=month<=3||month>=8;
    return crops.map(function(crop){
      var score=5,reasons=[];
      if(crop.coolSeason&&coolMonths){score+=4;reasons.push('good cool-season timing');}
      if(crop.coolSeason&&temp>=82){score-=3;reasons.push('wait for cooler weather');}
      if(crop.heatSensitive&&temp>=78){score-=2;}
      if(crop.frostTender&&temp>=60){score+=2;reasons.push('warm conditions favor planting');}
      if(crop.frostTender&&temp<45){score-=3;reasons.push('protect from cold');}
      if(zoneNumber>=8&&!crop.heatSensitive){score+=1;reasons.push('suited to a longer warm season');}
      if(zoneNumber<=5&&crop.coolSeason){score+=1;reasons.push('handles cooler conditions');}
      if(crop.yieldLbsPerPlant>=5){score+=1;reasons.push('high starter yield');}
      return {id:crop.id,name:crop.name,score:score,reason:reasons[0]||'versatile starter crop'};
    }).sort(function(a,b){return b.score-a.score||a.name.localeCompare(b.name);}).slice(0,8);
  };
}(window.APP,window));
