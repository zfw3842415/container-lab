/**
 * A tiny Dockerfile interpreter over values only. No subprocesses, network,
 * evaluation or real file system. Cache keys use exact inputs and a unique
 * parent step number. They are local identities, not Docker content digests.
 */
export const simple = [
  'FROM python:3.12-slim',
  'WORKDIR /app',
  'COPY requirements.txt ./',
  'RUN pip install -r requirements.txt',
  'COPY app.py ./',
  'CMD ["python", "app.py"]',
].join('\n')
export const single = [
  'FROM golang:1.24-alpine AS build',
  'WORKDIR /src',
  'COPY main.go ./',
  'RUN CGO_ENABLED=0 go build -o /web main.go',
  'CMD ["/web"]',
].join('\n')
export const split = single.replace('CMD', '\nFROM scratch\nCOPY --from=build /web /web\nCMD')
export const together = simple.replace('COPY requirements.txt ./','COPY . .').replace('COPY app.py ./\n','')

export type Input = {source:string; files:Record<string,string>}
export function initialInput(preset:string):Input {
  if(preset==='multi')return {source:single,files:{'main.go':'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Dockyard v1")\n}'}}
  return {source:preset==='order'?together:simple,files:{
    'app.py':'from flask import Flask\n\napp = Flask(__name__)\n\n@app.get("/")\ndef hello():\n    return "Dockyard v1"\n\napp.run(host="0.0.0.0", port=8080)',
    'requirements.txt':'Flask==3.1.2',
  }}
}
export type Item={path:string;content:string;kind:'file'|'binary'|'dependencies'}
export type Step={
  row:number;op:string;args:string;stage:number;name:string;base:string
  snapshot:Item[];dir:string;cmd:string;outputs:string[];sources:string[]
  description:string;reason:string;hit:boolean;id:number
}
export type Build={
  input:Input;steps:Step[];number:number
  memo:Map<string,number>;seq:number
}
export type BuildResult={ok:true;build:Build}|{ok:false;message:string;row:number}

function target(path:string,base='/'){
  if(!/^[a-zA-Z0-9_./@-]{1,160}$/.test(path)||path.split('/').includes('..'))throw Error('路径只支持普通文件名和目录，不接受通配符或上级路径。')
  const tokens=((path.startsWith('/')?'':base+'/')+path).split('/').filter(p=>p&&p!=='.')
  if(tokens.join('/').length>240)throw Error('路径太长。请缩短工作目录或文件名。')
  return '/'+tokens.join('/')
}
function ensure(value:unknown,message:string):asserts value{
  if(!value)throw new Error(message)
}
function interpret(input:Input,prev?:Build):BuildResult {
  const rows=input.source.split(/\r?\n/)
  const memo=new Map(prev?.memo),steps:Step[]=[],stages:Step[]=[]
  const named=new Map<string,number>()
  let seq=prev?.seq??0,row=0,dir='/',cmd='',base='',name='',stage=-1
  const fs=new Map<string,Item>()
  try {
    ensure(input.source.length<=6000&&rows.length<=100,'请将 Dockerfile 限制在 100 行、6000 个字符内。')
    const context=Object.entries(input.files).map(([p,content])=>({path:target(p),content,kind:'file' as const}))
    ensure(context.length<=10&&context.every(f=>f.content.length<=4000),'上下文最多 10 个文件，每个文件最多 4000 个字符。')
    for(const [index,line] of rows.entries()){
      row=index+1
      const trimmed=line.trim()
      if(!trimmed||trimmed.startsWith('#'))continue
      ensure(steps.length<30,'当前模型最多支持 30 条指令。')
      const first=trimmed.match(/^([a-z]+)\s+(.+)$/i)
      ensure(first,'请在指令和参数之间留出空格。')
      const op=first[1].toUpperCase(),args=first[2],words=args.split(/\s+/)
      const outputs:string[]=[],sources:string[]=[],data:string[]=[]
      let detail='',parent=steps.at(-1)?.id??0,fromStage=''
      const put=(item:Item)=>{
        ensure(item.path!=='/','请指定具体的输出文件名。')
        ensure(fs.size<80&&item.content.length<=14000,'模型最多追踪 80 个文件，请缩小复制范围。')
        fs.set(item.path,item);outputs.push(item.path)
      }
      ensure(op==='FROM'||stage>=0,'请用 FROM 开始第一个阶段。')
      switch(op){
        case 'FROM':{
          const from=args.match(/^([a-z0-9][a-z0-9./_-]*(?::[A-Za-z0-9._-]+)?)(?:\s+AS\s+([a-z][a-z0-9_-]*))?$/i)
          ensure(from,'格式示例为 FROM python:3.12-slim 或 FROM golang:1.24-alpine AS build。')
          ensure(++stage<4,'教学模型支持最多四个阶段。')
          base=from[1];name=from[2]?.toLowerCase()||String(stage)
          ensure(!named.has(name),'阶段名不能重复。')
          const source=named.get(base.toLowerCase())
          const inherited=source===undefined?undefined:stages[source]
          fs.clear()
          if(inherited){
            inherited.snapshot.forEach(f=>fs.set(f.path,f))
            base=inherited.base
          }
          parent=inherited?.id??0
          dir=inherited?.dir??'/';cmd=inherited?.cmd??''
          named.set(name,stage)
          detail=inherited?'继承前一阶段的文件和配置。':base==='scratch'?'从空文件系统开始。前一阶段的编译器和源文件不会自动带入。':'将 '+base+' 作为固定起点。文件清单只展示本练习产生的变化。'
          break
        }
        case 'WORKDIR':
          dir=target(args,dir)
          detail='后续步骤以 '+dir+' 为工作目录。COPY 的源仍相对于构建上下文。'
          break
        case 'COPY':{
          const ref=words[0].startsWith('--from=')?words.shift()!.slice(7).toLowerCase():undefined
          ensure(words.length===2,'示例支持 COPY 一个文件或目录到一个目标，阶段间复制用 --from=阶段名。')
          let src:Item[]=context
          if(ref!==undefined){
            const at=named.get(ref)??(/^\d+$/.test(ref)?Number(ref):-1)
            ensure(at>=0&&at<stage,'--from 必须指向前面已完成的阶段。')
            src=stages[at].snapshot;fromStage=stages[at].name
          }
          const path=target(words[0]),dest=target(words[1],dir)
          const one=src.find(f=>f.path===path)
          const prefix=path==='/'?'/':path+'/'
          const files=one?[one]:src.filter(f=>f.path.startsWith(prefix))
          ensure(files.length,'找不到 '+words[0]+'。请检查源文件名、阶段和路径。')
          for(const f of files){
            const isDir=!one||dest===dir||dest==='/'||words[1].endsWith('/')||[...fs.keys()].some(p=>p.startsWith(dest+'/'))
            const to=isDir?target(one?f.path.split('/').at(-1)!:f.path.slice(prefix.length),dest):dest
            put({...f,path:to});sources.push(f.path);data.push(f.path,f.kind,f.content)
          }
          detail='从'+(fromStage?'阶段 '+fromStage:'构建上下文')+' 复制 '+files.length+' 个文件。只有这次读到的源文件参与该指令的输入比较。'
          break
        }
        case 'RUN':{
          const pip=args.match(/^(?:python -m )?pip install (?:--no-cache-dir )?-r ([\w./-]+)$/)
          const go=args.match(/^(?:CGO_ENABLED=0 )?go build -o ([\w./-]+) ([\w./-]+\.go)$/)
          if(pip){
            ensure(/(?:^|\/)python(?=:|$)/i.test(base),'此示例在 Python 基础镜像中识别 pip。')
            const deps=fs.get(target(pip[1],dir))
            ensure(deps,'镜像中没有依赖清单。先用 COPY 放到工作目录。')
            put({path:'/usr/local/lib/python/site-packages/',content:deps.content,kind:'dependencies'})
            detail='依据 '+deps.path+' 安装依赖。教学模型把安装目录折叠为一行，未连接软件源。'
          } else if(go){
            ensure(/(?:^|\/)golang(?=:|$)/i.test(base),'请在 golang 构建阶段运行示例编译指令。')
            const src=fs.get(target(go[2],dir))
            ensure(src,'编译前需要将 Go 源文件复制到工作目录。')
            put({path:target(go[1],dir),kind:'binary',content:JSON.stringify([base,args,src.content])})
            detail='用源文件表示产物的身份。这里没有调用 Go 编译器，也不会验证源码语法。'
          } else throw Error('模型只识别示例里的 pip install 与 go build，其他 RUN 命令不会执行。')
          break
        }
        case 'CMD':{
          let value:unknown
          try{value=JSON.parse(args)}catch{throw Error('请使用 JSON 数组，例如 CMD ["python", "app.py"]。')}
          ensure(Array.isArray(value)&&value.length&&value.every(v=>typeof v==='string')&&value[0].trim(),'CMD 应为非空字符串数组。')
          cmd=JSON.stringify(value)
          detail='记录容器的默认启动命令。它在启动时才生效，不产生新的文件内容。'
          break
        }
        case 'ENV':
          ensure(/^[A-Za-z_][\w]*=[^\s]+$/.test(args),'模型每行支持一个 ENV NAME=value，不展开变量。')
          detail='记录环境配置。本模型只追踪配置对后续缓存的影响，不展开变量。'
          break
        case 'EXPOSE':
          ensure(/^\d+$/.test(args)&&+args>0&&+args<=65535,'请填写 1 到 65535 之间的单个 TCP 端口。')
          detail='声明容器内使用的端口。主机端口还需要在运行时单独发布。'
          break
        default:throw Error('教学模型暂不支持 '+op+'。请查看模型说明中的指令范围。')
      }
      const key=JSON.stringify([parent,op,args,...data])
      const cached=memo.get(key)
      const id=cached??++seq
      if(!cached)memo.set(key,id)
      const old=prev?.steps.find(s=>s.row===row)
      const reason=cached?'输入与先前记录一致，复用结果。':!prev?'首次记录这一步。':!old||old.args!==args||old.op!==op?'新增步骤或参数发生变化。':parent&&steps.at(-1)?.hit===false?'上一步的结果已改变。':op==='COPY'?'参与复制的内容已改变。':'没有找到可用的历史结果。'
      const step={row,op,args,stage,name,base,dir,cmd,snapshot:[...fs.values()],outputs,sources,description:detail,reason,id,hit:cached!==undefined}
      steps.push(step);stages[stage]=step
    }
    ensure(steps.length,'Dockerfile 为空，请至少写一条 FROM。')
    // Bounded insertion-order history. Editing a failed build never pollutes it.
    while(memo.size>320)memo.delete(memo.keys().next().value!)
    return {ok:true,build:{input:{source:input.source,files:{...input.files}},steps,number:(prev?.number??0)+1,memo,seq}}
  } catch(err){
    return {ok:false,row:Math.max(1,row),message:err instanceof Error?err.message:'无法解析此指令。'}
  }
}
export const runBuild=interpret
export function firstBuild(preset:string){
  const result=runBuild(initialInput(preset))
  if(!result.ok)throw Error(result.message)
  return result.build
}
export function passed(preset:string,next:Build,prev:Build){
  const tip=next.steps.at(-1)!
  if(preset==='multi')return tip.stage>0&&tip.base==='scratch'&&tip.cmd==='["/web"]'&&tip.snapshot.length===1&&tip.snapshot[0].kind==='binary'&&tip.snapshot[0].path==='/web'
  const run=next.steps.findIndex(s=>s.op==='RUN'&&s.args.includes('pip install'))
  const src=next.steps.findIndex(s=>s.sources.includes('/app.py'))
  return run>=0&&src>run&&next.steps[run].hit&&!next.steps[src].hit&&prev.input.files['app.py']!==next.input.files['app.py']&&
    tip.snapshot.some(f=>f.path==='/app/app.py'&&f.content===next.input.files['app.py'])&&tip.cmd==='["python","app.py"]'
}

export type Slot='A'|'B'
export type Runtime={
  mounted:boolean;volume:number; local:Record<Slot,number|null>;temp:Record<Slot,number>;cycles:Record<Slot,number>
  message:string;solved:boolean;readings:Slot[]
}
export function startRuntime(mounted:boolean):Runtime{
  return {mounted,volume:0,local:{A:null,B:null},temp:{A:0,B:0},cycles:{A:1,B:1},readings:[],solved:false,
    message:mounted?'两个容器都挂载了名为 visits 的卷。初始值从镜像的 /data 复制。':'A 和 B 都从镜像读取初始值 0。写入后，在各自的上层观察差异。'}
}
type Action='write'|'read'|'recreate'
export function valueAt(s:Runtime,slot:Slot){return s.mounted?s.volume:s.local[slot]??0}
export function change(s:Runtime,slot:Slot,action:Action):Runtime {
  const before=valueAt(s,slot)
  const next={...s,local:{...s.local},temp:{...s.temp},cycles:{...s.cycles}}
  if(action==='write'){
    if(s.mounted)next.volume++
    else next.local[slot]=before+1
    next.temp[slot]++
    next.readings=[]
    next.message=slot+' 把 /data 中的值改为 '+(before+1)+'，并在自己的 /tmp 记下第 '+next.temp[slot]+' 次写入。'+(s.mounted?'同一卷对两个实例可见。':s.local[slot]===null?'第一次修改先将下层文件复制到自己的写层。':'本次写入直接修改自己的上层文件。')
  }else if(action==='recreate'){
    next.cycles[slot]++;next.temp[slot]=0;next.local[slot]=null;next.readings=[]
    next.message='已删除并重新创建 '+slot+'。原写层随容器删除，/tmp 归零。'+(s.mounted?'重新挂回 visits 后仍能读到 '+before+'。':'现在读到镜像中的 0。')
    if(s.mounted&&before>0&&s.temp[slot]>0)next.solved=true
  }else{
    next.readings=[...new Set([...s.readings,slot])]
    next.message=slot+' 读到 '+before+'，来自'+(s.mounted?'共享卷 visits。':s.local[slot]===null?'只读镜像。':'自己的写层。')
    if(!s.mounted&&next.readings.length===2&&valueAt(s,'A')!==valueAt(s,'B'))next.solved=true
  }
  return next
}
