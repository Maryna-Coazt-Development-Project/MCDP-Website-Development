(()=>{'use strict';
const $=id=>document.getElementById(id),canvas=$('battlefield');
if(!canvas||!canvas.getContext)return;
const ctx=canvas.getContext('2d'),W=900,H=540,C=45;
const route=[[-1,5],[3,5],[3,2],[7,2],[7,8],[11,8],[11,4],[15,4],[15,6],[19,6]];
const towerDefs={
 guard:{name:'Guard Tower',role:'Balanced defence',cost:60,range:145,rate:.78,damage:15,color:'#62c9d5',desc:'A reliable tower for everyday defense.'},
 cannon:{name:'Cannon Tower',role:'Splash damage',cost:95,range:125,rate:1.5,damage:34,color:'#e6a35b',splash:58,desc:'Heavy shells damage several enemies close together.'},
 sniper:{name:'Sniper Tower',role:'Long-range damage',cost:110,range:230,rate:1.8,damage:58,color:'#9ab8db',desc:'Attacks one enemy from a long distance.'},
 frost:{name:'Frost Tower',role:'Slow enemies',cost:85,range:132,rate:1.1,damage:7,color:'#70d9ed',slow:true,desc:'Deals light damage and slows enemies down.'},
 laser:{name:'Laser Tower',role:'Fast attack',cost:130,range:158,rate:.22,damage:9,color:'#d58be8',desc:'Fires quick energy pulses at nearby enemies.'}
};
const enemyDefs={
 scout:{hp:42,speed:48,reward:12,r:10,color:'#df8276',name:'Scout'},
 runner:{hp:28,speed:76,reward:10,r:9,color:'#d9d978',name:'Runner'},
 armored:{hp:115,speed:29,reward:22,r:13,color:'#d6a85f',name:'Armored'},
 brute:{hp:330,speed:22,reward:65,r:16,color:'#c66e72',name:'Brute'},
 boss:{hp:760,speed:16,reward:150,r:21,color:'#d68a55',name:'COMMANDER'}
};
const difficulty={easy:{hp:.78,speed:.86,reward:1.2},normal:{hp:1,speed:1,reward:1},hard:{hp:1.42,speed:1.15,reward:.9}};
let towers=[],enemies=[],beams=[],queue=[],selectedType='guard',selectedTower=null;
let credits=180,baseHP=20,wave=0,eliminations=0,level=1,unlocked=1,best=0;
let active=false,paused=false,spawning=false,ended=false,speed=1,spawnTimer=0,spawned=0,waveSize=0,lastFrame=0,uiTimer=0,tutorialSeen=false;
let pointer={x:0,y:0,inside:false},soundOn=false,audio=null;
try{const save=JSON.parse(localStorage.getItem('mcdp-defenze-save')||'{}');unlocked=Math.max(1,Math.min(10,save.unlocked||1));best=save.best||0;tutorialSeen=!!save.tutorialSeen}catch(e){}
const pathLength=route.slice(1).reduce((sum,p,i)=>sum+Math.hypot((p[0]-route[i][0])*C,(p[1]-route[i][1])*C),0);
function saveProgress(){try{localStorage.setItem('mcdp-defenze-save',JSON.stringify({unlocked,best,tutorialSeen}))}catch(e){}}
function pointAt(distance){let d=distance;for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],len=Math.hypot((b[0]-a[0])*C,(b[1]-a[1])*C);if(d<=len){const t=len?d/len:0;return{x:(a[0]+(b[0]-a[0])*t)*C+C/2,y:(a[1]+(b[1]-a[1])*t)*C+C/2}}d-=len}const p=route[route.length-1];return{x:p[0]*C+C/2,y:p[1]*C+C/2}}
function sound(freq=520,duration=.07){if(!soundOn)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=audio||new AC();if(audio.state==='suspended')audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.045,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration)}catch(e){}}
function updateHUD(){
 $('lives').innerHTML=baseHP+' <i>HP</i>';$('coins').textContent=credits;$('wave').innerHTML=wave+' <i>/ 10</i>';$('kills').textContent=eliminations;$('best-kills').textContent=best;
 $('level-label').textContent='LEVEL '+String(level).padStart(2,'0')+' · '+(level===1?'COASTAL OUTPOST':'COAZT OPERATIONS');
 $('campaign-progress-label').textContent=unlocked+' / 10 unlocked';
 $('enemy-count').textContent=(queue.length+enemies.length)+' enemies';
 const pct=waveSize?Math.max(0,Math.min(100,((spawned-enemies.length)/waveSize)*100)):0;
 $('wave-progress-fill').style.width=pct+'%';
}
function selectedStats(type){
 const d=towerDefs[type],upgrade=selectedTower&&selectedTower.type===type?selectedTower.level:1,mult=1+(upgrade-1)*.55;
 $('selected-name').textContent=d.name;$('selected-description').textContent=d.desc;
 $('stat-damage').textContent=Math.round(d.damage*mult);$('stat-range').textContent=Math.round(d.range*(1+(upgrade-1)*.08));
 $('stat-rate').textContent=(1/d.rate*(1+(upgrade-1)*.12)).toFixed(1)+'/s';
}
function upgradeCost(t){return Math.round(towerDefs[t.type].cost*.85+t.level*50)}
function updateTowerPanel(){
 if(selectedTower){const t=selectedTower;selectedStats(t.type);$('selected-level').textContent='LEVEL '+t.level;
  $('upgrade-tower').disabled=t.level>=3||credits<upgradeCost(t);$('upgrade-tower').textContent=t.level>=3?'MAX LEVEL':'Upgrade · '+upgradeCost(t);
  $('sell-tower').disabled=false;$('tower-hint').textContent=t.level>=3?'Maximum level reached.':'Upgrade this unit or sell it for 65% of its original price.';
 }else{selectedStats(selectedType);$('selected-level').textContent='NOT PLACED';$('upgrade-tower').disabled=true;$('sell-tower').disabled=true;$('upgrade-tower').textContent='Upgrade';$('tower-hint').textContent='Select a placed tower on the map to upgrade or sell it.'}
 document.querySelectorAll('.tower-option').forEach(b=>b.classList.toggle('selected',b.dataset.tower===selectedType&&!selectedTower));
}
function chooseTower(type){selectedType=type;selectedTower=null;updateTowerPanel();$('battle-hint').textContent='Selected '+towerDefs[type].name+'. Tap an empty tile beside the road to place it.';sound(460,.045)}
function isNearPath(x,y){for(let d=0;d<=pathLength;d+=14){const p=pointAt(d);if(Math.hypot(p.x-x,p.y-y)<C*.62)return true}return false}
function isPlaceable(x,y){return x>=C/2&&x<=W-C/2&&y>=C/2&&y<=H-C/2&&!isNearPath(x,y)&&!towers.some(t=>Math.hypot(t.x-x,t.y-y)<C*.75)}
function cellPosition(x,y){return{x:Math.floor(x/C)*C+C/2,y:Math.floor(y/C)*C+C/2}}
function deploy(x,y){
 const p=cellPosition(x,y),def=towerDefs[selectedType];
 if(!isPlaceable(p.x,p.y)){$('battle-hint').textContent='That tile is not available. Choose clear land beside the road.';sound(170,.05);return}
 if(credits<def.cost){$('battle-hint').textContent='Not enough credits. Defeat enemies to earn more.';sound(170,.05);return}
 credits-=def.cost;const t={x:p.x,y:p.y,type:selectedType,level:1,cool:0};towers.push(t);selectedTower=t;updateTowerPanel();updateHUD();$('battle-hint').textContent=def.name+' deployed. Your tower will attack enemies automatically.';sound(680,.08)
}
function selectAt(x,y){
 const found=towers.find(t=>Math.hypot(t.x-x,t.y-y)<21);
 if(found){selectedTower=found;selectedType=found.type;document.querySelectorAll('.tower-option').forEach(b=>b.classList.toggle('selected',b.dataset.tower===selectedType));updateTowerPanel();$('battle-hint').textContent=towerDefs[found.type].name+' selected. Upgrade or sell it in the tower panel.';sound(590,.04);return}
 selectedTower=null;updateTowerPanel();deploy(x,y);
}
function pointerPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
canvas.addEventListener('pointermove',e=>{const p=pointerPoint(e);pointer={...p,inside:true}});
canvas.addEventListener('pointerleave',()=>{pointer.inside=false});
canvas.addEventListener('pointerdown',e=>{e.preventDefault();const p=pointerPoint(e);selectAt(p.x,p.y)});

function buildQueue(w){
 const count=8+w*2+Math.floor(level/2),list=[];
 for(let i=0;i<count;i++){
  let kind='scout';
  if(w>=2&&i%6===3)kind='runner';
  if(w>=3&&i%7===5)kind='armored';
  if(w>=4&&i%9===7)kind='brute';
  if(w>=7&&i%5===2)kind='armored';
  list.push(kind);
 }
 if(w===5||w===10)list.push('boss');
 return list;
}
function spawnEnemy(kind){
 const d=enemyDefs[kind],m=difficulty[$('difficulty').value],maxHP=d.hp*m.hp*(1+(level-1)*.12)*(1+(wave-1)*.085);
 enemies.push({kind,distance:0,hp:maxHP,maxHP,speed:d.speed*m.speed*(1+(level-1)*.025),reward:Math.round(d.reward*m.reward),slow:0,r:d.r,x:0,y:0});
}
function setMessage(text){$('battle-hint').textContent=text}
function startWave(){
 if(active||ended)return;
 if(wave>=10){completeLevel();return}
 wave++;queue=buildQueue(wave);waveSize=queue.length;spawned=0;spawnTimer=0;spawning=true;active=true;paused=false;
 $('mission-overlay').classList.add('hidden');$('start-wave').disabled=true;$('start-wave').textContent='Wave in progress';
 $('pause-game').disabled=false;$('pause-game').textContent='Pause';$('difficulty').disabled=true;
 $('battle-status').textContent='WAVE '+wave+' · ENEMIES INCOMING';
 $('wave-progress-text').textContent='Wave '+wave+' · Defend your base';
 setMessage(wave===5||wave===10?'Boss warning: a Commander is joining this wave. Focus your towers.':'Wave started. Your towers are firing automatically.');
 sound(720,.12);updateHUD();
}
function endWave(){
 spawning=false;active=false;paused=false;const reward=Math.round((35+wave*8)*difficulty[$('difficulty').value].reward);credits+=reward;
 $('start-wave').disabled=false;$('start-wave').textContent=wave>=10?'Complete Level':'Start Wave '+(wave+1);
 $('pause-game').disabled=true;$('pause-game').textContent='Pause';$('battle-status').textContent='WAVE '+wave+' CLEARED';
 $('wave-progress-text').textContent='Wave cleared · +' + reward+' bonus credits';setMessage('Wave cleared! You earned '+reward+' bonus credits. Upgrade your towers or prepare the next wave.');
 sound(820,.14);updateHUD();if(wave>=10)completeLevel();
}
function completeLevel(){
 ended=true;active=false;$('mission-overlay').classList.remove('hidden');
 $('mission-overlay').innerHTML='<div class="overlay-card"><span class="eyebrow">MISSION COMPLETE</span><h2>Headquarters secured!</h2><p class="overlay-intro">Excellent defense. You survived all 10 waves in this operation.</p><div class="how-steps"><div><b>✓</b><span><strong>Level '+level+' completed</strong><small>'+eliminations+' enemies defeated.</small></span></div><div><b>¤</b><span><strong>'+credits+' credits remaining</strong><small>Your campaign progress has been saved.</small></span></div></div><button type="button" class="button button-primary overlay-start" id="next-level">'+(level<10?'Continue to Level '+(level+1):'Campaign completed')+'</button></div>';
 if(level<10){unlocked=Math.max(unlocked,level+1);saveProgress();renderLevels()}
 $('battle-status').textContent='MISSION COMPLETE';$('start-wave').disabled=true;$('pause-game').disabled=true;
 $('next-level').addEventListener('click',()=>{if(level<10)loadLevel(level+1);else{$('mission-overlay').classList.add('hidden');setMessage('You completed the campaign. Replay any unlocked level to improve your record.')}});
 sound(920,.22);updateHUD();
}
function loseLevel(){
 ended=true;active=false;spawning=false;$('mission-overlay').classList.remove('hidden');
 $('mission-overlay').innerHTML='<div class="overlay-card"><span class="eyebrow">HEADQUARTERS COMPROMISED</span><h2>Defense breached</h2><p class="overlay-intro">Some enemies reached the Headquarters. Try a different tower layout or difficulty.</p><button type="button" class="button button-primary overlay-start" id="retry-level">Retry this level</button></div>';
 $('battle-status').textContent='MISSION FAILED';$('start-wave').disabled=true;$('pause-game').disabled=true;$('retry-level').addEventListener('click',()=>loadLevel(level));sound(130,.2);
}
function damageEnemy(target,damage,splash,slow,tower){
 const victims=splash?enemies.filter(e=>Math.hypot(e.x-target.x,e.y-target.y)<=splash):[target];
 for(const e of victims){e.hp-=damage;if(slow)e.slow=Math.max(e.slow,1.8);if(e.hp<=0&&enemies.includes(e)){enemies.splice(enemies.indexOf(e),1);credits+=e.reward;eliminations++;best=Math.max(best,eliminations);saveProgress();}}
 beams.push({x:tower.x,y:tower.y,tx:target.x,ty:target.y,color:towerDefs[tower.type].color,life:.12});
}
function update(dt){
 if(spawning){spawnTimer-=dt;if(queue.length&&spawnTimer<=0){spawnEnemy(queue.shift());spawned++;spawnTimer=.72/speed}}
 for(const e of enemies){e.slow=Math.max(0,e.slow-dt);e.distance+=e.speed*dt*(e.slow>0?.52:1);const p=pointAt(e.distance);e.x=p.x;e.y=p.y}
 for(const t of towers){t.cool-=dt;if(t.cool<=0){const d=towerDefs[t.type],range=d.range*(1+(t.level-1)*.08),target=enemies.filter(e=>e.distance<pathLength&&Math.hypot(e.x-t.x,e.y-t.y)<=range).sort((a,b)=>b.distance-a.distance)[0];if(target){damageEnemy(target,d.damage*(1+(t.level-1)*.55),d.splash||0,d.slow,t);t.cool=d.rate/(1+(t.level-1)*.12)}}}
 const escaped=enemies.filter(e=>e.distance>=pathLength);if(escaped.length){baseHP-=escaped.length;enemies=enemies.filter(e=>e.distance<pathLength);if(baseHP<=0){baseHP=0;updateHUD();loseLevel();return}}
 beams=beams.filter(b=>(b.life-=dt)>0);
 if(spawning&&queue.length===0&&enemies.length===0)endWave();
 uiTimer+=dt;if(uiTimer>=.12){updateHUD();if(selectedTower)updateTowerPanel();uiTimer=0}
}
function drawTerrain(){
 ctx.fillStyle='#102d3b';ctx.fillRect(0,0,W,H);
 for(let y=0;y<H;y+=C)for(let x=0;x<W;x+=C){ctx.fillStyle=((x/C+y/C)%2===0)?'rgba(91,151,141,.11)':'rgba(3,18,31,.1)';ctx.fillRect(x+1,y+1,C-2,C-2)}
 ctx.strokeStyle='rgba(103,176,190,.1)';ctx.lineWidth=1;for(let x=0;x<=W;x+=C){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<=H;y+=C){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 // Coastal water details and low-contrast terrain marks
 for(let i=0;i<7;i++){const x=(i*137+43)%W,y=(i*83+31)%H;ctx.fillStyle='rgba(80,160,170,.12)';ctx.beginPath();ctx.ellipse(x,y,18,5,-.35,0,Math.PI*2);ctx.fill()}
}
function drawRoad(){
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#233d4b';ctx.lineWidth=56;ctx.beginPath();route.forEach((p,i)=>i?ctx.lineTo(p[0]*C+C/2,p[1]*C+C/2):ctx.moveTo(p[0]*C+C/2,p[1]*C+C/2));ctx.stroke();
 ctx.strokeStyle='#526571';ctx.lineWidth=46;ctx.stroke();ctx.strokeStyle='rgba(226,194,130,.55)';ctx.lineWidth=2;ctx.setLineDash([10,10]);ctx.stroke();ctx.setLineDash([]);
}
function drawBase(){
 const start=pointAt(0),end=pointAt(pathLength());
 ctx.fillStyle='#5bd5a0';ctx.beginPath();ctx.arc(Math.max(10,start.x),start.y,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#092033';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('IN',Math.max(10,start.x),start.y);
 ctx.fillStyle='rgba(232,184,92,.2)';ctx.fillRect(end.x-25,end.y-25,50,50);ctx.strokeStyle='#edc66f';ctx.lineWidth=2;ctx.strokeRect(end.x-23,end.y-23,46,46);ctx.fillStyle='#e8b85c';ctx.fillRect(end.x-17,end.y-17,34,34);ctx.fillStyle='#263044';ctx.font='bold 11px Arial';ctx.fillText('HQ',end.x,end.y);
}
function drawTower(t){
 const d=towerDefs[t.type],selected=t===selectedTower;
 if(selected){ctx.beginPath();ctx.arc(t.x,t.y,d.range*(1+(t.level-1)*.08),0,Math.PI*2);ctx.fillStyle='rgba(80,201,217,.065)';ctx.fill();ctx.strokeStyle='rgba(80,201,217,.5)';ctx.lineWidth=1.5;ctx.stroke()}
 ctx.beginPath();ctx.arc(t.x,t.y,18,0,Math.PI*2);ctx.fillStyle='#10233b';ctx.fill();ctx.strokeStyle=selected?'#f1c66d':d.color;ctx.lineWidth=3;ctx.stroke();
 ctx.beginPath();ctx.arc(t.x,t.y,8,0,Math.PI*2);ctx.fillStyle=d.color;ctx.fill();
 ctx.fillStyle='#e7f0f8';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('L'+t.level,t.x,t.y+25);
}
function drawEnemy(e){
 ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle=e.kind==='boss'?'#d68a55':e.kind==='brute'?'#c66e72':e.kind==='armored'?'#d6a85f':e.kind==='runner'?'#d9d978':'#df8276';
 if(e.kind==='runner'){ctx.rotate(Math.PI/4);ctx.fillRect(-8,-8,16,16)}else if(e.kind==='armored'||e.kind==='boss'){const r=e.r;ctx.beginPath();for(let i=0;i<6;i++){const a=Math.PI/3*i-Math.PI/6;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill()}else if(e.kind==='brute'){ctx.fillRect(-e.r,-e.r,e.r*2,e.r*2)}else{ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill()}
 ctx.strokeStyle='#f5d7b5';ctx.lineWidth=1.4;ctx.stroke();
 ctx.fillStyle='rgba(14,25,38,.85)';ctx.fillRect(-16,-e.r-10,32,5);ctx.fillStyle=e.kind==='boss'?'#e8b85c':'#69d69c';ctx.fillRect(-16,-e.r-10,32*Math.max(0,e.hp/e.maxHP),5);
 if(e.kind==='boss'){ctx.fillStyle='#fff2cf';ctx.font='bold 9px Arial';ctx.textAlign='center';ctx.fillText('BOSS',0,-e.r-17)}
 ctx.restore();
}
function draw(){
 drawTerrain();drawRoad();
 // Lightly mark legal placement tiles while a tower is selected
 if(pointer.inside&&!selectedTower){const p=cellPosition(pointer.x,pointer.y),ok=isPlaceable(p.x,p.y);ctx.fillStyle=ok?'rgba(80,201,217,.18)':'rgba(240,110,110,.16)';ctx.strokeStyle=ok?'rgba(80,201,217,.65)':'rgba(240,110,110,.65)';ctx.lineWidth=2;ctx.fillRect(p.x-C/2+2,p.y-C/2+2,C-4,C-4);ctx.strokeRect(p.x-C/2+2,p.y-C/2+2,C-4,C-4)}
 for(const t of towers)drawTower(t);for(const e of enemies)drawEnemy(e);
 for(const b of beams){ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.tx,b.ty);ctx.strokeStyle=b.color;ctx.globalAlpha=Math.max(.15,b.life/.12);ctx.lineWidth=3;ctx.stroke();ctx.globalAlpha=1}
 drawBase();
}
function renderLevels(){document.querySelectorAll('.level-chip').forEach(b=>{const n=+b.dataset.level;b.disabled=n>unlocked;b.classList.toggle('locked',n>unlocked);b.classList.toggle('active',n===level)});$('campaign-progress-label').textContent=unlocked+' / 10 unlocked'}
function loadLevel(n){
 level=n;credits=180+(n-1)*20;baseHP=20;wave=0;eliminations=0;towers=[];enemies=[];beams=[];queue=[];selectedTower=null;selectedType='guard';active=paused=spawning=ended=false;speed=1;spawnTimer=0;spawned=waveSize=0;
 $('difficulty').disabled=false;$('speed-game').textContent='Speed: 1×';$('pause-game').disabled=true;$('pause-game').textContent='Pause';$('start-wave').disabled=false;$('start-wave').textContent='Start Wave 1';
 $('battle-status').textContent='READY FOR DEPLOYMENT';$('wave-progress-text').textContent='No active wave';$('wave-progress-fill').style.width='0%';
 $('mission-overlay').classList.remove('hidden');
 const showTutorial=n===1&&!tutorialSeen;
 $('mission-overlay').innerHTML=showTutorial
 ? '<div class="overlay-card"><span class="eyebrow">WELCOME, COMMANDER</span><h2>Defend Coazt Headquarters</h2><p class="overlay-intro">Stop enemy units from reaching the gold Headquarters tile.</p><div class="how-steps"><div><b>1</b><span><strong>Choose a tower</strong><small>Pick one of the five defense units.</small></span></div><div><b>2</b><span><strong>Place it beside the road</strong><small>Tap an empty land tile on the battlefield.</small></span></div><div><b>3</b><span><strong>Start the enemy wave</strong><small>Your towers attack automatically. Upgrade them when needed.</small></span></div></div><button type="button" class="button button-primary overlay-start" id="overlay-start">Got it — let\'s play</button><small class="overlay-note">You can open the help guide again at any time.</small></div>'
 : '<div class="overlay-card"><span class="eyebrow">LEVEL '+String(n).padStart(2,'0')+'</span><h2>Prepare your defenses</h2><p class="overlay-intro">Select towers, place them beside the road, and stop every enemy from reaching the Headquarters.</p><button type="button" class="button button-primary overlay-start" id="overlay-start">Start preparing</button></div>';
 $('overlay-start').addEventListener('click',()=>{$('mission-overlay').classList.add('hidden');if(showTutorial){tutorialSeen=true;saveProgress()}setMessage('Select a tower and tap a clear tile next to the road.');});
 chooseTower('guard');renderLevels();updateHUD();setMessage('Choose a tower, place it beside the road, then start Wave 1.');
}
document.querySelectorAll('.tower-option').forEach(b=>b.addEventListener('click',()=>chooseTower(b.dataset.tower)));
$('start-wave').addEventListener('click',startWave);
$('overlay-start').addEventListener('click',()=>{$('mission-overlay').classList.add('hidden');setMessage('Choose a tower, place it beside the road, then start Wave 1.')});
$('pause-game').addEventListener('click',()=>{if(!active)return;paused=!paused;$('pause-game').textContent=paused?'Resume':'Pause';$('battle-status').textContent=paused?'GAME PAUSED':'DEFENSE ACTIVE';setMessage(paused?'Game paused. Press Resume when you are ready.':'Defense resumed.');sound(paused?250:550,.06)});
$('speed-game').addEventListener('click',()=>{speed=speed===1?2:1;$('speed-game').textContent='Speed: '+speed+'×';setMessage('Game speed set to '+speed+'×.')});
$('restart-level').addEventListener('click',()=>loadLevel(level));
$('upgrade-tower').addEventListener('click',()=>{const t=selectedTower;if(!t||t.level>=3||credits<upgradeCost(t))return;const price=upgradeCost(t);credits-=price;t.level++;updateTowerPanel();updateHUD();setMessage(towerDefs[t.type].name+' upgraded to level '+t.level+'.');sound(760,.08)});
$('sell-tower').addEventListener('click',()=>{if(!selectedTower)return;const t=selectedTower,refund=Math.round(towerDefs[t.type].cost*.65);credits+=refund;towers=towers.filter(x=>x!==t);selectedTower=null;updateTowerPanel();updateHUD();setMessage('Tower sold. '+refund+' credits returned.');sound(320,.07)});
$('difficulty').addEventListener('change',()=>{setMessage('Difficulty set to '+$('difficulty').value+'. It stays fixed for this level once the first wave begins.')});
$('sound-toggle').addEventListener('click',()=>{soundOn=!soundOn;$('sound-toggle').textContent='Sound: '+(soundOn?'On':'Off');$('sound-toggle').setAttribute('aria-pressed',String(soundOn));sound(600,.06)});
$('help-toggle').addEventListener('click',()=>{const panel=$('help-panel'),show=panel.hidden;panel.hidden=!show;$('help-toggle').setAttribute('aria-expanded',String(show));$('help-toggle').textContent=show?'Hide help':'How to play'});
$('help-close').addEventListener('click',()=>{$('help-panel').hidden=true;$('help-toggle').setAttribute('aria-expanded','false');$('help-toggle').textContent='How to play'});
document.querySelectorAll('.level-chip').forEach(b=>b.addEventListener('click',()=>{const n=+b.dataset.level;if(n<=unlocked)loadLevel(n)}));
function frame(now){const dt=Math.min((now-lastFrame)/1000||0,.05);lastFrame=now;if(active&&!paused&&!ended){for(let i=0;i<speed;i++)update(dt)}draw();requestAnimationFrame(frame)}
loadLevel(1);requestAnimationFrame(frame);
})();
