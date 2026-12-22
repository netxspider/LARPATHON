// Pure simulation. The renderer and tests use the same fixed-time game.
const Panic = (() => {
  const limit = (v, min, max) => Math.max(min, Math.min(v, max))
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const goal = 15
  const duration = 45
  const messages = [
    ['Chat', '99+ unread'], ['Reels', 'Just one more'], ['Squad', 'Ranked?'],
    ['Sale', 'Ends in 1 min'], ['Chat', 'Broooo'], ['Reels', 'Cat video!'],
    ['Squad', 'Need a fifth'], ['Sale', 'Flash drop!']
  ]

  // Online k-nearest-neighbors regression. Learn where this player tends
  // to be 1.4s later, given their motion, location and nearest page.
  class Predictor {
    constructor() {
      this.samples=[]
      this.pending=[]
      this.next=0
      this.predictions=0
      this.correct=0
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
          if(distance(s.forecast,p)<90) this.correct++
        } else {
          this.samples.push({features:s.features,dx:p.x-s.x,dy:p.y-s.y})
          if(this.samples.length>180) this.samples.shift()
        }
      }
      if(t<this.next) return
      this.next=t+.18
      this.pending.push({due:t+1.4,features:this.features(p,w,h,files),x:p.x,y:p.y})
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
      this.pending.push({due:t+1.4,forecast:target})
      return target
    }
  }

  class Game {
    constructor(w, h, random = Math.random) {
      this.w = w
      this.h = h
      this.random = random
      this.brain = new Predictor()
      this.player = {x:w/2, y:h/2, vx:0, vy:0}
      this.motion = {x:w/2, y:h/2}
      this.time = this.score = this.pages = this.chain = this.bestChain = 0
      this.shield = this.safe = this.clears = this.grazes = this.silenced = 0
      this.energy = 40
      this.lives = 3
      this.nextPing = 1.25
      this.streakUntil = 0
      this.result = ''
      this.events = []
      this.pings = []
      this.files = []
      this.spawnFile()
      this.spawnFile()
    }

    spawnFile() {
      let file
      for (let i=0; i<50; i++) {
        file = {x:40+this.random()*(this.w-80), y:40+this.random()*(this.h-80)}
        if (distance(file,this.player)>150 && this.files.every(f=>distance(f,file)>155)
            && this.pings.every(p=>distance(p,file)>96)) break
      }
      this.files.push(file)
    }

    emit(type, point, text = '') {
      this.events.push({type, x:point.x, y:point.y, text})
    }

    launch() {
      const side = Math.floor(this.random()*4)
      const start = side<2
        ? {x:side===0 ? -62 : this.w+62, y:28+this.random()*(this.h-56)}
        : {x:64+this.random()*(this.w-128), y:side===2 ? -26 : this.h+26}
      const target = this.aim()
      const angle = Math.atan2(target.y-start.y,target.x-start.x)
      const speed = 180 + 95*this.time/duration + this.pages*3
      // Project the true flight path to the edge of the visible board.
      const entry = Math.max(0,
        (limit(start.x,12,this.w-12)-start.x)/(Math.cos(angle)||1),
        (limit(start.y,12,this.h-12)-start.y)/(Math.sin(angle)||1))
      const warning = {x:start.x+Math.cos(angle)*entry,y:start.y+Math.sin(angle)*entry}
      const message = messages[Math.floor(this.random()*messages.length)]
      this.pings.push({...start, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
        target, warning, message, warn:.62, closest:Infinity, grazed:false})
      this.emit('warn',start)
    }

    aim() { return this.brain.predict(this.time,this.player,this.w,this.h,this.files) }

    mute() {
      if (this.result || this.energy < 100 || this.shield>0) return false
      this.shield = 3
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
      this.chain = this.time < this.streakUntil ? Math.min(5,this.chain+1) : 1
      this.bestChain = Math.max(this.bestChain,this.chain)
      this.streakUntil = this.time+2.4
      if (this.shield<=0) this.energy = Math.min(100,this.energy+15)
      this.score += 100*this.chain
      this.emit('page',file,'+'+100*this.chain)
      if (this.pages===goal) {
        this.score += Math.ceil(duration-this.time)*20 + this.lives*100
        this.result = 'sent'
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
        if (distance(this.files[i],this.player)>32) continue
        this.collect(this.files.splice(i,1)[0])
        if (this.result) return
        if (goal-this.pages>this.files.length) this.spawnFile()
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
      this.time = Math.min(duration,this.time+dt)
      if (this.time>=duration) { this.result='late'; return }
      if (this.time>=this.streakUntil) this.chain=0
      this.safe = Math.max(0,this.safe-dt)
      this.shield = Math.max(0,this.shield-dt)
      const p = this.player
      if (input.target) this.point(input.target.x,input.target.y)
      if (this.result) return
      const dx=input.x||0,dy=input.y||0
      if (dx||dy) {
        const move=dt*355/Math.hypot(dx,dy)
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
      this.brain.observe(this.time,p,this.w,this.h,this.files)
      this.pickUp()
      if (this.result) return
      if (this.shield<=0 && this.time>=this.nextPing) {
        this.launch()
        this.nextPing = this.time + Math.max(.44,1.23-this.time*.014-this.pages*.023)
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
  return {Game,Predictor,goal,duration,limit}
})()
if (typeof module!=='undefined') module.exports=Panic
