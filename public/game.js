const $=selector=>document.querySelector(selector)
const panel=$('#panel'), canvas=$('canvas'), stage=new Stage(canvas)
const keys=new Set()
let game, sound, audio, mode='menu', frame, last, clock=0, best
const coarse=matchMedia('(pointer:coarse)').matches
try { best=Number(localStorage.getItem('panic.best'))||0; sound=localStorage.getItem('panic.sound')!=='off' }
catch { best=0; sound=true }
const score=n=>n.toLocaleString('en-US')
$('#record').textContent=score(best)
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
  $('#eyebrow').textContent=label
  $('#heading').textContent=title
  $('#detail').innerHTML=html
  $('#continue').textContent=cta
  $('#continue').onclick=action
  $('#home').hidden=kind==='help'
  if(!panel.open) panel.showModal()
  $('#continue').focus()
}
function home(){
  mode='menu'
  cancelAnimationFrame(frame)
  panel.close()
  $('#menu').hidden=false
  $('#game').hidden=true
  document.body.classList.remove('playing')
  $('#start').focus({preventScroll:true})
}
function how(){
  enableAudio()
  tone(550)
  modal('help','FIELD GUIDE','How to play',
    '<div class="tip">'+icon('page')+'<div><strong>Grab 15 pages in 45 seconds.</strong> Move with your mouse, arrow keys or WASD. On a phone, drag anywhere on the board.</div></div>'+
    '<div class="tip">'+icon('heart')+'<div><strong>Dodge the pings.</strong> The AI learns your routes. Pink lines show its aim. Switch direction to fool it. Three hits end the run.</div></div>'+
    '<div class="tip">'+icon('moon')+'<div><strong>Silence the swarm.</strong> Pages and close calls charge Do Not Disturb while alerts are on. Tap it or press Space when full for three quiet seconds.</div></div>'+
    '<p>Chain pages within 2.4 seconds to earn up to 5× points.</p>', 'Start game',start)
}
function pause(){
  if(mode!=='play')return
  modal('pause','CLOCK STOPPED','Paused',
    '<p>Collect the gold pages. Dodge notifications. Press Space or tap Do Not Disturb when charged.</p>'+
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
  document.body.classList.add('playing')
  $('#game').hidden=false
  $('#menu').hidden=true
  const aspect=canvas.clientWidth/canvas.clientHeight
  const base=aspect<1?455:545
  game=new Panic.Game(base*Math.max(1,aspect),base*Math.max(1,1/aspect))
  stage.reset()
  clock=0
  $('#hint').textContent=coarse?'Drag to collect the gold pages':'Mouse or arrows • Collect gold pages'
  update()
  stage.draw(game)
  resume()
  notes([392,523,784])
}
function finish(){
  const g=game, won=g.result==='sent', record=g.score>best
  if(record){
    best=g.score
    $('#record').textContent=score(best)
    try{localStorage.setItem('panic.best',best)}catch{}
  }
  const stat=(label,value)=>'<div class="stat"><span>'+label+'</span><b>'+value+'</b></div>'
  const tip=won&&!g.clears?'You beat the clock with notifications on. Use Do Not Disturb to earn points for clearing them.':!g.clears?'Try switching on Do Not Disturb as soon as it fills.':won?
    'Keep your combo going and save all three hearts for a higher score.':
    'Change course when you see a pink line. The AI is betting you’ll repeat a route.'
  const learned=g.brain.predictions
  modal('result',record?'NEW HIGH SCORE':won?'BEAT THE CLOCK':'TRY AGAIN',
    won?'Assignment sent!':g.result==='hit'?'Lost focus!':'Missed midnight!',
    stat('Score',score(g.score))+stat('Pages',g.pages+' / '+Panic.goal)+
    stat('Time played',g.time.toFixed(1)+'s')+stat('Best combo','×'+g.bestChain)+
    stat('Pings silenced',g.silenced)+stat('Close calls',g.grazes)+
    (learned?stat('AI guesses within 90 units',g.brain.correct+' / '+learned):'')+
    '<p>'+tip+'</p>', 'Play again',start)
  notes(won?[523,659,784,1047,1319]:[330,247,196,147])
}
function update(){
  const g=game
  const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value}
  text('#points',score(g.score))
  text('#timer','0:'+String(Math.ceil(Panic.duration-g.time)).padStart(2,'0'))
  text('#count',g.pages+'/'+Panic.goal)
  const hearts=$('#hearts')
  if(hearts.dataset.lives!==String(g.lives)){
    hearts.dataset.lives=g.lives
    hearts.setAttribute('aria-label',g.lives+' lives')
    hearts.innerHTML=icon('heart').repeat(g.lives)+'<span class="lost">'+icon('heart').repeat(3-g.lives)+'</span>'
  }
  const n=g.brain.samples.length
  text('#ai',n<5?'AI learning…':'AI predicting')
  text('#samples',n+' move samples')
  const active=g.shield>0
  $('#mute').disabled=active||g.energy<100
  $('#mute').style.setProperty('--charge',g.energy+'%')
  text('#charge',active?'Quiet • '+g.shield.toFixed(1)+'s':g.energy<100?'DND • '+g.energy+'%':'Do Not Disturb')
  $('#hint').hidden=g.time>3 || g.pages>0
  for(const e of g.events){
    stage.effect(e,g.time)
    if(e.type==='page'){
      const f=[0,523,659,784,988,1175][g.chain]||523
      notes([f,f*1.5])
    }
    if(e.type==='hit')tone(110,0,.25,'square')
    if(e.type==='graze')tone(990,0,.08)
    if(e.type==='mute')notes([1047,784,659,523])
    if(e.type==='warn')tone(290,0,.08)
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
$('#home').onclick=home
$('#close').onclick=()=>mode==='pause'?resume():home()
panel.oncancel=e=>{e.preventDefault();$('#close').click()}
$('#how').onclick=how
$('#start').onclick=start
$('#pause').onclick=pause
$('#mute').onclick=mute
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(mode!=='play'){
    if(mode==='menu' && e.code==='Enter' && document.activeElement===document.body)start()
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
