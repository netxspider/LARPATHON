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

  class Game {
    constructor(w, h, random = Math.random) {
      this.w = w
      this.h = h
      this.random = random
      this.player = {x:w/2, y:h/2, vx:0, vy:0}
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
      const message = messages[Math.floor(this.random()*messages.length)]
      this.pings.push({...start, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
        target, message, warn:.62, closest:Infinity, grazed:false})
      this.emit('warn',start)
    }

    aim() { return {x:this.player.x,y:this.player.y} }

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
      this.energy = Math.min(100,this.energy+20)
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

    step(dt, input={}) {
      if (this.result) return
      this.time = Math.min(duration,this.time+dt)
      if (this.time>=duration) { this.result='late'; return }
      if (this.time>=this.streakUntil) this.chain=0
      this.safe = Math.max(0,this.safe-dt)
      this.shield = Math.max(0,this.shield-dt)
      const p = this.player
      const dx = input.target ? input.target.x-p.x : input.x||0
      const dy = input.target ? input.target.y-p.y : input.y||0
      const len = Math.hypot(dx,dy)
      const move = input.target ? Math.min(len,dt*355) : dt*355
      const x = limit(p.x+dx/(len||1)*move,15,this.w-15)
      const y = limit(p.y+dy/(len||1)*move,15,this.h-15)
      p.vx=(x-p.x)/dt
      p.vy=(y-p.y)/dt
      p.x=x
      p.y=y
      this.brain?.observe(this.time,p)
      for (let i=this.files.length-1;i>=0;i--) {
        if (distance(this.files[i],p)>32) continue
        this.collect(this.files.splice(i,1)[0])
        if (this.result) return
        if (goal-this.pages>this.files.length) this.spawnFile()
      }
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
  return {Game,goal,duration,limit}
})()
if (typeof module!=='undefined') module.exports=Panic
