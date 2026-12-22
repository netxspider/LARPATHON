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
  assert.equal(C.frontier(save),0)
  a.result='hit'
  assert.equal(C.record(save,a),0)
  b.result='sent'
  assert.equal(C.record(save,b),0)
  assert.equal(C.frontier(save),0)
  Object.assign(a,{result:'sent',time:14,score:1600})
  assert.equal(C.record(save,a),5)
  Object.assign(a,{time:5,lives:2,score:900})
  assert.equal(C.record(save,a),3)
  const restored=C.restore(JSON.stringify(save))
  assert.equal(C.frontier(restored),1)
  assert.deepEqual(restored.rows[0],{stars:7,score:1600,time:5})
  b.result='late'
  C.record(restored,b)
  assert.equal(C.frontier(restored),1)
})

test('a corrupt or oversized save cannot inject invalid movement samples',()=>{
  assert.equal(C.frontier(C.restore('{')),0)
  const invalid=[null,'bad',[5],Array(8).fill(2)]
  const valid=Array(120).fill(Array(8).fill(.5))
  const save=C.restore(JSON.stringify({rows:[{stars:'7'}],memory:[...valid,...invalid]}))
  assert.equal(C.frontier(save),0)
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

test('older saves carry over matching boards but never skip a new boss',()=>{
  const rows=Array.from({length:6},()=>({stars:7,score:820,time:7}))
  const save=C.restore(JSON.stringify({rows}))
  assert.equal(C.frontier(save),4)
  assert.deepEqual(save.rows.map(r=>r.score).slice(0,6),[820,0,820,820,0,0])
  assert.equal(C.frontier(C.restore(JSON.stringify(save))),4)
})

test('each world ends with one boss and each boss uses distinct powers',()=>{
  assert.equal(C.levels.length,50)
  assert.deepEqual(C.levels.filter(l=>l.boss).map(l=>l.index+1),[5,10,15,20,25,30,35,40,45,50])
  C.levels.forEach(l=>assert.equal(l.world,Math.floor(l.index/5)))
  const king=game(4),owl=game(9)
  king.pages=8
  king.attack()
  assert.equal(king.pings.length,2)
  king.attack()
  assert.ok(king.pings.some(p=>p.row))
  owl.trail=Array.from({length:9},(_,i)=>({x:100+i*40,y:200}))
  owl.pages=8
  owl.attack()
  assert.equal(owl.blasts.length,3)
  assert.ok(owl.blasts[0].at<owl.blasts[1].at)
})

test('The Feed uses saved moves at a different resolution, then adds walls, echoes and a spread',()=>{
  const memory=Array(6).fill([.5,.5,0,0,0,0,.25,-.1])
  const g=C.create(600,900,14,memory,seeded(7))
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
  g.attack()
  assert.ok(g.blasts.length)
  g.pages=10
  const before=g.pings.length
  g.attack()
  assert.equal(g.pings.length,before+3)
  assert.equal(new Set(g.pings.slice(-3).map(p=>p.vx)).size,3)
})

test('moving sheets reflect at boundaries and numbered sheets require the correct order',()=>{
  const g=game(13)
  g.nextPing=Infinity
  const [a,b,c]=g.files
  Object.assign(a,{x:44,y:110,vx:-60})
  Object.assign(b,{x:330,y:180})
  Object.assign(c,{x:650,y:180})
  advance(g,1)
  assert.equal(a.vx,60)
  g.point(c.x,c.y)
  assert.equal(g.pages,0)
  g.point(a.x,a.y)
  assert.equal(g.pages,1)
  assert.deepEqual(g.files.map(f=>f.number),[2,3,4])
})

test('blasts have a safe warning, catch swipes while active, and are silenced by DND',()=>{
  const g=game(6)
  g.nextPing=Infinity
  g.burst(1)
  advance(g,119)
  assert.equal(g.lives,3)
  g.point(5,g.h/2)
  advance(g,3)
  g.point(g.w-5,g.h/2)
  assert.equal(g.lives,2)
  g.energy=100
  g.mute()
  assert.equal(g.blasts.length,0)
  advance(g,250)
  assert.equal(g.lives,2)
})

test('blue pages add four seconds before the short timer expires',()=>{
  const g=game(7)
  const f=g.files[1]
  assert.equal(f.bonus,true)
  g.point(f.x,f.y)
  assert.equal(g.deadline,16)
})

test('relay requires both endpoints in time and restarts a missed link',()=>{
  const g=game(10)
  g.nextPing=Infinity
  const [a,b]=g.files
  g.point(a.x,a.y)
  assert.equal(g.linkUntil,3)
  g.point(g.w,0)
  advance(g,365)
  assert.equal(g.linkUntil,0)
  g.point(a.x,a.y)
  g.point(b.x,b.y)
  assert.equal(g.pages,1)
  assert.equal(g.files.length,2)
  assert.ok(g.files.every(f=>f!==a&&f!==b))
})

test('crossfire shares an aim and side channels change orientation with a safe gap',()=>{
  const cross=game(8)
  cross.attack()
  assert.equal(cross.pings[0].target,cross.pings[1].target)
  const g=game(11)
  g.attack()
  const gap=g.pings.find(p=>p.gap).gap
  assert.ok(g.pings.every(p=>p.side&&p.vy===0&&Math.abs(p.y-gap)>60))
  g.attack()
  assert.ok(g.pings.some(p=>p.vy&&!p.side))
})

test('the full route climbs from bottom left, varies with the seed and restores intact',()=>{
  const save=C.restore(null)
  assert.deepEqual(C.path(save.seed),C.path(C.restore(JSON.stringify(save)).seed))
  assert.notDeepEqual(C.path(12),C.path(13))
  for(let seed=1;seed<=150;seed++){
    const points=C.path(seed)
    assert.equal(points.length,50)
    assert.equal(points[0].x,100)
    assert.ok(points[0].y>5790)
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      assert.ok(b.x>=100&&b.x<=890)
      assert.ok(a.y-b.y>=68)
      assert.ok(Math.abs(b.x-a.x)>=160)
    }
  }
})

test('the previous 15-level campaign opens at level 16 with its earned stars',()=>{
  const old={rows:Array(15).fill({stars:5,score:600,time:6.2})}
  const save=C.restore(JSON.stringify(old))
  assert.equal(C.frontier(save),15)
  assert.equal(save.rows[14].score,600)
  assert.equal(save.rows[15].stars,0)
})

test('two timed copies fire distinct shots and disappear after four seconds',()=>{
  const g=game(19)
  advance(g,100)
  assert.equal(g.copies.length,2)
  assert.equal(g.pings.length,3)
  assert.equal(new Set(g.pings.map(p=>p.x)).size,3)
  assert.ok(g.copyUntil-g.time>3.9)
  g.nextPing=Infinity
  advance(g,465)
  assert.equal(g.copies.length,2)
  advance(g,13)
  assert.equal(g.copies.length,0)
  g.time=g.specialAt+.01
  g.attack()
  assert.equal(g.copies.length,2)
})

test('time lock freezes input, timer, attacks and pickups, then gives a safe exit',()=>{
  const g=game(24)
  g.pings.push({x:80,y:80,vx:50,vy:10,warn:0,closest:Infinity})
  g.energy=100
  advance(g,100)
  const snapshot=()=>[g.time,g.remaining,g.pages,g.energy,g.score,g.player.x,g.player.y,g.pings[0].x,g.brain.samples.length]
  const locked=snapshot()
  assert.ok(g.frozen>1.9)
  assert.equal(g.blasts.length,5)
  assert.ok(g.blasts.some(b=>b.delay>0))
  assert.ok(g.blasts.every(b=>Math.hypot(g.exit.x-b.x,g.exit.y-b.y)>b.r+30))
  g.point(g.files[0].x,g.files[0].y)
  assert.equal(g.mute(),false)
  for(let i=0;i<230;i++)g.step(1/120,{x:1,y:1})
  assert.deepEqual(snapshot(),locked)
  assert.ok(g.blasts.every(b=>!b.delay))
  while(g.frozen)g.step(1/120)
  assert.deepEqual(snapshot(),locked)
  assert.ok(g.safe>.8)
  g.point(g.exit.x,g.exit.y)
  advance(g,204)
  assert.equal(g.lives,3)
  assert.ok(g.time>locked[0])
})

test('time traps punish standing still only after the release and warning interval',()=>{
  const g=game(24)
  advance(g,100)
  while(g.frozen)g.step(1/120)
  advance(g,140)
  assert.equal(g.lives,3)
  advance(g,25)
  assert.equal(g.lives,2)
})

test('the last boss combines split shots, a time lock and the final barrage',()=>{
  const g=game(49)
  g.time=1
  g.attack()
  assert.equal(g.copies.length,2)
  g.pages=6
  g.attack()
  assert.equal(g.frozen,2)
  assert.ok(g.blasts.length>=5)
  while(g.frozen)g.step(1/120)
  g.pages=12
  g.pattern=3
  const n=g.pings.length
  g.attack()
  assert.equal(g.pings.length,n+3)
})

test('retry help increases recovery time without changing objectives or stars',()=>{
  const a=game(39),b=C.create(960,545,39,[],seeded(173),2)
  assert.equal(b.energy,100)
  assert.equal(b.level.goal,a.level.goal)
  a.attack()
  b.attack()
  assert.ok(b.nextPing>a.nextPing)
  assert.equal(b.mute(),true)
  const g=game(29)
  g.pages=9
  g.attack()
  assert.equal(g.stripes.length,2)
  g.energy=100
  g.mute()
  assert.equal(g.stripes.length,0)
})

test('all 50 boards can earn 150 stars with real hazards, timing, replays and saved progress',()=>{
  let save=C.restore(null)
  for(const l of C.levels){
    // A fast pointer follows each target. Some routes require a replay for
    // the no-hit star. All attempts here run at the standard difficulty.
    for(let attempt=0;attempt<20&&save.rows[l.index].stars!==7;attempt++){
      const g=C.create(960,545,l.index,save.memory,seeded(173+attempt))
      if(g.boss)assert.ok(g.imported>=5)
      for(let i=0;i<8000&&!g.result;i++){
        const f=g.files[g.linkUntil?1:0]
        g.point(f.x,f.y)
        if(g.pings.length||g.blasts.length||g.stripes.length)g.mute()
        g.step(1/120)
      }
      if(g.result==='sent')assert.equal(g.pages,l.goal)
      C.record(save,g)
    }
    assert.equal(save.rows[l.index].stars,7,l.name)
    save=C.restore(JSON.stringify(save))
    assert.equal(C.frontier(save),l.index+1)
    assert.ok(save.memory.length<=100)
  }
})
