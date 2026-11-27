import {createExperiment,next,replay} from './evolution.js';
let experiment;
self.onmessage=({data})=>{try{if(data.action==='create')experiment=createExperiment(data.participants,data.config,data.seed);if(data.action==='import')experiment=replay(data.experiment);if(data.action==='restore')experiment=data.experiment;if(data.action==='next')next(experiment);self.postMessage({ok:true,experiment});}catch(e){self.postMessage({ok:false,message:e.message});}};
