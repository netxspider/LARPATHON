// Each district ends with a boss. The map and simulation use the same rules.
const Campaign=((P)=>{
  const worlds=['Sunset District','Moonlit Pines','Starfall Summit','Mirror Harbor','Frostline','Ember Foundry',
    'Coral Depths','Sky Garden','Neon Circuit','Midnight Citadel']
  const levels=[
    ['First draft','draft',5,35,12,'Move onto the gold pages. Dodge the pink alerts.'],
    ['Loose sheets','drift',6,34,13,'Catch wandering pages as they bounce off the edges.'],
    ['Group project','chat',8,34,14,'Slip through the mint gap in each wall of messages.'],
    ['Deep work','focus',7,31,16,'Stay on each page for half a second to fill its ring.'],
    ['King Spam','king',10,36,18,'Break the crown with gold pages. Dodge its volleys and chat walls.'],
    ['Paper trail','order',9,34,17,'Collect pages in number order. The next one glows gold.'],
    ['Pop quiz','burst',9,31,15,'Move out of the red circles before they burst.'],
    ['Borrowed time','time',10,12,16,'Beat the short clock. Each blue page adds four seconds.'],
    ['Crossfire','cross',10,35,17,'Catch drifting pages while paired alerts close in from both sides.'],
    ['Night Owl','owl',12,40,21,'The owl marks your trail for blasts. Avoid backtracking when its eyes flash.'],
    ['Signal relay','relay',6,42,21,'Touch gold, then mint within three seconds. Each linked pair scores one page.'],
    ['Side channels','side',11,37,19,'Chat walls now sweep from all four sides. Look for the mint gaps.'],
    ['Still point','still',8,36,19,'Fill each focus ring between blasts. Use Do Not Disturb to make space.'],
    ['Final edits','shuffle',12,42,23,'Chase numbered pages in order while they drift through chat walls.'],
    ['The Feed','feed',15,45,24,'Break 15 shields. Dodge the Feed’s predictions, trail blasts and triple shots.'],

    ['Reflections','orbit',11,38,19,'Catch pages as they circle their starting points.'],
    ['Double vision','order cross',10,38,19,'Collect numbers in order. Two alerts share a target, so turn away from it.'],
    ['Return address','relay burst',6,43,21,'Link gold to mint before the timer runs out. Stay clear of the red echoes.'],
    ['Cut and paste','drift chat',12,40,20,'Chase loose pages through the gaps in chat walls.'],
    ['The Splitter','split',13,43,23,'Two copies attack for four seconds. Watch their dotted lines and change direction.'],

    ['Cold snap','grid',11,39,20,'Step out of the striped frost lanes before they flash.'],
    ['Thin ice','focus drift',8,38,19,'Follow a moving page for half a second to fill the ring.'],
    ['Clock repair','time burst',12,17,20,'Grab blue pages for four extra seconds. Sidestep delayed blasts.'],
    ['Whiteout','order grid',11,40,21,'Take numbered pages between frost lanes. A charged moon clears the ice.'],
    ['Timekeeper','freeze',14,44,24,'Time stops for two seconds. Plan your exit, then leave the traps when the clock restarts.'],

    ['Sparks','battery swarm',12,37,20,'Dodge the fan of sparks. Mint lightning pages give extra DND charge.'],
    ['Pressure plate','focus grid',9,38,21,'Fill each focus ring between red stripes. Wait outside until a stripe fades.'],
    ['Hot wire','relay drift',7,44,23,'Link each drifting gold page to its moving mint partner in three seconds.'],
    ['Rolling blackouts','orbit side',12,41,22,'Follow circling pages through alternating horizontal and vertical chat walls.'],
    ['The Furnace','forge',15,45,24,'The Furnace stamps rows and columns of fire. Escape the glowing cross before ignition.'],

    ['Riptide','tide',13,39,21,'Cross the rings of bubbles through the spaces between them.'],
    ['Current affairs','orbit burst',13,40,21,'Collect orbiting pages. Keep moving away from the last blast marker.'],
    ['Depth charge','time drift cross',13,19,22,'Catch moving blue pages before the clock runs down. Dodge paired pings.'],
    ['Below deck','order tide',12,43,22,'Follow the numbers and slip out between the bubble traps.'],
    ['Maelstrom','vortex',15,46,25,'Leave the eye of the whirlpool before the rings collapse onto your old position.'],

    ['Pollination','relay swarm',7,45,24,'Link gold to mint between fans of incoming alerts.'],
    ['Wind chimes','drift side battery',13,41,22,'Catch lightning pages to charge a way through the sweeping chat walls.'],
    ['Nest watch','focus tide',10,40,22,'Finish your focus ring in the spaces between bubble traps.'],
    ['Petal storm','order orbit swarm',12,45,24,'Chase numbers around their orbits. Let the swarm pass before crossing.'],
    ['Queen Byte','queen',16,47,26,'The queen fires alternating fans of stingers. Move between the dotted lines.'],

    ['Short circuit','grid drift',14,40,22,'Weave between electric lanes while chasing moving pages.'],
    ['Power surge','time order swarm',13,21,23,'Follow the numbers. Every third page restores four seconds.'],
    ['Switchboard','relay side',8,48,26,'Connect gold and mint across chat walls. Silence the wall before starting a link.'],
    ['Live wire','focus orbit burst',10,43,24,'Hold on circling pages. Move away before your shadow explodes.'],
    ['Glitch','glitch',16,48,27,'Glitch swaps sides, fires a burst and triggers a laser lane. Watch the new launch point.'],

    ['No signal','order drift grid',14,46,25,'Chase numbers in the moving stack. Step out of the warning stripes.'],
    ['Last transmission','relay orbit burst',8,50,27,'Link orbiting pairs without doubling back over your trail.'],
    ['Do not disturb','focus side battery',11,46,25,'Stay on lightning pages to charge silence. Use it to finish a ring in the path of a wall.'],
    ['One minute left','drift mix',15,47,26,'The pattern rotates through walls, blasts, laser lanes and crossfire.'],
    ['The Deadline','deadline',18,52,30,'Survive the copies, escape the time traps and dodge the last barrage to send your assignment.']
  ].map(([name,kind,goal,seconds,par,tip],index)=>({
    name,kind,goal,seconds,par,tip,index,lives:3,world:Math.floor(index/5),
    boss:(index+1)%5===0,clock:'11:'+String(Math.round(index*59/49)).padStart(2,'0')
  }))
  // Randomized once per browser. Every stop is higher than the previous one.
  // Separate the last two stops from each world's nameplate.
  function path(seed){
    const rng=P.seeded(seed)
    const points=[]
    let x=100,direction=1
    for(const l of levels){
      const i=l.index,j=i%5
      if(i){
        const step=170+Math.round(rng()*190)
        if(rng()<.24)direction*=-1
        if(x+direction*step<110||x+direction*step>890)direction*=-1
        x=P.limit(x+direction*step,110,890)
      }
      const lift=[84,185,286,389,494][j]+(i?Math.round((rng()-.5)*32):0)
      points.push({x,y:(worlds.length-l.world)*590-lift})
    }
    return points
  }
  function restore(raw){
    let saved
    try{saved=JSON.parse(raw)}catch{}
    // Keep scores only for matching boards from the six-stage edition.
    // Players who already passed its second stage can still reach stage 3.
    const legacy=saved?.rows?.length===6
    const rows=levels.map((_,i)=>{
      const row=legacy&&![0,2,3].includes(i)?null:saved?.rows?.[i]
      return {stars:Number.isInteger(row?.stars)&&row.stars&1?row.stars&7:0,
        score:Number.isSafeInteger(row?.score)?Math.max(0,row.score):0,
        time:Number.isFinite(row?.time)&&row.time>0?row.time:0}
    })
    const skip=legacy?!!(saved.rows[1]?.stars&1):saved?.skip===true
    const memory=Array.isArray(saved?.memory)?saved.memory.slice(-100).filter(a=>
      Array.isArray(a)&&a.length===8&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1)):[]
    return {rows,memory,skip,seed:Number.isSafeInteger(saved?.seed)?saved.seed:Math.floor(Math.random()*2147483647)}
  }
  function frontier(data){
    const index=data.rows.findIndex((r,i)=>!r.stars&&!(i===1&&data.skip))
    return index===-1?levels.length:index
  }
  function record(data,g){
    const l=g.level,row=data.rows[l.index]
    if(g.result!=='sent'||l.index>frontier(data))return 0
    const stars=1|(g.time<=l.par?2:0)|(g.lives===l.lives?4:0)
    row.stars|=stars
    row.score=Math.max(row.score,g.score)
    row.time=Math.min(row.time||Infinity,g.time)
    if(!l.boss){
      const learned=g.brain.samples.filter(s=>!s.fromSave).map(s=>
        [...s.features,s.dx/g.w,s.dy/g.h].map(v=>Math.round(v*1000)/1000))
      data.memory=data.memory.concat(learned).slice(-100)
    }
    return stars
  }
  class Board extends P.Game {
    constructor(w,h,l,memory,rng,losses){
      super(w,h,rng)
      this.rules=this.level=l
      this.kind=l.kind
      this.deadline=l.seconds
      this.keySpeed=P.limit(Math.max(w,h)*.41,405,580)
      this.energy=l.index===0?70:40
      this.nextPing=l.index===0?1.35:.8
      this.boss=l.boss
      this.assist=losses>=2
      if(this.assist)this.energy=100
      this.rest=this.assist?(losses>=4?1.8:1.38):1
      this.flags=new Set(l.kind.split(' '))
      this.frozen=0
      this.copyUntil=0
      this.stripes=[]
      this.specialAt=.75
      this.warp=0
      this.focus=this.flags.has('focus')||l.kind==='still'
      this.ordered=this.flags.has('order')||l.kind==='shuffle'
      this.moving=this.flags.has('drift')||['cross','shuffle'].includes(l.kind)
      this.orbit=this.flags.has('orbit')
      this.relay=this.flags.has('relay')
      this.blasts=[]
      this.trail=[]
      this.nextSample=0
      this.serial=0
      this.pageDelay=this.focus?.32:this.ordered?.44:.82
      this.files=[]
      const count=this.focus?1:this.ordered?3:2
      for(let i=0;i<count;i++)this.spawnFile()
      if(l.kind!=='draft'){
        this.brain.samples=memory.map(a=>({fromSave:true,features:a.slice(0,6),dx:a[6]*w,dy:a[7]*h}))
      }
      this.imported=this.brain.samples.length
    }
    spawnFile(){
      // The base constructor spawns its own initial pages before level setup.
      if(!this.level)return
      super.spawnFile()
      const f=this.files.at(-1)
      f.number=++this.serial
      if(this.boss)f.y=123+(f.y-40)*(this.h-163)/(this.h-80)
      if(this.moving){
        const angle=this.random()*Math.PI*2,speed=this.focus?49:this.relay?55:Math.min(100,54+this.level.world*13)
        f.vx=Math.cos(angle)*speed
        f.vy=Math.sin(angle)*speed
      }
      if(this.orbit){
        const r=this.focus?30:47
        f.orbit={x:P.limit(f.x,r+42,this.w-r-42),y:P.limit(f.y,r+42,this.h-r-42),r,angle:this.random()*Math.PI*2}
      }
      if(this.flags.has('time'))f.bonus=f.number%3===(this.ordered?0:2)
      if(this.flags.has('battery'))f.battery=f.number%3===1
      if(this.relay)f.ready=this.time
    }
    get copies(){
      return this.copyUntil>this.time?[{x:this.w*.15,y:56},{x:this.w*.85,y:56}]:[]
    }
    get core(){
      if(this.kind==='glitch')return {x:this.w*(this.warp%2?.78:.22),y:56}
      if(this.copies.length)return {x:this.w*(.5+.08*Math.sin(this.time*3)),y:56}
      return {x:this.w*(.5+.24*Math.sin(this.time*1.18)),y:56+6*Math.sin(this.time*3)}
    }
    get phase(){return Math.min(2,Math.floor(this.pages*3/this.level.goal))}
    get ability(){
      if(this.frozen)return 'FROZEN '+this.frozen.toFixed(1)+'s'
      if(this.copies.length)return 'COPIES '+(this.copyUntil-this.time).toFixed(1)+'s'
      return ({
        split:['MIRROR','TWIN FIRE','ECHO SHOT'],
        freeze:['TIME LOCK','ICE TRAPS','DEEP FREEZE'],
        forge:['HOT STEEL','CROSS BURN','IGNITION'],
        vortex:['RIPTIDE','WHIRLPOOL','UNDERTOW'],
        queen:['STING','SWARM','ROYAL GUARD'],
        glitch:['WARP','SWITCH','POWER SURGE'],
        deadline:['MIRROR','TIME LOCK','LAST CALL'],
        king:['AIM LOCK','CHAT STORM','TWIN SHOT'],
        owl:['NIGHT STRIKE','ECHO BLAST','TRAIL STORM'],
        feed:['AIM LOCK','CHAT + ECHO','TRIPLE SHOT']
      })[this.kind]?.[this.phase]
    }
    point(x,y){
      if(!this.frozen)super.point(x,y)
    }
    step(dt,input){
      if(this.result)return
      if(this.frozen){
        const before=this.frozen
        this.frozen=Math.max(0,this.frozen-dt)
        for(const b of this.blasts)if(b.delay>0)b.delay=Math.max(0,b.delay-dt)
        if(before&&!this.frozen){
          this.safe=Math.max(this.safe,.85)
          this.emit('phase',this.player,'MOVE!')
        }
        return
      }
      if(this.orbit)for(const f of this.files){
        const o=f.orbit,angle=o.angle+this.time*1.33
        f.x=o.x+Math.cos(angle)*o.r
        f.y=o.y+Math.sin(angle)*o.r
      }
      this.stripes=this.stripes.filter(s=>s.at+.34>this.time)
      if(this.copyUntil&&this.time>=this.copyUntil)this.copyUntil=0
      if(this.moving)for(const f of this.files){
        for(const [axis,size] of [['x',this.w],['y',this.h]]){
          const v='v'+axis
          f[axis]+=f[v]*dt
          if(f[axis]<44||f[axis]>size-44){
            f[axis]=P.limit(f[axis],44,size-44)
            f[v]*=-1
          }
        }
      }
      if(this.time>=this.nextSample){
        this.trail.unshift({x:this.player.x,y:this.player.y})
        this.trail.length=Math.min(9,this.trail.length)
        this.nextSample=this.time+.12
      }
      this.blasts=this.blasts.filter(b=>b.at+.35>this.time)
      if(!this.blasts.length)this.exit=null
      for(const b of this.blasts)if(b.source){
        const f=P.limit(1-(b.at-this.time)/1.2,0,1),s=b.source
        b.x=s.x+(s.cx-s.x)*f
        b.y=s.y+(s.cy-s.y)*f
      }
      if(this.linkUntil&&this.time+dt>=this.linkUntil){
        this.linkUntil=0
        this.emit('miss',this.player,'RELINK')
      }
      // Keyboard travel is speed-limited. Give it a little extra warning time.
      if(input?.x||input?.y)this.keyboardUntil=this.time+1.2
      super.step(dt,input)
    }
    pickUp(dt=0){
      const near=(f,r)=>Math.hypot(this.player.x-f.x,this.player.y-f.y)<=r
      for(const b of this.blasts){
        if(!b.spent&&this.time>=b.at&&near(b,b.r)){
          b.spent=true
          this.collide({...this.player,closest:Infinity})
          if(this.result)return
        }
      }
      for(const s of this.stripes){
        if(!s.spent&&this.time>=s.at&&Math.abs(this.player[s.axis]-s.pos)<s.r){
          s.spent=true
          this.collide({...this.player,closest:Infinity})
          if(this.result)return
        }
      }
      if(!this.focus&&!this.ordered&&!this.relay)return super.pickUp()
      const f=this.files[this.linkUntil?1:0]
      if(!f||f.ready>this.time)return
      if(!near(f,this.focus?38:32)){f.progress=0;return}
      if(this.focus){
        f.progress=(f.progress||0)+dt
        if(f.progress<.5)return
      }
      if(this.relay&&!this.linkUntil){
        // Long landscape diagonals must remain reachable by keyboard.
        // Allow time to follow a moving endpoint even on the widest screens.
        const end=this.files[1]
        const travel=Math.hypot(end.x-f.x,end.y-f.y)/(this.keySpeed-(this.moving?55:0))
        this.linkUntil=this.time+Math.max(3,travel+.52)
        this.emit('page',f,'LINK!')
        return
      }
      this.linkUntil=0
      this.files.splice(0,this.relay?2:1)
      this.collect(f)
      if(!this.result&&(this.relay||this.level.goal-this.pages>this.files.length)){
        this.spawnFile()
        if(this.relay)this.spawnFile()
      }
    }
    mute(){
      if(this.frozen||!super.mute())return false
      this.silenced+=this.stripes.length
      this.score+=30*this.stripes.length
      this.stripes=[]
      this.silenced+=this.blasts.length
      this.score+=30*this.blasts.length
      this.blasts=[]
      this.exit=null
      return true
    }
    burst(count){
      for(let i=0;i<count;i++){
        const p=this.trail[i*3]||this.player
        if(this.blasts.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<55))continue
        this.blasts.push({x:p.x,y:p.y,r:67,at:this.time+1+i*.14})
      }
      this.emit('warn',this.player)
    }
    sideChat(){
      const rows=Math.max(3,Math.floor(this.h/82)),step=this.h/rows
      const gap=Math.floor(this.random()*rows),dir=this.random()<.5?1:-1
      const x=dir>0?-60:this.w+60
      for(let i=0;i<rows;i++){
        if(i===gap)continue
        const y=step*(i+.5)
        this.pings.push({x,y,vx:dir*P.limit(this.w/3,210,400),vy:0,
          warning:{x:dir>0?12:this.w-12,y},target:{x:dir>0?this.w-12:12,y},
          row:true,side:true,gap:i===(gap===0?1:0)?step*(gap+.5):null,
          message:['Chat','Ping!'],warn:.95,closest:Infinity})
      }
      this.emit('warn',this.player)
    }
    volley(spread,core=this.core,target=this.aim()){

      this.savedMatches=target.savedMatches||0
      const distance=Math.hypot(target.x-core.x,target.y-core.y)
      const angle=Math.atan2(target.y-core.y,target.x-core.x)
      for(const d of spread){
        const a=angle+d,speed=P.limit(distance/.58,220,this.kind==='king'?340:460)
        this.pings.push({...core,warning:core,origin:true,closest:Infinity,
          vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,warn:this.kind==='king'?.78:.58,
          target:d?{x:core.x+distance*Math.cos(a),y:core.y+distance*Math.sin(a)}:target,
          message:['Reels',d?'Watch next':'For you']})
      }
      this.emit('warn',core)
    }
    // Traps resolve against the simulation clock, which stops during a freeze.
    freezeTime(){
      this.frozen=2
      this.specialAt=this.time+7
      const p=this.player
      const exit={x:p.x+(p.x<this.w/2?118:-118),y:p.y}
      this.exit=exit
      const traps=[{x:p.x,y:p.y}]
      for(let i=0;i<40&&traps.length<5+this.phase;i++){
        const x=48+this.random()*(this.w-96),y=48+this.random()*(this.h-96)
        if(Math.hypot(x-exit.x,y-exit.y)<103||traps.some(a=>Math.hypot(x-a.x,y-a.y)<110))continue
        traps.push({x,y})
      }
      traps.forEach((point,i)=>this.blasts.push({...point,r:56,delay:.2*i,at:this.time+1.3+.055*i,ice:true}))
      this.emit('freeze',p)
    }
    stripe(axis){
      const pos=this.player[axis]
      this.stripes.push({axis,pos,r:42,at:this.time+1.18})
      this.emit('warn',this.player)
    }
    ring(collapse=false){
      const p=this.player,theta=this.random()*Math.PI
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3+theta
        const r=collapse?155:122
        const x=p.x+r*Math.cos(a),y=p.y+r*Math.sin(a)
        if(x<0||x>this.w||y<0||y>this.h)continue
        this.blasts.push({x,y,r:42,at:this.time+1.2,source:collapse?{x,y,cx:p.x,cy:p.y}:null})
      }
      this.emit('warn',p)
    }
    special(n,phase){
      const k=this.kind,last=k==='deadline'
      if(k==='split'||(last&&phase===0)){
        if(this.time>=this.specialAt){
          this.copyUntil=this.time+4
          this.specialAt=this.time+8
          this.emit('phase',this.core,'SPLIT!')
        }
        if(this.copies.length){
          const target=this.aim()
          this.volley([0],this.core,target)
          this.copies.forEach((c,i)=>{
            const older=this.trail[3+i*3]||target
            this.volley([0],c,{x:older.x,y:older.y})
          })
          return 1.9
        }
        this.volley(phase===2?[0,.3]:[0])
        return 1.3
      }
      if(k==='freeze'||(last&&phase===1)){
        if(!this.didFreeze||this.time>=this.specialAt){
          this.didFreeze=true
          this.freezeTime()
          return 1.94
        }
        this.volley(phase===2?[-.3,0,.3]:[0])
        return 1.46
      }
      if(k==='forge'){
        if(n%2)this.volley([0])
        else{
          this.stripe(n%4?'y':'x')
          if(phase)this.stripe(n%4?'x':'y')
        }
        return 1.43-phase*.09
      }
      if(k==='vortex'){
        if(n%2===0){this.ring(true);if(phase)this.stripe(n%4?'x':'y')}
        else this.volley(phase?[0,.37]:[0])
        return 1.21-phase*.09
      }
      if(k==='queen'){
        const fan=n%2?[0,.39,-.39]:[-.6,-.2,.2,.6]
        if(n%3===2)this.volley([0])
        else this.volley(phase?fan:[0,.39,-.39])
        return 1.8-phase*.12
      }
      if(k==='glitch'){
        this.warp++
        this.volley(phase?[0,this.warp%2?.34:-.34]:[0])
        if(n%2)this.stripe(n%4===1?'x':'y')
        return 1.7-phase*.15
      }
      // The final chapter combines the learned moves after the time trap.
      if(n%3===1)this.groupChat()
      else if(n%3===2)this.stripe('x')
      else this.volley([-.4,0,.4])
      return 1.31
    }
    variation(n){
      const tier=this.level.world-3
      let pace=1.42-tier*.049+(this.relay?.19:0)
      const flags=this.flags
      const type=flags.has('mix')?['side','burst','grid','cross'][n%4]:
        ['chat','side','burst','grid','cross','tide','swarm'].find(v=>flags.has(v))
      const origin={x:this.w*(n%4?.8:.2),y:0}
      if(type==='side'||type==='chat'){
        if(n%3===0){
          if(type==='side'&&n%2===0)this.sideChat()
          else this.groupChat()
          return pace+(this.relay?1.08:.72)
        }
      }else if(type==='grid'&&n%2===0){
        this.stripe(n%4?'x':'y')
        return pace
      }else if(type==='burst'&&n%2===0){
        this.burst(2)
        return pace
      }else if(type==='cross'&&(n%2===0||flags.has('mix'))){
        this.launch()
        this.launch(true)
        return pace+.27
      }else if(type==='swarm'&&n%2===0){
        this.volley([-.44,0,.44],origin)
        return pace+.52
      }else if(type==='tide'&&n%2===0){
        this.ring()
        return pace
      }
      this.launch()
      return pace
    }
    attack(){
      const n=this.pattern++,k=this.kind
      let pace=1.38
      if(this.boss){
        const phase=this.phase
        if(this.level.world>=3)pace=this.special(n,phase)
        else if(k==='king'){
          if(phase&&n%2===1)this.groupChat()
          else this.volley(phase===2?[0,.34]:[0])
          pace=1.6
        }else if(k==='owl'){
          if(n%2===0)this.burst(1+phase)
          else this.volley([0])
          pace=1.22-phase*.12
        }else{
          if(phase&&n%4===1)this.groupChat()
          else if(phase&&n%4===2)this.burst(3)
          else this.volley(phase===2?[-.33,0,.33]:[0])
          pace=1.48-phase*.11
        }
      }else if(this.level.index>=15){
        pace=this.variation(n)
      }else if((k==='chat'||k==='shuffle')&&n%3===0){
        this.groupChat()
        pace=k==='chat'?2.05:1.95
      }else if(k==='side'){
        if(n%2)this.groupChat()
        else this.sideChat()
        pace=2.52
      }else if((k==='burst'||k==='still')&&n%2===0){
        this.burst(k==='still'?2:1)
        pace=1.24
      }else if(k==='cross'){
        this.launch()
        this.launch(true)
        pace=1.72
      }else{
        this.launch()
        const ping=this.pings.at(-1)
        const easy=this.level.index<2
        ping.vx*=easy?.62:.88
        ping.vy*=easy?.62:.88
        ping.warn=easy?.9:.68
        pace=easy?2.1:this.focus?1.25:1.38
      }
      if(this.assist)for(const ping of this.pings)if(ping.warn>0&&!ping.softened){
        ping.vx*=.87
        ping.vy*=.87
        ping.softened=true
      }
      if(this.keyboardUntil>this.time){
        pace*=1.09
        for(const p of this.pings)if(p.warn>0&&!p.extended){
          p.warn+=.12
          p.extended=true
        }
      }
      this.nextPing=this.time+pace*this.rest
    }
    collect(f){
      const old=this.phase
      if(f.battery){
        this.energy=Math.min(100,this.energy+35)
        this.emit('phase',f,'CHARGE')
      }
      if(f.bonus){
        this.deadline+=4
        this.emit('phase',f,'+4 SECONDS')
      }
      super.collect(f)
      if(this.boss&&!this.result&&this.phase!==old)this.emit('phase',this.core,this.ability)
    }
  }
  const create=(w,h,index,memory=[],rng=Math.random,losses=0)=>new Board(w,h,levels[index],memory,rng,losses)
  return {levels,worlds,path,create,restore,frontier,record}
})(typeof module!=='undefined'?require('./engine.js'):Panic)
if(typeof module!=='undefined')module.exports=Campaign
