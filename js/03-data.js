(function (APP) {
  'use strict';
  function crop(id,name,family,yieldLb,consumeLb,spacing,days,offset,tender,cool,heat,source) {
    return {id:id,name:name,family:family,yieldLbsPerPlant:yieldLb,lbsPerPersonPerYear:consumeLb,spacingIn:spacing,daysToMaturity:days,sowOffsetDaysFromFrost:offset,frostTender:tender,coolSeason:cool,heatSensitive:heat,sourceLabel:source||'Starter planning estimate'};
  }
  APP.data = {};
  APP.data.crops = [
    crop('tomato','Tomato','Nightshade',9,28,24,78,14,true,false,false),
    crop('pepper','Sweet pepper','Nightshade',5,12,18,75,14,true,false,false),
    crop('eggplant','Eggplant','Nightshade',6,8,24,80,21,true,false,false),
    crop('potato','Potato','Nightshade',3,35,12,95,-21,false,true,false),
    crop('green-bean','Green bean','Legume',1.5,18,6,55,7,true,false,false),
    crop('pea','Garden pea','Legume',0.5,8,3,62,-42,false,true,true),
    crop('cucumber','Cucumber','Cucurbit',8,12,18,58,14,true,false,false),
    crop('zucchini','Zucchini','Cucurbit',12,14,36,52,14,true,false,false),
    crop('winter-squash','Winter squash','Cucurbit',10,18,42,95,14,true,false,false),
    crop('watermelon','Watermelon','Cucurbit',15,10,48,85,21,true,false,false),
    crop('broccoli','Broccoli','Brassica',1.2,8,18,70,-35,false,true,true),
    crop('cabbage','Cabbage','Brassica',3,12,18,85,-35,false,true,true),
    crop('kale','Kale','Brassica',2,7,12,60,-42,false,true,true),
    crop('cauliflower','Cauliflower','Brassica',1.5,6,18,78,-35,false,true,true),
    crop('brussels-sprout','Brussels sprouts','Brassica',2,6,24,100,-28,false,true,true),
    crop('carrot','Carrot','Apiaceae',0.2,12,3,72,-28,false,true,true),
    crop('celery','Celery','Apiaceae',1.2,5,8,110,-14,false,true,true),
    crop('lettuce','Lettuce','Asteraceae',0.7,10,8,48,-35,false,true,true),
    crop('spinach','Spinach','Amaranthaceae',0.4,5,4,42,-42,false,true,true),
    crop('beet','Beet','Amaranthaceae',0.35,6,4,58,-28,false,true,true),
    crop('chard','Swiss chard','Amaranthaceae',1.5,5,12,55,-28,false,true,true),
    crop('onion','Bulb onion','Amaryllidaceae',0.5,18,5,105,-42,false,true,false),
    crop('garlic','Garlic','Amaryllidaceae',0.15,5,6,240,-180,false,true,false),
    crop('sweet-corn','Sweet corn','Grass',1.2,20,12,78,10,true,false,false),
    crop('okra','Okra','Mallow',3,8,18,60,21,true,false,false)
  ];
  APP.data.shadeProfiles = {
    'tomato':'full','pepper':'full','eggplant':'full','potato':'part','green-bean':'part','pea':'part','cucumber':'part','zucchini':'full','winter-squash':'full','watermelon':'full','broccoli':'part','cabbage':'part','kale':'shade','cauliflower':'part','brussels-sprout':'part','carrot':'part','celery':'shade','lettuce':'shade','spinach':'shade','beet':'part','chard':'shade','onion':'part','garlic':'part','sweet-corn':'full','okra':'full'
  };
  APP.data.crops.forEach(function(crop){crop.shadeTolerance=APP.data.shadeProfiles[crop.id]||'full';});
}(window.APP));
