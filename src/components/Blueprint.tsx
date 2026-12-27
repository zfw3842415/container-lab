import {useId} from 'react'
import type {Course} from '../model'
// Isometric line drawings for the three learning routes. Clip IDs are scoped so
// several drawings can be placed on the same page.
export function Blueprint({track}:{track:Course}){
  const u=useId().replace(/:/g,''),d=track==='docker'
  const url=(s:string)=>'url(#'+u+s+')'
  const pts=Array.from({length:6},(_,i)=>{
    const t=i*Math.PI/3
    return [130+94*Math.cos(t),122+58*Math.sin(t)]
  })
  return <svg aria-hidden="true" className="blueprint" viewBox="0 0 260 225" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={u+'top'} x1=".18" x2=".84" y1="0" y2="1"><stop stopColor={d?'#ffdfb7':'#bbdeff'}/><stop offset="1" stopColor={d?'#ffa16a':'#548dff'}/></linearGradient>
      <linearGradient id={u+'edge'} x1="0" x2="1" y1=".5" y2=".5"><stop stopColor={d?'#ee671b':'#256fe4'}/><stop offset="1" stopColor={d?'#be3802':'#124695'}/></linearGradient>
      <pattern id={u+'paper'} width="43" height="24" patternUnits="userSpaceOnUse"><path d="m-1-.55 45 25m-45 0 45-25" stroke="currentColor" opacity=".18" strokeWidth=".7"/></pattern>
    </defs>
    <path d="M0 108 145 18 269 92v68L130 230 0 165Z" fill={url('paper')}/>
    {track==='compose'?<g stroke="#147661" strokeWidth="1.2">
      <defs>
        <linearGradient id={u+'cw'} x1=".4" x2=".7" y1=".1" y2=".9"><stop stopColor="#cbffec"/><stop offset="1" stopColor="#67d4bb"/></linearGradient>
      </defs>
      <path d="m22 135 96-55q10-6 21 0l100 55v14l-102 57q-9 5-17 0l-98-56Z" fill="#47b39b"/>
      <path d="m22 135 96-55q10-6 21 0l100 55-103 56q-9 5-17 0Z" fill="#e2fff5"/>
      <path d="m64 140 64 35 65-36-64-36Z" fill="none" stroke="#0c9371" strokeWidth="2.8" strokeDasharray="3 5"/>
      {[[133,87],[76,136],[179,136]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
        <g className={'bp-d'+i}>
          <path d="m-34-39 33-18 34 18V0L-1 19-34 0Z" fill="#51bea9"/>
          <path d="m-1-21 34-18V0L-1 19Z" fill="#15856e"/>
          <path d="m-34-39 33-18 34 18-34 18Z" fill={url('cw')}/>
          {[0,1,2,3].map(n=><path d={'M'+(-28+7*n)+' '+(-29+4*n)+'v25'} stroke="#1a957e" strokeWidth="3" key={n}/>)}
          <path d="m6-17 22-12M6-12l22-12" stroke="#acf4d8" strokeWidth="2"/>
          <path d="m-16-39 15-8 15 8-15 8Z" stroke="white" fill="#38b49a"/>
        </g>
      </g>)}
    </g>:d?<g stroke="#c7500d" strokeWidth=".7">
      {[0,1,2].map(i=><g className={'bp-deck bp-d'+i} key={i} style={{translate:'0 '+(34-39*i)+'px'}}>
        <path d="m33 105 86 48q10 5 20 0l86-48v13q0 3-5 6l-81 45q-10 5-20 0l-81-45q-5-3-5-6Z" fill={i===2?url('edge'):'#ffbd91'}/>
        <path d="m38 99 81-45q10-5 20 0l81 45q10 6 0 12l-81 45q-10 5-20 0l-81-45q-10-6 0-12Z" fill={i===2?url('top'):'#fff2e7'}/>
        <path d="m55 105 74-41 74 41-74 41Z" strokeDasharray="3 5"/>
        {[0,1,2,3,4].map(j=><path key={j} d={'m'+(46+j*6)+' '+(120+j*3.4)+'v4'} stroke={i===2?'#ffcead':'#ba4908'} strokeWidth="2"/>)}
        {i===2&&<g fill="#fff6ea" stroke="#f4843c">
          {[0,1,2,3].map(j=><path key={j} d={'m'+(86+j*14)+' '+(101+j*8)+' 38 -21 11 6-38 21Z'}/>)}
        </g>}
      </g>)}
    </g>:<g stroke="#2a63d4" strokeWidth="1">
      <path d={'M'+pts.map(p=>p.join(' ')).join('L')+'Z'} strokeDasharray="4 5" strokeWidth="1.3"/>
      {pts.map(([x,y],i)=><g key={i}>
        <path d={'M130 122 '+x+' '+y} strokeWidth="1.3"/>
        <g className="bp-terminal" style={{animationDelay:(-.25*i)+'s'}} transform={'translate('+x+' '+y+')'}>
          <path d="m-16-8 16 9 16-9v16L0 17l-16-9Z" fill="#7facff"/>
          <path d="M0 1v16L16 8V-8Z" fill={url('edge')}/>
          <path d="m-16-8 16-9 16 9L0 1Z" fill="#ebf6ff"/>
          <path d="m-7-8 7-4 7 4-7 4Z" stroke="none" fill="#91baff"/>
        </g>
      </g>)}
      <g className="bp-hub">
        <path d="M90 99v30l40 22 40-22V99l-40-22Z" fill={url('edge')}/>
        <path d="m90 99 40-22 40 22-40 22Z" fill={url('top')}/>
        <path d="m90 111 40 22 40-22m-80 8 40 22 40-22" stroke="#97dfff"/>
        <g stroke="white" strokeWidth="2" transform="translate(130 99) scale(1 .65)">
          <circle r="12"/><circle r="3.6"/>{Array.from({length:7},(_,i)=><path d="M0-17V-4" key={i} transform={'rotate('+(360*i/7)+')'}/>)}
        </g>
      </g>
    </g>}
  </svg>
}
export type Scheme='layers'|'rollout'|'packet'|'quota'|'heal'|'disk'
export function Diagram({kind}:{kind:Scheme}){
  const color=({layers:'#ff894c',rollout:'#6da2ff',packet:'#5fcecd',quota:'#cbb2ff',heal:'#5dd3a2',disk:'#ffb44c'})[kind]
  const u=useId().replace(/:/g,'')
  return <svg className={'bench-drawing '+kind} viewBox="0 0 320 148" fill="none" aria-hidden="true" style={{color}}>
    <defs>
      <linearGradient id={u+'cover'} x1="0" y1="0" x2="0" y2="1"><stop stopColor={color} stopOpacity=".65"/><stop offset="1" stopColor={color} stopOpacity=".05"/></linearGradient>
      <pattern id={u+'dots'} width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r=".8" fill="currentColor" opacity=".28"/></pattern>
    </defs>
    <rect width="320" height="148" fill={'url(#'+u+'dots)'}/>
    {kind==='layers'?<g stroke="currentColor" strokeWidth="1.3">{[0,1,2,3].map((j)=><g key={j} transform={'translate(0 '+(-j*18)+')'}>
      <path d="m71 96 89-30 89 30v6l-89 30-89-30Z" fill="#202329"/>
      <path d="m71 96 89-30 89 30-89 30Z" fill={'url(#'+u+'cover)'}/>
      {j===3&&<path d="m113 96 47-16 47 16-47 16Z" stroke="#ffdbc2" strokeDasharray="2 4"/>}
    </g>)}</g>:kind==='quota'?<g>{[43,78,66,102,53,93,71,87,42,67,49,81,96,58,30].map((v,i)=><g key={i}><rect x={46+i*15} y={125-v} width="9" height={v} rx="3" fill={color} opacity={i%2===0?.6:.92}/></g>)}<path d="M33 49H287" stroke="white" strokeDasharray="4 5"/></g>:kind==='disk'?<g stroke={color} strokeWidth="1.7">{[0,1,2].map(i=><g key={i} transform={'translate(0 '+(-23*i)+')'}><path d="M97 81h126v24a63 19 0 0 1-126 0Z" fill="#182029"/><ellipse cx="160" cy="81" rx="63" ry="19" fill={'url(#'+u+'cover)'}/><circle cx="203" cy="106" r="2" fill={color}/></g>)}</g>:kind==='packet'?<g stroke={color} strokeWidth="1.6"><path d="M58 72H100C134 72 137 36 161 36h82M82 72h161m-143 0c34 0 37 36 61 36h82" strokeDasharray="6 5" className="dashed"/>{[[62,72],[244,72],[244,36],[244,108]].map(([x,y],i)=><rect key={i} x={x-20} y={y-13} width="40" height="26" rx="7" fill={'url(#'+u+'cover)'}/>)}<circle cx="137" cy="72" r="5" fill="#e8ffff"/></g>:<g stroke={color} strokeWidth="1.45"><path d="M160 36v44m-85 0V69q0-10 10-10h150q10 0 10 10v11"/><rect x="125" y="16" rx="8" width="70" height="25" fill={'url(#'+u+'cover)'}/>{[51,136,221].map((x,i)=><g key={i} opacity={i===1&&kind==='heal'?.55:1}><rect x={x} y="81" width="48" height="46" rx="11" strokeDasharray={i===1&&kind==='heal'?'5 3':undefined} fill={'url(#'+u+'cover)'}/><path d={'M'+(x+11)+' 96h26m-26 8h14m-14 8h19'} stroke="white" opacity=".76"/></g>)}</g>}
  </svg>
}
