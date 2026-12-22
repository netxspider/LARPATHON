const mint='#7affde', gold='#ffda65', pink='#ff6089', ink='#170d30'
const pixels={
  cursor:['##','#w#','#ww#','#www#','#wwww#','#wwwww#','#wwwwww#','#wwwwwww#','#wwwmmmmmm#','#wwm##m####','#wm# #mm#','#m#   #mm#','##    #mm#','       ##'],
  file:['  #######',' #wwwwwwa#',' #wwwwwwaa#',' #wwwwwwaaa#',' #wwwwww####',' #wwwwwwwww#',' #wrrrrrrrw#',' #wwwwwwwww#',' #wrrrrrrrw#',' #wwwwwwwww#',' #wrrrrwwww#',' #wwwwwwwww#',' #aaaaaaaaa#','  #########'],
  Chat:[' wwwwwww ','wwwwwwwww','wwwwwwwww','w w w w w','wwwwwwwww',' wwwwwww ','  ww     ','  w      '],
  Squad:['  wwwww  ',' wwwwwww ','ww www ww','w   www w','ww www ww','wwwwwwwww','ww     ww'],
  Reels:['  w     ','  www   ','  wwwww ','  wwwwww','  wwwww ','  www   ','  w     '],
  Sale:['  wwwww  ','  w   w  ','wwwwwwwww','wwwwwwwww','wwwwwwwww','wwwwwwwww','wwwwwwwww','wwwwwwwww']
}
const palette={'#':ink,w:'#fff9de',m:mint,r:'#ac642a',a:gold}
function sprite(c,key,x,y,size) {
  pixels[key].forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      if(row[i]===' ') continue
      c.fillStyle=palette[row[i]]
      c.fillRect(Math.round(x)+i*size,Math.round(y)+j*size,size+.15,size+.15)
    }
  })
}
const colors={Chat:'#ec4676',Reels:'#ae52ef',Squad:'#6361ec',Sale:'#f36946'}
class Stage {
  constructor(canvas) {
    this.canvas=canvas
    this.c=canvas.getContext('2d')
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    this.trail=[]
    this.fx=[]
  }
  reset() {
    this.fx=[]
    this.trail=[]
    this.shake=0
  }
  effect(e,t) {
    const color={hit:pink,mute:mint,graze:mint,pop:'#c19bff',page:gold,miss:pink,phase:pink}[e.type]
    if(!color) return
    this.fx.push({...e,t,color})
    if(e.type==='hit' && !this.reduced) this.shake=t+.22
  }
  box(x,y,w,h,r,color) {
    const c=this.c
    c.fillStyle=color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
  }
  text(s,x,y,size,color,align='center'){
    const c=this.c
    c.font='800 '+size+'px DM, system-ui'
    c.textAlign=align
    c.fillStyle=color
    c.fillText(s,x,y)
  }
  glow(x,y,r,color){
    const c=this.c
    const grad=c.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,color)
    grad.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=grad
    c.fillRect(x-r,y-r,r*2,r*2)
  }
  alert(p,g){
    const c=this.c
    if(p.warn>0){
      const {x,y}=p.warning
      const tx=p.target.x,ty=p.target.y
      if(p.gap!=null) {
        const gx=p.side?(p.vx>0?39:g.w-39):p.gap
        const gy=p.side?p.gap:(p.vy>0?39:g.h-39)
        this.box(gx-38,gy-38,76,76,6,'#76f4db26')
        this.text('GAP',gx,gy+6,16,mint)
      }
      c.save()
      c.beginPath()
      c.setLineDash([5,7])
      c.moveTo(x,y)
      c.lineTo(tx,ty)
      c.strokeStyle='#ff7197aa'
      c.lineWidth=2
      c.stroke()
      c.setLineDash([])
      c.beginPath()
      if(!p.row)c.arc(tx,ty,9+p.warn*19,0,Math.PI*2)
      c.stroke()
      c.restore()
      if(!p.origin){
        this.box(x-12,y-12,24,24,7,pink)
        this.text('!',x,y+7,20,ink)
      }
      if(p.target.learned) this.text('AI',tx,ty+4,11,'#ff95b2')
      return
    }
    const x=Math.round(p.x),y=Math.round(p.y)
    const [name,msg]=p.message
    this.box(x-57,y-21,114,46,9,'#0f0827')
    this.box(x-57,y-22,114,42,8,'#ff809f')
    this.box(x-55,y-20,110,38,7,'#39203e')
    this.box(x-51,y-14,26,26,6,colors[name])
    sprite(c,name,x-47,y-9,2)
    this.text(name,x-20,y-4,12,'#ff98ae','left')
    this.text(msg,x-20,y+10,11,'#fff7ed','left')
  }
  draw(g) {
    const c=this.c,t=g.time,w=g.w,h=g.h
    const scale=Math.min(2,devicePixelRatio||1)
    const width=Math.round(this.canvas.clientWidth*scale),height=Math.round(this.canvas.clientHeight*scale)
    if(width!==this.canvas.width || height!==this.canvas.height){
      this.canvas.width=width
      this.canvas.height=height
    }
    c.setTransform(width/w,0,0,height/h,0,0)
    c.fillStyle=g.shield>0?'#102535':'#17132f'
    c.fillRect(0,0,w,h)
    c.save()
    if(g.level){
      Scenery.backdrop(this,g)
      if(g.shield>0){
        c.fillStyle='#146c6f55'
        c.fillRect(0,0,w,h)
      }
    }
    if(t<this.shake) c.translate(Math.sin(134*t)*5,Math.cos(118*t)*5)
    this.glow(w*.65,h*.4,h*.85,'#714dbe36')
    c.fillStyle='#b39bec28'
    for(let x=12;x<w;x+=30) for(let y=12;y<h;y+=30) c.fillRect(x,y,2,2)
    if(!g.level&&g.waveName==='Autoplay'){
      this.glow(w*.5,h,250,'#e33c9933')
    }
    if(g.chain>=2&&!g.boss){
      const color=g.chain===5?gold:mint
      this.text('×'+g.chain+' COMBO',w/2,35,23,color)
      this.box(w/2-54,44,108*(g.streakUntil-t)/2.4,3,1,color)
    }
    const ghost=Panic.ghostPosition(this.ghost,t)
    if(ghost){
      const x=ghost.x*w,y=ghost.y*h
      c.save()
      c.globalAlpha=.65
      this.glow(x,y,34,'#b690ffb0')
      c.beginPath()
      c.arc(x,y,17,0,Math.PI*2)
      c.strokeStyle='#d8b3ff'
      c.lineWidth=2
      c.setLineDash([4,3])
      c.stroke()
      c.fillStyle='#d8b3ff'
      c.fillRect(x-6,y-3,4,6)
      c.fillRect(x+2,y-3,4,6)
      if(t<2)this.text('GHOST',Panic.limit(x,35,w-35),Math.min(h-6,y+33),12,'#d8b3ff')
      c.restore()
    }
    if(g.frozen){
      c.fillStyle='#2a8db458'
      c.fillRect(0,0,w,h)
    }
    for(const line of g.stripes||[]){
      const vertical=line.axis==='x',dim=vertical?h:w
      const dt=line.at-t
      c.save()
      if(!vertical){c.translate(w,0);c.rotate(Math.PI/2)}
      c.translate(line.pos,0)
      c.fillStyle=dt>0?'#ff477139':'#ff446dcc'
      c.fillRect(-line.r,0,2*line.r,dim)
      c.strokeStyle='#ff8299'
      c.lineWidth=2
      c.strokeRect(-line.r,0,2*line.r,dim)
      for(let j=0;j<dim;j+=42){
        c.fillStyle='#ffa7b55c'
        c.fillRect(-line.r,j,12,13)
        c.fillRect(line.r-12,j,12,13)
      }
      if(dt>0){
        c.fillStyle='#ff6189b0'
        const r=line.r*Math.min(1,dt/1.18)
        c.fillRect(-r,0,3,dim)
        c.fillRect(r-3,0,3,dim)
      }
      c.restore()
    }
    for(const b of g.blasts||[]){
      if(b.delay>0)continue
      const dt=b.at-t
      c.beginPath()
      c.arc(b.x,b.y,b.r,0,Math.PI*2)
      c.fillStyle=b.spent?'#fd668d20':dt>0?'#ff47712e':'#ff476caa'
      c.fill()
      c.strokeStyle='#ff6286'
      c.lineWidth=2
      c.stroke()
      if(dt>0){
        c.beginPath()
        c.arc(b.x,b.y,b.r*Math.min(1,dt),0,Math.PI*2)
        c.strokeStyle='#ff9bae'
        c.stroke()
        this.text('!',b.x,b.y+7,20,'#ffd1db')
      }
    }
    if(g.exit){
      this.glow(g.exit.x,g.exit.y,57,'#62ffd583')
      c.strokeStyle=mint
      c.lineWidth=3
      c.beginPath()
      c.arc(g.exit.x,g.exit.y,35,0,Math.PI*2)
      c.stroke()
      this.text('EXIT',g.exit.x,g.exit.y+5,14,mint)
    }
    if(g.relay&&g.files.length===2){
      const [a,b]=g.files
      c.setLineDash([6,7])
      c.beginPath()
      c.moveTo(a.x,a.y)
      c.lineTo(b.x,b.y)
      c.strokeStyle=g.linkUntil?mint:'#acadd57d'
      c.lineWidth=3
      c.stroke()
      c.setLineDash([])
    }
    // Draw inactive targets first so an overlap never hides a live page.
    const files=g.ordered||g.relay&&!g.linkUntil?[...g.files].reverse():g.files
    for(const f of files) {
      if(f.orbit){
        c.beginPath()
        c.strokeStyle='#d7d2fd47'
        c.lineWidth=1.5
        c.arc(f.orbit.x,f.orbit.y,f.orbit.r,0,Math.PI*2)
        c.stroke()
      }
      const y=f.y+(this.reduced?0:3*Math.sin(t*5+f.x))
      const first=g.files[0]===f
      const linked=g.relay&&!first
      const inactive=g.ordered&&!first||g.relay&&(first?!!g.linkUntil:!g.linkUntil)
      if(inactive){
        this.box(f.x-20,y-22,40,44,8,linked?'#184846':'#3a3058')
        this.text(g.ordered?String(f.number):linked?'B':'A',f.x,y+7,20,linked?mint:'#c7bbdd')
        continue
      }
      if(f.ready>t){
        c.strokeStyle='#ffda65'
        c.lineWidth=3
        c.beginPath()
        c.arc(f.x,y,26,-Math.PI/2,Math.PI*(1.5-2*(f.ready-t)/g.pageDelay))
        c.stroke()
        c.globalAlpha=.34
        sprite(c,'file',f.x-19,y-21,3)
        c.globalAlpha=1
        continue
      }
      if(g.focus){
        c.lineWidth=5
        c.strokeStyle='#8976a9'
        c.beginPath()
        c.arc(f.x,y,36,0,Math.PI*2)
        c.stroke()
        c.strokeStyle=mint
        c.beginPath()
        c.arc(f.x,y,36,-Math.PI/2,-Math.PI/2+(f.progress||0)*Math.PI*4)
        c.stroke()
        this.text('STAY',f.x,y>g.h-60?y-44:y+54,13,mint)
      }
      const tint=f.bonus?'#62caff':linked||f.battery?mint:gold
      this.glow(f.x,y,50,tint+'77')
      this.box(f.x-20,y-22,40,44,8,tint)
      if(f.battery){
        c.save()
        c.translate(f.x,y)
        c.fillStyle=ink
        c.beginPath()
        c.moveTo(5,-16);c.lineTo(-10,3);c.lineTo(-1,3)
        c.lineTo(-5,16);c.lineTo(10,-3);c.lineTo(2,-3)
        c.closePath()
        c.fill()
        c.restore()
      }else if(g.ordered||g.relay||f.bonus){
        this.text(f.bonus?'+4s':g.ordered?String(f.number):linked?'B':'A',f.x,y+7,f.bonus?18:21,ink)
        if(linked)this.text((g.linkUntil-t).toFixed(1)+'s',f.x,y>g.h-65?y-32:y+43,16,mint)
      }else sprite(c,'file',f.x-19,y-21,3)
      if(!this.reduced) {
        c.fillStyle='#fff5b1'
        for(let i=0;i<3;i++){
          const a=t*2+i*2.1,x=f.x+Math.cos(a)*30,sy=y+Math.sin(a)*30
          c.fillRect(x-1,sy-4,2,8)
          c.fillRect(x-4,sy-1,8,2)
        }
      }
    }
    if(g.boss)Scenery.boss(this,g)
    for(const ping of g.pings) this.alert(ping,g)
    const p=g.player
    if(!this.reduced) {
      this.trail=this.trail.filter(k=>t-k.t<.14)
      for(const k of this.trail) {
        c.globalAlpha=Math.max(0,.36-(t-k.t)*2.5)
        c.fillStyle=mint
        c.fillRect(k.x-5,k.y-5,10,10)
      }
      c.globalAlpha=1
      if(!g.frozen)this.trail.push({x:p.x,y:p.y,t})
    }
    this.glow(p.x,p.y,36,'#40ffdd80')
    if(g.safe>0||g.shield>0) {
      c.strokeStyle=g.shield>0?mint:pink
      c.lineWidth=3
      c.beginPath()
      c.arc(p.x,p.y,26,0,Math.PI*2)
      c.stroke()
    }
    if(!this.mouse||g.frozen) sprite(c,'cursor',p.x-12,p.y-17,2.6)
    if(t<2.5 && !g.pages) this.text('YOU',p.x,Math.max(18,p.y-25),13,mint)
    this.effects(g)
    if(g.frozen){
      const y=p.y<h*.5?h-66:15
      this.box(w*.5-159,y,318,50,10,'#0e1f42ee')
      this.text('TIME FROZEN  ·  '+g.frozen.toFixed(1)+'s',w*.5,y+21,18,'#a2f5ff')
      this.text('Move to mint when time restarts',w*.5,y+40,14,'#fff8e6')
      c.strokeStyle='#9dfbff'
      c.lineWidth=9
      c.strokeRect(0,0,w,h)
    }
    c.restore()
    if(g.shield>0 || g.safe>1.2){
      c.strokeStyle=g.shield?mint:pink
      c.lineWidth=9
      c.strokeRect(0,0,w,h)
    }
  }
  effects(g){
    const c=this.c,t=g.time,w=g.w
    this.fx=this.fx.filter(e=>t-e.t<.75)
    for(const e of this.fx){
      const a=(t-e.t)/.75
      c.globalAlpha=Math.min(1,2*(1-a))
      c.fillStyle=e.color
      if(!this.reduced) {
        for(let i=0;i<12;i++) {
          const r=(15+50*a)*(1+(i%3)*.25)
          c.fillRect(e.x+Math.cos(i*1.57+i*.5)*r,e.y+Math.sin(i*2.07)*r,5,5)
        }
      }
      const x=Panic.limit(e.x,94,w-94)
      const underCombo=g.chain>=2 && Math.abs(x-w/2)<135 && e.y<105
      const y=underCombo?e.y+48+15*a:Math.max(25,e.y-25-35*a)
      this.text(e.text,x+1,y+2,19,ink)
      this.text(e.text,x,y,19,e.color)
    }
  }
}
