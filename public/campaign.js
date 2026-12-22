// Each district ends with a boss. The map and simulation use the same rules.
const Campaign=((P)=>{
  const worlds=['Sunset District','Moonlit Pines','Starfall Summit']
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
    ['The Feed','feed',15,45,24,'Break 15 shields. Dodge the Feed’s predictions, trail blasts and triple shots.']
  ].map(([name,kind,goal,seconds,par,tip],index)=>({
    name,kind,goal,seconds,par,tip,index,lives:3,world:Math.floor(index/5),
    boss:(index+1)%5===0,clock:'11:'+String(index===14?59:index*4).padStart(2,'0')
  }))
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
    return {rows,memory,skip}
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
    constructor(w,h,l,memory,rng){
      super(w,h,rng)
      this.rules=this.level=l
      this.kind=l.kind
      this.deadline=l.seconds
      this.keySpeed=P.limit(Math.max(w,h)*.39,355,540)
      this.energy=l.index===0?70:40
      this.nextPing=l.index===0?1.35:.8
      this.boss=l.boss
      this.focus=['focus','still'].includes(l.kind)
      this.ordered=['order','shuffle'].includes(l.kind)
      this.moving=['drift','cross','shuffle'].includes(l.kind)
      this.relay=l.kind==='relay'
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
        const angle=this.random()*Math.PI*2,speed=54+this.level.world*17
        f.vx=Math.cos(angle)*speed
        f.vy=Math.sin(angle)*speed
      }
      if(this.kind==='time')f.bonus=f.number%3===2
      if(this.relay)f.ready=this.time
    }
    get core(){
      return {x:this.w*(.5+.24*Math.sin(this.time*1.18)),y:56+6*Math.sin(this.time*3)}
    }
    get phase(){return Math.min(2,Math.floor(this.pages*3/this.level.goal))}
    get ability(){
      return ({
        king:['AIM LOCK','CHAT STORM','TWIN SHOT'],
        owl:['NIGHT STRIKE','ECHO BLAST','TRAIL STORM'],
        feed:['AIM LOCK','CHAT + ECHO','TRIPLE SHOT']
      })[this.kind]?.[this.phase]
    }
    step(dt,input){
      if(this.result)return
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
      if(this.linkUntil&&this.time+dt>=this.linkUntil){
        this.linkUntil=0
        this.emit('miss',this.player,'RELINK')
      }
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
      if(!this.focus&&!this.ordered&&!this.relay)return super.pickUp()
      const f=this.files[this.linkUntil?1:0]
      if(!f||f.ready>this.time)return
      if(!near(f,this.focus?38:32)){f.progress=0;return}
      if(this.focus){
        f.progress=(f.progress||0)+dt
        if(f.progress<.5)return
      }
      if(this.relay&&!this.linkUntil){
        this.linkUntil=this.time+3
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
      if(!super.mute())return false
      this.silenced+=this.blasts.length
      this.score+=30*this.blasts.length
      this.blasts=[]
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
    volley(spread){
      const target=this.aim(),core=this.core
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
    attack(){
      const n=this.pattern++,k=this.kind
      let pace=1.38
      if(this.boss){
        const phase=this.phase
        if(k==='king'){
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
          pace=1.18-phase*.13
        }
      }else if((k==='chat'||k==='shuffle')&&n%3===0){
        this.groupChat()
        pace=k==='chat'?2.05:1.65
      }else if(k==='side'){
        if(n%2)this.groupChat()
        else this.sideChat()
        pace=1.85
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
      this.nextPing=this.time+pace
    }
    collect(f){
      const old=this.phase
      if(f.bonus){
        this.deadline+=4
        this.emit('phase',f,'+4 SECONDS')
      }
      super.collect(f)
      if(this.boss&&!this.result&&this.phase!==old)this.emit('phase',this.core,this.ability)
    }
  }
  const create=(w,h,index,memory=[],rng=Math.random)=>new Board(w,h,levels[index],memory,rng)
  return {levels,worlds,create,restore,frontier,record}
})(typeof module!=='undefined'?require('./engine.js'):Panic)
if(typeof module!=='undefined')module.exports=Campaign
