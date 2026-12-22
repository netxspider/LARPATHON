const {test} = require('node:test')
const assert = require('node:assert/strict')
const {Game,goal,duration} = require('../public/engine.js')
function run(g,n,input={}) {
  for (let i=0;i<n;i++) g.step(1/60,input)
}
test('movement is bounded and diagonal speed is normalized',()=>{
  const g=new Game(960,540)
  run(g,30,{x:1,y:1})
  assert.ok(Math.abs(Math.hypot(g.player.x-480,g.player.y-270)-177.5)<.01)
  run(g,90,{x:1,y:1})
  assert.equal(g.player.x,945)
  assert.equal(g.player.y,525)
})
test('collect all pages, cap multiplier, freeze after submission',()=>{
  const g=new Game(480,720)
  g.nextPing=Infinity
  while(!g.result) g.step(1/60,{target:g.files[0]})
  assert.equal(g.result,'sent')
  assert.equal(g.pages,goal)
  assert.equal(g.bestChain,5)
  const score=g.score
  run(g,60)
  assert.equal(g.score,score)
  assert.equal(g.mute(),false)
})
test('one hit grants grace, third hit ends run',()=>{
  const g=new Game(960,540)
  g.nextPing=Infinity
  for(let i=0;i<3;i++){
    g.collide(g.player)
    g.collide(g.player)
    assert.equal(g.lives,2-i)
    run(g,100)
  }
  assert.equal(g.result,'hit')
})
test('a near miss pays once and silence clears active threats',()=>{
  const g=new Game(960,540)
  const ping={x:480,y:310,closest:Infinity}
  g.pings=[ping]
  g.collide(ping)
  ping.y+=50
  g.collide(ping)
  g.collide(ping)
  assert.equal(g.grazes,1)
  assert.equal(g.mute(),false)
  g.energy=100
  assert.ok(g.mute())
  run(g,150)
  assert.equal(g.pings.length,0)
  assert.equal(g.energy,0)
  run(g,40)
  assert.ok(g.pings.length)
})
test('deadline ends a stationary run even without pings',()=>{
  const g=new Game(960,540)
  g.nextPing=Infinity
  run(g,duration*60+1)
  assert.equal(g.result,'late')
})
test('opposite training traces change the aim for the exact same player state',()=>{
  const {Predictor}=require('../public/engine.js')
  function train(sign) {
    const model=new Predictor()
    const p={x:480,y:270,vx:0,vy:0}
    assert.equal(model.predict(0,p,960,540,[]).learned,false)
    for (let i=0;i<6;i++) {
      model.observe(i*3,p,960,540,[])
      model.observe(i*3+1.5,{...p,x:480+sign*180},960,540,[])
    }
    return model.predict(17,p,960,540,[])
  }
  assert.ok(train(1).x>600)
  assert.ok(train(-1).x<360)
})
test('the live game trains from actual movement and grades forecasts',()=>{
  const g=new Game(960,540)
  run(g,45,{x:1})
  run(g,75,{y:-1})
  run(g,45,{x:-1})
  assert.equal(g.aim().learned,true)
  run(g,120)
  assert.ok(g.brain.predictions>=1)
})
test('score a forecast at its deadline even between training samples',()=>{
  const {Predictor}=require('../public/engine.js')
  const model=new Predictor()
  const p={x:300,y:245,vx:0,vy:0}
  const observe=t=>model.observe(t,p,960,540,[])
  for(let i=0;i<=15;i++) observe(i/5)
  assert.ok(model.predict(3.01,p,960,540,[]).learned)
  for(let i=16;i<=20;i++) observe(i/5)
  assert.equal(model.predictions,0)
  observe(4.12)
  assert.equal(model.correct,1)
})
test('warning markers sit on the incoming trajectory from all four sides',()=>{
  for(const side of [0,.25,.5,.75]){
    const g=new Game(960,540,()=>side)
    g.launch()
    const {x,y,warning,vx,vy}=g.pings[0]
    assert.ok(Math.abs((warning.x-x)*vy-(warning.y-y)*vx)<1e-6)
    assert.ok(Math.abs(Math.min(warning.x,warning.y,g.w-warning.x,g.h-warning.y)-12)<1e-6)
  }
})
test('quiet time earns points without recharging itself',()=>{
  const g=new Game(960,540)
  for(let i=0;i<4;i++) g.collect(g.player)
  assert.equal(g.mute(),true)
  const score=g.score
  g.collect(g.player)
  assert.ok(g.score>score)
  assert.equal(g.energy,0)
  run(g,181)
  g.collect(g.player)
  assert.equal(g.energy,15)
})
test('pointer input reaches the requested position before the next simulation tick',()=>{
  const g=new Game(960,540)
  g.point(947,530)
  assert.deepEqual([g.player.x,g.player.y,g.time],[947,530,0])
  g.step(1/120)
  assert.deepEqual([g.player.x,g.player.y],[947,530])
  g.point(-1,600)
  assert.deepEqual([g.player.x,g.player.y],[0,540])
})
test('one flick can collect a page and collide, but cannot hit a warning',()=>{
  const g=new Game(960,540)
  g.files=[{x:620,y:270}]
  g.pings=[{x:720,y:270,warn:.2,closest:Infinity},{x:850,y:270,warn:0,closest:Infinity}]
  g.point(959,270)
  assert.ok(g.pages>=1)
  assert.equal(g.lives,2)
  assert.equal(g.pings[0].x,720)
  assert.equal(g.player.x,959)
})
test('daily route resets at midnight IST and stays fixed across boards and retries',()=>{
  const {dayKey}=require('../public/engine.js')
  assert.equal(dayKey(Date.parse('2026-12-22T18:29:59Z')),'2026-12-22')
  assert.equal(dayKey(Date.parse('2026-12-22T18:30:00Z')),'2026-12-23')
  function route(w,h,day){
    const g=new Game(w,h,Math.random,'daily',day)
    assert.equal(g.lives,1)
    assert.equal(g.remaining,30)
    const positions=[]
    while(!g.result && g.time<31){
      const file=g.files[0]
      positions.push([Math.round(file.x/w*1000),Math.round(file.y/h*1000)])
      g.nextPing=Infinity
      g.step(.6,{target:file})
    }
    assert.equal(g.result,'sent')
    assert.equal(positions.length,15)
    return positions
  }
  const a=route(960,540,'2026-12-22')
  assert.deepEqual(a,route(455,750,'2026-12-22'))
  assert.notDeepEqual(a,route(960,540,'2026-12-23'))
})
test('overtime rewards each page with a second and continues past 15 pages',()=>{
  const g=new Game(960,540,Math.random,'overtime')
  g.nextPing=Infinity
  run(g,240)
  const before=g.remaining
  g.collect(g.player)
  assert.equal(g.remaining,before+1)
  for(let i=0;i<15;i++)g.collect(g.player)
  assert.equal(g.remaining,18)
  assert.equal(g.result,'')
  assert.equal(g.wave,4)
  assert.equal(g.mute(),true)
  assert.equal(g.shield,1.6)
  run(g,1081)
  assert.equal(g.result,'late')
})
test('a chat wall has an open lane and autoplay crosses from opposite edges',()=>{
  for(const w of [455,960]){
    const g=new Game(w,545)
    for(let i=0;i<5;i++)g.collect(g.player)
    g.attack()
    assert.equal(g.waveName,'Group chat')
    const x=g.pings.find(p=>p.gap!=null).gap
    assert.ok(g.pings.every(p=>p.row&&Math.abs(p.x-x)>63))
    g.mute()
    assert.equal(g.pings.length,0)
    for(let i=0;i<5;i++)g.collect(g.player)
    g.attack()
    assert.equal(g.waveName,'Autoplay')
    assert.equal(g.pings.length,2)
    const [a,b]=g.pings
    assert.ok(a.vx*b.vx<0 || a.vy*b.vy<0)
    assert.equal(a.target,b.target)
  }
})
test('daily one-hit rule stops the run even in a long swipe',()=>{
  const g=new Game(960,540,Math.random,'daily')
  g.pings=[{x:680,y:270,warn:0,closest:Infinity}]
  g.point(940,270)
  assert.equal(g.result,'hit')
  assert.ok(g.player.x<680)
})
test('prediction report saves actual positions independently of later movement',()=>{
  const g=new Game(960,540)
  g.nextPing=Infinity
  run(g,160)
  const predicted=g.aim()
  run(g,90,{x:1})
  const item=g.brain.lastForecast
  assert.equal(item.guess,predicted)
  assert.ok(Math.abs(item.error-355*1.1)<7)
  const x=item.actual.x
  run(g,10,{x:-1})
  assert.equal(item.actual.x,x)
})
test('a Daily race link contains only date and page splits and expires the next day',()=>{
  const {raceHash,readRace}=require('../public/engine.js')
  const times=[20,121,225,3000],day='2026-12-22'
  const hash=raceHash(day,times)
  assert.deepEqual(readRace(hash,day),times)
  assert.equal(readRace(hash,'2026-12-23'),null)
  for(const value of ['zzz','4.2','1..2','1.q#','',Array(16).fill('1').join('.')]){
    assert.equal(readRace('#daily/'+day+'/'+value,day),null)
  }
})
test('Daily ghost uses normalized positions and ranks pages before speed',()=>{
  const {ghostPosition,betterRun}=require('../public/engine.js')
  const g=new Game(960,540,Math.random,'daily')
  g.point(720,135)
  run(g,5)
  assert.deepEqual(ghostPosition(g.track,.025),{x:.625,y:.375})
  assert.equal(ghostPosition(g.track,1),null)
  assert.ok(betterRun([20,80],[20,120]))
  assert.ok(betterRun([30,120],[20]))
  assert.equal(betterRun([15],[20,90]),false)
  assert.equal(betterRun([],[1]),false)
  assert.equal(new Game(960,540).track,null)
})
