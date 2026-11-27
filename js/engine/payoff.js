export const DEFAULT_PAYOFF={hh:-4,hd:8,dh:0,dd:3};
export function chicken(p){return Object.values(p).every(Number.isFinite)&&p.hd>p.dd&&p.dd>p.dh&&p.dh>p.hh;}
export function payoff(a,b,p=DEFAULT_PAYOFF){return a==='H'?(b==='H'?p.hh:p.hd):(b==='H'?p.dh:p.dd);}
export function equilibrium(p=DEFAULT_PAYOFF,N=50){const d=p.hd-p.hh+p.dh-p.dd;return {p:(p.hd-p.dd)/d,h:((p.hd-p.dd)*N+p.dd-p.hh)/d};}
