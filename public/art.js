// Hand-drawn pixel lettering, with stepped highlights and a deep offset shadow.
const glyphs={
  P:['1111110','1111111','1100011','1100011','1111111','1111110','1100000','1100000','1100000'],
  I:['1111','1111','0110','0110','0110','0110','0110','1111','1111'],
  N:['1100011','1110011','1110011','1111011','1111111','1101111','1100111','1100111','1100011'],
  G:['0111110','1111111','1100011','1100000','1101111','1100111','1100011','1111111','0111110'],
  A:['0111110','1111111','1100011','1100011','1111111','1111111','1100011','1100011','1100011'],
  C:['0111110','1111111','1100011','1100000','1100000','1100000','1100011','1111111','0111110'],
  '!':['111','111','111','111','111','010','000','111','111']
}
function word(s,y,colors){
  let x=1,path='',shine=''
  for(const char of s){
    const rows=glyphs[char]
    rows.forEach((row,j)=>{
      for(const bar of row.matchAll(/1+/g)){
        path+='M'+(x+bar.index)+' '+(y+j)+'h'+bar[0].length+'v1h-'+bar[0].length+'z'
        if(!j) shine+='M'+(x+bar.index)+' '+y+'h'+bar[0].length+'v.36h-'+bar[0].length+'z'
      }
    })
    x+=rows[0].length+1
  }
  return '<path transform="translate(.38 1.22)" stroke="#100b21" stroke-width="1.55" d="'+path+'"/>'+
    '<path stroke="#160d2b" stroke-width="1.08" fill="#160d2b" d="'+path+'"/>'+
    '<path transform="translate(0 .85)" fill="'+colors[1]+'" d="'+path+'"/>'+
    '<path fill="'+colors[0]+'" d="'+path+'"/><path fill="'+colors[2]+'" d="'+shine+'"/>'
}
document.querySelector('#logo').innerHTML='<svg viewBox="0 0 42 23" aria-hidden="true">'+
  word('PING',1,['#fff5d7','#b894d8','#fff'])+word('PANIC!',12,['#ff805e','#bc345e','#ffcf85'])+
  '<path fill="#ffe17f" d="M30 1h.5v1h1v.5h-1v1H30v-1h-1V2h1zM40 7h.5v1h1v.5h-1v1H40v-1h-1V8h1z"/></svg>'

const icons={
  pad:'M3 5h18v2h2v11h-5v-2H6v2H1V7h2z M6 8v2H4v2h2v2h2v-2h2v-2H8V8z M15 11v2h2v-2z M18 8v2h2V8z',
  sound:'M2 9h4l6-5v16l-6-5H2z M15 8h2v2h1v4h-1v2h-2v-2h1v-4h-1z M18 5h2v2h2v10h-2v2h-2v-2h2V7h-2z',
  silent:'M2 9h4l6-5v16l-6-5H2z M14 9l1.6-1.6L19 11l3.4-3.6L24 9l-3.5 3.5L24 16l-1.6 1.6L19 14l-3.4 3.6L14 16l3.5-3.5z',
  expand:'M3 3h7v2H5v5H3zM14 3h7v7h-2V5h-5zM3 14h2v5h5v2H3zM19 14h2v7h-7v-2h5z',
  play:'M5 3h3v2h3v2h3v2h3v2h3v2h-3v2h-3v2h-3v2H8v2H5z',
  question:'M5 2h14v2h3v16h-3v2H5v-2H2V4h3zM6 4v2H4v12h2v2h12v-2h2V6h-2V4z M8 7h8v5h-3v2h-2v-4h3V9h-4v1H8z M11 16h2v2h-2z',
  plane:'M1 11L23 2l-7 20-5-7 8-9-10 8z',
  lock:'M6 10V6h2V4h8v2h2v4h3v11H3V10z M9 10h6V7H9z M11 14v4h2v-4z',
  cup:'M5 3h14v2h4v7h-3v2h-4v2h-3v3h5v2H6v-2h5v-3H8v-2H4v-2H1V5h4z M3 7v3h2v2h2V9H6V7zM18 7v2h-1v3h2v-2h2V7zM8 5v5h2V5z',
  close:'M4 6l2-2 6 6 6-6 2 2-6 6 6 6-2 2-6-6-6 6-2-2 6-6z',
  pause:'M5 4h5v16H5zM14 4h5v16h-5z',
  heart:'M2 5h2V3h6v2h4V3h6v2h2v8h-2v2h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4v-2H2zM5 6v3h2V6z',
  bot:'M11 2h2v4h7v3h2v10h-2v2H4v-2H2V9h2V6h7z M5 9v8h14V9z M8 11h2v4H8z M14 11h2v4h-2z',
  moon:'M9 2h5v2h-3v8h2v2h2v1h6v3h-2v2h-3v2H8v-2H5v-3H3V8h2V5h4z',
  page:'M5 2h10l5 5v15H5z M8 10v2h9v-2z M8 15v2h7v-2z'
}
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="'+icons[name]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
