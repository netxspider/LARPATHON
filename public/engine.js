// Pure simulation. The renderer and tests use the same fixed-time game.
const Panic = (() => {
  const limit = (v, min, max) => Math.max(min, Math.min(v, max))
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const forecastDelay=1.1
  const goal = 15
  const duration = 45
  const modes = {
    classic:{name:'Classic',goal,seconds:duration,lives:3},
    daily:{name:'Daily',goal,seconds:30,lives:1},
    overtime:{name:'Overtime',goal:Infinity,seconds:18,lives:3}
  }
  function dayKey(now=Date.now()) {
    return new Date(now+330*60000).toISOString().slice(0,10)
  }
  function seeded(seed) {
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  }
  // A challenge encodes only the time of each page in hundredths of a
  // second. Position samples are reserved for the local ghost.
  const validSplits=times=>Array.isArray(times)&&times.length>0&&times.length<=goal&&
    times.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=3000&&(!i||n>times[i-1]))
  function raceHash(day,times) {
    return validSplits(times)?'#daily/'+day+'/'+times.map(n=>n.toString(36)).join('.'):'#daily'
  }
  function readRace(hash,day) {
    if(typeof hash!=='string'||hash.length>90)return null
    const [name,date,encoded,extra]=hash.split('/')
    if(name!=='#daily'||day!==date||extra!==undefined||!encoded||
        !/^[a-z0-9]{1,3}(\.[a-z0-9]{1,3}){0,14}$/.test(encoded))return null
    const times=encoded.split('.').map(t=>parseInt(t,36))
    return validSplits(times)?times:null
  }
  function betterRun(times,best) {
    return validSplits(times)&&(!validSplits(best)||times.length>best.length||
      (times.length===best.length&&times.at(-1)<best.at(-1)))
  }
  function ghostPosition(track,time) {
    const frame=time*20,i=Math.floor(frame)
    if(i<0||!track||i>=track.length)return null
    const a=track[i],b=track[i+1]||a
    return {x:a[0]+(b[0]-a[0])*(frame-i),y:a[1]+(b[1]-a[1])*(frame-i)}
  }
  const messages = [
    ['Chat', '99+ unread'], ['Reels', 'Just one more'], ['Squad', 'Ranked?'],
    ['Sale', 'Ends in 1 min'], ['Chat', 'Broooo'], ['Reels', 'Cat video!'],
    ['Squad', 'Need a fifth'], ['Sale', 'Flash drop!']
  ]

  // Online k-nearest-neighbors regression. Learn where this player tends
  // to be 1.1s later, given their motion, location and nearest page.
  class Predictor {
    constructor() {
      this.samples=[]
      this.pending=[]
      this.next=0
      this.predictions=0
      this.correct=0
      this.lastForecast=null
    }
    features(p,w,h,files) {
      const f=files.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b,files[0]) || p
      return [p.x/w,p.y/h,limit(p.vx/500,-1,1),limit(p.vy/500,-1,1),(f.x-p.x)/w,(f.y-p.y)/h]
    }
    observe(t,p,w,h,files) {
      while(this.pending.length && this.pending[0].due<=t) {
        const s=this.pending.shift()
        if(s.forecast) {
          this.predictions++
          const error=distance(s.forecast,p)
          if(error<90) this.correct++
          this.lastForecast={from:s.from,guess:s.forecast,actual:{x:p.x,y:p.y},error}
        } else {
          this.samples.push({features:s.features,dx:p.x-s.x,dy:p.y-s.y})
          if(this.samples.length>180) this.samples.shift()
        }
      }
      if(t<this.next) return
      this.next=t+.14
      this.pending.push({due:t+forecastDelay,features:this.features(p,w,h,files),x:p.x,y:p.y})
    }
    predict(t,p,w,h,files) {
      if(this.samples.length<5) return {x:p.x,y:p.y,learned:false}
      const now=this.features(p,w,h,files)
      const nearest=this.samples.map(s=>({...s,error:s.features.reduce(
        (sum,v,i)=>sum+(v-now[i])**2,0)})).sort((a,b)=>a.error-b.error).slice(0,5)
      let dx=0,dy=0,total=0
      for(const s of nearest) {
        const weight=1/(.04+s.error)
        total+=weight
        dx+=s.dx*weight
        dy+=s.dy*weight
      }
      const target={x:limit(p.x+dx/total,24,w-24),y:limit(p.y+dy/total,24,h-24),learned:true}
      target.savedMatches=nearest.filter(s=>s.fromSave).length
      this.pending.push({due:t+forecastDelay,forecast:target,from:{x:p.x,y:p.y}})
      return target
    }
  }

  class Game {
    constructor(w, h, random = Math.random, mode="classic", day=dayKey()) {
      this.w = w
      this.h = h
      this.mode=mode
      this.rules=modes[mode]
      this.day=day
      this.splits=[]
      this.track=mode==='daily'?[[.5,.5]]:null
      const seed=Number(day.replaceAll('-',''))
      this.random=mode==='daily'?seeded(seed):random
      this.pageDelay=mode==='daily' ? .55 : .86
      this.pageRandom=mode==='daily'?seeded(seed+91):random
      this.deadline=this.rules.seconds
      this.wave=1
      this.pattern=0
      this.brain = new Predictor()
      this.player = {x:w/2, y:h/2, vx:0, vy:0}
      this.motion = {x:w/2, y:h/2}
      this.time = this.score = this.pages = this.chain = this.bestChain = 0
      this.shield = this.safe = this.clears = this.grazes = this.silenced = 0
      this.energy = 40
      this.lives = this.rules.lives
      this.nextPing = .75
      this.streakUntil = 0
      this.result = ''
      this.events = []
      this.pings = []
      this.files = []
      this.spawnFile()
      if(mode!=='daily')this.spawnFile()
    }

    spawnFile() {
      let file
      const daily=this.mode==='daily'
      // In Daily, page order is independent of movement, RNG used for alerts,
      // and board aspect ratio. Only the next page is active.
      for (let i=0;i<50;i++) {
        const u=this.pageRandom(),v=this.pageRandom()
        file=daily?{x:(.09+.82*u)*this.w,y:(.09+.82*v)*this.h}:
          {x:40+u*(this.w-80),y:40+v*(this.h-80)}
        if(daily) {
          const prev=this.previous||{u:.5,v:.5}
          if(Math.hypot(u-prev.u,v-prev.v)<.4)continue
          this.previous={u,v}
          break
        }
        if (distance(file,this.player)>150 && this.files.every(f=>distance(f,file)>155)
            && this.pings.every(p=>distance(p,file)>96)) break
      }
      // Show the incoming page before it materializes, so wildly sweeping the
      // board can't finish an assignment before the first alert.
      file.ready=this.pages ? this.time+this.pageDelay : 0
      this.files.push(file)
    }

    get remaining() { return Math.max(0,this.deadline-this.time) }

    get waveName() {
      return ['Inbox','Group chat','Autoplay'][(this.wave-1)%3]
    }

    // Group-chat rows have one deliberately open lane. Every message is a
    // normal dodgeable, clearable notification, including during the warning.
    groupChat() {
      const columns=Math.max(3,Math.floor(this.w/116))
      const lane=this.w/columns
      const gap=Math.floor(this.random()*columns)
      const dir=this.random()<.5?1:-1
      for(let i=0;i<columns;i++) {
        if(i===gap)continue
        const x=lane*(i+.5),y=dir>0?-26:this.h+26
        this.pings.push({x,y,vx:0,vy:dir*Math.min(310,175+this.wave*13),
          warning:{x,y:dir>0?12:this.h-12},target:{x,y:dir>0?this.h-12:12},
          row:true,gap:i===(gap===0?1:0)?lane*(gap+.5):null,
          message:['Chat','Everyone'],warn:.85,closest:Infinity,grazed:false})
      }
      this.emit('warn',this.player)
    }

    attack() {
      const phase=(this.wave-1)%3
      const special=this.pattern++%4===0
      if (special && phase===1) this.groupChat()
      else {
        this.launch()
        if (special && phase===2) this.launch(true)
      }
      const pace=Math.max(.52,1.18-this.time*.007-this.pages*.018)
      this.nextPing=this.time+pace+(special && phase===1 ? .55 : 0)
    }

    emit(type, point, text = '') {
      this.events.push({type, x:point.x, y:point.y, text})
    }

    launch(crossfire=false) {
      const side = crossfire?(this.lastSide^1):Math.floor(this.random()*4)
      this.lastSide=side
      const start = side<2
        ? {x:side===0 ? -62 : this.w+62, y:28+this.random()*(this.h-56)}
        : {x:64+this.random()*(this.w-128), y:side===2 ? -26 : this.h+26}
      const target = crossfire?this.pings[this.pings.length-1].target:this.aim()
      const angle = Math.atan2(target.y-start.y,target.x-start.x)
      const speed = Math.min(380,200 + 95*this.time/duration + this.pages*3)
      // Project the true flight path to the edge of the visible board.
      const entry = Math.max(0,
        (limit(start.x,12,this.w-12)-start.x)/(Math.cos(angle)||1),
        (limit(start.y,12,this.h-12)-start.y)/(Math.sin(angle)||1))
      const warning = {x:start.x+Math.cos(angle)*entry,y:start.y+Math.sin(angle)*entry}
      const message = crossfire?['Reels','Autoplay']:messages[Math.floor(this.random()*messages.length)]
      this.pings.push({...start, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
        target, warning, message, warn:.62, closest:Infinity, grazed:false})
      this.emit('warn',start)
    }

    aim() { return this.brain.predict(this.time,this.player,this.w,this.h,this.files) }

    mute() {
      if (this.result || this.energy < 100 || this.shield>0) return false
      this.shield = this.mode==='overtime'?1.6:3
      this.energy = 0
      this.clears++
      this.silenced += this.pings.length
      for (const ping of this.pings) this.emit('pop',ping)
      this.score += 30*this.pings.length
      this.pings = []
      this.emit('mute',this.player,'DO NOT DISTURB')
      return true
    }

    collect(file) {
      this.pages++
      if(this.track)this.splits.push(Math.round(this.time*100))
      this.chain = this.time < this.streakUntil ? Math.min(5,this.chain+1) : 1
      this.bestChain = Math.max(this.bestChain,this.chain)
      this.streakUntil = this.time+2.4
      if (this.shield<=0) this.energy = Math.min(100,this.energy+15)
      this.score += 100*this.chain
      this.emit('page',file,'+'+100*this.chain)
      if (this.mode==='overtime') this.deadline=Math.min(this.time+18,this.deadline+1)
      if (this.pages===this.rules.goal) {
        this.score += Math.ceil(this.remaining)*20 + this.lives*100
        this.result = 'sent'
      } else if (!this.level && this.pages%5===0) {
        this.wave++
        this.pattern=0
        if(Number.isFinite(this.nextPing))this.nextPing=Math.min(this.nextPing,this.time+.35)
        this.emit('wave',this.player,this.waveName.toUpperCase())
      }
    }

    // Distance to a rounded notification hitbox. Leave a forgiving inset on the cursor.
    collide(ping) {
      const dx = Math.max(0,Math.abs(this.player.x-ping.x)-49)
      const dy = Math.max(0,Math.abs(this.player.y-ping.y)-14)
      const d = Math.hypot(dx,dy)
      if (d<14 && this.safe<=0) {
        this.lives--
        this.safe = 1.55
        this.chain = this.streakUntil = 0
        this.emit('hit',this.player,'LOST FOCUS')
        if (!this.lives) this.result = 'hit'
        return true
      }
      if (this.safe>0) ping.grazed = true
      ping.closest = Math.min(d,ping.closest)
      if (ping.closest<37 && d>40 && !ping.grazed) {
        ping.grazed = true
        this.grazes++
        this.energy = Math.min(100,this.energy+25)
        this.score += 50
        this.emit('graze',this.player,'CLOSE! +50')
      }
      return false
    }

    pickUp() {
      for (let i=this.files.length-1;i>=0;i--) {
        if (this.files[i].ready>this.time || distance(this.files[i],this.player)>32) continue
        this.collect(this.files.splice(i,1)[0])
        if (this.result) return
        if (this.rules.goal-this.pages>this.files.length) this.spawnFile()
      }
    }

    // Consume each pointer event immediately. Short spatial steps keep a flick
    // from skipping a page or crossing an entire notification between frames.
    point(x,y) {
      if (this.result) return
      const p=this.player, fromX=p.x, fromY=p.y
      const dx=limit(x,0,this.w)-fromX, dy=limit(y,0,this.h)-fromY
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8))
      for (let i=1;i<=steps;i++) {
        p.x=fromX+dx*i/steps
        p.y=fromY+dy*i/steps
        for(let j=this.pings.length-1;j>=0;j--) {
          const ping=this.pings[j]
          if(ping.warn<=0 && this.collide(ping)) this.pings.splice(j,1)
          if(this.result) return
        }
        this.pickUp()
        if(this.result) return
      }
    }

    step(dt, input={}) {
      if (this.result) return
      this.time = Math.min(this.deadline,this.time+dt)
      if (this.time>=this.deadline) { this.result='late'; return }
      if (this.time>=this.streakUntil) this.chain=0
      this.safe = Math.max(0,this.safe-dt)
      this.shield = Math.max(0,this.shield-dt)
      const p = this.player
      if (input.target) this.point(input.target.x,input.target.y)
      if (this.result) return
      const dx=input.x||0,dy=input.y||0
      if (dx||dy) {
        const move=dt*(this.keySpeed||355)/Math.hypot(dx,dy)
        p.x=limit(p.x+dx*move,15,this.w-15)
        p.y=limit(p.y+dy*move,15,this.h-15)
      }
      // Measure motion over a short window for the AI only. The player's
      // position never goes through a filter or a speed cap on pointer input.
      const m=this.motion
      const blend=1-Math.exp(-dt/.075)
      p.vx+=((p.x-m.x)/dt-p.vx)*blend
      p.vy+=((p.y-m.y)/dt-p.vy)*blend
      m.x=p.x
      m.y=p.y
      if(this.track && this.time*20>=this.track.length){
        this.track.push([Math.round(p.x/this.w*1000)/1000,Math.round(p.y/this.h*1000)/1000])
      }
      this.brain.observe(this.time,p,this.w,this.h,this.files)
      this.pickUp(dt)
      if (this.result) return
      if (this.shield<=0 && this.time>=this.nextPing) {
        this.attack()
        if(this.frozen)return
      }
      for (let i=this.pings.length-1;i>=0;i--) {
        const ping=this.pings[i]
        if (ping.warn>0) {ping.warn-=dt;continue}
        ping.x+=ping.vx*dt
        ping.y+=ping.vy*dt
        if (ping.x < -75 || ping.y < -40 || ping.x>this.w+75 || ping.y>this.h+40
            || this.collide(ping)) this.pings.splice(i,1)
        if (this.result) return
      }
    }
  }
  return {Game,Predictor,goal,duration,limit,modes,dayKey,seeded,forecastDelay,
    raceHash,readRace,betterRun,ghostPosition,validSplits}
})()
if (typeof module!=='undefined') module.exports=Panic
