import {CONFIG} from './config.js';
export const $=id=>document.getElementById(id);
export const text=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
export const element=(tag,className,value)=>{const e=document.createElement(tag);if(className)e.className=className;if(value!==undefined)e.textContent=value;return e;};
export function saveFile(name,data,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
export function csv(rows){return '\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\n');}
export const sessionId=()=>new URLSearchParams(location.search).get('session')||CONFIG.defaultSession;
export function navigation(){for(const a of document.querySelectorAll('[data-session-link]')){const url=new URL(a.href);url.searchParams.set('session',sessionId());if(CONFIG.demo)url.searchParams.set('demo','1');a.href=url;}}
