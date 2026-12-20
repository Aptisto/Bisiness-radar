function draw(){
 const canvas=$('canvas'),w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h||typeof Path2D==='undefined')return
 const dpi=Math.min(devicePixelRatio,2),c=canvas.getContext('2d')
 canvas.width=w*dpi;canvas.height=h*dpi
 c.scale(dpi,dpi)
 const mobile=w<640,light=document.documentElement.dataset.theme==='light'
 const cx=w*(mobile?.87:.772),cy=h*(mobile?.56:.78),r=mobile?Math.min(164,w*.415):Math.min(284,w*.27)
 c.translate(cx,cy);c.scale(r/220,r/220)
 const teal=light?'0,129,114':'60,251,209',a=o=>'rgba('+teal+','+o+')'
 function dot(x,y,size,color,stroke=false){c.beginPath();c.arc(x,y,size,0,Math.PI*2);if(stroke){c.strokeStyle=color;c.stroke()}else{c.fillStyle=color;c.fill()}}
 function glow(x,y,r,opacity){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a(opacity));g.addColorStop(1,a(0));dot(x,y,r,g)}
 glow(0,-95,420,.15)
 c.lineWidth=.65
 for(let n=0;n<5;n++)dot(0,0,222+22*n,a(.2-n*.025),true)
 for(let i=0;i<320;i++)dot((Math.sin(i*54)*543),Math.cos(i*13)*275,i%7?.65:1.3,a(.25))
 c.save();c.beginPath();c.arc(0,0,220,0,7);c.clip()
 const fill=c.createRadialGradient(-30,-45,10,-10,-20,236)
 fill.addColorStop(0,light?'#d4f5ef':'#09212b');fill.addColorStop(.83,light?'#ade3d9':'#0a3841');fill.addColorStop(1,light?'#82d6cc':'#127977')
 c.fillStyle=fill;c.fillRect(-220,-220,440,440)
 for(let t=-4;t<5;t++){c.beginPath();c.ellipse(0,0,Math.abs(t)*48,220,-.22,0,7);c.strokeStyle=a(.17);c.stroke();c.beginPath();c.ellipse(0,t*50,Math.sqrt(48400-t*t*2500),28,0,0,7);c.stroke()}
 c.save();c.clip(new Path2D(earth))
 for(let i=-220;i<=220;i+=4)for(let j=-220;j<=220;j+=4)dot(i,j,1.22,a(.53+.21*Math.sin(i/76+j/84)+.11*Math.sin(i*29+j*3)))
 c.restore()
 const shade=c.createLinearGradient(0,-220,0,145);shade.addColorStop(0,a(.12));shade.addColorStop(1,light?'#c5eae2':'#07171f');c.fillStyle=shade;c.fillRect(-220,-220,440,440);c.restore()
 dot(0,0,220,a(.8),true)
 for(const [i,j,height] of [[0,4,92],[0,8,50],[8,2,68],[2,5,72],[1,6,104],[4,6,44],[7,2,31],[0,13,38],[1,2,30],[2,4,37],[7,5,82],[3,1,71]]){
  const [x,y]=cities[i],[xx,yy]=cities[j]
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+xx)/2,Math.min(y,yy)-height,xx,yy);c.strokeStyle=a(.72);c.lineWidth=1;c.stroke()
 }
 cities.forEach(([x,y],i)=>{glow(x,y,19,.7);dot(x,y,8,a(.42),true);dot(x,y,i%3?2.7:4,light?'#007965':'#cefff3')})
}
