// Canvas projection for the midnight skyline, flight course and final boss.
// All scenery is generated locally. Distant buildings stay fixed while nearer
// towers, runway lights and gates advance in camera space.
const Skyway=(()=>{
  const frac=x=>x-Math.floor(x)
  const noise=i=>frac(Math.sin(i*45.39+27)*6723)
  function poly(c,color,...points){
    c.beginPath()
    c.moveTo(...points[0])
    for(let i=1;i<points.length;i++)c.lineTo(...points[i])
    c.closePath()
    c.fillStyle=color
    c.fill()
  }
  function line(c,color,width,a,b){
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(...a)
    c.lineTo(...b)
    c.stroke()
  }
  function disc(c,color,x,y,r){
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  function gradient(c,h,stops){
    const grad=c.createLinearGradient(0,0,0,h)
    for(const [p,color] of stops)grad.addColorStop(p,color)
    c.fillStyle=grad
  }
  const skies=[
    ['#171237','#553974','#e98282'],
    ['#130e3b','#723c99','#ff996e'],
    ['#0b172e','#214c6a','#6fd8cf'],
    ['#0c1335','#3e3a80','#be82b7'],
    ['#130a2e','#5e1769','#ff4668'],
    ['#170a29','#511734','#ff565c']
  ]
  function skyline(stage,g){
    const {w,h}=g,c=stage.c
    const [top,mid,base]=skies[g.level.index]
    const horizon=g.fly?h*.31:h*.99
    gradient(c,h,[[0,top],[horizon/h*.61,mid],[horizon/h,base],[1,'#17122d']])
    c.fillRect(0,0,w,h)
    for(let i=0;i<120;i++){
      const size=i%7?1:2
      c.fillStyle=i%4?'#fff4db88':'#99e9ffaa'
      c.fillRect(noise(i)*w,noise(i+99)*horizon*.84,size,size)
    }
    const x=g.fly?w*.5:w*.78,y=g.fly?h*.205:h*.35
    const r=Math.min(w*.14,h*(g.fly?.133:.105))
    stage.glow(x,y,r*2.4,base+'cc')
    disc(c,'#ffda9a44',x,y,r*1.12)
    disc(c,g.fast?'#ffc58f':'#ffe7a3',x,y,r)
    for(let i=0;i<6;i++){
      const yy=.08+i*.15, half=r*Math.sqrt(1-yy*yy)
      c.fillStyle=base
      c.fillRect(x-half,y+yy*r,2*half,r*(.019+i*.01))
    }
    for(let i=0;i<27;i++){
      c.fillStyle='#ffbca328'
      c.fillRect(noise(i+60)*w,horizon*(.42+.46*noise(i+84)),50+noise(i)*105,1+3*noise(i+1))
    }
    for(let band=0;band<3;band++){
      const step=g.fly?20+band*11:27+band*18
      for(let i=0;i<=w/step;i++){
        const key=i+band*100
        const xx=i*step, height=(.09+.42*noise(key+2))*(g.fly?1:.73)*horizon
        const yy=horizon+band*horizon*.09-height
        c.fillStyle=['#593b76','#352954','#191735'][band]
        c.fillRect(xx,yy,step+1,h-yy)
        if(i%3===0){
          c.fillRect(xx+step*.21,yy-5,step*.48,6)
          c.fillRect(xx+step*.4,yy-21,2,22)
          c.fillStyle='#ffc495'
          c.fillRect(xx+step*.4,yy-22,2,3)
        }
        for(let a=5;a<step-2;a+=8)for(let j=6;j<height;j+=10){
          const v=noise(key*83+a*16+j*37)
          if(v<.55)continue
          c.fillStyle=v>.8?'#ffb679aa':'#90acff77'
          c.fillRect(xx+a,yy+j,4,3)
        }
      }
    }
    if(!g.fly){
      gradient(c,h,[[0,'#0a092460'],[.65,'#120e28b0'],[1,'#0e0a23ac']])
      c.fillRect(0,0,w,h)
    }
  }
  function backdrop(stage,g){
    const c=stage.c
    if(typeof document==='undefined'||!c.canvas?.width)return skyline(stage,g)
    const key=[g.level.index,c.canvas.width,c.canvas.height].join(':')
    if(stage.skyKey!==key){
      const layer=document.createElement('canvas')
      layer.width=c.canvas.width
      layer.height=c.canvas.height
      const brush=layer.getContext?.('2d')
      if(!brush)return skyline(stage,g)
      brush.setTransform(layer.width/g.w,0,0,layer.height/g.h,0,0)
      skyline({c:brush,glow:stage.glow},g)
      stage.sky=layer
      stage.skyKey=key
    }
    c.drawImage(stage.sky,0,0,g.w,g.h)
  }

  function flight(stage,g){
    const c=stage.c,w=g.w,h=g.h,t=g.time,fast=g.fast
    const road=g.laneWidth,Y=h*.3,X=w/2,deck=h*.57
    const edge=g.shield?'#7affde':fast?'#ff517d':'#65eaff'
    const light=fast?'#ff8d62':'#a397ff'
    const speed=fast?1.14:.85
    const near=1.29,far=.026
    const time=stage.reduced?0:t*speed
    // z is distance in units of one second of forward travel.
    const project=(x,y,s)=>[X+x*road*s,Y+(deck-y)*s]
    const scale=z=>1/(1+z*1.42)
    backdrop(stage,g)
    // Pass each pair of towers, drawing visible sides from back to front.
    for(let i=20;i>=0;i--){
      const z=(i-frac(time))*.81
      const front=scale(Math.max(-.25,z)),back=scale(z+.72)
      if(back<=0)continue
      for(const side of [-1,1]){
        const k=i+Math.floor(time)+side*101
        const x=side*(1.72+.53*noise(k)),b=x+side*(.48+noise(k+10))
        const top=h*(.46+1.84*noise(k+3))
        const p=(u,v,s)=>project(u,v,s)
        const col=k%3===0?light:edge
        poly(c,'#241b46',p(x,-h,back),p(x,top,back),p(x,top,front),p(x,-h,front))
        poly(c,'#140e2e',p(x,-h,front),p(x,top,front),p(b,top,front),p(b,-h,front))
        line(c,col+'a0',1+front*3,p(x,top,front),p(b,top,front))
        line(c,col+'77',1+front*2,p(x,top,front),p(x,-h,front))
        for(let n=0;n<15;n++){
          const yy=top-18-n*61
          if(yy<-h)break
          const pos=p(x,yy,front)
          if(pos[1]<0||pos[1]>h)continue
          if((n+k)%3){
            const len=road*(b-x)*front*.68
            c.fillStyle=n%4?col+'66':'#ffca83cc'
            c.fillRect(pos[0]+side*6*front,pos[1],len,Math.max(1,front*8))
          }
          if(front>.09)line(c,n%3?col+'55':'#ffbc8877',2*front+1,p(x,yy,back),pos)
        }
      }
    }
    const at=(u,s)=>project(u,0,s)
    poly(c,'#191331',at(-1.54,near),at(-1.54,far),at(1.54,far),at(1.54,near))
    poly(c,'#28204a',at(-.5,near),at(-.5,far),at(.5,far),at(.5,near))
    for(let i=0;i<30;i++){
      const z=(i-frac(time*3.6))*.26
      const a=Math.min(near,scale(z)),b=scale(z+.16)
      line(c,'#8c7bbe55',Math.max(.5,2*a),at(-1.5,a),at(1.5,a))
      for(const side of [-1,1]){
        poly(c,edge+'36',at(1.54*side,a),at(1.54*side,b),at(1.8*side,b),at(1.8*side,a))
        line(c,light,Math.max(1,a*4),at(.5*side,a),at(.5*side,b))
        if(i%2===0)line(c,edge,Math.max(1,6*a),at(1.55*side,a),project(1.55*side,30,a))
      }
    }
    for(const side of [-1,1]){
      for(const [width,alpha] of [[17,'22'],[6,'aa'],[2,'ff']])
        line(c,edge+alpha,width,at(1.51*side,near),at(1.51*side,far))
      line(c,light,2,project(1.55*side,30,near),project(1.55*side,30,far))
    }
    const first=g.gates[0]
    if(first){
      const s=scale((first.at-t)*speed)
      const strip=(lane,color)=>poly(c,color,at(lane-.47,s),at(lane+.47,s),at(lane+.47,1.02),at(lane-.47,1.02))
      strip(first.page,'#ffcf4526')
      if(!first.muted)for(const lane of first.hazards)strip(lane,'#ff396129')
    }
    line(c,'#e5daff55',2,at(-1.45,1),at(1.45,1))
    // A gold pickup and optional red billboards form a single timed gate.
    for(let i=g.gates.length-1;i>=0;i--){
      const gate=g.gates[i],s=scale((gate.at-t)*speed)
      if(s<.12)continue
      const lane=road*s
      const unit=Math.min(1.3,lane/125,s*1.78)
      const [x,y]=project(gate.page,h*.085,s)
      c.save()
      c.globalAlpha=i===0?1:.58
      if(!gate.muted)for(const index of gate.hazards){
        const [mx,my]=project(index,h*.091,s)
        const width=lane*.87,height=Math.min(lane*.72,h*s*.19)
        stage.glow(mx,my,width*.84,'#ff244d88')
        c.save()
        c.translate(mx,my)
        stage.box(-width/2,-height/2,width,height,6*unit,'#ff496b')
        stage.box(-width*.47,-height*.44,width*.94,height*.88,5*unit,'#661b46')
        for(let j=-2;j<=2;j++){
          const a=width*j*.17
          line(c,'#ffa1a8',unit*3,[a-height*.03,height*.31],[a+height*.03,height*.41])
        }
        stage.text(fast?'✕':'!',0,height*.11,height*.6,'#fff4d5')
        c.restore()
      }
      stage.glow(x,y,unit*64,'#ffbf3caa')
      c.strokeStyle='#ffe380'
      c.lineWidth=3*unit
      c.beginPath()
      c.arc(x,y,unit*33,0,Math.PI*2)
      c.stroke()
      sprite(c,'file',x-18*unit,y-21*unit,3*unit)
      c.restore()
    }
    // Folded paper glider with a delta wing and a moving bank angle.
    const px=g.player.x,py=g.player.y
    const unit=Math.min(road/165,h/530)
    const flap=stage.reduced?0:Math.sin(t*4)*3
    c.save()
    c.translate(px,py+flap)
    c.scale(unit,unit)
    c.rotate(stage.reduced?0:Panic.limit(-g.bank*.25,-.42,.42))
    stage.glow(0,5,73,g.shield?'#7affdecc':'#8fe5ff88')
    for(const sign of [-1,1]){
      for(const a of [1,2,3]){
        line(c,edge+(a===1?'ff':'55'),a*2,[sign*31,22],[sign*(36+6*a),80+12*Math.sin(t*8+a)])
      }
    }
    poly(c,'#160d2b',[0,-47],[62,28],[12,22],[0,41],[-12,22],[-62,28])
    poly(c,'#fff6dd',[0,-40],[-55,24],[-12,17])
    poly(c,'#bfe4ff',[0,-40],[55,24],[12,17])
    poly(c,'#5899cb',[0,-40],[-12,17],[0,35])
    poly(c,'#7af7ed',[0,-40],[12,17],[0,35])
    poly(c,'#ff865a',[0,-40],[-17,-20],[-4,-20])
    poly(c,'#ffd16e',[0,-40],[17,-20],[4,-20])
    if(g.shield||g.safe){
      c.strokeStyle=g.shield?mint:pink
      c.lineWidth=3
      c.beginPath()
      c.arc(0,0,65,0,Math.PI*2)
      c.stroke()
    }
    c.restore()
    if(g.chain>1)stage.text('×'+g.chain+' COMBO',w*.5,36,21,gold)
    if(g.shield||g.safe>1.2){
      c.strokeStyle=g.shield?mint:pink
      c.lineWidth=8
      c.strokeRect(0,0,w,h)
    }
  }
  function boss(stage,g){
    const c=stage.c,{x,y}=g.core
    const phase=Math.floor(g.pages/5),size=Math.min(1,g.w/600)
    c.save()
    c.translate(x,y)
    c.scale(size,size)
    stage.glow(0,0,106,'#ff385e77')
    for(const sign of [-1,1]){
      const rise=stage.reduced?0:Math.sin(g.time*6)*7
      poly(c,'#fb557b',[sign*37,-9],[sign*74,-29+rise],[sign*63,4],[sign*72,17+rise],[sign*39,12])
      poly(c,'#81234c',[sign*40,2],[sign*61,-9+rise],[sign*53,7],[sign*41,18])
    }
    stage.box(-46,-31,92,61,18,phase>1?'#ff9949':'#ff567a')
    stage.box(-40,-25,80,44,13,'#240f31')
    for(const sign of [-1,1]){
      const off=Panic.limit((g.player.x-x)/40,-4,4)
      disc(c,'#ff5582',sign*18+off,0,8)
      disc(c,'#fff3ac',sign*18+off,1,4)
      line(c,'#ffbc74',5,[sign*28,-15],[sign*8,-7])
    }
    stage.box(-6,9,12,3,1,'#ffbdd2')
    for(let i=0;i<15;i++)stage.box(-59+i*8,35,6,6,1,i<15-g.pages?'#ffb962':'#4c385c')
    c.restore()
  }
  return {backdrop,flight,boss}
})()
