'use strict';
const E=window.Engine,D=window.ROBO_DATA,$=id=>document.getElementById(id);
const fmt=v=>Number(v).toLocaleString('en-US'),round=v=>Math.round(v*100)/100,percent=v=>Math.round(v/vmax*100),vmax=E.BATTERY_MAX;
const canvas=$('map'),ctx=canvas.getContext('2d'),chart=$('chart'),cg=chart.getContext('2d');
let level=0,spec=D.levels[0],env=E.env(spec),state=E.initial(env),turn=0,total=0,lastReward=null,done=false,running=false,timer=null,phase='Ready',path=[env.base],heading=1,lastDecision=null,logs=[],training=false,trainingToken=0;
let raceEnabled=false,rival=null,routeOn=false,moveAnim=null,noticeUntil=0;
const countSaved=mask=>mask.toString(2).replace(/0/g,'').length;
const labs=D.levels.map((_,i)=>({q:{},visits:{},episodes:0,rng:E.seeded(4111+i),evaluation:null,history:[]}));
const colors={cyan:'#75e9d6',green:'#70d5a1',amber:'#f4bd64',fire:'#ef8651',blue:'#69c4fa'};
function line(c,x1,y1,x2,y2,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function rect(c,x,y,w,h,fill,stroke=null,r=0){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.2;c.stroke();}}
function cir(c,x,y,r,fill,stroke=null,width=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
function text(c,str,x,y,size,color,weight='600',align='center'){c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI",system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);}
const texture=Array.from({length:64},(_,i)=>{let rng=E.seeded(i*932+813);return Array.from({length:14},()=>[rng(),rng(),rng(),rng()]);});
function polygon(c,pts,fill,stroke=null,w=1){c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}}
function ground(x,y,tile,i){
 const k=100;let tone=level===2?(tile==='#'?'#252f40':i%2?'#15263d':'#1c2c44'):(tile==='#'?'#3c4448':i%2?'#343e43':'#374247');rect(ctx,x,y,k,k,tone);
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
function drawTrail(points,color,dash,width=3){
 if(points.length<2)return;ctx.save();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();points.forEach((p,i)=>{const x=p%8*100+50,y=Math.floor(p/8)*100+50;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.restore();
}
function routeHint(){
 let st=state,route=[st[0]],seen=new Set();
 for(let j=0;j<10;j++){let k=E.key(st);if(seen.has(k))break;seen.add(k);let r=E.step(env,st,E.greedy(E.values(spec.q,st)));st=r.s;route.push(st[0]);if(r.done)break;}return route;
}
function draw(now=0){
 const t=now;ctx.clearRect(0,0,800,800);
 for(let i=0;i<env.tiles.length;i++){let x=i%8*100,y=Math.floor(i/8)*100,c=env.tiles[i];ground(x,y,c,i);if(c==='#')rubble(x,y,i);else if(c==='F')flame(x,y,t,i);else if(c==='B')base(x,y);else if(c==='C')charge(x,y);}
 if(level===2){let g=ctx.createRadialGradient(400,400,100,400,400,580);g.addColorStop(0,'#070d2400');g.addColorStop(1,'#050b2688');rect(ctx,0,0,800,800,g);}
 if(routeOn&&!done)drawTrail(routeHint(),'#ffd575ec',[10,8],5);
 if(rival){drawTrail(rival.trail.slice(-20),'#ba95ffb0',[4,8],4);let q=rival.s[0],x=q%8*100+50,y=Math.floor(q/8)*100+50;cir(ctx,x,y,36,'#a280f533','#bd9bff',3);rect(ctx,x-24,y-13,48,26,'#28213d','#ba95ff',5);text(ctx,'AI',x,y,15,'#e7d8ff','900');}
 // Actual traveled path (not a planned route): dotted cyan track on traversable cells.
 if(path.length>1){ctx.save();ctx.globalAlpha=.5;ctx.setLineDash([6,9]);ctx.strokeStyle='#a1ffed';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();const route=path.slice(-20);route.forEach((p,i)=>{let x=p%8*100+50,y=Math.floor(p/8)*100+50;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.restore();}
 env.survivors.forEach((pos,i)=>{if(!(state[1]>>i&1)&&state[2]!==i+1)survivor(pos%8*100,Math.floor(pos/8)*100,i+1,t);});
 let p=state[0],x=p%8*100,y=Math.floor(p/8)*100;
 if(moveAnim){let a=Math.min(1,Math.max(0,(now-moveAnim.start)/moveAnim.duration)),f=a*a*(3-2*a);x=moveAnim.x+(x-moveAnim.x)*f;y=moveAnim.y+(y-moveAnim.y)*f;if(a>=1)moveAnim=null;}
 if(level===2){let glow=ctx.createRadialGradient(x+50,y+50,5,x+50,y+50,150);glow.addColorStop(0,'#8fe9ff38');glow.addColorStop(1,'#8fe9ff00');rect(ctx,x-110,y-110,320,320,glow);}
 cir(ctx,x+50,y+50,43+Math.sin(t/230)*4,'#00000000','#80f5db55',2);robot(x,y,state[2],t);
 if(now>noticeUntil)$('live-event').hidden=true;
}
let lastFrame=0;
function anim(t){if(!$('view-play').hidden&&t-lastFrame>33){draw(t);lastFrame=t;}requestAnimationFrame(anim);}
requestAnimationFrame(anim);
function qSource(){return $('mode').value==='lab'?labs[level].q:spec.q;}
function visitSource(){return $('mode').value==='lab'?labs[level].visits:spec.visits;}
function addLog(msg,kind=''){logs.unshift({turn,msg,kind});logs=logs.slice(0,80);renderLog();}
function renderLog(){$('log').innerHTML=logs.map(x=>'<div class="log-item '+x.kind+'"><span>'+String(x.turn).padStart(2,'0')+'</span><p>'+x.msg+'</p></div>').join('');}
function raceText(){
 if(!rival)return '';
 let youWin=state[1]===env.all,aiWin=rival.s[1]===env.all;
 if(youWin&&aiWin)return turn===rival.moves?'Tie — both rescued everyone in the same moves.':turn<rival.moves?'You win!':'AI wins — it finished first.';
 if(youWin)return 'You win! Everyone evacuated.';
 if(aiWin)return 'AI wins — it finished in '+rival.moves+' moves.';
 if(done)return rival.done?'Both missions ended without a full rescue.':'Your mission ended; AI rescued '+countSaved(rival.s[1])+' so far.';
 if(rival.done)return 'AI mission ended. Finish your rescue to win!';
 return turn?'Rescue race in progress.':'Both robots ready.';
}
function renderRace(){
 $('race-panel').hidden=!raceEnabled;
 $('challenge').textContent=raceEnabled?'Exit challenge':'⚑ Challenge AI';
 $('challenge').setAttribute('aria-pressed',String(raceEnabled));
 $('route-toggle').setAttribute('aria-pressed',String(routeOn));$('route-toggle').textContent=routeOn?'Hide route':'Route hint';
 $('route-toggle').disabled=raceEnabled||training;$('challenge').disabled=running||training;
 $('briefing-text').textContent=raceEnabled?'Your robot is cyan. Rival is purple. Use arrow keys / WASD.':routeOn?'Amber dashed line: next 10 actions of the trained policy.':level===2?'Blackout mission: emergency lights are active. Rescue both survivors.':'Start the trained agent or challenge it in manual mode.';
 if(!rival)return;
 $('you-race').textContent=countSaved(state[1])+' / 2';$('ai-race').textContent=countSaved(rival.s[1])+' / 2';
 $('you-score').textContent=turn+' moves · '+total+' reward';$('ai-score').textContent=rival.moves+' moves · '+rival.reward+' reward';$('race-status').textContent=raceText();
}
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
 $('start').disabled=done||training;$('step').disabled=done||running||training;$('start').textContent=running?'Pause':'Start';
 $('mode').disabled=running||training;$('mission').disabled=running||training;$('energy').disabled=running||training;
 $('manual').querySelectorAll('button').forEach(b=>b.disabled=done||training);
 $('agent-label').textContent=manual?'Manual':$('mode').value==='random'?'Random':$('mode').value==='lab'?'Lab Q-table':'Q-Learning';
 $('end-overlay').hidden=!done;if(done){let ok=mask===env.all;$('end-icon').textContent=ok?'✓':'!';$('end-icon').style.background=ok?'#20534c':'#673c36';$('end-icon').style.color=ok?'#75e9d6':'#ffc09d';$('end-title').textContent=ok?'Mission accomplished':'Mission ended';$('end-copy').textContent=n+' / '+env.survivors.length+' survivors evacuated in '+turn+ ' moves. Total reward: '+total+'.'+(rival?' '+raceText():'');}
 renderRace();showQ();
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
 moveAnim=null;noticeUntil=0;
 rival=raceEnabled?{s:E.initial(env,Number($('energy').value)),moves:0,reward:0,done:false,trail:[env.base]}:null;
 addLog('Robot ready at evacuation base.');render();
}
function execute(a){
 if(done||training)return;
 let old=state,values=E.values(qSource(),old).slice();lastDecision={s:old,values,a};
 let result=E.step(env,state,a);turn++;if(turn>=E.LIMIT&&!result.done){result.r-=35;result.done=true;result.event+='; Step limit';}
 if(rival&&!rival.done){let rr=E.step(env,rival.s,E.greedy(E.values(spec.q,rival.s)));rival.moves++;if(rival.moves>=E.LIMIT&&!rr.done){rr.r-=35;rr.done=true;}rival.s=rr.s;rival.reward+=rr.r;rival.done=rr.done;if(rival.trail.at(-1)!==rr.s[0])rival.trail.push(rr.s[0]);}
 if(old[0]!==result.s[0])moveAnim={x:old[0]%8*100,y:Math.floor(old[0]/8)*100,start:performance.now(),duration:running?Math.min(180,Number($('speed').value)*.8):140};
 if(result.event.includes('picked up')||result.event.includes('evacuated')||result.event.includes('Fire')||result.event.includes('depleted')||result.event.includes('Low battery recharged')){
  $('live-event').textContent=result.event.split('; ').join(' · ');$('live-event').classList.toggle('danger',result.r<0);$('live-event').hidden=false;noticeUntil=performance.now()+1900;
 }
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
$('mode').onchange=()=>{raceEnabled=false;reset();};$('energy').onchange=reset;
$('challenge').onclick=()=>{raceEnabled=!raceEnabled;routeOn=false;$('mode').value=raceEnabled?'manual':'trained';reset();if(raceEnabled)canvas.focus({preventScroll:true});};
$('route-toggle').onclick=()=>{if(!raceEnabled){routeOn=!routeOn;render();}};
$('mission').onchange=()=>{level=Number($('mission').value);spec=D.levels[level];env=E.env(spec);$('map-title').textContent=spec.name;$('map-description').textContent=spec.description;document.querySelector('.map-overlay span').textContent='SECTOR 0'+(level+1);reset();showTraining();showLab();};
document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>execute(Number(b.dataset.move)));
document.addEventListener('keydown',e=>{if($('view-play').hidden||$('mode').value!=='manual'||done||training||e.target.matches('select,input,textarea'))return;const key=e.key.toLowerCase(),a={arrowup:0,w:0,arrowright:1,d:1,arrowdown:2,s:2,arrowleft:3,a:3}[key];if(a!==undefined){e.preventDefault();execute(a);}});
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

// Single-file-friendly screen navigation. Mission and learned state stay in memory.
const screenNames=['home','missions','play','training','results','guide'];
let currentScreen='home';
const missionPickers=[...document.querySelectorAll('[data-level-picker]')];
function syncMissionPickers(){
  missionPickers.forEach(el=>{el.value=String(level);el.disabled=running||training;});
  const lab=labs[level];
  $('play-lab').disabled=training||lab.episodes===0;
  document.querySelectorAll('[data-launch]').forEach(b=>b.disabled=training);
}
const originalMissionChange=$('mission').onchange;
$('mission').onchange=()=>{if(training){$('mission').value=String(level);return;}originalMissionChange();syncMissionPickers();};
missionPickers.forEach(el=>el.addEventListener('change',()=>{$('mission').value=el.value;$('mission').onchange();}));
const oldRender=render;
render=function(){oldRender();syncMissionPickers();};
const oldShowLab=showLab;
showLab=function(progress=null){oldShowLab(progress);syncMissionPickers();};
function showScreen(){
  const requested=location.hash.slice(1).toLowerCase();
  const next=screenNames.includes(requested)?requested:'home';
  if(next!=='play'&&running){stop();phase='Paused';render();}
  currentScreen=next;
  document.querySelectorAll('[data-screen]').forEach(el=>el.hidden=el.dataset.screen!==next);
  document.querySelectorAll('[data-nav]').forEach(a=>{const active=a.dataset.nav===next;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  if(next==='training')drawChart();
  syncMissionPickers();
  window.scrollTo(0,0);
}
function navigate(name){if(location.hash==='#'+name)showScreen();else location.hash=name;}
function launchMission(n,mode='trained'){
 if(training)return;
 stop();raceEnabled=false;routeOn=false;$('mode').value=mode;$('mission').value=String(n);$('mission').onchange();navigate('play');
}
const terrainNames={'#':'rubble','B':'base','C':'charger','V':'survivor','F':'fire','.':'road'};
function populateMiniMap(el,mission){
 const chars=mission.grid.join('');let survivor=0;
 el.innerHTML=[...chars].map((ch,i)=>{
  const symbol=ch==='B'?'✚':ch==='C'?'ϟ':ch==='V'?'SOS':ch==='F'?'▲':'';
  const subtitle=ch==='V'?' data-survivor="'+(++survivor)+'"':'';
  return '<span class="mini-tile tile-'+terrainNames[ch]+'"'+subtitle+' style="--tile-index:'+i+'"><b>'+symbol+'</b></span>';
 }).join('');
}
function missionCards(target,full){
 const types=['Earthquake · Residential','Earthquake · Industrial','Blackout · Night rescue'];
 target.innerHTML=D.levels.map((m,i)=>'<article class="mission-card mission-'+i+'"><div class="mission-preview"><div class="preview-label"><span>SECTOR 0'+(i+1)+'</span><span>'+types[i].split(' · ')[0]+'</span></div><div class="mini-map" data-mini="'+i+'" aria-hidden="true"></div><div class="preview-bottom"><span>2 SOS SIGNALS</span><span>8 × 8 GRID</span></div></div><div class="mission-body"><div class="mission-meta">'+types[i]+'</div><h3>'+m.name+'</h3><p>'+m.description.replace(' Find both SOS beacons using the robot camera.','')+'</p>'+(full?'<div class="mission-details"><span>Battery <b>18 units</b></span><span>Move limit <b>100</b></span></div>':'')+'<button class="primary mission-launch" data-launch="'+i+'">Deploy <span>→</span></button></div></article>').join('');
 target.querySelectorAll('[data-mini]').forEach(el=>populateMiniMap(el,D.levels[Number(el.dataset.mini)]));
 target.querySelectorAll('[data-launch]').forEach(b=>b.addEventListener('click',()=>launchMission(Number(b.dataset.launch))));
}
populateMiniMap($('hero-minimap'),D.levels[0]);missionCards($('home-missions'),false);missionCards($('mission-list'),true);
$('home-mission-count').textContent=D.levels.length;$('home-episodes').textContent=fmt(D.levels.reduce((n,m)=>n+m.episodes,0));
const totalSuccess=D.levels.reduce((n,m)=>n+m.trained.successes,0),totalTests=D.levels.reduce((n,m)=>n+m.trained.n,0),randomSuccess=D.levels.reduce((n,m)=>n+m.baseline.successes,0);
$('results-overview').innerHTML='<div class="result-stat"><small>Trained success rate</small><strong>'+Math.round(totalSuccess/totalTests*100)+'%</strong><p>'+totalSuccess+' / '+totalTests+' successful trials</p></div><div class="result-stat"><small>Random success rate</small><strong class="loss">'+Math.round(randomSuccess/totalTests*100)+'%</strong><p>'+randomSuccess+' / '+totalTests+' successful trials</p></div><div class="result-stat"><small>Training episodes</small><strong>'+fmt(D.levels.reduce((n,l)=>n+l.episodes,0))+'</strong><p>'+D.levels.length+' separate Q-tables</p></div>';
$('results-rows').innerHTML=D.levels.map(m=>'<tr><td>'+m.name+'</td><td class="success">'+m.trained.success_rate+'%</td><td>'+m.baseline.success_rate+'%</td><td>'+m.trained.mean_reward.toFixed(2)+'</td><td>'+m.trained.mean_steps_success.toFixed(2)+'</td></tr>').join('');
$('play-lab').onclick=()=>{if(!training&&labs[level].episodes>0)launchMission(level,'lab');};
window.addEventListener('hashchange',showScreen);
try{let url=new URL(location.href);let changed=false;for(const key of [...url.searchParams.keys()]){if(key.startsWith('utm_')){url.searchParams.delete(key);changed=true;}}if(changed)history.replaceState(null,'',url.href);}catch{}
if(location.protocol==='file:'){document.querySelector('.source-link').hidden=true;}
showScreen();
