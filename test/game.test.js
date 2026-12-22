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
