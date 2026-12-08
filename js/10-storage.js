(function (APP, global) {
  'use strict';
  APP.storage={};
  APP.storage.save=function(){try{global.localStorage.setItem(APP.config.storageKey,JSON.stringify({schemaVersion:APP.config.schemaVersion,inputs:APP.state.inputs}));return {ok:true};}catch(err){return {ok:false,error:err.message};}};
  APP.storage.load=function(){try{var raw=global.localStorage.getItem(APP.config.storageKey);if(!raw)return {ok:false,missing:true};var parsed=JSON.parse(raw);if(parsed.schemaVersion!==APP.config.schemaVersion)return {ok:false,error:'Saved plan uses a different schema version.'};return {ok:true,value:parsed.inputs};}catch(err){return {ok:false,error:err.message};}};
  APP.storage.clear=function(){try{global.localStorage.removeItem(APP.config.storageKey);}catch(ignore){}}
}(window.APP,window));
