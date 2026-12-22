// Original pixel landscapes shared by the route map and playable boards.
const Scenery=(()=>{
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
  const colors=[
    ['#352456','#c05c85','#ffa967','#6e3e72','#412753','#201738'],
    ['#081e42','#156282','#79eed0','#2c7885','#16495e','#082e42'],
    ['#150e41','#5641ab','#f1a1e6','#7e58b6','#402977','#221349']
  ]
  function glow(c,x,y,r,color){
    const grad=c.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,color)
    grad.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=grad
    c.fillRect(x-r,y-r,2*r,2*r)
  }
  function city(c,w,h,p){
    for(let layer=0;layer<3;layer++){
      const step=10+layer*7
      for(let i=0;i<w/step;i++){
        const k=i+layer*97,x=i*step
        const y=Math.floor(h*(.42+layer*.13+noise(k+1)*.32))
        c.fillStyle=p[layer+3]
        c.fillRect(x,y,step+1,h-y)
        if(k%3===0){
          c.fillRect(x+3,y-4,step-6,5)
          c.fillRect(x+5,y-12,1,12)
          c.fillStyle='#ffcd83'
          c.fillRect(x+5,y-13,1,2)
        }
        for(let j=y+3;j<h;j+=5)for(let a=x+2;a<x+step-2;a+=4){
          const v=noise(k*73+a*16+j*37)
          if(v<.58)continue
          c.fillStyle=v>.8?'#ffcc90bf':'#da91f6a0'
          c.fillRect(a,j,2,2)
        }
      }
    }
    for(let i=0;i<4;i++){
      const x=w*.44+i*13,y=h*.24+Math.sin(i*3.8)*5
      poly(c,p[4],[x-5,y-2],[x,y],[x+5,y-3],[x,y+2])
    }
  }
  function forest(c,w,h,p){
    for(let layer=0;layer<3;layer++){
      const step=Math.max(7,Math.round(h*(.052+layer*.038)))
      c.fillStyle=p[layer+3]
      for(let x=0;x<w+step;x+=step){
        const y=h*(.54+layer*.17+.082*Math.sin(x*.031+layer*3))
        const height=h*(.1+noise(x+layer)*.2)*(layer===2?1.16:1)
        c.fillRect(x-step/2,y,step+1,h-y+2)
        for(let i=0;i<3;i++){
          const r=height*(.13+.058*i),a=y-height+i*height*.28
          poly(c,p[layer+3],[x,a],[x-r,a+height*.46],[x+r,a+height*.46])
        }
      }
    }
    for(let i=0;i<w/7;i++){
      const x=noise(i+20)*w,y=(.58+.41*noise(i*73))*h
      glow(c,x,y,5,'#baffa989')
      c.fillStyle='#d6ffa3'
      c.fillRect(x,y,1,1)
    }
  }
  function peaks(c,w,h,p){
    for(let j=0;j<3;j++){
      const step=h*(.43+j*.13)
      for(let i=-1;i<=w/step+1;i++){
        const x=step*(i+noise(i+j*8)*.58),y=h*(.29+.195*j+.24*noise(i+4*j))
        const d=h-y,r=d*1.12
        poly(c,p[j+3],[x-r,h],[x,y],[x+r,h])
        poly(c,'#150f4199',[x,y],[x+r,h],[x+d*.14,h],[x-d*.05,y+d*.55],[x+d*.12,y+d*.35])
        poly(c,j===0?'#ffc7f0':'#a699e9',[x,y],[x-r*.28,y+d*.28],[x-r*.08,y+d*.17],[x,y+d*.26],[x+r*.07,y+d*.15],[x+r*.22,y+d*.22])
      }
    }
    for(let i=0;i<6;i++){
      const x=w*noise(i+300),y=h*(.045+.22*noise(i+8))
      line(c,'#ffe3ff88',.7,[x,y],[x+26,y-10])
      disc(c,'#fff5eb',x,y,1)
    }
  }
  // Paint in low-resolution world coordinates, so the pixel size stays
  // consistent between a narrow map strip and a full board.
  function paint(c,w,h,id,map){
    const p=colors[id]
    gradient(c,h,[[0,p[0]],[.42,p[1]],[.69,p[2]],[1,p[4]]])
    c.fillRect(0,0,w,h)
    for(let i=0;i<w*.46;i++){
      const x=noise(i)*w,y=noise(i+19)*h*.48
      c.fillStyle=i%5?'#fff4db98':'#fff9d9'
      c.fillRect(x,y,1,1)
      if(i%16===0){
        c.fillRect(x-1,y,3,1)
        c.fillRect(x,y-1,1,3)
      }
    }
    const x=w*(map?[.61,.39,.80][id]:.76),y=h*(map?.3:.26)
    const r=Math.min(w*.105,h*(map?.205:.104))
    glow(c,x,y,r*2.8,p[2]+'db')
    disc(c,'#ffe5be38',x,y,r*1.14)
    disc(c,['#ffdf8c','#d3fff4','#f5b3ef'][id],x,y,r)
    if(id===1)disc(c,'#277492',x-r*.43,y-r*.25,r*.89)
    else for(let i=0;i<5;i++){
      const a=.12+i*.17,b=r*Math.sqrt(1-a*a)
      c.fillStyle=p[1]+'aa'
      c.fillRect(x-b,y+a*r,b*2,1+i*r*.012)
    }
    if(id===2){
      poly(c,'#ffdbfb',[x-r*1.8,y+r*.7],[x+r*1.8,y-r*.76],[x+r*.84,y-r*.16],[x-r*.75,y+r*.49])
    }
    for(let i=0;i<w/12;i++){
      c.fillStyle=id?'#d6fff632':'#ffe6ae48'
      c.fillRect(noise(i+61)*w,h*(.2+.38*noise(i+81)),12+noise(i+4)*42,1+noise(i+5))
    }
    ;[city,forest,peaks][id](c,w,h,p)
    gradient(c,h,map?[[0,'#110b3252'],[.38,'#110b3200'],[1,'#0e082e33']]:
      [[0,'#0a09248c'],[.65,'#120e28bd'],[1,'#0e0a23ac']])
    c.fillRect(0,0,w,h)
  }
  function panorama(canvas,w,h,id,map=true){
    canvas.width=Math.round(w)
    canvas.height=Math.round(h)
    const c=canvas.getContext?.('2d')
    if(c)paint(c,canvas.width,canvas.height,id,map)
  }
  function backdrop(stage,g){
    const c=stage.c
    if(typeof document==='undefined'||!c.canvas?.width){
      c.save()
      c.scale(2,2)
      paint(c,g.w/2,g.h/2,g.level.world,false)
      c.restore()
      return
    }
    const key=[g.level.world,g.w,g.h].join(':')
    if(stage.skyKey!==key){
      const layer=document.createElement('canvas')
      panorama(layer,g.w/2,g.h/2,g.level.world,false)
      stage.sky=layer
      stage.skyKey=key
    }
    c.imageSmoothingEnabled=false
    c.drawImage(stage.sky,0,0,g.w,g.h)
  }

  // Half sprites are mirrored around the middle column, both on the map
  // and above the page counter in boss battles.
  const faces=[
    ['.........#','...#....#y','...#y#.#yy','...#yyyyyy','...#yrryyr','...#yyyyyy','..########','.#rrrrrrrr','.#r#######','.#r#yy####','.#r##yw###','.#r#######','..#rrr##ww','...#######'],
    ['.#........','.#t#......','.#tt######','.#tttttttt','..#tt#####','.#t##yyyy#','.#t#yy##yy','##t#yw##yy','#tt#yyyyyy','#ttt######','.##tttwwyy','..#ttwwwwy','...##wwwww','.....#####'],
    ['#.........','#r#.......','.#rr#..###','.#rrr##rrr','..#rr#rrrr','..#rr#r###','...#r#r#yy','...#r#r##y','..#rr#r#ww','.#rrr#r#wr','.###.#r###','.....#rrrr','......#rrr','.......###']
  ]
  const palette={'#':'#170e31',y:'#ffda66',w:'#fff8dc',r:'#ff5378',t:'#44cfcc'}
  function face(id,rect){
    faces[id].forEach((half,y)=>{
      const row=half+half.slice(0,-1).split('').reverse().join('')
      for(const bar of row.matchAll(/([#ywrt])\1*/g)){
        rect(bar.index,y,bar[0].length,palette[bar[1]])
      }
    })
  }
  function badge(id){
    let body=''
    face(id,(x,y,w,col)=>{body+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="1" fill="'+col+'"/>'})
    return '<svg viewBox="0 0 19 14" shape-rendering="crispEdges" aria-hidden="true">'+body+'</svg>'
  }
  function boss(stage,g){
    const c=stage.c,{x,y}=g.core
    c.save()
    c.translate(x,y)
    const scale=Math.min(1,g.w/620)
    c.scale(scale,scale)
    stage.glow(0,0,100,g.level.world===1?'#65ffda99':'#ff385e77')
    face(g.level.world,(xx,yy,width,col)=>{
      c.fillStyle=col==='#fff8dc'&&g.blasts.length?'#ff527d':col
      c.fillRect((xx-9.5)*5,(yy-7)*5,width*5+.1,5.1)
    })
    const goal=g.level.goal
    for(let i=0;i<goal;i++)stage.box((i-goal/2)*8,39,6,6,1,i<goal-g.pages?'#ffda66':'#514167')
    c.restore()
  }
  return {panorama,backdrop,badge,boss}
})()
