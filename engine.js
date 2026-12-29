'use strict';
/* Original environment and browser Q-learning lab. Mirrors agent.py. */
(function(root){
const BATTERY_MAX=18,LIMIT=100,ALPHA=.22,GAMMA=.96,NAMES=['North','East','South','West'];
function env(spec){
 const tiles=spec.grid.join(''),w=spec.grid[0].length,h=spec.grid.length,base=tiles.indexOf('B'),survivors=[],charges=[];
 [...tiles].forEach((c,i)=>{if(c==='V')survivors.push(i);if(c==='C')charges.push(i);});
 const neighbors=Array.from({length:tiles.length},(_,i)=>{let y=Math.floor(i/w),x=i%w;return [[y-1,x],[y,x+1],[y+1,x],[y,x-1]].map(([yy,xx])=>yy>=0&&yy<h&&xx>=0&&xx<w&&tiles[yy*w+xx]!=='#'?yy*w+xx:i);});
 return {tiles,w,h,base,survivors,charges,neighbors,all:(1<<survivors.length)-1};
}
const initial=(e,b=18)=>[e.base,0,0,b];
const key=s=>s.join(',');
function step(e,s,a){
 let [pos,mask,carry,battery]=s,nxt=e.neighbors[pos][a],reward=-1,events=[];battery--;
 if(nxt===pos){reward-=6;events.push('Blocked by rubble or boundary');}
 else{pos=nxt;if(e.tiles[pos]==='F'){battery-=2;reward-=14;events.push('Fire: extra battery and reward loss');}}
 if(battery<=0)return {s:[pos,mask,carry,0],r:reward-65,done:true,event:'Battery depleted'};
 if(e.charges.includes(pos)||pos===e.base){if(battery<=6){reward+=3;events.push('Low battery recharged');}else if(battery<18)events.push('Battery recharged');battery=18;}
 if(!carry&&e.survivors.includes(pos)){let idx=e.survivors.indexOf(pos);if(!(mask>>idx&1)){carry=idx+1;reward+=12;events.push('Survivor '+carry+' picked up');}}
 if(pos===e.base&&carry){mask|=1<<(carry-1);events.push('Survivor '+carry+' evacuated');carry=0;reward+=65;}
 let done=mask===e.all;if(done){reward+=80;events.push('Mission accomplished');}
 return {s:[pos,mask,carry,battery],r:reward,done,event:events.join('; ')||'Moved'};
}
function seeded(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const values=(q,s)=>q[key(s)]||[0,0,0,0];
function greedy(v){let a=0;for(let i=1;i<4;i++)if(v[i]>v[a]+1e-10)a=i;return a;}
function action(q,s,rng,eps=0){if(eps&&rng()<eps)return Math.floor(rng()*4);const v=values(q,s);if(!eps)return greedy(v);let m=Math.max(...v),ties=v.map((x,i)=>Math.abs(x-m)<1e-10?i:-1).filter(i=>i>=0);return ties[Math.floor(rng()*ties.length)];}
function episode(e,q,visits,rng,b,eps=0,train=false,random=false){
 let s=initial(e,b),total=0,steps=0,done=false;
 for(steps=1;steps<=LIMIT;steps++){let a=random?Math.floor(rng()*4):action(q,s,rng,eps),r=step(e,s,a);
 if(steps===LIMIT&&!r.done){r.r-=35;r.done=true;}
 if(train){let k=key(s),row=q[k]||(q[k]=[0,0,0,0]),target=r.r+(r.done?0:GAMMA*Math.max(...values(q,r.s)));row[a]+=ALPHA*(target-row[a]);visits[k]=(visits[k]||0)+1;}
 total+=r.r;s=r.s;done=r.done;if(done)break;
 }return {success:s[1]===e.all,reward:total,steps};
}
function evaluate(e,q,n=42){let rng=seeded(9299),wins=0,rew=0;for(let i=0;i<n;i++){let r=episode(e,q,{},rng,12+Math.floor(rng()*7));wins+=r.success;rew+=r.reward;}return{successes:wins,n,success_rate:100*wins/n,mean_reward:rew/n};}
const api={BATTERY_MAX,LIMIT,ALPHA,GAMMA,NAMES,env,initial,step,key,seeded,values,greedy,action,episode,evaluate};
if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(typeof window!=='undefined'?window:globalThis);
