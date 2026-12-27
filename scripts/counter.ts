import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {crc32,deflateRawSync} from 'node:zlib'
import type {Plugin} from 'vite'

/** This fixed allowlist is the complete archive. Never walk local directories.
 * Small deterministic ZIP (no extras, no streaming, no ZIP64). */
const names=['app.py','requirements.txt','Dockerfile','compose.yaml','k8s.yaml','README.md']
const exampleDir=new URL('../examples/counter/',import.meta.url)
export function counterFiles(){
  return Object.fromEntries(names.map(name=>[name,readFileSync(new URL(name,exampleDir),'utf8').replaceAll('\r\n','\n')]))
}
function short(n:number){const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
function long(n:number){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
export function projectArchive(files:Record<string,string>){
  let pos=0
  const bodies:Buffer[]=[],entries:Buffer[]=[]
  for(const file of names){
    const name=Buffer.from('counter/'+file)
    const input=Buffer.from(files[file]),packed=deflateRawSync(input,{level:9})
    const info=Buffer.concat([short(20),short(0x800),short(8),short(0),short(0x5a21),long(crc32(input)),
      long(packed.length),long(input.length),short(name.length),short(0)])
    const body=Buffer.concat([long(0x04034b50),info,name,packed])
    entries.push(Buffer.concat([long(0x02014b50),short(20),info,short(0),short(0),short(0),long(0),long(pos),name]))
    bodies.push(body);pos+=body.length
  }
  const directory=Buffer.concat(entries)
  return Buffer.concat([...bodies,directory,long(0x06054b50),long(0),short(names.length),short(names.length),
    long(directory.length),long(pos),short(0)])
}
export function counterSample():Plugin{
  const virtual='virtual:counter-example'
  return {name:'dockyard-counter-example',
    resolveId:id=>id===virtual?'\0'+virtual:null,
    load(id){
      if(id!=='\0'+virtual)return
      for(const name of names)this.addWatchFile(fileURLToPath(new URL(name,exampleDir)))
      const files=counterFiles()
      const zip='data:application/zip;base64,'+projectArchive(files).toString('base64')
      return 'export const files='+JSON.stringify(files)+'\nexport const zip='+JSON.stringify(zip)
    },
  }
}
