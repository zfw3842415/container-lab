// The panels are procedural material maps, painted once per colourway. The renderer
// projects them onto individual faces of the model, so every rotation keeps the
// locking rods, welds, rails and corner blocks in register.
type Paint = string | CanvasGradient
export type Finish = 'oxide'|'marine'|'basalt'|'titanium'|'aqua'
export type Face = 'wall'|'end'|'roof'|'edge'|'deck'
const colors:Record<Finish,string[]> = {
  oxide:   ['#62200c','#af3106','#ef520d','#ff7528','#ffa756','#ffe4b9'],
  marine:  ['#071a49','#10348c','#175abe','#3387f6','#78bdff','#d3f5ff'],
  basalt:  ['#080b0f','#151a23','#242b36','#424f60','#788797','#c9d2de'],
  titanium:['#222932','#434d5a','#7a8898','#9fadb8','#c0ccd5','#ffffff'],
  aqua:    ['#043a33','#00684d','#0b8e74','#15b490','#5be2c3','#ccfff0']
}
const maps=new Map<string,HTMLCanvasElement>()
export function clearMaterials(){maps.clear()}
export function texture(finish:Finish,face:Face,mark='',slim=false){
  const k=[finish,face,mark,slim].join('/')
  const known=maps.get(k)
  if(known)return known
  const canvas=document.createElement('canvas')
  const W=canvas.width=(face==='end'?700:slim?960:1560)
  const H=canvas.height=(face==='edge'?118:face==='deck'?820:664)
  const c=canvas.getContext('2d',{alpha:false})!
  const [shade,dark,body,mid,light,rim]=colors[finish]
  const steel=['#46505c','#818e9c','#e3ebf1','#aeb7bd','#56616a','#21262a','#8a9399']
  function grad(x:number,y:number,dx:number,dy:number,arr:string[]){
    const g=c.createLinearGradient(x,y,x+dx,y+dy)
    arr.forEach((s,i)=>g.addColorStop(i/(arr.length-1),s))
    return g
  }
  function r(x:number,y:number,w:number,h:number,col:Paint,rad=0){
    c.fillStyle=col
    if(rad){c.beginPath();c.roundRect(x,y,w,h,rad);c.fill()}
    else c.fillRect(x,y,w,h)
  }
  function dot(x:number,y:number,rad:number,col:Paint){
    c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fillStyle=col;c.fill()
  }
  function bolt(x:number,y:number,s=4.5){
    dot(x,y+1.3,s+1.5,'#0008');dot(x,y,s,grad(x,y-s,1,s*2,steel));dot(x,y,s*.43,'#24272a')
  }
  function type(str:string,x:number,y:number,size:number,col='#fffcf0',weight=700,family='monospace'){
    c.fillStyle=col;c.font=weight+' '+size+'px '+family;c.fillText(str,x,y)
  }
  function plate(x:number,y:number,w:number,h:number){
    r(x-1,y+3,w+4,h+2,'#07090b88',4)
    r(x,y,w,h,grad(x,y,0,h,['#cad1d8','#89949d','#c1ccd5','#798490']),3)
    r(x+8,y+7,w-16,8,'#181d24')
    for(let i=0;i<7;i++){r(x+8,y+21+i*6,w*.45,2,'#1d2329');r(x+w*.58,y+21+i*6,w*.32,2,'#1d2329')}
    bolt(x+4,y+5,1.5);bolt(x+w-4,y+h-5,1.5)
  }
  function hazard(x:number,y:number,w:number,h:number){
    c.save()
    r(x,y,w,h,'#19191a',2);c.beginPath();c.rect(x,y,w,h);c.clip()
    for(let n=-h;n<w;n+=24){
      c.fillStyle='#ffd973'
      c.beginPath();c.moveTo(x+n,y+h);c.lineTo(x+n+h*.66,y);c.lineTo(x+n+h*.66+12,y);c.lineTo(x+n+12,y+h);c.fill()
    }
    c.restore()
  }
  function corner(x:number,y:number,door=false){
    const w=door?40:53,h=36
    r(x+2,y+1,w,h,'#1a0f08a0',4)
    r(x,y,w,h,grad(x,y,w/5,h,[light,mid,body,dark]),3)
    r(x+7,y+7,w-14,h-12,rim+'99',11)
    r(x+7,y+5,w-14,h-12,grad(x,y+7,0,h-12,['#100d0b','#26190fcc',shade]),10)
    r(x+10,y+7,w-20,7,'#0c0d10',4)
  }
  function rail(x:number,y:number,w:number,h:number,horizontal=false){
    r(x,y,w,h,grad(x,y,horizontal?0:w,horizontal?h:0,[light,mid,mid,body,body,dark]),2)
    r(x,y,horizontal?w:2,horizontal?2:h,rim+'a9')
    r(horizontal?x:x+w-2,horizontal?y+h-2:y,horizontal?w:2,horizontal?2:h,'#0006')
  }
  // Vary the incline on the return of each fold. A narrow bright lip and
  // the dark occluded foot remain legible even when the sheet is foreshortened.
  function ribs(start:number,top:number,width:number,height:number,count:number){
    const pitch=width/count
    for(let i=0;i<count;i++){
      const x=start+pitch*i
      const stops:[number,string][]=[[0,'#07030515'],[.26,'#07030516'],[.27,'#290a0595'],[.385,'#1b05084a'],[.403,'#ffd6b362'],[.42,'#ffefd21f'],[.805,'#ffffff0b'],[.814,'#fff5da6a'],[.94,'#ffffff29'],[.958,'#0004'],[1,'#0b070815']]
      const g=c.createLinearGradient(x,0,x+pitch,0)
      stops.forEach(([p,t])=>g.addColorStop(p,t))
      r(x,top,pitch+.5,height,g)
      r(x+pitch*.42,top,1,height,'#ffeedd4f')
    }
    r(start,top,width,height,grad(0,top,0,height,['#160e0982','#24180c11','#0000','#0000','#0000','#0705040f','#0b070660']))
    r(start,top,width,18,grad(0,top,0,18,['#0008','#0000']))
    r(start,top+height-10,width,10,grad(0,top+height-10,0,10,['#0000','#0006']))
  }
  r(0,0,W,H,grad(0,0,W*.23,H,[mid,body,body,body,dark]))
  if(face==='wall'){
    if(mark){
      if(!slim){
        c.save()
        c.translate(139,303)
        c.scale(1,1.04)
        c.font="bold 190px Arial, sans-serif"
        c.fillStyle='#f9f9f3'
        c.fillText(mark,0,0,940)
        c.restore()
        type('CONT ↑',W-198,102,18)
        type('DKYU  610 428 3',W-255,136,21)
        type('22G1',W-255,166,20)
        type('20   8’6”',W-255,196,15)
        type('MAX. GROSS',136,H-133,16);type('30 480 KG',136,H-107,21)
        r(W-133,H-164,64,87,'#ffce34',2)
        r(W-127,H-159,52,38,'#242424',2)
        type('2.6 m',W-125,H-134,16,'#ffd54d')
        type('8’6”',W-126,H-97,21,'#19191b')
      }else{
        type(mark,94,290,136,'#f5faff',750,'Arial, sans-serif')
        type('REPLICA   •   READY',98,357,29)
        type('DKYU 20',W-202,102,23)
      }
    }
    ribs(39,31,W-78,H-78,slim?12:19)
    // Butt welds and frame rails
    r(28,0,24,H,grad(28,0,24,0,['#140704aa','#0000']))
    r(W-53,0,18,H,grad(W-53,0,18,0,['#0000','#11080788']))
    for(const x of [0,W-35])rail(x,0,35,H)
    rail(0,0,W,31,true);rail(0,H-48,W,48,true)
    for(const x of [0,W-53]){corner(x,0);corner(x,H-36)}
    for(const x of [W*.27,W*.73]){
      r(x-44,H-35,88,28,light,2)
      r(x-44,H-38,88,28,'#18110f',2)
      r(x-41,H-33,82,21,'#160e08a3',2)
    }
    for(const x of [67,W-115]){r(x,H-33,48,14,'#fcdfae');r(x,10,48,12,'#fff1ce')}
    for(let x=85;x<W-80;x+=46)dot(x,21,1.8,'#310f0555')
  }
  if(face==='end'){
    r(0,0,W,H,shade)
    for(const s of [0,1]){
      const x=35+s*319
      r(x,22,310,H-63,'#160d09',4)
      r(x+7,28,296,H-80,grad(x,28,104,H-80,[mid,body,dark]),3)
      for(let i=0;i<5;i++){
        const y=44+i*112
        r(x+14,y,280,101,grad(0,y,0,101,[shade,dark,body,body,body,mid,light]),6)
        r(x+19,y+10,270,80,grad(0,y,0,89,[dark,body,body,body]),4)
      }
    }
    type('DKYU',385,102,28);type(slim?'2073':'610428',537,102,26)
    type('22G1',540,140,22)
    ;['MAX GROSS','TARE','NET','CU. CAP.'].forEach((s,i)=>{type(s,376,231+i*55,14);type(['30 480 KG','2 200 KG','28 280 KG','33.2 CU.M'][i],529,231+i*55,14)})
    type('ISO  22G1',184,190,16)
    plate(90,504,102,73)
    hazard(90,71,96,40)
    r(554,515,55,64,'#fcd836',2);type('8’6”',557,553,20,'#140e07')
    for(const x of [0,W-31])rail(x,0,31,H)
    rail(0,0,W,26,true);rail(0,H-42,W,42,true)
    for(const x of [0,W-40]){corner(x,0,true);corner(x,H-36,true)}
    for(const x of [68,282,415,628]){
      r(x-7,25,23,H-68,'#140b0766',5)
      r(x-9,23,14,H-58,grad(x-9,0,14,0,steel))
      for(const y of [21,100,293,464,579,604]){
        const h=y===21||y===604?33:20
        r(x-20,y+3,38,h+3,'#080a0a88',3)
        r(x-22,y,38,h,grad(x-22,0,38,0,steel),2)
        bolt(x-15,y+9,3);bolt(x+10,y+9,3)
      }
      const start=x===68||x===415?x-4:x-97
      r(start+5,413,102,20,'#130b09aa',5)
      r(start,406,102,17,grad(0,406,0,17,steel),5)
      r(start+38,395,25,39,grad(start+38,0,25,0,steel),2)
      bolt(x-1,414)
    }
    for(const x of [14,W-53])for(const y of [85,238,383,544]){
      r(x,y+4,39,24,'#07040488',2);r(x,y,39,24,grad(0,y,0,24,[light,mid,dark]),2);bolt(x+8,y+12,3);bolt(x+31,y+12,3)
    }
    r(0,0,W,H,grad(0,0,W,H,['#08142709','#10090438','#10080155']))
  }
  if(face==='roof'){
    r(0,0,W,H,grad(0,0,W*.12,H,[light,mid,mid,body,body]))
    const n=slim?12:20
    for(let i=0;i<n;i++){
      const w=(W-144)/n,x=72+i*w
      r(x+4,50,w*.65,H-95,'#220a0455',9)
      r(x+2,46,w*.63,H-96,grad(x+2,0,w*.63,0,[rim,light,mid,mid,mid,body,dark]),9)
      r(x+7,49,w*.48,2,'#fff8',2)
    }
    for(const x of [0,W-39])rail(x,0,39,H)
    for(const y of [0,H-28])rail(0,y,W,28,true)
    for(const x of [0,W-53]){corner(x,0);corner(x,H-36)}
    r(1,1,W-1,3,rim)
  }
  if(face==='edge'){
    r(0,0,W,H,grad(0,0,0,H,[rim,mid,body,body,dark,shade]))
    r(0,7,W,2,'#ffffff3f')
    r(0,H-13,W,3,'#05060a88')
    const a=slim?97:130
    for(let x=a;x<W-a-110;x+=15)for(let y=27;y<92;y+=13){
      dot(x+(y%2)*6,y,4.2,'#cde5ff33');dot(x+(y%2)*6,y-1,4.3,'#030609dd')
    }
    for(const x of [40,W-40]){bolt(x,28,8);bolt(x,H-34,8)}
    const led=finish==='oxide'?'#ffefb2':'#6df4ea'
    for(let i=0;i<3;i++)r(W-180+i*34,H/2-5,20,9,led,4)
    if(mark){
      r(86,14,415,H-31,shade,4);type(mark,114,78,51,finish==='titanium'?'#efefef':'#eaf0f6')
    }
  }
  if(face==='deck'){
    r(0,0,W,H,grad(0,0,W*.55,H,[mid,body,dark,body,shade]))
    for(let n=0;n<4;n++){
      const b=4+n*17;c.strokeStyle=n%2?'#010205ee':'#eff6ff48';c.lineWidth=n===0?6:2;c.strokeRect(b,b,W-b*2,H-b*2)
    }
    for(const y of [30,H-30])for(const x of [30,W-30])bolt(x,y,12)
    for(const x of [69,W-202])for(const y of [34,H-50])hazard(x,y,133,16)
    for(let x=156;x<W-156;x+=18){
      r(x,H-41,2,x%90===12?24:11,'#d9e5f396')
      r(x,30,2,x%90===12?24:11,'#d9e5f396')
    }
    for(const x of [45,W-77])for(let y=125;y<H-125;y+=12){
      r(x,y,32,6,'#b8ddff42',3);r(x,y-2,32,6,'#050809',3)
    }
    const d=c.createRadialGradient(W*.55,H*.5,0,W*.55,H*.5,W*.5)
    d.addColorStop(0,'#030307ee');d.addColorStop(.65,'#04080bc0');d.addColorStop(1,'#0000')
    r(0,0,W,H,d)
  }
  // A very fine enamel texture keeps large panels from reading as flat fills.
  let seed=2263
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<W*H/85;i++){
    c.fillStyle=i%2?'#ffffff10':'#04020113'
    c.fillRect(random()*W,random()*H,random()*3+1,2)
  }
  maps.set(k,canvas)
  return canvas
}
