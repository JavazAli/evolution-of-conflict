// QR Model 2, version 6, error correction L, byte mode, mask 0.
// Fixed capacity deliberately bounds classroom links to 134 UTF-8 bytes.
export function qrMatrix(value){
 const bytes=new TextEncoder().encode(value);if(bytes.length>134)throw Error('لینک برای QR داخلی طولانی است.');
 const bits=[];const append=(n,length)=>{for(let i=length-1;i>=0;i--)bits.push(n>>>i&1);};append(4,4);append(bytes.length,8);bytes.forEach(b=>append(b,8));append(0,Math.min(4,1088-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));for(let i=0;data.length<136;i++)data.push(i%2?0x11:0xec);
 const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x;}return z;};
 let divisor=[1];for(let i=0,root=1;i<18;i++,root=mul(root,2)){const next=Array(divisor.length+1).fill(0);divisor.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root);});divisor=next;}
 const ecc=block=>{const rem=Array(18).fill(0);for(const b of block){const factor=b^rem.shift();rem.push(0);for(let i=0;i<18;i++)rem[i]^=mul(divisor[i+1],factor);}return rem;};
 const blocks=[data.slice(0,68),data.slice(68)],errors=blocks.map(ecc),code=[];for(let i=0;i<68;i++)for(const b of blocks)code.push(b[i]);for(let i=0;i<18;i++)for(const b of errors)code.push(b[i]);
 const size=41,m=Array.from({length:size},()=>Array(size).fill(false)),fixed=m.map(r=>r.slice()),set=(x,y,v)=>{if(x>=0&&x<size&&y>=0&&y<size){m[y][x]=!!v;fixed[y][x]=true;}};
 for(const [cx,cy]of [[3,3],[37,3],[3,37]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
 for(let i=8;i<size-8;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(34+dx,34+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 const format=0x77c4,bit=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));for(let i=0;i<8;i++)set(size-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,size-15+i,bit(i));set(8,size-8,true);
 let pos=0;for(let right=size-1;right>=1;right-=2){if(right===6)right=5;for(let vert=0;vert<size;vert++){const y=((right+1)&2)===0?size-1-vert:vert;for(let j=0;j<2;j++){const x=right-j;if(!fixed[y][x]){const raw=pos<code.length*8?(code[pos>>>3]>>>(7-(pos&7)))&1:0;m[y][x]=!!(raw^((x+y)%2===0?1:0));pos++;}}}}
 return m;
}
export function qrSvg(value){const m=qrMatrix(value);let d='';m.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)d+=`M${x+4},${y+4}h1v1h-1z`;}));return `<svg xmlns="http://www.w3.org/2000/svg" class="qr" viewBox="0 0 49 49" role="img" aria-label="کد QR ورود دانشجو" shape-rendering="crispEdges"><rect width="49" height="49" fill="white"/><path d="${d}" fill="#21160f"/></svg>`;}
