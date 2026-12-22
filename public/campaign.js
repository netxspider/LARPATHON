// Six checkpoints in the last hour of an assignment. Board levels share the
// original simulation. Flight uses the same clock, score, hearts and DND.
const Campaign = ((P)=>{
  const levels=[
    {name:'First draft',clock:'11:00',kind:'draft',goal:5,seconds:35,par:12,
      task:'Beat midnight. Your moves train the final boss.',
      tip:'Move onto five gold pages to start your assignment. Pink dotted lines warn you where notifications will go.',
      done:'Draft saved. Your notes are on the other side of town.'},
    {name:'Paper flight',clock:'11:12',kind:'flight',goal:6,seconds:32,par:15,
      task:'Fly through gold pages. Steer clear of red alerts.',
      tip:'Steer left or right with the mouse, A/D or arrows. On mobile, tap a lane. The plane flies forward automatically.',
      done:'Notes delivered. Now everyone wants to talk.'},
    {name:'Group project',clock:'11:24',kind:'chat',goal:9,seconds:31,par:14,
      task:'Find the gap in the group chat. Save nine pages.',
      tip:'A wall of messages is coming. Look for the mint gap or spend a full charge to clear it.',
      done:'Chat silenced. Time to actually write.'},
    {name:'Deep work',clock:'11:36',kind:'focus',goal:7,seconds:30,par:16,
      task:'Stay on each page until its focus ring fills.',
      tip:'Keep the cursor on a page for half a second. Leaving resets that ring. Use quiet time to finish a risky page.',
      done:'Final copy saved. The upload queue is jammed.'},
    {name:'Rush hour',clock:'11:48',kind:'rush',goal:10,seconds:28,par:16,
      task:'Fly faster. The feed predicts your next lane.',
      tip:'The feed learns your lane changes. Watch for paired red walls. Stay in the gold lane or use Do Not Disturb.',
      done:'Upload ready. One thing is still watching.'},
    {name:'The Feed',clock:'11:59',kind:'boss',goal:15,seconds:45,par:24,
      task:'Break all 15 shields and send your assignment.',
      tip:'The Feed remembers earlier moves. Collect pages to break its shields. When its red sights lock, change course.',
      done:'Sent before midnight. The group chat can wait.'}
  ].map((l,i)=>({...l,index:i,lives:3,fly:['flight','rush'].includes(l.kind)}))
  const count=levels.length
  function restore(raw){
    let saved
    try{saved=JSON.parse(raw)}catch{}
    const rows=levels.map((_,i)=>{
      const row=saved?.rows?.[i]
      return {stars:Number.isInteger(row?.stars)?row.stars&7:0,
        score:Number.isSafeInteger(row?.score)?Math.max(0,row.score):0,
        time:Number.isFinite(row?.time)&&row.time>0?row.time:0}
    })
    const memory=Array.isArray(saved?.memory)?saved.memory.slice(-100).filter(a=>
      Array.isArray(a)&&a.length===8&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1)):[]
    return {rows,memory}
  }
  function cleared(data){
    const index=data.rows.findIndex(r=>!(r.stars&1))
    return index===-1?count:index
  }
  function record(data,g){
    const l=g.level, row=data.rows[l.index]
    if(g.result!=='sent'||l.index>cleared(data))return 0
    const stars=1|(g.time<=l.par?2:0)|(g.lives===l.lives?4:0)
    row.stars|=stars
    row.score=Math.max(row.score,g.score)
    row.time=Math.min(row.time||Infinity,g.time)
    if(!l.fly&&!g.boss){
      // Save normalized observations, never raw pointer events or a wall clock.
      const learned=g.brain.samples.filter(s=>!s.fromSave).map(s=>
        [...s.features,s.dx/g.w,s.dy/g.h].map(v=>Math.round(v*1000)/1000))
      data.memory=data.memory.concat(learned).slice(-100)
    }
    return stars
  }
  class Board extends P.Game {
    constructor(w,h,l,memory,rng){
      super(w,h,rng)
      this.rules=this.level=l
      this.deadline=l.seconds
      // A short landscape viewport creates a much wider board.
      this.keySpeed=P.limit(Math.max(w,h)*.39,355,540)
      this.energy=l.index===0?70:40
      this.nextPing=l.index===0?1.35:.65
      this.boss=l.kind==='boss'
      this.focus=l.kind==='focus'
      if(this.focus){this.files.length=1;this.pageDelay=.32}
      if(this.boss){
        this.files=[]
        this.spawnFile()
        this.spawnFile()
      }
      if(l.kind!=='draft'){
        this.brain.samples=memory.map(a=>({fromSave:true,features:a.slice(0,6),dx:a[6]*w,dy:a[7]*h}))
      }
      this.imported=this.brain.samples.length
    }
    spawnFile(){
      super.spawnFile()
      if(this.boss){
        const f=this.files.at(-1)
        f.y=115+(f.y-40)*(this.h-155)/(this.h-80)
      }
    }
    get core(){
      return {x:this.w*(.5+.24*Math.sin(this.time*1.18)),y:55+6*Math.sin(this.time*3)}
    }
    pickUp(dt=0){
      if(!this.focus)return super.pickUp()
      const f=this.files[0]
      if(!f||f.ready>this.time)return
      if(Math.hypot(this.player.x-f.x,this.player.y-f.y)>38){f.progress=0;return}
      f.progress=(f.progress||0)+dt
      if(f.progress>=.5){
        this.collect(this.files.shift())
        if(!this.result)this.spawnFile()
      }
    }
    attack(){
      const n=this.pattern++
      if(this.boss){
        // Every fifth page changes what the boss can throw at you.
        if(this.pages>=5&&n%4===1)this.groupChat()
        else {
          const target=this.aim(), core=this.core
          this.savedMatches=target.savedMatches||0
          const distance=Math.hypot(target.x-core.x,target.y-core.y)
          const angle=Math.atan2(target.y-core.y,target.x-core.x)
          const spread=this.pages>=10?[-.33,0,.33]:[0]
          for(const d of spread){
            const a=angle+d, speed=Math.min(460,Math.max(220,distance/.58))
            this.pings.push({...core,warning:core,origin:true,closest:Infinity,
              vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,warn:.52,
              target:d?{x:core.x+distance*Math.cos(a),y:core.y+distance*Math.sin(a)}:target,
              message:['Reels',d?'Watch next':'For you']})
          }
          this.emit('warn',core)
        }
        this.nextPing=this.time+(this.pages<5?1.25:this.pages<10?1.05:.94)
      }else if(this.level.kind==='chat'&&n%3===0){
        this.groupChat()
        this.nextPing=this.time+2.05
      }else{
        this.launch()
        const ping=this.pings.at(-1)
        const easy=this.level.kind==='draft'
        ping.vx*=easy?.62:.88
        ping.vy*=easy?.62:.88
        ping.warn=easy?.9:.68
        this.nextPing=this.time+(easy?2.1:this.focus?1.25:1.38)
      }
    }
    collect(f){
      super.collect(f)
      if(this.boss&&this.pages%5===0&&!this.result){
        this.emit('phase',this.core,this.pages===5?'CHAT STORM':'TRIPLE SHOT')
      }
    }
  }

  // A three-lane course. Gates are timed in world space. In Rush Hour,
  // a transition table learns which lane the player visits after each lane.
  class Flight extends P.Game {
    constructor(w,h,l,rng){
      super(w,h,rng)
      this.level=this.rules=l
      this.deadline=l.seconds
      this.fly=true
      this.fast=l.kind==='rush'
      this.files=[]
      this.gates=[]
      this.lane=0
      this.bank=0
      this.player.y=h*.79
      this.laneWidth=Math.min(w*.30,h*.43)
      this.interval=this.fast?1.04:1.56
      this.arrival=2.65
      this.index=0
      this.previous=0
      this.history=Array.from({length:3},()=>[0,0,0])
      this.fillRoad()
    }
    fillRoad(){
      while(this.arrival-this.time<6){
        const id=this.index++
        const options=[-1,0,1].filter(i=>i!==this.lastPage)
        const page=!id?0:options[Math.floor(this.random()*options.length)]
        this.lastPage=page
        const hazards=[]
        if(!this.fast&&id>0)hazards.push([-1,0,1].filter(i=>i!==page)[id%2])
        this.gates.push({id,page,at:this.arrival,hazards})
        this.arrival+=this.interval
      }
    }
    steer(lane){
      if(this.result)return
      const next=P.limit(Math.round(lane),-1,1)||0
      if(next===this.lane)return
      this.bank=this.lane-next
      this.lane=next
      this.player.x=this.w/2+this.lane*this.laneWidth
    }
    point(x){this.steer((x-this.w/2)/this.laneWidth)}
    arm(gate){
      const counts=this.history[this.previous+1]
      // Tie break toward the current lane, then the centre.
      gate.guess=[this.lane,0,-1,1].sort((a,b)=>counts[b+1]-counts[a+1])[0]
      gate.trained=counts.some(v=>v>0)
      const other=[-1,0,1].filter(i=>i!==gate.page)
      gate.hazards=[other.includes(gate.guess)?gate.guess:other[0]]
      if(gate.id%3===2)gate.hazards=other
      gate.armed=true
      this.emit('warn',this.player)
    }
    pass(gate){
      if(this.fast){
        this.history[this.previous+1][this.lane+1]++
        this.previous=this.lane
        if(gate.trained){
          this.brain.predictions++
          if(gate.guess===this.lane)this.brain.correct++
        }
      }
      if(gate.page===this.lane)this.collect(this.player)
      else {
        this.chain=this.streakUntil=0
        if(this.shield<=0&&this.safe<=0&&gate.hazards.includes(this.lane)){
          this.collide({...this.player,closest:Infinity})
        }else this.emit('miss',this.player,'MISSED')
      }
    }
    mute(){
      if(!super.mute())return false
      for(const gate of this.gates){
        if(gate.at-this.time>this.shield)break
        gate.muted=true
      }
      return true
    }
    step(dt){
      if(this.result)return
      this.time=Math.min(this.deadline,this.time+dt)
      if(this.remaining<=0){this.result='late';return}
      this.shield=Math.max(0,this.shield-dt)
      this.safe=Math.max(0,this.safe-dt)
      this.bank*=Math.exp(-dt*7)
      if(this.time>=this.streakUntil)this.chain=0
      const gate=this.gates[0]
      if(this.fast&&!gate.armed&&gate.at-this.time<=1.02)this.arm(gate)
      if(gate.at<=this.time){
        this.gates.shift()
        if(gate.muted){
          this.silenced+=gate.hazards.length
          this.score+=30*gate.hazards.length
          gate.hazards=[]
        }
        this.pass(gate)
        this.fillRoad()
      }
    }
  }
  function create(w,h,index,memory=[],rng=Math.random){
    const level=levels[index]
    return level.fly?new Flight(w,h,level,rng):new Board(w,h,level,memory,rng)
  }
  return {levels,create,restore,cleared,record}
})(typeof module!=='undefined'?require('./engine.js'):Panic)
if(typeof module!=='undefined')module.exports=Campaign
