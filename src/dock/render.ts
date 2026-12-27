import {texture, type Finish, type Face} from './metal'
export interface Pose {
  yaw:number; elevation:number
  /** -1 image filesystem, 0 single container, 1 multiple services. Pair interpolates replicas to Compose. */
  phase:number; pair:number; lift:number
}
export const initial:Pose={yaw:.621,elevation:.391,phase:0,pair:0,lift:0}
export type V3=[number,number,number]
type P=[number,number]
type Mat=string|HTMLCanvasElement
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Palette=[Mat,Mat,Mat]
/** Orthographic renderer. X is the long edge, Y points up and +Z faces the
 * lettered side. Parallel projection gives an exact affine UV map per planar
 * panel. The three stacks have disjoint footprints, and are sorted back to
 * front, then bottom to top. No GPU driver or image downloads are required. */
export function draw(c:CanvasRenderingContext2D,W:number,H:number,pose:Pose,isCard=false){
  const {yaw:a,elevation:b,lift,phase}=pose
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
  const img=ease(-phase),k=ease(phase),split=ease((k-.15)/.85)
  const pair=ease(pose.pair)
  const zoom=1-.195*split-.055*img+.08*pair*split
  const scale=Math.min(W/(isCard?7.97:8.06),H/(4.28+Math.abs(sb)*3.85))*zoom
  const center=1.62+img*.32-k*(.58-.18*pair)
  const origin=H*.51+center*cb*scale
  function project(x:number,y:number,z:number):P{
    return [W*.5+scale*(ca*x-sa*z),origin-scale*(cb*y-sb*(sa*x+ca*z))]
  }
  c.clearRect(0,0,W,H)
  function line(pts:V3[],color:string,width=1,dash?:number[]){
    c.strokeStyle=color;c.lineWidth=width
    if(dash)c.setLineDash(dash)
    c.beginPath()
    pts.forEach((p,i)=>{const [u,v]=project(...p);if(i===0)c.moveTo(u,v);else c.lineTo(u,v)})
    c.stroke()
    if(dash)c.setLineDash([])
  }
  function face(tl:P,tr:P,bl:P,paint:Mat,shade=0){
    const [x,y]=tl,s=tr[0]-x,t=tr[1]-y,u=bl[0]-x,v=bl[1]-y
    const area=Math.abs(s*v-t*u)
    if(area<.8)return
    c.save()
    // Half a physical pixel of overlap closes seams between adjacent planes.
    const du=.32/Math.hypot(s,t),dv=.32/Math.hypot(u,v)
    c.transform(s*(1+du*2),t*(1+du*2),u*(1+dv*2),v*(1+dv*2),x-s*du-u*dv,y-t*du-v*dv)
    if(typeof paint==='string'){c.fillStyle=paint;c.fillRect(0,0,1,1)}
    else c.drawImage(paint,0,0,1,1)
    if(Math.abs(shade)>.005){
      c.fillStyle=shade>0?'rgba(0,5,16,'+shade+')':'rgba(255,241,220,'+(-shade)+')'
      c.fillRect(0,0,1,1)
    }
    c.restore()
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,[wall,end,roof]:Palette,ink=0){
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,Y=y+h
    const sideX=sa>=0?x1:x0,sideZ=ca>=0?z1:z0
    face(project(ca>=0?x0:x1,Y,sideZ),project(ca>=0?x1:x0,Y,sideZ),project(ca>=0?x0:x1,y,sideZ),wall,.26*(1-Math.abs(ca))+.10*(Math.abs(ca)-.9)+ink)
    face(project(sideX,Y,sa>=0?z1:z0),project(sideX,Y,sa>=0?z0:z1),project(sideX,y,sa>=0?z1:z0),end,.31*(1-Math.abs(sa))+.025+ink)
    face(project(x0,Y,z0),project(x1,Y,z0),project(x0,Y,z1),roof,ink*.5-.018)
  }
  function surface(x:number,y:number,z:number,w:number,d:number,paint:Mat){
    face(project(x-w/2,y,z-d/2),project(x+w/2,y,z-d/2),project(x-w/2,y,z+d/2),paint)
  }
  function led(x:number,y:number,z:number,r:number,alpha:number,blue:boolean){
    const [u,v]=project(x,y,z),radius=Math.max(1,r*scale)
    const g=c.createRadialGradient(u,v,0,u,v,radius)
    g.addColorStop(0,blue?'#53eaffd9':'#ff7f27d4');g.addColorStop(1,blue?'#2696ff00':'#ff601800')
    c.save();c.globalAlpha*=alpha;c.globalCompositeOperation='lighter'
    c.fillStyle=g;c.fillRect(u-radius,v-radius,radius*2,radius*2);c.restore()
  }
  function shadow(x:number,z:number,w:number,d:number){
    c.save()
    const [u,v]=project(x,-.06,z)
    c.translate(u,v);c.transform(ca,sa*sb,-sa,ca*sb,0,0);c.scale(w*scale,d*scale)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'#000d');g.addColorStop(.48,'#010205ad');g.addColorStop(.74,'#0003');g.addColorStop(1,'#0000')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  // A plotted ground plane follows the camera (it is not a fixed wallpaper).
  if(!isCard){
    c.save()
    const step=.585
    const thin=Math.max(.72,scale*.009)
    for(let j=-15;j<=15;j++){
      const g=j*step
      const color=j%4===0?'#aac7e427':'#9bbbd613'
      line([[g,-.08,-9],[g,-.08,9]],color,thin)
      line([[-9,-.08,g],[9,-.08,g]],color,thin)
    }
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
      const x=i*step*4,z=j*step*4
      line([[x-.066,-.077,z],[x+.066,-.077,z]],'#e1eeff78',thin)
      line([[x,-.077,z-.066],[x,-.077,z+.066]],'#e1eeff78',thin)
    }
    const mask=c.createRadialGradient(W*.5,origin,0,W*.5,origin,W*.52)
    mask.addColorStop(0,'#000');mask.addColorStop(.62,'#000b');mask.addColorStop(1,'#0000')
    c.globalCompositeOperation='destination-in';c.fillStyle=mask;c.fillRect(0,0,W,H)
    c.restore()
  }
  const dark:Palette=['#11151a','#090c10','#424952']
  const steel:Palette=['#949faa','#545c67','#d6e2f3']
  const light:Palette=['#a8e7ed','#4dabcd','#edffff']
  const amber:Palette=['#ff873e','#f4590b','#ffcd95']
  const tex=(f:Finish,g:Face,n='',slim=false)=>texture(f,g,n,slim)
  function base(x:number,z:number,s:number,id:number){
    const w=6.53*s,d=3.17*s
    const mat:Palette=[tex('basalt','edge'),tex('basalt','edge','',true),tex('basalt','deck')]
    box(x,0,z,w-.24*s,.097*s,d-.22*s,dark)
    box(x,.096*s,z,w-.062*s,.055*s,d-.055*s,steel,.25)
    box(x,.15*s,z,w,.24*s,d,mat)
    box(x,.39*s,z,w-.08*s,.045*s,d-.08*s,dark)
    box(x,.435*s,z,w-.011*s,.028*s,d-.012*s,id!==0?light:amber)
    box(x,.463*s,z,w+.025*s,.068*s,d+.018*s,['#515d6a','#303844',mat[2]])
    for(const side of [-1,1]){
      if(side*ca>0)for(const v of [-1,1]){
        const xx=x+v*(w/2-.27*s),zz=z+side*d*.5
        box(xx,.211*s,zz,.22*s,.035*s,.022*s,id!==0?light:amber)
        led(xx,.235*s,zz,.18*s,.8,id!==0)
      }
      if(side*sa>0)led(x+side*w/2,.28*s,z-side*1.08*s,.14*s,.65,true)
    }
  }
  function cargo(x:number,y:number,z:number,s:number,id:number){
    const d=2.42*s,w=5.82*s,h=2.375*s
    const teal=id===4,blue=id>0&&id<4
    const col=teal?'aqua':blue?'marine':'oxide'
    const title=teal?'redis':id===5?'counter':id?'pod-0'+id:'docker'
    const mats:Palette=[tex(col,'wall',title),tex(col,'end'),tex(col,'roof')]
    box(x,y,z,w,h,d,mats)
    const Y=y+h
    // Raised corrugations are actual folded panels. Back-facing ridges are
    // drawn first. The falloff on the sheet below supplies the contact shade.
    const I=ca*sa>0?1:-1
    for(let i=0;i<20;i++){
      const xx=x+(I===1?i-9.5:9.5-i)*w*.905/20
      const start=xx-.093*s,end=xx+.066*s,b=z-d/2+.185*s,f=z+d/2-.18*s
      const pk=Y+.024*s
      face(project(start,pk,b),project(end,pk,b),project(start,pk,f),teal?'#36d9ab':blue?'#458cf8':'#ff853b',i*.006)
      const edge=sa>=0?end:start
      face(project(edge,pk,b),project(edge,pk,f),project(edge+Math.sign(sa)*.021*s,Y,b),teal?'#065844':blue?'#124090':'#b03c09',.17)
      const front=ca>=0?f:b
      face(project(start,pk,front),project(end,pk,front),project(start,Y,front+Math.sign(ca)*.025*s),teal?'#068a65':blue?'#2363c8':'#e95411')
      line([[start,pk,b],[start,pk,f]],'#fff6db7a',Math.max(1,scale*.008*s))
    }
    line([[x-w/2,Y,z+(ca>=0?d:-d)/2],[x+w/2,Y,z+(ca>=0?d:-d)/2]],'#ffe6d5a6',Math.max(.85,scale*s*.011))
  }
  const stacks:[number,number,number,number][]=[
    [.84*pair*split,-mix(1.42,1.39,pair)*split,1-(.44-.126*pair)*split,k>.5?(pair>.5?4:1):0]
  ]
  if(k>.16){
    stacks.push([mix(-1.94,-.84,pair)*split,mix(1.09,1.39,pair)*split,(.56+.126*pair)*split,pair>.5?5:2])
    if(pair<.97)stacks.push([(1.94+.4*pair)*split,1.09*split,.56*split*(1-pair),3])
  }
  for(const [x,z,s] of stacks)shadow(x,z,4.62*s,2.55*s)
  if(split>.15){
    c.save();c.globalAlpha*=split
    for(const [x,z,s] of stacks.slice(1)){
      const front=stacks[0][0]
      const rail=mix(-.122,0,pair)
      if(s<.025)continue
      line([[front,.11,-1.1*split],[front,.11,rail],[x,.11,rail],[x,.11,z]],pair>.5?'#62ffcedd':'#48c5ffce',Math.max(1,scale*.026))
      led(x,.11,rail,.18,1,true)
      led(front,.11,rail,.145,.75,true)
    }
    c.restore()
  }
  stacks.sort((u,v)=>(u[0]-v[0])*sa+(u[1]-v[1])*ca)
  for(const [x,z,s,id] of stacks){
    if(s<.02)continue
    c.save()
    if(id>1&&id!==4)c.globalAlpha=split*(id===3?1-pair:1)
    base(x,z,s,id)
    surface(x,.535*s,z,5.9*s,2.55*s,'#000c')
    const bottom=.54*s
    if(img>.01){
      for(let i=0;i<3;i++){
        const f=(['basalt','titanium','oxide'] as const)[i]
        const mark=['01    BASE','02    DEPS','03    APP'][i]
        const y=bottom+(i*.99+.32)*img
        box(x,y,z,5.85,.31*img,2.46,[tex(f,'edge',mark),tex(f,'edge','',true),tex(f,'roof')])
      }
    }
    const factor=img>.01?1-img:1
    const shrink=(1-.42*(1-Math.abs(k*2-1)))*(id>1&&id!==4?split:1)
    if(factor>.01){
      const y=bottom+(.055+lift+.89*img+.45*(1-shrink))*s
      const w=s*mix(1,.84,img)*shrink
      if(img)c.globalAlpha*=factor
      cargo(x,y,z,w*factor,id)
    }
    c.restore()
  }
}
