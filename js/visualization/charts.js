import {STRATEGIES} from '../engine/strategies.js';
import {element} from '../ui.js';
const NS='http://www.w3.org/2000/svg';
function svgEl(name,attrs={},content){const el=document.createElementNS(NS,name);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,v);if(content!==undefined)el.textContent=content;return el;}
export function lineChart(container,series,{min=0,max=null,label=''}={}){
 const width=580,height=180,left=38,right=14,top=16,bottom=30,values=series.flatMap(s=>s.values.filter(v=>v!==null));
 min=Math.min(min,...values);max=max??Math.max(1,...values);if(max===min)max=min+1;
 const count=Math.max(2,...series.map(s=>s.values.length)),x=i=>left+i/(count-1)*(width-left-right),y=v=>top+(max-v)/(max-min)*(height-top-bottom);
 const svg=svgEl('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':label});
 for(let i=0;i<4;i++){const value=min+(max-min)*i/3;svg.append(svgEl('path',{d:`M${left},${y(value)}H${width-right}`,stroke:'#c1a180','stroke-dasharray':'3 5',fill:'none'}),svgEl('text',{x:left-7,y:y(value)+4,'text-anchor':'end','font-size':10,fill:'#765b45'},Math.round(value*10)/10));}
 svg.append(svgEl('text',{x:left,y:height-7,'font-size':10,fill:'#765b45'},'۰'),svgEl('text',{x:width-right,y:height-7,'font-size':10,fill:'#765b45','text-anchor':'end'},String(count-1)));
 for(const s of series){let path='',drawing=false;s.values.forEach((v,i)=>{if(v===null){drawing=false;return;}path+=`${drawing?'L':'M'}${x(i)},${y(v)} `;drawing=true;});svg.append(svgEl('path',{d:path,stroke:s.color,'stroke-width':2.7,fill:'none','stroke-linecap':'round'}));s.values.forEach((v,i)=>{if(v===null)return;const dot=svgEl('circle',{cx:x(i),cy:y(v),r:3,fill:s.color});dot.append(svgEl('title',{},`${s.name} · ${i}: ${Number(v).toFixed(2)}`));svg.append(dot);});}
 container.replaceChildren(svg);const legend=element('div','chart-legend');series.forEach(s=>{const b=element('button','legend-item',s.name);b.style.setProperty('--series',s.color);b.title='نمایش / پنهان کردن نمودار';let visible=true;b.onclick=()=>{visible=!visible;const index=series.indexOf(s);const paths=svg.querySelectorAll('path:not([stroke-dasharray])');if(paths[index])paths[index].style.opacity=visible?'1':'.08';b.style.opacity=visible?'1':'.4';};legend.append(b);});container.append(legend);
}
export function charts(root,history,selected){const list=history.slice(0,selected+1);if(!list.length)return;
 const population=root.querySelector('[data-chart="population"]'),scores=root.querySelector('[data-chart="payoff"]');
 if(population)lineChart(population,STRATEGIES.map(s=>({name:s.name,color:s.color,values:list.map(h=>h.result.strategyStats[s.id].count)})),{label:'جمعیت شخصیت‌ها در تورنمنت‌ها'});
 if(scores)lineChart(scores,STRATEGIES.map(s=>({name:s.name,color:s.color,values:list.map(h=>h.result.strategyStats[s.id].average)})),{label:'میانگین امتیاز شخصیت‌ها به ازای هر دور'});
}
