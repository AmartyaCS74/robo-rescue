'use strict';
const E=window.Engine,D=window.ROBO_DATA,$=id=>document.getElementById(id);
const fmt=v=>Number(v).toLocaleString('en-US'),round=v=>Math.round(v*100)/100,percent=v=>Math.round(v/vmax*100),vmax=E.BATTERY_MAX;
const canvas=$('map'),ctx=canvas.getContext('2d'),chart=$('chart'),cg=chart.getContext('2d');
let level=0,spec=D.levels[0],env=E.env(spec),state=E.initial(env),turn=0,total=0,lastReward=null,done=false,running=false,timer=null,phase='Ready',path=[env.base],heading=1,lastDecision=null,logs=[],training=false,trainingToken=0;
const labs=D.levels.map((_,i)=>({q:{},visits:{},episodes:0,rng:E.seeded(4111+i),evaluation:null,history:[]}));
const colors={cyan:'#75e9d6',green:'#70d5a1',amber:'#f4bd64',fire:'#ef8651',blue:'#69c4fa'};
function line(c,x1,y1,x2,y2,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function rect(c,x,y,w,h,fill,stroke=null,r=0){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.2;c.stroke();}}
function cir(c,x,y,r,fill,stroke=null,width=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
function text(c,str,x,y,size,color,weight='600',align='center'){c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI",system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);}
const texture=Array.from({length:64},(_,i)=>{let rng=E.seeded(i*932+813);return Array.from({length:14},()=>[rng(),rng(),rng(),rng()]);});
function polygon(c,pts,fill,stroke=null,w=1){c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}}
function ground(x,y,tile,i){
 const k=100;let tone=tile==='#'?'#3c4448':i%2?'#343e43':'#374247';rect(ctx,x,y,k,k,tone);
 // Worn asphalt and fine tile boundaries make movement states explicit.
 for(const [a,b,c,d] of texture[i]){rect(ctx,x+a*94+2,y+b*94+2,1+c*4,1+d*3,c>.5?'#53606568':'#202b326e');}
 line(ctx,x+1,y+99,x+99,y+99,'#61707958');line(ctx,x+99,y+1,x+99,y+99,'#18262eaa');
 if(tile!=='#'){
  const near=env.neighbors[i];
  if(near[1]!==i&&near[3]!==i){line(ctx,x+4,y+50,x+19,y+50,'#969b8739',2);line(ctx,x+77,y+50,x+95,y+50,'#969b8739',2);}
  if(near[0]!==i&&near[2]!==i){line(ctx,x+50,y+4,x+50,y+20,'#969b8739',2);line(ctx,x+50,y+77,x+50,y+95,'#969b8739',2);}
  const [a,b,c,d]=texture[i][1];let xx=x+a*70+10,yy=y+b*70+8;line(ctx,xx,yy,xx+9,yy+4,'#151f26a8',1.5);line(ctx,xx+9,yy+4,xx+5,yy+14,'#151f26a8',1.5);line(ctx,xx+9,yy+4,xx+18,yy+7,'#151f26a8',1.5);
 }
}
function rubble(x,y,i){
 // Shadow, fractured concrete slabs, rebar, broken roof edges and scattered debris.
 rect(ctx,x+7,y+13,87,82,'#172229b0',null,4);
 polygon(ctx,[[x+8,y+6],[x+81,y+4],[x+88,y+12],[x+87,y+79],[x+9,y+84],[x+5,y+69]],'#727d7d','#a3a5a0');
 polygon(ctx,[[x+9,y+84],[x+87,y+79],[x+92,y+89],[x+13,y+94]],'#424b4f');
 polygon(ctx,[[x+87,y+12],[x+96,y+21],[x+92,y+89],[x+87,y+79]],'#343f45');
 polygon(ctx,[[x+12,y+10],[x+43,y+8],[x+39,y+30],[x+21,y+39],[x+9,y+29]],'#929a94','#545e5f');
 polygon(ctx,[[x+47,y+8],[x+81,y+9],[x+86,y+35],[x+63,y+32],[x+45,y+43],[x+36,y+28]],'#646f70','#495455');
 polygon(ctx,[[x+11,y+45],[x+27,y+36],[x+52,y+51],[x+47,y+79],[x+15,y+81]],'#878c87','#424e50');
 polygon(ctx,[[x+52,y+47],[x+84,y+39],[x+84,y+75],[x+58,y+81],[x+44,y+69]],'#a0a39a','#566161');
 line(ctx,x+18,y+20,x+35,y+28,'#3d4547',2);line(ctx,x+35,y+28,x+27,y+43,'#303a40',2);line(ctx,x+27,y+43,x+42,y+51,'#303a40',2);
 for(const [a,b,c,d] of texture[i]){let xx=x+6+a*88,yy=y+8+b*85;polygon(ctx,[[xx,yy],[xx+3+c*5,yy-2],[xx+6,yy+3+d*4],[xx-2,yy+4]],c>.6?'#aeb1a6':c>.3?'#596261':'#3e474c');}
 line(ctx,x+17,y+73,x+34,y+56,'#995f44',2);line(ctx,x+54,y+26,x+76,y+45,'#99694d',2);
}
function flame(x,y,t,i){
 const pulse=Math.sin(t/220+i)*3;
 let g=ctx.createRadialGradient(x+50,y+50,5,x+50,y+50,50);g.addColorStop(0,'#f87c26aa');g.addColorStop(.6,'#ed5a2233');g.addColorStop(1,'#cf432200');rect(ctx,x,y,100,100,g);
 rect(ctx,x+6,y+7,88,86,'#a747302b','#c15d38',6);
 for(let j=0;j<5;j++){let xx=x+27+j*12,yy=y+62+Math.sin(i+j)*5;polygon(ctx,[[xx-8,yy],[xx-4,yy-18],[xx+3,yy-12],[xx+8,yy-40+Math.sin(t/180+j)*7],[xx+16,yy-15],[xx+13,yy]],'#f36b30');polygon(ctx,[[xx-3,yy],[xx+4,yy-13],[xx+6,yy-4],[xx+9,yy-22+pulse],[xx+13,yy]],'#ffce63');}
 for(let j=0;j<4;j++){let yy=y+22-j*4+Math.sin(t/700+j)*5,xx=x+40+j*7;cir(ctx,xx,yy,7+j*3,'#242e35'+(j%2?'65':'80'));}
 text(ctx,'FIRE',x+50,y+83,11,'#ffd09e','800');
}
function base(x,y){
 rect(ctx,x+7,y+7,86,86,'#173d39','#5bbd95',7);
 for(let j=0;j<4;j++){line(ctx,x+10+j*20,y+10,x+25+j*20,y+10,'#80e8b6',3);line(ctx,x+10+j*20,y+90,x+25+j*20,y+90,'#80e8b6',3);}
 rect(ctx,x+18,y+21,64,48,'#1f5146','#a3f2cb',4);polygon(ctx,[[x+18,y+21],[x+50,y+12],[x+82,y+21],[x+50,y+38]],'#9fd9b6','#bce9cf');polygon(ctx,[[x+18,y+21],[x+50,y+38],[x+50,y+66],[x+18,y+53]],'#6aa77f');polygon(ctx,[[x+50,y+38],[x+82,y+21],[x+82,y+53],[x+50,y+66]],'#457e67');rect(ctx,x+38,y+35,22,23,'#d5f4dd',null,2);rect(ctx,x+47,y+39,5,15,'#408c67');rect(ctx,x+42,y+44,15,5,'#408c67');text(ctx,'BASE',x+50,y+81,12,'#b9fbe2','800');
}
function charge(x,y){
 rect(ctx,x+9,y+9,82,82,'#173447','#549ace',7);
 rect(ctx,x+25,y+22,50,55,'#14202a','#83d0ff',6);rect(ctx,x+32,y+28,36,28,'#203f54','#315c70',3);
 polygon(ctx,[[x+53,y+29],[x+41,y+44],[x+51,y+44],[x+45,y+57],[x+63,y+38],[x+52,y+38]],'#76d2ff');
 line(ctx,x+36,y+67,x+64,y+67,'#9bf6d5',3);text(ctx,'CHARGE',x+50,y+84,11,'#a5dbff','750');
}
function survivor(x,y,id,t){
 const pulse=(Math.sin(t/400)+1)/2;
 cir(ctx,x+50,y+48,30+pulse*4,'#efb54c19','#efbd63b0',2);cir(ctx,x+50,y+49,23,'#865d2c6b');
 // Stylized overhead person with orange high-visibility vest.
 cir(ctx,x+50,y+29,7.5,'#e9c0a1','#382e26',1.3);rect(ctx,x+41,y+37,18,23,'#e5a24a','#ffd88d',5);
 line(ctx,x+41,y+41,x+33,y+54,'#ddbd9b',5);line(ctx,x+59,y+41,x+68,y+52,'#ddbd9b',5);
 line(ctx,x+45,y+60,x+42,y+70,'#26343b',7);line(ctx,x+55,y+60,x+58,y+70,'#26343b',7);line(ctx,x+44,y+45,x+57,y+45,'#f7f0d0',3);
 rect(ctx,x+25,y+77,50,15,'#21232a','#d1a65a',3);text(ctx,'S'+id+' • SOS',x+50,y+84,10,'#ffd28b','800');
}
function robot(x,y,carry,t){
 // Compact tracked robot; top plate, camera, tracks, payload marker.
 const r=30;cir(ctx,x+50,y+51,39,'#36e3c51a','#67e4d1cf',2);
 ctx.save();ctx.translate(x+50,y+50);ctx.rotate(heading*Math.PI/2-Math.PI/2);
 rect(ctx,-28,-26,56,54,'#10191f8c',null,7);
 rect(ctx,-31,-22,14,46,'#151e25','#6d7b7b',4);rect(ctx,17,-22,14,46,'#151e25','#6d7b7b',4);
 for(let j=-17;j<=17;j+=8){line(ctx,-29,j,-19,j,'#65716d',2);line(ctx,19,j,29,j,'#65716d',2);}
 rect(ctx,-19,-25,38,49,'#cbd9d4','#f0f8ec',7);rect(ctx,-15,-19,30,36,'#718c8a','#a8cbc4',5);
 rect(ctx,-14,-13,28,23,'#e4eee7',null,5);rect(ctx,-12,-26,24,12,'#233a42','#8dd4ca',4);
 rect(ctx,-8,-23,16,5,'#58e3d1',null,3);rect(ctx,-10,13,20,5,'#f8b857',null,3);cir(ctx,0,1,5,'#1c4746');cir(ctx,0,1,2,'#74e5d0');
 ctx.restore();if(carry){cir(ctx,x+74,y+22,12,'#f5c46b','#402e15',2);text(ctx,'S'+carry,x+74,y+22,10,'#2a251f','900');}
}
function draw(now=0){
 const t=now;ctx.clearRect(0,0,800,800);
 for(let i=0;i<env.tiles.length;i++){let x=i%8*100,y=Math.floor(i/8)*100,c=env.tiles[i];ground(x,y,c,i);if(c==='#')rubble(x,y,i);else if(c==='F')flame(x,y,t,i);else if(c==='B')base(x,y);else if(c==='C')charge(x,y);}
 // Actual traveled path (not a planned route): dotted cyan track on traversable cells.
 if(path.length>1){ctx.save();ctx.globalAlpha=.5;ctx.setLineDash([6,9]);ctx.strokeStyle='#a1ffed';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();const route=path.slice(-20);route.forEach((p,i)=>{let x=p%8*100+50,y=Math.floor(p/8)*100+50;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.restore();}
 env.survivors.forEach((pos,i)=>{if(!(state[1]>>i&1)&&state[2]!==i+1)survivor(pos%8*100,Math.floor(pos/8)*100,i+1,t);});
 let p=state[0];robot(p%8*100,Math.floor(p/8)*100,state[2],t);
}
let lastFrame=0;
function anim(t){if(t-lastFrame>80){draw(t);lastFrame=t;}requestAnimationFrame(anim);}
requestAnimationFrame(anim);
function qSource(){return $('mode').value==='lab'?labs[level].q:spec.q;}
function visitSource(){return $('mode').value==='lab'?labs[level].visits:spec.visits;}
function addLog(msg,kind=''){logs.unshift({turn,msg,kind});logs=logs.slice(0,80);renderLog();}
function renderLog(){$('log').innerHTML=logs.map(x=>'<div class="log-item '+x.kind+'"><span>'+String(x.turn).padStart(2,'0')+'</span><p>'+x.msg+'</p></div>').join('');}
function render(){
 const [p,mask,carry,b]=state,n=mask.toString(2).replace(/0/g,'').length, pct=Math.round(b/18*100);
 $('coords').textContent='R'+(Math.floor(p/8)+1)+' · C'+(p%8+1);$('rescued').textContent=n;$('reward').textContent=total;$('remaining').textContent=E.LIMIT-turn;
 $('carrying').textContent=carry?'Survivor '+carry:'None';$('objective').textContent=carry?'Return to base':n===env.survivors.length?'All safe':'Locate survivors';
 $('people').innerHTML=env.survivors.map((_,i)=>'<span class="person-dot'+(mask>>i&1?' saved':'')+'">'+(mask>>i&1?'✓':i+1)+'</span>').join('');
 $('battery').textContent=pct+'%';$('battery-meter').style.width=pct+'%';$('battery-meter').classList.toggle('low',b<=6);
 $('battery-hint').textContent=b<=6?'Low battery — reach a charging station or base.':'Charging stations and base replenish power. Fire consumes extra energy.';
 $('last-reward').textContent=lastReward===null?'Awaiting action':(lastReward>0?'+':'')+lastReward+' last action';$('last-reward').style.color=lastReward>0?'#75e9d6':lastReward<0?'#ff9b92':'';
 $('mission-state').innerHTML='<i></i>'+phase;$('mission-state').classList.toggle('failed',done&&mask!==env.all);
 $('phase').textContent=done?(mask===env.all?'Complete':'Terminated'):running?'In progress':turn?'Paused / ready':'Standby';
 const manual=$('mode').value==='manual';$('manual').hidden=!manual;$('start').hidden=manual;$('step').hidden=manual;
 $('start').disabled=done||training;$('step').disabled=done||running||training;$('start').textContent=running?'Ⅱ Pause AI':'▶ Start AI';
 $('mode').disabled=running||training;$('mission').disabled=running||training;$('energy').disabled=running||training;
 $('manual').querySelectorAll('button').forEach(b=>b.disabled=done||training);
 $('agent-label').textContent=manual?'Manual':$('mode').value==='random'?'Random':$('mode').value==='lab'?'Lab Q-table':'Q-Learning';
 $('end-overlay').hidden=!done;if(done){let ok=mask===env.all;$('end-icon').textContent=ok?'✓':'!';$('end-icon').style.background=ok?'#20534c':'#673c36';$('end-icon').style.color=ok?'#75e9d6':'#ffc09d';$('end-title').textContent=ok?'Mission accomplished':'Mission ended';$('end-copy').textContent=n+' / '+env.survivors.length+' survivors evacuated in '+turn+' moves. Total reward: '+total+'.';}
 showQ();
}
function showQ(){
 const manual=$('mode').value==='manual',random=$('mode').value==='random';
 let st=lastDecision?lastDecision.s:state,q=lastDecision?lastDecision.values:E.values(qSource(),st),chosen=lastDecision?lastDecision.a:null,vis=visitSource()[E.key(st)]||0;
 $('decision').textContent=chosen===null?'—':E.NAMES[chosen];$('visits').textContent=random||manual?'—':fmt(vis);
 $('state-info').textContent='State ('+st.join(', ')+') · position, rescued mask, passenger, battery';
 let max=Math.max(1,...q.map(Math.abs));$('qvalues').innerHTML=q.map((v,i)=>'<div class="qrow'+(i===chosen?' selected':'')+'"><span>'+E.NAMES[i]+'</span><div class="qtrack"><div class="qfill '+(v<0?'negativebar':'')+'" style="width:'+Math.max(2,Math.abs(v)/max*100)+'%"></div></div><b>'+v.toFixed(1)+'</b></div>').join('');
 $('explain').textContent=random?'Random agent selects uniformly from four directional actions. Shown Q-values are the trained model for comparison.':manual?'Manual actions use your input. Q-values for that state are shown from the trained model.':chosen===null?'Q-values estimate future discounted reward. The greedy agent selects the highest value.':vis===0?'Unvisited state: Q-values default to zero. Ties resolve in North, East, South, West order.':'AI selects the highest learned Q-value; positive reward reflects future rescue success, not only the next move.';
}
function stop(){running=false;if(timer!==null){clearTimeout(timer);timer=null;}}
function reset(){
 stop();state=E.initial(env,Number($('energy').value));turn=0;total=0;lastReward=null;done=false;phase='Ready';path=[env.base];heading=1;lastDecision=null;logs=[];
 addLog('Robot ready at evacuation base.');render();
}
function execute(a){
 if(done||training)return;
 let old=state,values=E.values(qSource(),old).slice();lastDecision={s:old,values,a};
 let result=E.step(env,state,a);turn++;if(turn>=E.LIMIT&&!result.done){result.r-=35;result.done=true;result.event+='; Step limit';}
 state=result.s;lastReward=result.r;total+=result.r;done=result.done;heading=a;if(path.at(-1)!==state[0])path.push(state[0]);
 let kind=lastReward>0?'good':lastReward<-5?'bad':'';
 addLog(E.NAMES[a]+' · '+result.event+' · '+(lastReward>0?'+':'')+lastReward,kind);
 if(done){stop();phase=state[1]===env.all?'Rescue complete':'Mission ended';}else phase=running?'Active':'Ready';
 render();
}
function aiMove(){const q=qSource(),mode=$('mode').value,a=mode==='random'?Math.floor(Math.random()*4):E.greedy(E.values(q,state));execute(a);}
function tick(){if(!running||done)return;aiMove();if(running&&!done)timer=setTimeout(tick,Number($('speed').value));}
$('start').onclick=()=>{if(running){stop();phase='Paused';render();}else if(!done&&!training){running=true;phase='Active';render();tick();}};
$('step').onclick=()=>{if(!running&&!done&&!training)aiMove();};
$('restart').onclick=reset;$('retry').onclick=reset;$('clear').onclick=()=>{logs=[];renderLog();};
$('mode').onchange=reset;$('energy').onchange=reset;
$('mission').onchange=()=>{level=Number($('mission').value);spec=D.levels[level];env=E.env(spec);$('map-title').textContent=spec.name;$('map-description').textContent=spec.description;document.querySelector('.map-overlay span').textContent='SECTOR 0'+(level+1);reset();showTraining();showLab();};
document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>execute(Number(b.dataset.move)));
document.addEventListener('keydown',e=>{if($('mode').value!=='manual'||done||training||e.target.matches('select,button,input,textarea'))return;const key=e.key.toLowerCase(),a={arrowup:0,w:0,arrowright:1,d:1,arrowdown:2,s:2,arrowleft:3,a:3}[key];if(a!==undefined){e.preventDefault();execute(a);}});
canvas.addEventListener('click',e=>{if($('mode').value!=='manual'||done||training)return;const r=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8),p=y*8+x;let i=env.neighbors[state[0]].findIndex(n=>n===p&&n!==state[0]);if(i>=0)execute(i);});
function showTraining(){
 $('episodes').textContent=fmt(spec.episodes);$('learned').textContent=fmt(spec.states);$('updates').textContent=fmt(spec.updates);
 $('compare').innerHTML=[['Trained Q-Learning',spec.trained,''],['Random baseline',spec.baseline,'random']].map(([name,record,cls])=>'<div class="compare-row '+cls+'"><div class="r"><b>'+name+'</b><strong>'+record.success_rate+'%</strong></div><div class="meter"><div class="'+(cls?'random-fill':'')+'" style="width:'+record.success_rate+'%"></div></div><p class="eval-detail">'+record.successes+'/'+record.n+' successful · mean reward '+record.mean_reward+'<br>Mean rescued '+record.mean_rescued+' / 2'+(record.mean_steps_success!==null?' · '+record.mean_steps_success+' moves on success':'')+'</p></div>').join('');
 drawChart();
}
function drawChart(){
 const w=760,h=230,metric=$('chart-metric').value,history=spec.history,values=history.map(x=>x[metric]),left=62,right=24,top=18,bottom=45;
 let lo=metric==='success_rate'?0:Math.floor(Math.min(...values)/100)*100,hi=metric==='success_rate'?100:Math.ceil(Math.max(...values)/100)*100;if(hi===lo)hi=lo+1;
 cg.clearRect(0,0,w,h);rect(cg,0,0,w,h,'#101c26');const xx=i=>left+i*(w-left-right)/(history.length-1),yy=v=>top+(hi-v)/(hi-lo)*(h-top-bottom);
 for(let j=0;j<=4;j++){let v=lo+(hi-lo)*j/4,y=yy(v);line(cg,left,y,w-right,y,'#2b3d49');text(cg,Math.round(v)+(metric==='success_rate'?'%':''),left-10,y,12,'#a0b1ba','500','right');}
 const y0=yy(Math.max(lo,Math.min(0,hi)));let g=cg.createLinearGradient(0,top,0,h-bottom);g.addColorStop(0,'#75e9d643');g.addColorStop(1,'#75e9d605');
 cg.beginPath();cg.moveTo(xx(0),y0);values.forEach((v,i)=>cg.lineTo(xx(i),yy(v)));cg.lineTo(xx(values.length-1),y0);cg.closePath();cg.fillStyle=g;cg.fill();
 cg.beginPath();values.forEach((v,i)=>i?cg.lineTo(xx(i),yy(v)):cg.moveTo(xx(i),yy(v)));cg.strokeStyle='#75e9d6';cg.lineWidth=3;cg.stroke();
 values.forEach((v,i)=>{cir(cg,xx(i),yy(v),4,'#75e9d6','#17373b',1);let n=history[i].episode;text(cg,n>=1000?n/1000+'k':n,xx(i),h-28,11,'#a0b1ba','500');});
 text(cg,'Episode',w/2,h-9,10,'#91a6b0','500');
}
$('chart-metric').onchange=drawChart;
function showLab(progress=null){
 const l=labs[level],n=Object.keys(l.q).length,e=l.evaluation;
 $('lab-status').textContent='Lab agent: '+fmt(l.episodes)+' episodes · '+fmt(n)+' states'+(e?' · '+e.successes+'/'+e.n+' successful validation missions · mean reward '+e.mean_reward.toFixed(1):'. Select the lab agent in Control mode to try it.');
 if(progress!==null)$('lab-bar').style.width=progress+'%';else $('lab-bar').style.width=l.episodes?'100%':'0%';
 $('train').textContent=training?'Training…':'Train agent';$('train').disabled=training;$('lab-reset').disabled=training;$('batch').disabled=training;
}
$('train').onclick=()=>{
 if(training)return;stop();training=true;const l=labs[level],count=Number($('batch').value),start=l.episodes,token=++trainingToken;phase='Training lab';render();showLab(0);
 function batch(){
  if(token!==trainingToken)return;let limit=Math.min(start+count,l.episodes+120);
  while(l.episodes<limit){let local=l.episodes-start+1,eps=Math.max(.08,1-.92*local/(count*.8));E.episode(env,l.q,l.visits,l.rng,12+Math.floor(l.rng()*7),eps,true);l.episodes++;}
  showLab(100*(l.episodes-start)/count);
  if(l.episodes<start+count){setTimeout(batch,0);}else{l.evaluation=E.evaluate(env,l.q);l.history.push({episodes:l.episodes,...l.evaluation});training=false;phase='Ready';showLab(100);render();addLog('Lab training finished: '+fmt(l.episodes)+' total episodes.','good');}
 }
 setTimeout(batch,0);
};
$('lab-reset').onclick=()=>{labs[level]={q:{},visits:{},episodes:0,rng:E.seeded(4111+level),evaluation:null,history:[]};showLab(0);showQ();};
reset();showTraining();showLab();
