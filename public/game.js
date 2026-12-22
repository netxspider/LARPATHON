const $=selector=>document.querySelector(selector)
const panel=$('#panel'), canvas=$('#arena canvas'), stage=new Stage(canvas)
const keys=new Set()
let game, sound, audio, mode='menu', frame, last, clock=0, best
const coarse=matchMedia('(pointer:coarse)').matches
const score=n=>n.toLocaleString('en-US')
const modes=[...document.querySelectorAll('[data-mode]')]
let choice='classic', recordKey, earned
const missions={
  daily:'One route for everyone. Just one heart.<br>15 pages in 30 seconds. Resets at midnight IST.',
  overtime:'Survive the all-nighter.<br>Start with 18 seconds. Each page adds one.'
}
const goals={
  daily:['Send the assignment','Finish in 12s','Win without DND'],
  overtime:['Reach 15 pages','Reach 30 pages','Reach 50 pages']
}
function get(key){
  try{return localStorage.getItem(key)}catch{return null}
}
function save(key,value){
  try{localStorage.setItem(key,String(value))}catch{}
}
sound=get('panic.sound')!=='off'
function showRecord(){
  $('#record').textContent=score(best)
  $('#stars').textContent=goals[choice].map((_,i)=>earned&(1<<i)?'★':'☆').join('')
  $('#stars').title=goals[choice].join(' • ')
  $('#stars').setAttribute('aria-label',goals[choice].map((goal,i)=>goal+(earned&(1<<i)?' earned':' unearned')).join(', '))
}
const campaign=Campaign.restore(get('panic.campaign'))
const levels=Campaign.levels
const starCount=()=>campaign.rows.reduce((sum,r)=>sum+[1,2,4].filter(n=>n&r.stars).length,0)
const currentLevel=()=>Math.min(Campaign.frontier(campaign),levels.length-1)
let levelIndex=currentLevel()
save('panic.campaign',JSON.stringify(campaign))
const route=$('#route'),mapWindow=$('#mapWindow')
const markers=[],points=Campaign.path(campaign.seed)
const mapHeight=Campaign.worlds.length*590
const losses=levels.map(()=>0)
function buildMap(){
  const lines=[]
  route.style.setProperty('--worlds',Campaign.worlds.length)
  for(const [id,world] of Campaign.worlds.entries()){
    const band=document.createElement('div')
    band.className='district'
    band.style.bottom=id*100/Campaign.worlds.length+'%'
    const scene=document.createElement('canvas')
    scene.setAttribute('aria-hidden','true')
    const name=document.createElement('div')
    name.className='worldName'
    const boss=points[id*5+4]
    if(boss.x<500)name.classList.add('right')
    name.innerHTML='<b>'+String(id+1).padStart(2,'0')+'</b>'+world
    name.style.setProperty('--accent',Scenery.accent(id))
    band.append(scene,name)
    route.append(band)
    const option=document.createElement('option')
    option.value=String(id)
    option.textContent=(id+1)+' · '+world
    $('#regions').append(option)
  }
  // Share a tangent on both sides of each stop. Turn vertically at the
  // edges of switchbacks and ease into a shallower slope on long runs.
  const rng=Panic.seeded(campaign.seed^9317)
  const bends=points.map((p,i)=>{
    const before=points[i-1]||p,after=points[i+1]||p
    const left=p.x-before.x,right=after.x-p.x
    if(left*right<=0)return {x:0,y:.73+rng()*.22}
    const slope=Math.min(Math.abs(left)/(before.y-p.y),Math.abs(right)/(p.y-after.y))
    return {x:Math.sign(right)*slope*(.19+rng()*.18),y:.09+rng()*.14}
  })
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],gap=a.y-b.y,u=bends[i-1],v=bends[i]
    const c=[a.x+gap*u.x,a.y-gap*u.y],d=[b.x-gap*v.x,b.y+gap*v.y]
    lines.push('<path d="M'+a.x+' '+a.y+' C'+c+' '+d+' '+b.x+' '+b.y+'"/>')
  }
  route.insertAdjacentHTML('beforeend','<svg class="paths" viewBox="0 0 1000 '+mapHeight+'" preserveAspectRatio="none" aria-hidden="true">'+
    ['outline','road','dashes'].map(cls=>'<g class="'+cls+'">'+lines.join('')+'</g>').join('')+'</svg>')
  for(const l of levels){
    const i=l.index,{x,y}=points[i]
    const node=document.createElement('button')
    node.id='level'+i
    node.className='stop'+(l.boss?' boss':'')
    node.style.left=x/10+'%'
    node.style.top=y*100/mapHeight+'%'
    node.innerHTML='<span class="token">'+(l.boss?Scenery.badge(l.world):String(i+1))+'</span>'+
      (l.boss?'<span class="bossTag">BOSS '+(i+1)+'</span>':'')+'<small></small>'
    node.onclick=()=>{selectLevel(i);enableAudio();tone(392+(i%10)*38)}
    route.append(node)
    markers.push(node)
  }
}
function centerLevel(index){
  const y=points[index].y*route.clientHeight/mapHeight
  mapWindow.scrollTop=Math.max(0,y-mapWindow.clientHeight*.53)
  updateRegion()
}
function updateRegion(){
  if(mode!=='map')return
  const y=(mapWindow.scrollTop+mapWindow.clientHeight*.5)/(route.clientHeight||1)
  const id=Panic.limit(Math.floor((1-y)*Campaign.worlds.length),0,Campaign.worlds.length-1)
  $('#regions').selectedIndex=id
  const hint=$('.travel span'),top=mapWindow.scrollTop<=1
  if(hint.classList.contains('atTop')!==top){
    hint.classList.toggle('atTop',top)
    hint.textContent=top?'↓ Scroll back down':'↑ Scroll up to explore'
  }
}
mapWindow.onscroll=updateRegion
$('#regions').onchange=e=>centerLevel(e.target.selectedIndex*5+2)
$('#locate').onclick=()=>{selectLevel(currentLevel());centerLevel(levelIndex)}
function paintMap(){
  if(mode!=='map')return
  const width=route.clientWidth||960,height=route.clientHeight/Campaign.worlds.length||400
  const scale=Math.max(1.8,Math.min(3.5,height/165))
  route.querySelectorAll('canvas').forEach((scene,id)=>{
    if(scene.width!==Math.round(width/scale)||scene.height!==Math.round(height/scale))
      Scenery.panorama(scene,width/scale,height/scale,id)
  })
}
window.addEventListener('resize',()=>{
  if(mode==='map'){
    const id=$('#regions').selectedIndex
    paintMap()
    centerLevel(levels[levelIndex].world===id?levelIndex:Math.max(0,id*5+2))
  }
})
function selectLevel(index){
  levelIndex=index
  const frontier=Campaign.frontier(campaign)
  const l=levels[index],row=campaign.rows[index],locked=index>frontier
  $('#progress').textContent=campaign.rows.filter(r=>r.stars).length+' / '+levels.length
  $('#total').textContent='★ '+starCount()+'/'+(levels.length*3)
  $('#levelName').textContent=(l.boss?'Boss ':'Level ')+(index+1)+' · '+l.name
  $('#levelBest').textContent=l.goal+' pages · '+l.seconds+'s · ★ '+l.par+'s'+(row.time?' · Best '+row.time.toFixed(1)+'s / '+score(row.score)+' pts':'')
  $('#task').textContent=(losses[index]>=2?'Retry boost · ':'')+l.tip
  const launch=$('#launch')
  launch.disabled=locked
  launch.textContent=locked?'Clear level '+index+' first':(row.stars?'Replay ':l.boss?'Face boss ':'Play level ')+(index+1)
  levels.forEach((level,i)=>{
    const node=markers[i],mask=campaign.rows[i].stars
    const stars=[1,2,4].map(n=>mask&n?'★':'☆').join('')
    node.setAttribute('aria-pressed',String(i===index))
    node.classList.toggle('won',!!mask)
    node.classList.toggle('locked',i>frontier)
    node.classList.toggle('current',i===frontier)
    node.title='Level '+(i+1)+' · '+level.name+' · '+(i>frontier?'Locked':mask?stars:'Ready')
    node.setAttribute('aria-label',node.title)
    node.querySelector('small').innerHTML=mask?stars:i>frontier?icon('lock'):''
  })
  route.querySelectorAll('.dashes path').forEach((p,i)=>p.classList.toggle('reached',i<frontier))
}
function showMap(){
  mode='map'
  panel.close()
  cancelAnimationFrame(frame)
  resetInput()
  $('#menu').hidden=$('#game').hidden=true
  $('#campaign').hidden=false
  document.body.classList.remove('playing')
  document.body.classList.add('mapping')
  if(!markers.length)buildMap()
  if(levelIndex>Campaign.frontier(campaign))levelIndex=currentLevel()
  selectLevel(levelIndex)
  paintMap()
  centerLevel(levelIndex)
  $('#launch').focus({preventScroll:true})
  if(window.location.hash!=='#map')window.history?.pushState(null,'','#map')
}
function playMode(){
  if(choice==='classic'){
    levelIndex=currentLevel()
    showMap()
  }else start()
}
$('#launch').onclick=()=>{if(levelIndex<=Campaign.frontier(campaign))start()}
$('#back').onclick=()=>home()
let ghost=null
function localGhost(day){
  try{
    const run=JSON.parse(get('panic.ghost'))
    if(run?.day===day && Panic.validSplits(run.times) &&
      Array.isArray(run.track)&&run.track.length<=602&&run.track.every(pair=>
        Array.isArray(pair)&&pair.length===2&&pair.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))return run
  } catch{}
  return null
}
function friendTimes(){
  return Panic.readRace(window.location?.hash,Panic.dayKey())
}
function selectMode(name){
  const classic=name==='classic'
  $('#menu').classList.toggle('classic',classic)
  $('.record').hidden=classic
  choice=name
  for(const btn of modes)btn.setAttribute('aria-pressed',String(btn.dataset.mode===choice))
  if(classic){
    $('#startLabel').textContent='Play'
    $('#mission').innerHTML='Finish your assignment before midnight.<br>Your moves train the final boss.'
    return
  }
  $('#startLabel').textContent='Start game'
  const key='panic.'+name+(name==='daily'?'.'+Panic.dayKey():'')
  if(recordKey!==key){
    recordKey=key
    best=Number(get(key))||0
    earned=Number(get(key+'.stars'))||0
  }
  const daily=name==='daily'
  if(daily&&ghost?.day!==Panic.dayKey())ghost=localGhost(Panic.dayKey())
  $('#mission').innerHTML=daily&&friendTimes()?'Race a friend’s page times.<br>One heart. 15 pages. 30 seconds.':
    daily&&ghost?'Race your best run. Follow the purple ghost.<br>One heart. 15 pages. 30 seconds.':missions[choice]
  showRecord()
}
for(const btn of modes)btn.onclick=()=>selectMode(btn.dataset.mode)
function readMode(){
  const hash=window.location?.hash?.slice(1).split('/')[0]
  if(hash==='map'){selectMode('classic');showMap();return}
  selectMode(modes.some(btn=>btn.dataset.mode===hash)?hash:'classic')
}
readMode()
window.addEventListener('hashchange',()=>{
  if(mode!=='menu')home(false)
  readMode()
})
function enableAudio(){
  if(!sound || !window.AudioContext) return
  try{
    audio ||= new AudioContext()
    if(audio.state==='suspended') audio.resume().catch(()=>{})
  } catch {audio=null}
}
function tone(hz,delay=0,len=.1,shape='triangle'){
  if(!sound || !audio) return
  const osc=audio.createOscillator(), gain=audio.createGain(), start=audio.currentTime+delay
  osc.type=shape
  osc.frequency.value=hz
  gain.gain.setValueAtTime(.0001,start)
  gain.gain.linearRampToValueAtTime(shape==='square'?.034:.1,start+.008)
  gain.gain.exponentialRampToValueAtTime(.0001,start+len)
  osc.connect(gain).connect(audio.destination)
  osc.start(start)
  osc.stop(start+len+.02)
}
function notes(list){list.forEach((hz,i)=>tone(hz,i*.075,.19))}
function audioIcon(){
  $('#sound').innerHTML=icon(sound?'sound':'silent')
  $('#sound').title=sound?'Mute sound':'Turn on sound'
  $('#sound').setAttribute('aria-label',$('#sound').title)
}
function toggleSound(){
  sound=!sound
  try{localStorage.setItem('panic.sound',sound?'on':'off')}catch{}
  enableAudio()
  audioIcon()
  tone(640)
}
audioIcon()
$('#sound').onclick=toggleSound
if(document.fullscreenEnabled){
  const expand=$('#expand')
  expand.hidden=false
  expand.onclick=async()=>{
    try{
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{expand.hidden=true}
  }
  document.addEventListener('fullscreenchange',()=>{
    expand.title=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'
    expand.setAttribute('aria-label',expand.title)
  })
}

function resetInput(){
  keys.clear()
  useMouse(false)
}
function modal(kind,label,title,html,cta,action){
  mode=kind
  resetInput()
  cancelAnimationFrame(frame)
  $('#share').hidden=kind!=='result'
  $('#fallback').hidden=true
  $('#eyebrow').textContent=label
  $('#heading').textContent=title
  $('#detail').innerHTML=html
  $('#continue').textContent=cta
  $('#continue').onclick=action
  $('#home').onclick=leave
  $('#home').hidden=kind==='help'
  $('#home').textContent=choice==='classic'?'Level map':'Main menu'
  if(!panel.open) panel.showModal()
  $('#continue').focus()
}
function home(changeHash=true){
  if(changeHash&&window.location.hash==='#map')window.history?.replaceState(null,'','#classic')
  $('#campaign').hidden=true
  document.body.classList.remove('mapping')
  mode='menu'
  cancelAnimationFrame(frame)
  panel.close()
  $('#menu').hidden=false
  $('#game').hidden=true
  document.body.classList.remove('playing')
  selectMode(choice)
  $('#start').focus({preventScroll:true})
}
function how(){
  enableAudio()
  tone(550)
  if(choice==='classic'){
    return modal('help','CLASSIC · MIDNIGHT RUN','How to play',
      '<div class="tip">'+icon('page')+'<div><strong>Collect gold pages.</strong> Move with the mouse, arrows or WASD. On a touchscreen, drag.</div></div>'+
      '<div class="tip">'+icon('heart')+'<div><strong>Watch the warning lines.</strong> Dodge notifications. Your earlier moves teach each boss where to aim.</div></div>'+
      '<div class="tip">'+icon('moon')+'<div><strong>Do Not Disturb.</strong> Pages and near misses charge it. Tap it or press Space for three quiet seconds.</div></div>'+
      '<p>Earn stars for finishing, beating the target time and keeping three hearts. Progress saves in this browser.</p>',
      'View level map',playMode)
  }
  const extra=choice==='overtime'?'Quiet lasts 1.6 seconds. The timer caps at 18.':'Quiet lasts three seconds.'
  modal('help',Panic.modes[choice].name.toUpperCase(),'How to play',
    '<div class="tip">'+icon('page')+'<div><strong>'+missions[choice]+'</strong> Move with the mouse, arrows or WASD. On mobile, drag. Collect pages as they turn gold.</div></div>'+
    '<div class="tip">'+icon('heart')+'<div><strong>Dodge the pings.</strong> Pink lines show the AI’s aim. Every five pages, watch for a new pattern. Slip through the green gap in group chats.</div></div>'+
    '<div class="tip">'+icon('moon')+'<div><strong>Do Not Disturb.</strong> Pages and close calls charge it. Tap it or press Space when full. '+extra+'</div></div>'+
    '<p>Chain pages within 2.4 seconds for up to 5× points.</p>'+
    (choice==='daily'?'<p>Your ghost stays on this device. Share page times to race friends until midnight IST. Most pages wins, then fastest last page.</p>':'')+medals(earned), 'Start game',start)
}
function pause(){
  if(mode!=='play')return
  modal('pause','CLOCK STOPPED','Paused',
    '<p>'+(game.level?.tip||'Collect the gold pages. Dodge notifications.')+' Press Space or tap Do Not Disturb when charged.</p>'+
    '<button id="soundPause"></button>', 'Resume',resume)
  const btn=$('#soundPause')
  const label=()=>btn.textContent=sound?'Sound on':'Sound off'
  btn.onclick=()=>{toggleSound();label()}
  label()
}
function resume(){
  panel.close()
  mode='play'
  enableAudio()
  last=performance.now()
  frame=requestAnimationFrame(loop)
}
function start(){
  panel.close()
  resetInput()
  $('#campaign').hidden=true
  document.body.classList.remove('mapping')
  document.body.classList.add('playing')
  $('#game').hidden=false
  $('#menu').hidden=true
  const aspect=canvas.clientWidth/canvas.clientHeight
  const base=aspect<1?455:545
  selectMode(choice)
  const w=base*Math.max(1,aspect),h=base*Math.max(1,1/aspect)
  game=choice==='classic'?Campaign.create(w,h,levelIndex,campaign.memory,Math.random,losses[levelIndex]):new Panic.Game(w,h,Math.random,choice)
  $('#meter').hidden=!game.level
  if(game.level)goals.classic=['Clear level','Finish in '+game.level.par+'s','Keep 3 hearts']
  const friend=choice==='daily'&&friendTimes()
  stage.ghost=choice==='daily'&&!friend&&ghost?ghost.track:null
  game.rival=choice==='daily'?(friend||ghost?.times):null
  game.rivalName=friend?'Friend':'Ghost'
  stage.reset()
  clock=0
  $('#hint').textContent=game.level&&levelIndex!==0?game.level.tip:
    coarse?'Drag to collect the gold pages':'Mouse or arrows • Collect gold pages'
  update()
  stage.draw(game)
  resume()
  notes([392,523,784])
}
function medals(mask){
  return '<div class="medals">'+goals[choice].map((goal,i)=>'<span class="'+(mask&(1<<i)?'earned':'')+'">'+(mask&(1<<i)?'★ ':'☆ ')+goal+'</span>').join('')+'</div>'
}

// Show the last graded forecast in normalized arena coordinates.
function replay(g){
  const brain=g.brain, item=brain.lastForecast
  if(!item)return '<p class="coach">Keep playing for a few seconds to see the AI’s first prediction.</p>'
  const pt=p=>[10+p.x/g.w*172,10+p.y/g.h*76]
  const [a,b]=pt(item.from),[x,y]=pt(item.actual),[u,v]=pt(item.guess)
  const misses=brain.predictions-brain.correct
  return '<div class="forecast"><svg viewBox="0 0 192 96" aria-label="Last prediction compared with your position '+Panic.forecastDelay+' seconds later">'+
    '<path d="M'+a+' '+b+'L'+u+' '+v+'" stroke="#ff7190" stroke-width="2" stroke-dasharray="4 4"/>'+
    '<path d="M'+a+' '+b+'L'+x+' '+y+'" stroke="#76f4db" stroke-width="2"/>'+
    '<circle cx="'+a+'" cy="'+b+'" r="3" fill="#fff6db"/>'+
    '<circle cx="'+u+'" cy="'+v+'" r="7" stroke="#ff7190" stroke-width="2" fill="none"/>'+
    '<circle cx="'+x+'" cy="'+y+'" r="4" fill="#76f4db"/></svg>'+
    '<div><b>Fooled AI '+misses+'/'+brain.predictions+'</b><small>Last prediction · '+Panic.forecastDelay+'s</small>'+
    '<span>○ AI aim</span> <em>● You</em>'+
    (g.boss?'<small>'+item.guess.savedMatches+'/5 matches from earlier levels</small>':'')+'</div></div>'
}
async function copyChallenge(){
  const g=game,btn=$('#share')
  const label=g.mode==='daily'?'Daily '+g.day:g.rules.name
  const url=window.location?.protocol==='https:'?window.location.origin+window.location.pathname:'https://ping-panic.netlify.app/'
  const hash=g.mode==='daily'?Panic.raceHash(g.day,g.splits):'#'+g.mode
  const message='Ping Panic! '+label+' • '+g.pages+' pages • '+score(g.score)+' points • '+g.time.toFixed(1)+'s. Can you beat me? '+url+hash
  try {
    await navigator.clipboard.writeText(message)
    if(g===game)btn.textContent='Challenge copied!'
  } catch {
    if(g!==game)return
    $('#fallback').textContent=message
    $('#fallback').hidden=false
    btn.textContent='Select the challenge below to copy'
  }
}
$('#share').onclick=copyChallenge
function finishLevel(g){
  const l=g.level,won=g.result==='sent',next=levels[l.index+1]
  losses[l.index]=won?0:losses[l.index]+1
  const stars=Campaign.record(campaign,g)
  if(won)save('panic.campaign',JSON.stringify(campaign))
  const complete=won&&!next,transition=won&&l.boss
  let preview
  if(complete){
    preview='<div class="next"><b>Sent at 11:59 PM · '+starCount()+'/'+(levels.length*3)+' stars</b>All ten bosses defeated. Revisit the map to earn missing stars or race your ghost in Daily.</div>'
  }else if(won){
    const warning=next.boss&&campaign.memory.length?
      next.name+' has studied '+campaign.memory.length+' of your moves. '+next.tip:next.tip
    const tag=transition?'New world · '+Campaign.worlds[next.world]:next.clock+' PM · '+next.name
    preview='<div class="next"><b>'+tag+'</b>'+warning+'</div>'
  }else preview='<p class="coach">'+l.tip+'</p>'+
    (losses[l.index]>=2?'<div class="next"><b>Retry boost</b>Start with a full DND charge and more time between attacks.</div>':'')
  const title=complete?'Assignment sent!':transition?'Boss defeated!':won?'Level cleared!':g.result==='hit'?'Lost focus!':'Out of time!'
  const label='LEVEL '+(l.index+1)+' / '+levels.length+' · '+l.name
  $('#share').textContent='Copy challenge'
  modal('result',label,title,
    '<div class="totals">'+score(g.score)+' pts · '+g.pages+'/'+l.goal+' pages · '+g.time.toFixed(1)+'s</div>'+
    medals(stars)+(g.brain.lastForecast?replay(g):'')+preview,
    complete?'Play Daily':transition?'Explore map':won?'Next level →':'Retry level',()=>{
      if(complete){
        window.history?.replaceState(null,'','#daily')
        selectMode('daily')
      }else if(transition)return showMap()
      start()
    })
  if(transition&&!complete){
    $('#home').textContent='Next level →'
    $('#home').onclick=start
  }
  if(won&&next)levelIndex=next.index
  notes(transition?[392,523,659,784,1047,1319,1568]:won?[523,659,784,1047]:[330,247,196,147])
}
function finish(){
  if(game.level)return finishLevel(game)
  const g=game, won=g.result==='sent', record=g.score>best, endless=choice==='overtime'
  const previous=best
  const daily=choice==='daily'
  const faster=daily&&Panic.betterRun(g.splits,ghost?.times)
  if(faster){
    const track=g.track.slice()
    track.push([g.player.x/g.w,g.player.y/g.h])
    ghost={day:g.day,times:g.splits.slice(),track}
    save('panic.ghost',JSON.stringify(ghost))
  }
  let race=''
  if(g.rival){
    const tied=g.splits.length===g.rival.length&&g.splits.at(-1)===g.rival.at(-1)
    const result=tied?'Tied':Panic.betterRun(g.splits,g.rival)?'Beat':'Behind'
    const rivalTime=(g.rival.at(-1)/100).toFixed(2)
    const you=g.splits.length?(g.splits.at(-1)/100).toFixed(2)+'s':'—'
    race=result+' '+g.rivalName.toLowerCase()+' · '+g.rival.length+' pages in '+rivalTime+'s vs. your '+g.pages+' in '+you
  }else if(faster)race='Ghost saved · Race your best route on retry'

  const badges=endless?[15,30,50].map(n=>g.pages>=n):
    [won,won&&g.time<=12,won&&!g.clears]
  const mask=badges.reduce((sum,flag,i)=>sum+(flag?1<<i:0),0)
  const unlocked=mask&~earned
  earned|=mask
  best=Math.max(best,g.score)
  save(recordKey,best)
  save(recordKey+'.stars',earned)
  showRecord()
  const stat=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>'
  const next=goals[choice].find((_,i)=>!(earned&(1<<i)))
  const tip=!won&&!endless&&g.energy>=100?'You had a full charge. Press Space to clear the board.':
    g.lives===0&&g.waveName==='Group chat'?'Watch for the green gap. Cross the chat row there.':
    !won&&!endless?'Turn away from the dotted pink line before the ping arrives.':
    next?'Next star · '+next:'All three stars earned. Try a new mode or challenge a friend.'
  const title=won?'Assignment sent!':endless?'Shift over!':g.result==='hit'?'Lost focus!':'Missed midnight!'
  const tag=record?'NEW BEST'+(previous?' +'+score(g.score-previous):''):unlocked?'NEW STAR':won?'BEAT THE CLOCK':'TRY AGAIN'
  $('#share').textContent=daily&&g.pages?'Copy race link with page times':'Copy challenge'
  modal('result',g.rules.name.toUpperCase()+' / '+tag,title,
    '<div class="summary">'+stat('Score',score(g.score))+stat('Pages',g.pages+(endless?'':'/15'))+
    stat('Time',g.time.toFixed(1)+'s')+stat('Combo','×'+g.bestChain)+'</div>'+
    '<div class="totals">'+g.silenced+' silenced · '+g.grazes+' close calls · Wave '+g.wave+'</div>'+
    medals(mask)+replay(g)+'<p class="coach">'+(race||tip)+'</p>',
    daily&&ghost?(friendTimes()?'Race again':'Race ghost'):'Play again',start)
  notes(won||endless&&record?[523,659,784,1047,1319]:[330,247,196,147])
}
function update(){
  const g=game
  const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value}
  text('#points',score(g.score))
  text('#timer','0:'+String(Math.ceil(g.remaining)).padStart(2,'0'))
  text('#count',g.pages+(choice==='overtime'?'':'/'+g.rules.goal))
  if(g.level){
    const meter=$('#meter i')
    if(meter.dataset.pages!==String(g.pages)){
      meter.dataset.pages=g.pages
      meter.style.width=g.pages/g.rules.goal*100+'%'
    }
  }
  if(g.rival){
    const pace=g.rival.filter(t=>t<=Math.round(g.time*100)).length
    const delta=g.pages-pace
    text('#round',g.rivalName+' '+pace+' · '+(delta>0?'+'+delta:delta===0?'TIE':delta))
  }else text('#round',g.level?'Level '+(g.level.index+1)+' / '+levels.length:g.rules.name+' / '+g.wave)
  text('#pattern',g.boss?g.ability:g.level?.name||g.waveName)
  $('#timer').classList.toggle('urgent',g.remaining<=5)
  const hearts=$('#hearts')
  const lifeKey=g.lives+'/'+g.rules.lives
  if(hearts.dataset.lives!==lifeKey){
    hearts.dataset.lives=lifeKey
    hearts.setAttribute('aria-label',g.lives+' lives')
    hearts.innerHTML=icon('heart').repeat(g.lives)+'<span class="lost">'+icon('heart').repeat(g.rules.lives-g.lives)+'</span>'
  }
  const n=g.brain.samples.length
  text('#ai',g.boss&&g.imported?'AI remembers':n<5?'AI learning…':'AI predicting')
  text('#samples',g.boss&&g.savedMatches!=null?g.savedMatches+'/5 past moves':g.brain.predictions?'Fooled '+(g.brain.predictions-g.brain.correct)+'/'+g.brain.predictions:n+' move samples')
  const active=g.shield>0
  const button=$('#mute')
  canvas.classList.toggle('frozen',!!g.frozen)
  const disabled=!!g.frozen||active||g.energy<100
  if(button.disabled!==disabled)button.disabled=disabled
  if(button.dataset.energy!==String(g.energy)){
    button.dataset.energy=g.energy
    button.style.setProperty('--charge',g.energy+'%')
  }
  text('#charge',active?'Quiet • '+g.shield.toFixed(1)+'s':g.energy<100?'DND • '+g.energy+'%':'Do Not Disturb')
  $('#hint').hidden=!!g.frozen||g.time>3||g.pages>0
  for(const e of g.events){
    stage.effect(e,g.time)
    if(e.type==='page'){
      const f=[0,523,659,784,988,1175][g.chain]||523
      notes([f,f*1.5])
    }
    if(e.type==='hit')tone(110,0,.25,'square')
    if(e.type==='graze')tone(990,0,.08)
    if(e.type==='mute')notes([1047,784,659,523])
    if(e.type==='phase'||e.type==='wave')notes([440,660,880])
    if(e.type==='warn')tone(290,0,.08)
    if(e.type==='freeze')notes([1047,784,523,262])
  }
  g.events.length=0
}
function loop(now){
  if(mode!=='play')return
  if(now-last>1200){pause();return}
  clock+=Math.max(0,(now-last)/1000)
  last=now
  const down=(a,b)=>Number(keys.has(a)||keys.has(b))
  const input={x:down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),
    y:down('ArrowDown','KeyS')-down('ArrowUp','KeyW')}
  while(clock>=1/120 && !game.result){
    game.step(1/120,input)
    clock-=1/120
  }
  update()
  stage.draw(game)
  if(game.result)finish()
  else frame=requestAnimationFrame(loop)
}

function mute(){
  if(mode==='play' && game.mute())update()
}
function useMouse(on){
  if(stage.mouse===on)return
  stage.mouse=on
  canvas.classList.toggle('mouse',on)
}
function move(e){
  if(mode!=='play'||e.isPrimary===false)return
  if(game.frozen)return
  const rect=canvas.getBoundingClientRect()
  if(!rect.width||!rect.height)return
  useMouse(e.pointerType==='mouse')
  const samples=e.getCoalescedEvents?.()
  for(const sample of samples?.length?samples:[e]){
    game.point((sample.clientX-rect.left)*game.w/rect.width,
      (sample.clientY-rect.top)*game.h/rect.height)
  }
}
canvas.onpointerdown=e=>{
  if(e.pointerType!=='mouse' && e.isPrimary)canvas.setPointerCapture(e.pointerId)
  move(e)
}
canvas.onpointermove=move
canvas.onpointerleave=canvas.onpointercancel=()=>useMouse(false)
function leave(){
  if(choice==='classic'&&mode!=='help')showMap()
  else home()
}
$('#close').onclick=()=>mode==='pause'?resume():leave()
panel.oncancel=e=>{e.preventDefault();$('#close').click()}
$('#how').onclick=how
$('#start').onclick=playMode
$('#pause').onclick=pause
$('#mute').onclick=mute
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(mode!=='play'){
    if(mode==='map'&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)&&e.target!==$('#regions')){
      e.preventDefault()
      const n=e.code==='Home'?0:e.code==='End'?route.clientHeight:
        mapWindow.scrollTop+(e.code.endsWith('Up')?-1:1)*mapWindow.clientHeight*(e.code.startsWith('Page')?.8:.2)
      mapWindow.scrollTop=n
      return
    }
    if(mode==='map'&&e.code==='Escape'){home();return}
    if(mode==='menu'&&e.code==='Enter'&&document.activeElement===document.body)playMode()
    return
  }
  if(['Space','Escape','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(e.code==='Escape'||e.code==='KeyP'){pause();return}
  if(e.code==='KeyM')toggleSound()
  if(e.code==='Space')mute()
  keys.add(e.code)
  if(e.code.startsWith('Arrow')||/^Key[WASD]$/.test(e.code))useMouse(false)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
