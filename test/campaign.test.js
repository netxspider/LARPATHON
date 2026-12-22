const {test}=require('node:test')
const assert=require('node:assert/strict')
const {seeded}=require('../public/engine.js')
const C=require('../public/campaign.js')
const game=(i,memory=[])=>C.create(960,545,i,memory,seeded(173))
function advance(g,frames){
  for(let i=0;i<frames;i++)g.step(1/120)
}

test('progress unlocks in order, survives reload and keeps the best of replays',()=>{
  const save=C.restore(null)
  const a=game(0),b=game(1)
  assert.equal(C.cleared(save),0)
  a.result='hit'
  assert.equal(C.record(save,a),0)
  b.result='sent'
  assert.equal(C.record(save,b),0)
  assert.equal(C.cleared(save),0)
  Object.assign(a,{result:'sent',time:14,score:1600})
  assert.equal(C.record(save,a),5)
  Object.assign(a,{time:5,lives:2,score:900})
  assert.equal(C.record(save,a),3)
  const restored=C.restore(JSON.stringify(save))
  assert.equal(C.cleared(restored),1)
  assert.deepEqual(restored.rows[0],{stars:7,score:1600,time:5})
  b.result='late'
  C.record(restored,b)
  assert.equal(C.cleared(restored),1)
})

test('a corrupt or oversized save cannot inject invalid movement samples',()=>{
  assert.equal(C.cleared(C.restore('{')),0)
  const invalid=[null,'bad',[5],Array(8).fill(2)]
  const valid=Array(120).fill(Array(8).fill(.5))
  const save=C.restore(JSON.stringify({rows:[{stars:'7'}],memory:[...valid,...invalid]}))
  assert.equal(C.cleared(save),0)
  assert.equal(save.memory.length,96)
  assert.ok(save.memory.every(row=>row.every(x=>x===.5)))
})

test('the first draft has a quiet opening, then slower pings than deep work',()=>{
  const draft=game(0),focus=game(3)
  assert.equal(draft.rules.goal,5)
  advance(draft,120)
  advance(focus,120)
  assert.equal(draft.pings.length,0)
  advance(draft,45)
  const speed=g=>Math.hypot(g.pings[0].vx,g.pings[0].vy)
  assert.ok(speed(draft)<speed(focus))
  assert.ok(draft.pings[0].warn>.7)
  const wide=C.create(1500,545,0)
  assert.ok(wide.keySpeed>draft.keySpeed)
})

test('deep work needs a continuous half second even with high frequency pointer events',()=>{
  const g=game(3),p=g.files[0]
  g.nextPing=Infinity
  for(let i=0;i<500;i++)g.point(p.x,p.y)
  assert.equal(g.pages,0)
  advance(g,55)
  g.point(0,0)
  g.point(p.x,p.y)
  advance(g,59)
  assert.equal(g.pages,0)
  advance(g,2)
  assert.equal(g.pages,1)
  assert.equal(g.files.length,1)
})

test('paper flight supports tap, mouse and keyboard lane targets and a safe first gate',()=>{
  const g=game(1)
  assert.deepEqual(g.gates[0].hazards,[])
  g.point(-10)
  assert.equal(g.lane,-1)
  g.point(g.w)
  assert.equal(g.lane,1)
  g.steer(9)
  assert.equal(g.lane,1)
  g.steer(0)
  advance(g,320)
  assert.equal(g.pages,1)
  g.steer(g.gates[0].hazards[0])
  advance(g,188)
  assert.equal(g.lives,2)
})

test('DND blocks upcoming red gates and still permits collecting pages',()=>{
  const g=game(4)
  g.energy=100
  advance(g,250)
  assert.ok(g.mute())
  assert.equal(g.mute(),false)
  g.steer(g.gates[0].hazards[0])
  advance(g,80)
  assert.equal(g.lives,3)
  assert.equal(g.silenced,1)
  g.steer(g.gates[0].page)
  advance(g,120)
  assert.equal(g.pages,1)
})

test('rush hour learns lane transitions without blocking a gold page',()=>{
  const g=game(4)
  for(let i=0;i<3;i++){
    g.steer(i===1?0:1)
    g.pass({page:g.lane,hazards:[]})
  }
  g.previous=0
  const gate={id:1,page:-1}
  g.steer(-1)
  g.arm(gate)
  assert.equal(gate.trained,true)
  assert.equal(gate.guess,1)
  assert.deepEqual(gate.hazards,[1])
  g.pass(gate)
  assert.equal(g.brain.predictions,1)
  assert.equal(g.brain.correct,0)
  for(let i=0;i<21;i++){
    const a={id:i,page:i%3-1}
    g.arm(a)
    assert.ok(!a.hazards.includes(a.page))
    if(i%3===2)assert.equal(a.hazards.length,2)
  }
})

test('the boss uses saved moves at a different resolution, then adds walls and a spread',()=>{
  const memory=Array(6).fill([.5,.5,0,0,0,0,.25,-.1])
  const g=C.create(600,900,5,memory,seeded(7))
  assert.equal(game(0,memory).imported,0)
  assert.equal(g.imported,6)
  assert.equal(g.aim().x,450)
  g.attack()
  assert.equal(g.savedMatches,5)
  assert.equal(g.pings.length,1)
  assert.ok(g.pings[0].origin)
  g.pages=5
  g.attack()
  assert.ok(g.pings.some(p=>p.row))
  g.pages=10
  const before=g.pings.length
  g.attack()
  assert.equal(g.pings.length,before+3)
  assert.equal(new Set(g.pings.slice(-3).map(p=>p.vx)).size,3)
})

test('a complete campaign can earn 18 stars with sequential saves and real timers',()=>{
  let save=C.restore(null)
  for(const l of C.levels){
    const g=game(l.index,save.memory)
    if(g.boss)assert.ok(g.imported>=5)
    for(let i=0;i<6000&&!g.result;i++){
      if(g.fly)g.steer(g.gates[0].page)
      else {
        const f=g.files[0]
        g.point(f.x,f.y)
        if(g.pings.length)g.mute()
      }
      g.step(1/120)
    }
    assert.equal(g.result,'sent',l.name)
    assert.equal(g.pages,l.goal)
    assert.equal(C.record(save,g),7,l.name)
    save=C.restore(JSON.stringify(save))
    assert.equal(C.cleared(save),l.index+1)
    assert.ok(save.memory.length<=100)
  }
})
