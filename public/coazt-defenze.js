/* COAZT DEFENZE V3.0 — original MCDP tactical tower defense */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('battlefield');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 960, H = 576, TILE = 48, SAVE_KEY = 'mcdp-defenze-v3-save';
  const towerDefs = {
    guard:   { name:'Guard Tower', cost:60,  damage:16, rate:.78, range:150, color:'#62c9d5', desc:'Balanced fire rate and range. A dependable frontline unit.', kind:'bullet' },
    cannon:  { name:'Cannon Tower',cost:105, damage:48, rate:1.65,range:128, color:'#e6a35b', desc:'Heavy shells deal splash damage to clustered enemies.', kind:'shell', splash:54 },
    sniper:  { name:'Sniper Tower',cost:125, damage:82, rate:2.05,range:238, color:'#9ab8db', desc:'Long-range precision damage against high-priority targets.', kind:'rail' },
    frost:   { name:'Frost Tower', cost:90,  damage:9,  rate:.85, range:142, color:'#70d9ed', desc:'Deals light damage and slows enemies for a short time.', kind:'frost', slow:1.8 },
    tesla:   { name:'Tesla Tower', cost:145, damage:27, rate:1.15,range:158, color:'#d58be8', desc:'Electrical arcs jump between nearby enemies.', kind:'chain', chain:2 },
    support: { name:'Support Tower',cost:120,damage:0,  rate:0,   range:165, color:'#78d6a5', desc:'Boosts the damage and range of nearby offensive towers.', kind:'support' }
  };
  const enemyDefs = {
    scout:   {name:'Scout',hp:48,speed:52,reward:12,r:10,color:'#e58b7d',armor:0,air:false},
    runner:  {name:'Runner',hp:32,speed:82,reward:10,r:9,color:'#e0df83',armor:0,air:false},
    armored: {name:'Armoured',hp:142,speed:31,reward:23,r:13,color:'#d7ad68',armor:.18,air:false},
    brute:   {name:'Brute',hp:370,speed:23,reward:48,r:16,color:'#c97980',armor:.12,air:false},
    aerial:  {name:'Aerial',hp:92,speed:64,reward:25,r:11,color:'#91bde9',armor:0,air:true},
    boss:    {name:'Commander',hp:940,speed:17,reward:145,r:22,color:'#e2a35e',armor:.22,air:false}
  };
  const difficulties = {
    easy:{hp:.78,speed:.9,reward:1.12,base:24},
    normal:{hp:1,speed:1,reward:1,base:20},
    hard:{hp:1.38,speed:1.12,reward:.92,base:16}
  };
  const maps = [
    {name:'COASTAL OUTPOST',theme:'coast',route:[[-1,5],[3,5],[3,2],[7,2],[7,8],[11,8],[11,4],[15,4],[15,6],[18,6]]},
    {name:'DESERT RELAY',theme:'desert',route:[[-1,2],[4,2],[4,7],[8,7],[8,3],[13,3],[13,9],[17,9],[17,5],[18,5]]},
    {name:'FROSTLINE BASE',theme:'snow',route:[[-1,9],[3,9],[3,4],[7,4],[7,8],[11,8],[11,2],[16,2],[16,6],[18,6]]},
    {name:'IRON VALLEY',theme:'iron',route:[[-1,6],[3,6],[3,2],[8,2],[8,9],[12,9],[12,4],[17,4],[17,7],[18,7]]},
    {name:'FINAL BASTION',theme:'fortress',route:[[-1,3],[4,3],[4,8],[8,8],[8,2],[12,2],[12,7],[17,7],[17,4],[18,4]]}
  ];

  let mapIndex=0, route=[], pathSegments=[], pathLength=0;
  let towers=[], enemies=[], projectiles=[], particles=[], spawnQueue=[];
  let selectedType='guard', selectedTower=null, pointer={x:0,y:0,inside:false};
  let credits=220, hp=20, wave=0, kills=0, bestKills=0, mission=1, unlocked=1;
  let active=false, paused=false, spawning=false, ended=false, mode='campaign', speed=1;
  let spawnClock=0, spawned=0, waveTotal=0, lastTime=0, uiClock=0;
  let supportCharges=3, abilityCooldowns={airstrike:0,emp:0,repair:0};
  let soundOn=false, audioContext=null, lastMessage='Deploy towers before starting the first wave.';
  let stats={wins:0,losses:0,totalKills:0};

  function loadSave(){
    try {
      const data=JSON.parse(localStorage.getItem(SAVE_KEY)||'{}');
      unlocked=Math.max(1,Math.min(5,Number(data.unlocked)||1));
      bestKills=Math.max(0,Number(data.bestKills)||0);
      stats={wins:Number(data.wins)||0,losses:Number(data.losses)||0,totalKills:Number(data.totalKills)||0};
    } catch (_) { /* Invalid or unavailable local storage: start a fresh local session. */ }
  }
  function save(){
    try { localStorage.setItem(SAVE_KEY,JSON.stringify({unlocked,bestKills,...stats})); }
    catch (_) { setMessage('Progress could not be saved by this browser. The current battle will continue.'); }
  }
  function setMessage(message){lastMessage=message;$('battle-hint').textContent=message;}
  function playTone(freq=520,duration=.07,type='sine'){
    if(!soundOn)return;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      audioContext=audioContext||new AC();if(audioContext.state==='suspended')audioContext.resume();
      const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=type;osc.frequency.value=freq;
      gain.gain.setValueAtTime(.035,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);
      osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+duration);
    }catch(_){/* Audio is optional. */}
  }
  function setMap(index){
    mapIndex=Math.max(0,Math.min(maps.length-1,index));route=maps[mapIndex].route;
    pathSegments=[];pathLength=0;
    for(let i=1;i<route.length;i++){
      const a={x:route[i-1][0]*TILE+TILE/2,y:route[i-1][1]*TILE+TILE/2};
      const b={x:route[i][0]*TILE+TILE/2,y:route[i][1]*TILE+TILE/2};
      const length=Math.hypot(b.x-a.x,b.y-a.y);pathSegments.push({a,b,length,start:pathLength});pathLength+=length;
    }
  }
  function pointAt(distance){
    const d=Math.max(0,Math.min(pathLength,distance));
    for(const s of pathSegments){if(d<=s.start+s.length){const t=s.length?(d-s.start)/s.length:0;return{x:s.a.x+(s.b.x-s.a.x)*t,y:s.a.y+(s.b.y-s.a.y)*t};}}
    return pathSegments[pathSegments.length-1].b;
  }
  function distanceToRoute(x,y){
    let best=Infinity;
    for(const s of pathSegments){
      const vx=s.b.x-s.a.x,vy=s.b.y-s.a.y,den=vx*vx+vy*vy;
      const t=den?Math.max(0,Math.min(1,((x-s.a.x)*vx+(y-s.a.y)*vy)/den)):0;
      best=Math.min(best,Math.hypot(x-(s.a.x+t*vx),y-(s.a.y+t*vy)));
    }
    return best;
  }
  function cellPoint(x,y){return{x:Math.floor(x/TILE)*TILE+TILE/2,y:Math.floor(y/TILE)*TILE+TILE/2};}
  function canPlace(x,y){
    if(x<TILE/2||x>W-TILE/2||y<TILE/2||y>H-TILE/2)return false;
    if(distanceToRoute(x,y)<TILE*.78)return false;
    return !towers.some(t=>Math.hypot(t.x-x,t.y-y)<TILE*.78);
  }
  function upgradeCost(t){return Math.round(towerDefs[t.type].cost*(.72+t.level*.62));}
  function supportMultiplier(t){
    let boost=0;
    for(const s of towers){if(s.type==='support'&&Math.hypot(s.x-t.x,s.y-t.y)<=towerDefs.support.range)boost=Math.max(boost,.22);}
    return 1+boost;
  }
  function statsFor(t){
    const d=towerDefs[t.type],level=t?t.level:1,mult=1+(level-1)*.42;
    return{damage:Math.round(d.damage*mult),range:Math.round(d.range*(1+(level-1)*.075)),rate:d.rate?d.rate/(1+(level-1)*.12):0};
  }
  function refreshTowerPanel(){
    const t=selectedTower,d=towerDefs[t?t.type:selectedType],s=statsFor(t||{type:selectedType,level:1});
    $('selected-name').textContent=d.name;$('selected-description').textContent=d.desc;
    $('stat-damage').textContent=t&&t.type==='support'?'BUFF':s.damage;
    $('stat-range').textContent=s.range;$('stat-rate').textContent=t&&t.type==='support'?'AURA':(s.rate?`${(1/s.rate).toFixed(1)}/s`:'—');
    $('selected-level').textContent=t?`LEVEL ${t.level}`:'NOT PLACED';
    $('upgrade-tower').disabled=!t||t.level>=3||credits<upgradeCost(t);
    $('upgrade-tower').textContent=t?(t.level>=3?'MAX LEVEL':`Upgrade · ${upgradeCost(t)}`):'Upgrade';
    $('sell-tower').disabled=!t;
    $('tower-hint').textContent=t?(t.level>=3?'Maximum level reached.':'Upgrade this unit or sell it for 65% of its purchase price.'):'Select a deployed tower on the battlefield to upgrade or sell it.';
    document.querySelectorAll('.tower-option').forEach(b=>b.classList.toggle('selected',b.dataset.tower===selectedType&&!selectedTower));
    $('target-mode').disabled=!t||t.type==='support';if(t&&t.type!=='support')$('target-mode').value=t.targetMode||'first';
  }
  function refreshHUD(){
    $('lives').innerHTML=`${hp} <i>HP</i>`;$('coins').textContent=credits;$('wave').innerHTML=`${wave} <i> / ${mode==='campaign'?10:'∞'}</i>`;$('kills').textContent=kills;$('best-kills').textContent=bestKills;
    $('level-label').textContent=`OPERATION ${String(mission).padStart(2,'0')} · ${maps[mapIndex].name}`;
    $('enemy-count').textContent=`${spawnQueue.length+enemies.length} enemies`;
    const progress=waveTotal?Math.min(100,Math.max(0,((spawned-spawnQueue.length-enemies.length)/waveTotal)*100)):0;
    $('wave-progress-fill').style.width=`${progress}%`;
    $('campaign-progress-label').textContent=`${unlocked} / 5 unlocked`;
    $('ability-energy').textContent=`SUPPORT CHARGES: ${supportCharges}`;
    for(const key of ['airstrike','emp','repair']){
      const btn=$(`ability-${key}`),cool=abilityCooldowns[key];btn.disabled=supportCharges<=0||cool>0||ended;
      btn.querySelector('span').textContent=cool>0?`${cool.toFixed(1)}s`:supportCharges<=0?'No charges':'Ready';
    }
  }
  function chooseTower(type){selectedType=type;selectedTower=null;refreshTowerPanel();setMessage(`${towerDefs[type].name} selected. Tap a clear tile to deploy it.`);}
  function deployAt(x,y){
    const p=cellPoint(x,y),d=towerDefs[selectedType];
    if(!canPlace(p.x,p.y)){setMessage('Invalid deployment location. Choose clear terrain away from the route and other towers.');playTone(150,.05);return;}
    if(credits<d.cost){setMessage(`Insufficient credits. ${d.name} costs ${d.cost}.`);playTone(150,.05);return;}
    credits-=d.cost;const t={x:p.x,y:p.y,type:selectedType,level:1,cool:0,targetMode:'first',angle:-Math.PI/2};towers.push(t);selectedTower=t;
    refreshTowerPanel();refreshHUD();setMessage(`${d.name} deployed. Your unit is now active.`);playTone(680,.08);
  }
  function handleCanvasTap(x,y){
    const tower=[...towers].reverse().find(t=>Math.hypot(t.x-x,t.y-y)<22);
    if(tower){selectedTower=tower;selectedType=tower.type;refreshTowerPanel();setMessage(`${towerDefs[tower.type].name} selected. Configure its target priority or upgrade it.`);playTone(590,.04);return;}
    if(selectedTower){selectedTower=null;refreshTowerPanel();}
    deployAt(x,y);
  }
  function canvasPoint(event){const r=canvas.getBoundingClientRect();return{x:(event.clientX-r.left)*W/r.width,y:(event.clientY-r.top)*H/r.height};}
  canvas.addEventListener('pointermove',event=>{pointer={...canvasPoint(event),inside:true};});
  canvas.addEventListener('pointerleave',()=>{pointer.inside=false;});
  canvas.addEventListener('pointerdown',event=>{event.preventDefault();const p=canvasPoint(event);handleCanvasTap(p.x,p.y);});

  function waveQueue(n){
    const count=8+n*2+Math.floor(mission*1.4),list=[];
    for(let i=0;i<count;i++){
      let kind='scout';
      if(n>=2&&i%6===2)kind='runner';
      if(n>=3&&i%7===4)kind='armored';
      if(n>=4&&i%9===6)kind='brute';
      if(n>=5&&i%8===3)kind='aerial';
      if(n>=7&&i%5===1)kind='armored';
      list.push(kind);
    }
    if(n===5||n===10)list.push('boss');
    return list;
  }
  function spawnEnemy(kind){
    const d=enemyDefs[kind],difficulty=difficulties[$('difficulty').value]||difficulties.normal;
    const scale=(1+(mission-1)*.16)*(1+Math.max(0,wave-1)*.095);
    const maxHP=Math.round(d.hp*difficulty.hp*scale);
    const start=pointAt(0);
    enemies.push({kind,distance:0,hp:maxHP,maxHP,speed:d.speed*difficulty.speed*(1+(mission-1)*.025),reward:Math.round(d.reward*difficulty.reward),r:d.r,armor:d.armor,air:d.air,slow:0,stun:0,x:start.x,y:start.y,phase:Math.random()*Math.PI*2});
  }
  function startWave(){
    if(active||ended||paused)return;
    if(mode==='campaign'&&wave>=10){completeMission();return;}
    wave++;spawnQueue=waveQueue(wave);waveTotal=spawnQueue.length;spawned=0;spawnClock=0;spawning=true;active=true;paused=false;
    $('mission-overlay').classList.add('hidden');$('start-wave').disabled=true;$('start-wave').textContent='Wave in progress';$('pause-game').disabled=false;$('pause-game').textContent='Pause';$('difficulty').disabled=true;
    $('battle-status').textContent=`WAVE ${wave} · HOSTILES INBOUND`;$('wave-progress-text').textContent=`Wave ${wave} · Hold the defensive line`;
    setMessage(wave===5||wave===10?'COMMANDER WARNING: heavy hostile unit detected.':'Enemy wave incoming. Towers are engaging targets automatically.');
    playTone(720,.12);refreshHUD();
  }
  function addParticles(x,y,color,count=8){
    for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=25+Math.random()*100;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.35+Math.random()*.4,max:.75,color,size:2+Math.random()*3});}
  }
  function damageOne(enemy,amount,source){
    if(!enemies.includes(enemy))return;
    const damage=Math.max(1,amount*(1-(enemy.armor||0)));
    enemy.hp-=damage;
    if(source==='frost')enemy.slow=Math.max(enemy.slow,1.9);
    if(enemy.hp<=0){
      const idx=enemies.indexOf(enemy);if(idx!==-1)enemies.splice(idx,1);
      credits+=enemy.reward;kills++;stats.totalKills++;bestKills=Math.max(bestKills,kills);addParticles(enemy.x,enemy.y,enemyDefs[enemy.kind].color,enemy.kind==='boss'?24:9);save();
    }
  }
  function chooseTarget(t,range){
    const candidates=enemies.filter(e=>Math.hypot(e.x-t.x,e.y-t.y)<=range);
    if(!candidates.length)return null;
    switch(t.targetMode||'first'){
      case 'last':return candidates.sort((a,b)=>a.distance-b.distance)[0];
      case 'strongest':return candidates.sort((a,b)=>b.hp-a.hp)[0];
      case 'fastest':return candidates.sort((a,b)=>b.speed-a.speed)[0];
      default:return candidates.sort((a,b)=>b.distance-a.distance)[0];
    }
  }
  function fireTower(t){
    const d=towerDefs[t.type];if(t.type==='support')return;
    const s=statsFor(t),boost=supportMultiplier(t),range=s.range*boost,target=chooseTarget(t,range);
    if(!target)return;
    t.angle=Math.atan2(target.y-t.y,target.x-t.x);
    const damage=s.damage*boost;
    projectiles.push({x:t.x,y:t.y,tx:target.x,ty:target.y,target,damage,kind:d.kind,color:d.color,splash:d.splash||0,slow:d.slow||0,chain:d.chain||0,speed:d.kind==='rail'?900:d.kind==='shell'?440:650,life:1.4});
    t.cool=s.rate;
  }
  function impactProjectile(p){
    const target=p.target;
    if(p.kind==='shell'&&p.splash){for(const e of [...enemies])if(Math.hypot(e.x-p.tx,e.y-p.ty)<=p.splash)damageOne(e,p.damage,'shell');addParticles(p.tx,p.ty,p.color,14);}
    else if(p.kind==='chain'){
      if(enemies.includes(target))damageOne(target,p.damage,'chain');
      let last=target;for(let i=0;i<p.chain;i++){const next=enemies.filter(e=>e!==last&&Math.hypot(e.x-last.x,e.y-last.y)<86).sort((a,b)=>Math.hypot(a.x-last.x,a.y-last.y)-Math.hypot(b.x-last.x,b.y-last.y))[0];if(!next)break;damageOne(next,p.damage*.58,'chain');last=next;}
      addParticles(p.tx,p.ty,p.color,7);
    } else if(enemies.includes(target)){damageOne(target,p.damage,p.kind==='frost'?'frost':'direct');if(p.slow&&enemies.includes(target))target.slow=Math.max(target.slow,p.slow);addParticles(p.tx,p.ty,p.color,4);}
  }
  function useAbility(kind){
    if(supportCharges<=0||abilityCooldowns[kind]>0||ended)return;
    if(kind==='repair'&&hp>=difficulties[$('difficulty').value].base){setMessage('Headquarters integrity is already at maximum.');return;}
    supportCharges--;
    if(kind==='airstrike'){
      const center=pointAt(pathLength*.58);for(const e of [...enemies])if(Math.hypot(e.x-center.x,e.y-center.y)<205)damageOne(e,190,'airstrike');
      addParticles(center.x,center.y,'#ffb36b',36);abilityCooldowns.airstrike=24;setMessage('AIRSTRIKE deployed. Hostile units in the impact zone have taken heavy damage.');playTone(115,.22,'sawtooth');
    }else if(kind==='emp'){
      for(const e of enemies)if(Math.hypot(e.x-W*.5,e.y-H*.5)<290)e.stun=Math.max(e.stun,2.6);
      addParticles(W*.5,H*.5,'#7fe7f1',30);abilityCooldowns.emp=20;setMessage('EMP pulse released. Nearby hostiles are temporarily disabled.');playTone(240,.2,'square');
    }else{
      const max=difficulties[$('difficulty').value].base;const restored=Math.min(5,max-hp);hp+=restored;abilityCooldowns.repair=18;setMessage(`Emergency repair complete. Headquarters restored by ${restored} HP.`);playTone(660,.15);
    }
    refreshHUD();
  }
  function endWave(){
    spawning=false;active=false;paused=false;
    const reward=Math.round((34+wave*9)*(difficulties[$('difficulty').value]||difficulties.normal).reward);credits+=reward;supportCharges=Math.min(3,supportCharges+1);
    $('start-wave').disabled=false;$('start-wave').textContent=mode==='endless'?'Start Next Wave':wave>=10?'Complete Operation':'Start Wave '+(wave+1);
    $('pause-game').disabled=true;$('pause-game').textContent='Pause';$('battle-status').textContent=`WAVE ${wave} CLEARED`;$('wave-progress-text').textContent=`Wave cleared · +${reward} credits · +1 support charge`;
    setMessage(`Wave ${wave} cleared. ${reward} bonus credits and one support charge awarded.`);playTone(820,.14);refreshHUD();
    if(mode==='campaign'&&wave>=10)completeMission();
  }
  function showOverlay(title,kicker,description,buttonText,buttonId,callback){
    $('mission-overlay').classList.remove('hidden');
    const card=document.createElement('div');card.className='overlay-card';
    const eyebrow=document.createElement('span');eyebrow.className='eyebrow';eyebrow.textContent=kicker;
    const h=document.createElement('h2');h.textContent=title;
    const p=document.createElement('p');p.className='overlay-intro';p.textContent=description;
    const btn=document.createElement('button');btn.type='button';btn.id=buttonId;btn.className='button button-primary overlay-start';btn.textContent=buttonText;btn.addEventListener('click',callback);
    card.append(eyebrow,h,p,btn);$('mission-overlay').replaceChildren(card);
  }
  function completeMission(){
    ended=true;active=false;paused=false;stats.wins++;if(mission<5)unlocked=Math.max(unlocked,mission+1);save();renderMissions();
    $('battle-status').textContent='OPERATION COMPLETE';$('start-wave').disabled=true;$('pause-game').disabled=true;
    const next=mission<5?mission+1:mission;
    showOverlay('Headquarters secured','MISSION COMPLETE',`Operation ${String(mission).padStart(2,'0')} complete. ${kills} hostile units eliminated. Remaining credits: ${credits}.`,mission<5?`Deploy to Operation ${String(next).padStart(2,'0')}`:'Return to command', 'mission-continue',()=>{if(mission<5)loadMission(next);else{$('mission-overlay').classList.add('hidden');setMessage('Campaign completed. Replay any unlocked operation or try Endless mode.');}});
    playTone(920,.22);refreshHUD();
  }
  function loseMission(){
    ended=true;active=false;spawning=false;stats.losses++;save();
    $('battle-status').textContent='HEADQUARTERS BREACHED';$('start-wave').disabled=true;$('pause-game').disabled=true;
    showOverlay('Defence line breached','MISSION FAILED','Hostile units overwhelmed Coazt Headquarters. Rebuild your defence and try a different strategy.','Retry operation','mission-retry',()=>loadMission(mission));
    playTone(130,.2,'sawtooth');refreshHUD();
  }
  function loadMission(n){
    mission=Math.max(1,Math.min(5,n));setMap(mission-1);credits=220+(mission-1)*25;hp=difficulties[$('difficulty').value].base;wave=0;kills=0;
    towers=[];enemies=[];projectiles=[];particles=[];spawnQueue=[];selectedTower=null;selectedType='guard';
    active=paused=spawning=ended=false;speed=1;spawnClock=0;spawned=waveTotal=0;supportCharges=3;abilityCooldowns={airstrike:0,emp:0,repair:0};
    $('difficulty').disabled=false;$('mission-select').disabled=false;$('mission-select').value=String(mission);$('game-mode').value=mode;$('speed-game').textContent='Speed: 1×';$('pause-game').disabled=true;$('pause-game').textContent='Pause';$('start-wave').disabled=false;$('start-wave').textContent='Start Wave 1';
    $('battle-status').textContent='READY FOR DEPLOYMENT';$('wave-progress-text').textContent='Prepare your defences';$('wave-progress-fill').style.width='0%';
    $('mission-overlay').classList.remove('hidden');
    $('mission-overlay').innerHTML='<div class="overlay-card"><span class="eyebrow">TACTICAL BRIEFING · OPERATION '+String(mission).padStart(2,'0')+'</span><h2>'+maps[mapIndex].name+'</h2><p class="overlay-intro">Build a defence network, manage your credits and prevent enemy units from reaching the Headquarters.</p><div class="how-steps"><div><b>1</b><span><strong>Deploy your towers</strong><small>Place units on available terrain beside the route.</small></span></div><div><b>2</b><span><strong>Prepare your strategy</strong><small>Upgrade towers and set their target priorities.</small></span></div><div><b>3</b><span><strong>Hold all 10 waves</strong><small>Use commander support when the line is under pressure.</small></span></div></div><button class="button button-primary overlay-start" id="overlay-start" type="button">Begin deployment</button></div>';
    $('overlay-start').addEventListener('click',()=>{$('mission-overlay').classList.add('hidden');setMessage('Deployment phase active. Place your towers, then start the first wave.');});
    refreshTowerPanel();renderMissions();refreshHUD();setMessage('Choose a tower and place it on clear terrain.');
  }
  function renderMissions(){
    document.querySelectorAll('.level-chip').forEach(btn=>{const n=Number(btn.dataset.level);btn.disabled=n>unlocked;btn.classList.toggle('locked',n>unlocked);btn.classList.toggle('active',n===mission);});
    $('campaign-progress-label').textContent=`${unlocked} / 5 unlocked`;
    Array.from($('mission-select').options).forEach(option=>{option.disabled=Number(option.value)>unlocked;});
  }
  function resetEndless(){mode='endless';mission=1;setMap(0);credits=220;hp=difficulties[$('difficulty').value].base;wave=0;kills=0;towers=[];enemies=[];projectiles=[];particles=[];spawnQueue=[];selectedTower=null;selectedType='guard';active=paused=spawning=ended=false;speed=1;spawnClock=0;spawned=waveTotal=0;supportCharges=3;abilityCooldowns={airstrike:0,emp:0,repair:0};$('difficulty').disabled=false;$('mission-select').disabled=true;$('speed-game').textContent='Speed: 1×';$('pause-game').disabled=true;$('start-wave').disabled=false;$('start-wave').textContent='Start Wave 1';$('battle-status').textContent='ENDLESS SURVIVAL';$('wave-progress-text').textContent='Survive as many waves as possible';$('mission-overlay').classList.remove('hidden');$('mission-overlay').innerHTML='<div class="overlay-card"><span class="eyebrow">ENDLESS SURVIVAL</span><h2>How long can you hold?</h2><p class="overlay-intro">Enemy strength increases every wave. There is no final operation — survive and set a new record.</p><button class="button button-primary overlay-start" id="overlay-start" type="button">Start survival</button></div>';$('overlay-start').addEventListener('click',()=>{$('mission-overlay').classList.add('hidden');setMessage('Endless mode selected. Build your defence and start Wave 1.');});refreshTowerPanel();refreshHUD();}

  function update(dt){
    for(const key of Object.keys(abilityCooldowns))abilityCooldowns[key]=Math.max(0,abilityCooldowns[key]-dt);
    if(spawning){spawnClock-=dt;if(spawnQueue.length&&spawnClock<=0){spawnEnemy(spawnQueue.shift());spawned++;spawnClock=.78;}}
    for(const e of enemies){
      if(e.stun>0){e.stun=Math.max(0,e.stun-dt);continue;}
      e.slow=Math.max(0,e.slow-dt);e.distance+=e.speed*dt*(e.slow>0?.52:1);const p=pointAt(e.distance);e.x=p.x;e.y=p.y;
    }
    for(const t of towers){if(t.type==='support')continue;t.cool-=dt;if(t.cool<=0)fireTower(t);}
    for(const p of projectiles){
      if(!p.target||!enemies.includes(p.target)){p.life=0;continue;}
      p.tx=p.target.x;p.ty=p.target.y;const dx=p.tx-p.x,dy=p.ty-p.y,dist=Math.hypot(dx,dy),step=p.speed*dt;
      if(dist<=step+7){p.x=p.tx;p.y=p.ty;impactProjectile(p);p.life=0;}else{p.x+=dx/dist*step;p.y+=dy/dist*step;p.life-=dt;}
    }
    projectiles=projectiles.filter(p=>p.life>0);
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.max(0,1-dt*2);p.vy*=Math.max(0,1-dt*2);p.life-=dt;}
    particles=particles.filter(p=>p.life>0);
    const escaped=enemies.filter(e=>e.distance>=pathLength);
    if(escaped.length){for(const e of escaped){hp--;addParticles(e.x,e.y,'#f07878',8);}enemies=enemies.filter(e=>e.distance<pathLength);if(hp<=0){hp=0;refreshHUD();loseMission();return;}}
    if(spawning&&spawnQueue.length===0&&enemies.length===0)endWave();
    uiClock+=dt;if(uiClock>=.12){refreshHUD();refreshTowerPanelIfNeeded();uiClock=0;}
  }
  function refreshTowerPanelIfNeeded(){if(selectedTower&&!towers.includes(selectedTower))selectedTower=null;}

  function drawTerrain(){
    const theme=maps[mapIndex].theme;const colors={coast:['#123647','#1a4650','#284a54'],desert:['#493b2b','#655039','#786344'],snow:['#253b50','#304b61','#426177'],iron:['#263a3b','#354a45','#4b5a4d'],fortress:['#302f3d','#41404e','#55515c']};
    const palette=colors[theme]||colors.coast;ctx.fillStyle=palette[0];ctx.fillRect(0,0,W,H);
    for(let y=0;y<H;y+=TILE)for(let x=0;x<W;x+=TILE){ctx.fillStyle=((x/TILE+y/TILE)%2===0)?palette[1]+'88':palette[2]+'55';ctx.fillRect(x+1,y+1,TILE-2,TILE-2);}
    ctx.strokeStyle='rgba(180,210,220,.075)';ctx.lineWidth=1;for(let x=0;x<=W;x+=TILE){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}for(let y=0;y<=H;y+=TILE){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    for(let i=0;i<18;i++){const x=(i*173+47)%W,y=(i*97+29)%H;ctx.fillStyle=theme==='desert'?'rgba(235,190,112,.10)':'rgba(125,185,180,.08)';ctx.beginPath();ctx.ellipse(x,y,15+(i%4)*4,4,-.35,0,Math.PI*2);ctx.fill();}
  }
  function drawRoad(){
    ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();route.forEach((p,i)=>i?ctx.lineTo(p[0]*TILE+TILE/2,p[1]*TILE+TILE/2):ctx.moveTo(p[0]*TILE+TILE/2,p[1]*TILE+TILE/2));
    ctx.strokeStyle='#182c3a';ctx.lineWidth=58;ctx.stroke();ctx.strokeStyle=maps[mapIndex].theme==='snow'?'#8499a8':'#68747a';ctx.lineWidth=47;ctx.stroke();ctx.strokeStyle='rgba(241,207,139,.62)';ctx.lineWidth=2;ctx.setLineDash([12,12]);ctx.stroke();ctx.setLineDash([]);
  }
  function drawBase(){
    const start=pointAt(0),end=pointAt(pathLength);ctx.fillStyle='#5bd5a0';ctx.beginPath();ctx.arc(Math.max(12,start.x),start.y,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#092033';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('IN',Math.max(12,start.x),start.y);
    ctx.fillStyle='rgba(232,184,92,.2)';ctx.fillRect(end.x-27,end.y-27,54,54);ctx.strokeStyle='#edc66f';ctx.lineWidth=2;ctx.strokeRect(end.x-25,end.y-25,50,50);ctx.fillStyle='#e8b85c';ctx.fillRect(end.x-18,end.y-18,36,36);ctx.fillStyle='#263044';ctx.font='bold 11px Arial';ctx.fillText('HQ',end.x,end.y);
  }
  function drawTower(t){
    const d=towerDefs[t.type],s=statsFor(t),selected=t===selectedTower;
    if(selected){ctx.beginPath();ctx.arc(t.x,t.y,s.range*supportMultiplier(t),0,Math.PI*2);ctx.fillStyle='rgba(80,201,217,.065)';ctx.fill();ctx.strokeStyle='rgba(80,201,217,.55)';ctx.lineWidth=1.5;ctx.stroke();}
    if(t.type==='support'){ctx.beginPath();ctx.arc(t.x,t.y,d.range,0,Math.PI*2);ctx.strokeStyle='rgba(120,214,165,.3)';ctx.setLineDash([5,5]);ctx.stroke();ctx.setLineDash([]);}
    ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.angle||0);ctx.fillStyle='#10233b';ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.fill();ctx.strokeStyle=selected?'#f1c66d':d.color;ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=d.color;ctx.fillRect(-5,-7,17,14);ctx.fillStyle='#e7f0f8';ctx.fillRect(5,-2,13,4);ctx.restore();
    ctx.fillStyle='#e7f0f8';ctx.font='bold 9px Arial';ctx.textAlign='center';ctx.fillText('L'+t.level,t.x,t.y+29);
  }
  function drawEnemy(e){
    ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle=enemyDefs[e.kind].color;
    if(e.air){ctx.beginPath();ctx.moveTo(0,-e.r-3);ctx.lineTo(e.r+5,0);ctx.lineTo(0,e.r+3);ctx.lineTo(-e.r-5,0);ctx.closePath();ctx.fill();}
    else if(e.kind==='runner'){ctx.rotate(Math.PI/4);ctx.fillRect(-8,-8,16,16);}
    else if(e.kind==='armored'||e.kind==='boss'){ctx.beginPath();for(let i=0;i<6;i++){const a=Math.PI/3*i-Math.PI/6,x=Math.cos(a)*e.r,y=Math.sin(a)*e.r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.fill();}
    else if(e.kind==='brute'){ctx.fillRect(-e.r,-e.r,e.r*2,e.r*2);}else{ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle=e.stun>0?'#8ff2ff':'#f5d7b5';ctx.lineWidth=e.stun>0?3:1.4;ctx.stroke();
    ctx.fillStyle='rgba(14,25,38,.9)';ctx.fillRect(-18,-e.r-11,36,5);ctx.fillStyle=e.kind==='boss'?'#e8b85c':'#69d69c';ctx.fillRect(-18,-e.r-11,36*Math.max(0,e.hp/e.maxHP),5);
    if(e.kind==='boss'){ctx.fillStyle='#fff2cf';ctx.font='bold 9px Arial';ctx.textAlign='center';ctx.fillText('COMMANDER',0,-e.r-18);}if(e.stun>0){ctx.fillStyle='#a4f4ff';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.fillText('EMP',0,e.r+15);}ctx.restore();
  }
  function drawProjectiles(){for(const p of projectiles){ctx.beginPath();ctx.arc(p.x,p.y,p.kind==='shell'?5:3,0,Math.PI*2);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=12;ctx.fill();ctx.shadowBlur=0;}}
  function drawParticles(){for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;}
  function draw(){
    drawTerrain();drawRoad();
    if(pointer.inside&&!selectedTower){const p=cellPoint(pointer.x,pointer.y),ok=canPlace(p.x,p.y);ctx.fillStyle=ok?'rgba(80,201,217,.16)':'rgba(240,110,110,.14)';ctx.strokeStyle=ok?'rgba(80,201,217,.65)':'rgba(240,110,110,.65)';ctx.lineWidth=2;ctx.fillRect(p.x-TILE/2+2,p.y-TILE/2+2,TILE-4,TILE-4);ctx.strokeRect(p.x-TILE/2+2,p.y-TILE/2+2,TILE-4,TILE-4);}
    for(const t of towers)drawTower(t);drawProjectiles();for(const e of enemies)drawEnemy(e);drawParticles();drawBase();
  }

  document.querySelectorAll('.tower-option').forEach(btn=>btn.addEventListener('click',()=>chooseTower(btn.dataset.tower)));
  $('start-wave').addEventListener('click',startWave);
  $('pause-game').addEventListener('click',()=>{if(!active)return;paused=!paused;$('pause-game').textContent=paused?'Resume':'Pause';$('battle-status').textContent=paused?'GAME PAUSED':'DEFENCE ACTIVE';setMessage(paused?'Simulation paused.':'Defence simulation resumed.');playTone(paused?250:550,.06);});
  $('speed-game').addEventListener('click',()=>{speed=speed===1?2:speed===2?3:1;$('speed-game').textContent=`Speed: ${speed}×`;setMessage(`Simulation speed set to ${speed}×.`);});
  $('restart-level').addEventListener('click',()=>mode==='endless'?resetEndless():loadMission(mission));
  $('upgrade-tower').addEventListener('click',()=>{const t=selectedTower;if(!t||t.level>=3||credits<upgradeCost(t))return;const cost=upgradeCost(t);credits-=cost;t.level++;refreshTowerPanel();refreshHUD();setMessage(`${towerDefs[t.type].name} upgraded to Level ${t.level}.`);playTone(760,.08);});
  $('sell-tower').addEventListener('click',()=>{if(!selectedTower)return;const t=selectedTower,refund=Math.round(towerDefs[t.type].cost*.65);credits+=refund;towers=towers.filter(x=>x!==t);selectedTower=null;refreshTowerPanel();refreshHUD();setMessage(`Unit sold. ${refund} credits returned.`);playTone(320,.07);});
  $('target-mode').addEventListener('change',()=>{if(!selectedTower||selectedTower.type==='support')return;selectedTower.targetMode=$('target-mode').value;setMessage(`Target priority set to ${$('target-mode').selectedOptions[0].text}.`);});
  $('difficulty').addEventListener('change',()=>{if(wave===0){hp=difficulties[$('difficulty').value].base;refreshHUD();}setMessage(`Difficulty set to ${$('difficulty').value}.`);});
  $('mission-select').addEventListener('change',()=>{const n=Number($('mission-select').value);if(n<=unlocked&&mode==='campaign')loadMission(n);else{$('mission-select').value=String(mission);setMessage('Complete the previous operation to unlock this battlefield.');}});
  $('game-mode').addEventListener('change',()=>{mode=$('game-mode').value;if(mode==='endless')resetEndless();else loadMission(Math.min(mission,unlocked));});
  $('ability-airstrike').addEventListener('click',()=>useAbility('airstrike'));
  $('ability-emp').addEventListener('click',()=>useAbility('emp'));
  $('ability-repair').addEventListener('click',()=>useAbility('repair'));
  $('sound-toggle').addEventListener('click',()=>{soundOn=!soundOn;$('sound-toggle').textContent=`Sound: ${soundOn?'On':'Off'}`;$('sound-toggle').setAttribute('aria-pressed',String(soundOn));playTone(600,.06);});
  $('help-toggle').addEventListener('click',()=>{const panel=$('help-panel'),show=panel.hidden;panel.hidden=!show;$('help-toggle').setAttribute('aria-expanded',String(show));$('help-toggle').textContent=show?'Hide help':'How to play';});
  $('help-close').addEventListener('click',()=>{$('help-panel').hidden=true;$('help-toggle').setAttribute('aria-expanded','false');$('help-toggle').textContent='How to play';});
  document.querySelectorAll('.level-chip').forEach(btn=>btn.addEventListener('click',()=>{const n=Number(btn.dataset.level);if(n<=unlocked&&mode==='campaign')loadMission(n);}));

  function frame(now){
    const raw=Math.min((now-lastTime)/1000||0,.05);lastTime=now;
    if(active&&!paused&&!ended){update(raw*speed);}
    draw();requestAnimationFrame(frame);
  }
  loadSave();mode='campaign';loadMission(1);requestAnimationFrame(frame);
})();
