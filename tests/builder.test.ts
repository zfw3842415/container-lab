import test from 'node:test'
import assert from 'node:assert/strict'
import {firstBuild,runBuild,passed,startRuntime,valueAt,change,split,simple,single,type Build} from '../src/builder/engine'
import {transition,start} from '../src/counter'
import {counterFiles,projectArchive} from '../scripts/counter'
import {inflateRawSync,crc32} from 'node:zlib'

function rebuild(prev:Build,source=prev.input.source,patch:Record<string,string>={}){
  const r=runBuild({source,files:{...prev.input.files,...patch}},prev)
  assert.ok(r.ok,JSON.stringify(r))
  return r.build
}

test('Source changes only invalidate the second copy and launch config',()=>{
  const a=firstBuild('cache'),b=rebuild(a,simple,{'app.py':'return 1'})
  assert.deepEqual(a.steps.map(s=>s.hit),Array(6).fill(false))
  assert.deepEqual(b.steps.map(s=>s.hit),[true,true,true,true,false,false])
  assert.ok(passed('cache',b,a))
  assert.equal(passed('cache',rebuild(a),a),false)
  assert.equal(passed('cache',rebuild(a,simple,{'requirements.txt':'Flask'}),a),false)
  assert.ok(rebuild(b,simple,{'app.py':a.input.files['app.py']}).steps.every(s=>s.hit))
  assert.equal(a.memo.size,6)
  assert.equal(b.memo.size,8)
})
test('A broad COPY invalidates the installation, and an ordered split preserves it',()=>{
  const a=firstBuild('order'),b=rebuild(a,a.input.source,{'app.py':'1'})
  assert.deepEqual(b.steps.map(s=>s.hit),[true,true,false,false,false])
  assert.equal(passed('order',b,a),false)
  const c=rebuild(b,simple),d=rebuild(c,simple,{'app.py':'2'})
  assert.ok(passed('order',d,c))
  const lock=rebuild(d,simple,{'requirements.txt':'Flask==3.1.2\nredis'})
  assert.deepEqual(lock.steps.map(s=>s.hit),[true,true,false,false,false,false])
})
test('Final stage copies one artifact and has independent ancestry',()=>{
  const a=firstBuild('multi'),b=rebuild(a,split)
  assert.equal(passed('multi',a,a),false)
  assert.ok(passed('multi',b,a))
  assert.deepEqual(b.steps.at(-1)?.snapshot.map(f=>f.path),['/web'])
  assert.deepEqual(rebuild(b,split,{'main.go':'alt'}).steps.map(s=>s.hit),[true,true,false,false,true,false,false])
  const c=rebuild(a,split.replace('--from=build','--from=0'))
  assert.ok(passed('multi',c,a))
  assert.equal(passed('multi',rebuild(a,single+'\nFROM build'),a),false)
})
test('Invalid syntax, oversized edits and unmodeled RUN fail without writing cache',()=>{
  const base=firstBuild('cache'),size=base.memo.size
  for(const source of ['', 'COPY . .', 'FROM scratch\nCOPY a b','FROM scratch\nCOPY ../app.py /x',
    'FROM python\nRUN pip install -r requirements.txt', 'FROM scratch\nRUN curl example',
    'FROM x\nEXPOSE 65536', 'FROM node\nENV a', 'FROM x\nCMD []','FROM x\nCMD echo hi',
    'FROM x\nCOPY --from=0 . .','FROM x AS a\nFROM y AS A','FROM x\n'+'CMD ["hi"]\n'.repeat(31),
    'FROM x\nCOPY . .\n'+' '.repeat(6000)]){
    const r=runBuild({source,files:base.input.files},base)
    assert.equal(r.ok,false,source.slice(0,60))
    if(!r.ok)assert.ok(r.row>0&&r.message)
  }
  assert.equal(base.memo.size,size)
})
test('Paths and configuration have distinct, inspectable semantics',()=>{
  const a=firstBuild('cache')
  const b=rebuild(a,'# lesson\nFROM python AS Stage\nWORKDIR /srv\nWORKDIR app\nCOPY ./app.py .\nENV NAME=a\nEXPOSE 80\nCMD ["python","app.py"]')
  const tip=b.steps.at(-1)!
  assert.deepEqual(tip.snapshot.map(x=>x.path),['/srv/app/app.py'])
  assert.ok(tip.outputs.length===0&&tip.row===8&&tip.dir==='/srv/app')
  assert.equal(rebuild(b,b.input.source.replace('# lesson','# b')).steps.filter(s=>s.hit).length,7)
  let k=b
  for(let i=0;i<170;i++)k=rebuild(k,simple,{'app.py':'revision='+i})
  assert.ok(k.memo.size<=320&&k.seq>320)
})
test('Each overlay is private. Reading both instances is required for completion',()=>{
  const a=startRuntime(false),b=change(a,'A','write')
  assert.deepEqual([valueAt(b,'A'),valueAt(b,'B'),valueAt(a,'A')],[1,0,0])
  assert.equal(change(b,'A','read').solved,false)
  assert.ok(change(change(b,'A','read'),'B','read').solved)
  assert.equal(valueAt(change(b,'A','recreate'),'A'),0)
  assert.equal(change(change(b,'B','write'),'B','read').solved,false)
})
test('Named volume survives recreation, private writes do not',()=>{
  const a=startRuntime(true),b=change(a,'A','write')
  assert.equal(change(a,'A','recreate').solved,false)
  assert.equal(change(b,'B','recreate').solved,false)
  const c=change(b,'A','recreate')
  assert.equal(c.solved,true)
  assert.deepEqual([valueAt(c,'B'),valueAt(c,'A'),c.temp.A,c.cycles.A],[1,1,0,2])
})
test('Cross-track experiment compares local and Redis counts across replacement, scale and outage',()=>{
  let s=start()
  const hit=()=>{s=transition(s,{kind:'request'});return s.flow!.count}
  assert.deepEqual([hit(),hit(),hit()],[1,1,2])
  s=transition(s,{kind:'mode',mode:'redis'})
  assert.deepEqual([hit(),hit(),hit()],[1,2,3])
  s=transition(s,{kind:'scale',n:4});s=transition(s,{kind:'replace',index:1})
  assert.equal(hit(),4)
  s=transition(s,{kind:'connection'})
  assert.equal(hit(),null);assert.equal(s.history[0].status,503)
  assert.equal(hit(),null);assert.equal(s.history[0].status,0)
  s=transition(s,{kind:'connection'})
  assert.equal(hit(),5)
  assert.equal(s.history.length,8)
  assert.equal(transition(s,{kind:'scale',n:500}).pods.length,4)
  s=transition(s,{kind:'reset'})
  assert.equal(hit(),1)
})
test('Example ZIP round trips all six allowlisted UTF-8 files',()=>{
  const files=counterFiles(),zip=projectArchive(files)
  assert.equal(Object.keys(files).length,6)
  let i=0
  for(const [name,value] of Object.entries(files)){
    assert.equal(zip.readUInt32LE(i),0x04034b50)
    const length=zip.readUInt32LE(i+18),size=zip.readUInt16LE(i+26)
    assert.equal(zip.subarray(i+30,i+30+size).toString(),'counter/'+name)
    const data=inflateRawSync(zip.subarray(i+30+size,i+30+size+length))
    assert.equal(crc32(data),zip.readUInt32LE(i+14))
    assert.equal(data.toString(),value);i+=30+size+length
  }
  assert.equal(zip.readUInt32LE(i),0x02014b50)
  assert.equal(zip.readUInt32LE(zip.length-6),i)
  assert.equal(zip.readUInt16LE(zip.length-12),6)
})
