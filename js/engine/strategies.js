export const STRATEGIES=[
{id:'hawk',name:'قلدر',english:'Always Hawk',color:'#b85c45',quote:'من کوتاه نمیام؛ حتی اگه جفتمون بدبخت بشیم.',rule:'همیشه حمله می‌کند.'},
{id:'dove',name:'صلح‌طلب',english:'Always Dove',color:'#77875c',quote:'بفرما، مال تو. فقط دعوا نشه.',rule:'همیشه کوتاه می‌آید.'},
{id:'tft',name:'آینه',english:'Tit for Tat',color:'#668b91',quote:'هر کاری تو بکنی، منم همونو می‌کنم.',rule:'اول صلح؛ بعد حرکت قبلی حریف.'},
{id:'grim',name:'کینه‌ای',english:'Grim Trigger',color:'#7c6682',quote:'یه بار بهم بدی کنی، دیگه تمومه!',rule:'اول صلح؛ بعد از اولین حمله، همیشه حمله.'},
{id:'random',name:'شانسی',english:'Random',color:'#c6a15b',quote:'خودمم نمی‌دونم الان چیکار می‌کنم!',rule:'هر دور با احتمال برابر حمله یا صلح.'},
{id:'anti',name:'زرنگ',english:'Anti-Tit for Tat',color:'#c17d4c',quote:'تو هر کاری کنی، من برعکسشو می‌کنم.',rule:'اول تصادفی؛ بعد خلاف حرکت قبلی حریف.'},
{id:'turn',name:'نوبتی',english:'Turn-Taker',color:'#718e80',quote:'یه بار تو، یه بار من. دعوا هم نداریم!',rule:'بعد از برد یک‌طرفه نوبت عوض می‌شود؛ وگرنه تصادفی.'}
];
export const character=id=>STRATEGIES.find(s=>s.id===id);
export function move(id,own,opponent,grudge,random) {
 const coin=()=>random()<.5?'H':'D';
 switch(id){case 'hawk':return 'H';case 'dove':return 'D';case 'tft':return opponent??'D';case 'grim':return grudge?'H':'D';case 'random':return coin();case 'anti':return opponent?(opponent==='H'?'D':'H'):coin();case 'turn':return own&&own!==opponent?(own==='H'?'D':'H'):coin();default:throw Error('Unknown strategy');}
}
