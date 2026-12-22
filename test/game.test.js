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
  for(let i=16;i<=22;i++) observe(i/5)
  assert.equal(model.predictions,0)
  observe(4.42)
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
