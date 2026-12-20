const canvas=document.querySelector('canvas'), c=canvas.getContext('2d'),btn=document.querySelector('button')
let w,h,x,y,X,Y,t=0,last=0,paused=false,auto=true,dir=1
function resize(){
 h=canvas.height=240; w=canvas.width=Math.max(80,Math.round(240*canvas.clientWidth/canvas.clientHeight))
 x=w*.4;y=170;X=w*.75;Y=170;auto=true
}
resize();addEventListener('resize',resize)
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
function circle(x,y,r,color){for(let i=-r;i<=r;i++){let a=Math.round(Math.sqrt(r*r-i*i));rect(x-a,y+i,2*a+1,1,color)}}
function move(a,b){auto=false;X=Math.max(12,Math.min(w-12,a));Y=Math.max(70,Math.min(191,b));if(paused)btn.click()}
canvas.onpointerdown=e=>move(e.clientX*w/canvas.clientWidth,e.clientY*h/canvas.clientHeight)
btn.onclick=()=>{paused=!paused;btn.textContent=paused?'Continuar':'Pausar'}
function frame(now){
 requestAnimationFrame(frame)
 let dt=Math.min(.06,(now-last)/1000);last=now;if(paused)return
 t+=dt
 let d=Math.hypot(X-x,Y-y)
 if(d>.1){let f=Math.min(1,dt*44/d);if(Math.abs(X-x)>1)dir=Math.sign(X-x);x+=(X-x)*f;y+=(Y-y)*f}
 else if(auto)X=w-X
 const sky=c.createLinearGradient(0,0,0,150)
 ;['#151332','#423373','#b95679','#ffac69'].forEach((v,i)=>sky.addColorStop(i/3,v))
 rect(0,0,w,h,sky)
 for(let i=1;i<w/3;i++)rect(i*73%w,i*i*17%98,1,1,Math.sin(t*2+i)>.3?'#fff3bb':'#9573a1')
 circle(w*.72,84,27,'#ffb880');circle(w*.72,84,24,'#ffdf99')
 for(let i=0;i<5;i++){
 let a=(w+60-(t*8+i*97)%(w+60))-15,b=75+12*Math.sin(i*5+t*.5)
 rect(a,b,3,2,'#241735');for(let j of [-1,1])rect(a+3*j,b+Math.round(Math.sin(t*6+i)*2),3,1,'#241735')
 }
 for(let i=0;i<w;i+=9){let k=10+Math.round(11*Math.sin(i*7)+7*Math.cos(i));rect(i,138-k,10,30+k,'#623254');rect(i+2,141-k,1,2,'#ffab71')}
 const dark='#16132d'
 rect(0,149,w,100,dark)
 for(let i=0;i<w;i+=4)rect(i,145+Math.sin(i)*2,4,7,dark)
 for(let i=5;i<w;i+=31){
 let b=125+Math.sin(i)*7
 if(i%2){rect(i,b,4,32,dark);rect(i-5,b+6,14,4,dark)}
 else{circle(i,b+8,6,dark);rect(i-6,b+8,13,24,dark);rect(i-3,b+9,6,1,'#493252')}
 }
 for(let i=0;i<w;i++)rect(i*37%w,151+i*i%47,3,1,'#29203e')
 if(!auto&&d>3)for(let j of [-1,1]){rect(X+j*5-1,Y,3,1,'#cdfb66');rect(X,Y+j*5-1,1,3,'#cdfb66')}
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(dir,1)
 rect(-10,-1,21,2,'#09091b')
 const step=d>.1?Math.round(Math.sin(t*10)*3):0
 for(let j of [-1,1]){let a=j*(4+step);rect(a-2,-10,4,9,'#61507a');rect(a-2,-3,6,3,'#ae7967')}
 c.translate(0,Math.round(Math.sin(t*(d>.1?10:3))))
 rect(-6,-19,13,11,'#437579');rect(-4,-19,9,7,'#70aaa0');rect(4,-17,10,4,'#80b85b')
 rect(-9,-34,19,16,dark);rect(-7,-35,15,18,dark)
 rect(-7,-32,16,12,'#83bf58');rect(-5,-33,13,11,'#bdea72');rect(-6,-34,8,3,'#526646')
 rect(-9,-26,3,5,'#83bf58');rect(-3,-28,5,5,dark);rect(6,-28,3,5,dark)
 rect(-1,-27,2,2,'#fff3ba');rect(7,-27,2,2,'#fff3ba');rect(2,-22,6,2,dark);rect(3,-22,2,2,'white')
 rect(-6,-17,6,6,'#37616c');rect(-2,-15,10,4,'#a9da65');c.restore()
}
requestAnimationFrame(frame)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)
