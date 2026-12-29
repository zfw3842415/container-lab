// A small, non-scaling stroke follows the *actual* link path. A dashed stroke
// on a stretched SVG would draw several packets on a wide display.
export function Packet({path,delay=0,duration=480,color}:{path:string;delay?:number;duration?:number;color:string}){
  const begin=delay+'ms',dur=duration+'ms'
  return <circle className="packet-dot" r=".08" fill="none" stroke={color} strokeWidth={6}
    vectorEffect="non-scaling-stroke" opacity="0" aria-hidden="true">
    <animateMotion path={path} begin={begin} dur={dur} calcMode="paced" />
    <animate attributeName="opacity" begin={begin} dur={dur} values="0;1;1;0" keyTimes="0;.08;.9;1"/>
  </circle>
}
