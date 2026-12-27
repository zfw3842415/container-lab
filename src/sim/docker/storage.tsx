import { useState } from 'react'
import { Archive, Box, File, Folder, FolderOpen, HardDrive, Layers, Lock, PackageOpen, X } from 'lucide-react'
import { archive, lookup, newWorkspace, workspace, type Mount, type Upper } from './models'
import { Act, Actions, Choose, DataRows, Hint, Lab, Path, Token, tone, type Tone } from './ui'

type Slice = [name: string, detail: string, color: Tone]
function Stack({rows}: {rows: [Slice, Slice, Slice]}) {
  return <div className="sd-stack">
    <svg viewBox="0 0 168 149" aria-hidden>
      {[2,1,0].map(i => <g key={i} transform={'translate(0 '+(i*38)+')'} style={tone(rows[i][2])}>
        <g key={rows[i][1]} className="sd-plate">
          <path d="M10 32 Q5 34 9 37 L78 66 Q84 69 90 66 L159 37 Q163 34 158 32 L90 4 Q84 1 78 4Z" fill="var(--panel)"/>
          <path className="sd-face" d="M10 32 Q5 34 9 37 L78 66 Q84 69 90 66 L159 37 Q163 34 158 32 L90 4 Q84 1 78 4Z"/>
          <path className="sd-edge" d="M8 36 V40 Q8 42 11 43 L78 71 Q84 74 90 71 L157 43 Q160 42 160 40 V36 L90 66 Q84 69 78 66Z"/>
          <path d="M53 34 83 22 115 35 84 48Z M53 34 84 47 115 35" fill="none" stroke="var(--sd-t)" strokeWidth="2" strokeLinejoin="round"/>
        </g>
      </g>)}
    </svg>
    <div className="sd-stack-labels">
      {rows.map(([name, detail, color]) => <div key={name} style={tone(color)}><span>{name}</span><b key={detail}>{detail}</b></div>)}
    </div>
  </div>
}

export function CopyUp() {
  const [state,setState] = useState<Upper>('empty')
  const edited = state === 'copy'
  const hidden = state === 'whiteout'
  return <Lab goal="只让容器 A 看不见 color" done={hidden} result={'A 读到 ' + lookup(state)}
    controls={<Actions label="操作 A 的可写层">
      <Act onClick={()=>setState('copy')} disabled={edited} primary={state==='empty'}>写入 red</Act>
      <Act onClick={()=>setState('whiteout')} disabled={hidden} primary={edited}>删除文件</Act>
      <Act onClick={()=>setState('empty')} disabled={state==='empty'}>丢弃上层</Act>
    </Actions>} note={hidden ? 'whiteout 让 A 的查找在顶层结束。丢弃这份上层后，下层的 green 又会出现。' :
      edited ? '第一次改写触发 copy-up，A 独享修改后的 red，B 仍从 L1 读到 green。'
      : '按 OverlayFS 的常规文件语义，从上往下找 /etc/color。A 和 B 共用只读的 L1 与 L0，优先命中 L1。'}>
    <Stack rows={[
      ['A 可写层',hidden ? 'whiteout' : edited ? 'red' : '空',hidden ? 'orange' : edited ? 'red' : 'muted'],
      ['更新层 L1','green','green'],['基础层 L0','blue','blue'],
    ]}/>
    <Hint>容器 A　<Token color={hidden?'orange':edited?'red':'green'}>{lookup(state)}</Token>　容器 B　<Token color="green">green</Token></Hint>
  </Lab>
}

export function SwitchRoot() {
  const [step,setStep] = useState(0)
  const [path,setPath] = useState(0)
  const switched = step >= 2
  const clean = step === 3
  const target = switched || path === 1
  return <Lab goal="让绝对路径走新根并卸下旧根" done={clean && !path}
    result={target ? 'BusyBox 的 sh' : '原系统的 sh'}
    controls={<>
      <Choose label="累计完成的操作" value={step} set={setStep} items={['换目录','建挂载','切根','卸旧根']}/>
      <Choose label="读取路径" value={path} set={setPath} items={['/bin/sh','bin/sh']}/>
    </>} note={['cwd 已是 /lab/rootfs。相对路径从这里查找，绝对路径还从旧根出发。','新根已经是私有挂载树中的独立挂载点，但根位置还没有切换。',
      'pivot_root 把旧根暂存到 /.old，本例同时把 cwd 切到新根。仍需解除旧挂载。','现在 cwd 和根都指向 BusyBox，旧挂载已解除。用两种写法都能定位同一个程序。'][step]}>
    <div className="sd-mounts">
      <div data-live={!target}><HardDrive aria-hidden size={20}/><b>原系统</b><code>{clean?'已卸载':switched?'/.old':'/'}</code></div>
      <div data-live={target}><FolderOpen aria-hidden size={20}/><b>BusyBox</b><code>{switched ? '/' : '/lab/rootfs'}</code></div>
    </div>
    <div className="sd-resolution" key={String(path)+step}>
      <File aria-hidden size={16}/><code>{path?'bin/sh':'/bin/sh'}</code>→<Token color={target?'green':'muted'}>{target?'BusyBox':'原系统'}</Token>
    </div>
  </Lab>
}

export function WorkLayers() {
  const [isolate,setIsolate] = useState(0)
  const [stage,setStage] = useState(0)
  const removed = stage === 2
  return <Lab goal="让 B 在 A 停止后仍保持干净" done={!!isolate && stage === 1} warn={!isolate}
    result={!isolate ? 'B 读到了收据' : 'B 没有收据'}
    controls={<>
      <Choose label="工作区策略" value={isolate} set={setIsolate} items={['共用写层','独立写层']}/>
      <Choose label="A 写入收据后" value={stage} set={setStage} items={['运行','停止','删除']}/>
    </>} note={!isolate ? '故意共用同一可写目录会让收据出现在 B 中。只要 B 还使用它，删除 A 就不能回收这份目录。'
      : removed ? '删除 A 才回收它的 W17。B 的 W18 和基础层都没有被改写。'
      : 'A 的 /tmp/receipt 只在 W17 中。停止进程后仍可查看文件差异，为重启或提交保留内容。'}>
    <div className="sd-forks">
      <div><Box aria-hidden size={21}/> A · {['运行','停止','删除'][stage]}</div>
      <div><Box aria-hidden size={21}/> B · 运行</div>
      {isolate ? <><Token color={removed?'muted':'blue'}>{removed?'W17 已回收':'W17 · receipt'}</Token><Token color="green">W18 · 空</Token></> :
        <div className="sd-wide"><Token color="orange">共享写层 · receipt</Token></div>}
      <div className="sd-base sd-wide"><Layers size={16} aria-hidden/>共享只读层 · BusyBox</div>
    </div>
  </Lab>
}

export function MountData() {
  const [s,setState] = useState(newWorkspace)
  const [verified,setVerified] = useState(false)
  function rebuild(next: Mount) {
    setState(workspace(s,next))
    setVerified(next === 'volume' && s.volume)
  }
  const bound = s.mount === 'bind'
  const external = s.mount === 'volume'
  const found = external ? s.volume : !bound && s.layer
  const label = external ? '数据卷 V17' : bound ? '只读绑定' : '容器可写层'
  return <Lab goal="重建后仍能读到订单 17" done={verified} warn={s.blocked}
    result={s.blocked ? '只读，写入失败' : found ? 'order = 17' : '文件不存在'}
    controls={<>
      <Actions label="写入当前容器"><Act primary onClick={()=>setState(workspace(s,'write'))}>写入订单 17</Act></Actions>
      <Actions label="重建容器，选择 /data 来源">
        <Act onClick={()=>rebuild('layer')}>写层</Act>
        <Act onClick={()=>rebuild('volume')}>挂 V17</Act>
        <Act onClick={()=>rebuild('bind')}>只读绑定</Act>
      </Actions>
    </>} note={s.blocked ? '此绑定目录初始为空，只读方式拒绝写入。重新挂载 V17 可以检查独立卷的数据。'
      : verified ? '旧实例已移除。新实例仍挂同一个卷，能读到上一次保留的订单。'
      : '每次重建都会更换可写层。先挂 V17，再写入订单，然后用同一个卷重建一次。'}>
    <Path stops={[[Box,'实例 '+s.run,'/data'],[bound ? Lock : external ? HardDrive : Layers,label, bound ? '只读' : '可写', bound ? 'orange':'blue'],
      [found ? File : Folder,'order',found ? '17' : '空',found ? 'green':'muted']]} blockedAt={bound ? 2:3}/>
    <Hint>外部卷 V17　<Token color={s.volume?'green':'muted'}>{s.volume?'保留订单 17':'空'}</Token></Hint>
  </Lab>
}

export function PackFiles() {
  const [choice,setChoice] = useState(0)
  const a = archive(choice)
  return <Lab goal="同时带走新增文件和默认命令" done={a.config && a.change}
    result={a.total + ' MiB · ' + (a.layers ? a.layers+' 层' : '文件树')}
    controls={<Choose label="选择产物" value={choice} set={setChoice} items={['export','image save','commit']}/>}
    note={['export 导出容器合并后的文件树，默认命令需另行提供。这里只统计文件内容，忽略归档与压缩开销。','save 保存原始镜像的层和配置。运行中的写层还没变成镜像，新增文件留在容器里。','commit 创建带有变更和默认配置的新镜像。若还要把它交给另一台机器，可再对新镜像执行 save。'][choice]}>
    <DataRows title="产物内容" rows={[
      ['原始镜像','20 MiB','包含','blue'],
      ['新增文件','2 MiB',a.change?'包含':'未包含',a.change?'blue':'muted'],
      ['默认命令','/bin/app',a.config?'包含':'未包含',a.config?'blue':'muted'],
      ['挂载卷','8 MiB','另存','orange'],
    ]}/>
  </Lab>
}

export function CommitOne() {
  const [source,setSource] = useState(1)
  const [mount,setMount] = useState(1)
  const letter = source ? 'B' : 'A'
  return <Lab goal="独立验证 A 的文件，无原卷干扰" done={!source && !mount}
    result={'C 读到版本 ' + letter}
    controls={<>
      <Choose label="提交来源" items={['实例 A','实例 B']} value={source} set={setSource}/>
      <Choose label="启动新容器 C" items={['不挂卷','重挂 V17']} value={mount} set={setMount}/>
    </>} note={mount ? '订单 17 来自额外挂回的 V17。先拿掉这个变量，再判断哪些文件确实进了镜像。'
      : '版本文件来自 W' + letter + '。新实例没有挂卷，因而读不到外部订单。原始镜像和另一个写层均保持不变。'}>
    <Path stops={[[Layers,'W'+letter,'版本 '+letter],[Archive,'commit','镜像 I'+letter],[PackageOpen,'实例 C','版本 '+letter,source?'blue':'green']]}/>
    <Hint><Token color={mount?'orange':'muted'}>{mount ? <HardDrive size={14} aria-hidden/>:<X size={14} aria-hidden/>}V17</Token>　/data/order　{mount?'17':'缺失'}</Hint>
  </Lab>
}
