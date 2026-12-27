// A compact locator for the third-level headings in the Docker book.
// Section names are shortened for navigation. Page indices are printed pages.
const docker:Record<string,[string,number][]>={
  '1.1':[['Docker 概览',1],['容器与虚拟机',2],['开发效率',3],['团队协作',4],['扩容',4],['安装与验证',4]],
  '1.2':[['Go 语言',5],['安装 Go',6],['GOPATH',6]],
  '2.1':[['命名空间',8],['UTS',10],['IPC',11],['PID',13],['Mount',14],['User',16],['Network',18]],
  '2.2':[['Linux cgroups',20],['Docker 与 cgroup',24],['Go 资源限制',25]],
  '2.3':[['联合文件系统',26],['AUFS',27],['Docker 的历史实现',27],['分支挂载',34]],
  '3.1':[['proc 文件系统',38],['run 命令',39]],
  '3.2':[['Cgroups 数据结构',45],['应用资源配置',51]],
  '4.1':[['BusyBox',59],['pivot_root',60]],
  '5.2':[['容器元数据',82],['容器列表',87]],
  '5.4':[['setns',94],['Cgo',94],['exec 命令',94]],
  '5.8':[['runCommand',117],['Run',117],['NewParentProcess',118],['exec 环境',119]],
  '6.1':[['虚拟网络设备',122],['路由表',124],['iptables',126],['Go 网络库',127]],
  '6.2':[['网络模型',128],['调用关系',130]],
  '6.3':[['位图算法',138],['数据结构',138],['地址分配',140],['地址释放',142],['地址池测试',142]],
  '6.4':[['Bridge Driver',144],['初始化网桥',144],['删除网桥',148],['网桥测试',148]],
  '6.5':[['挂载网络端点',150],['连通性验证',156]],
  '6.6':[['跨主机 IPAM',160],['跨主机通信',161]],
  '7.1':[['Nginx 归档',164],['构建镜像',165],['运行 Web 服务',167]],
  '7.2':[['Redis',169],['Flask 镜像',173],['运行计数器',176]],
  '7.3':[['runc',177],['OCI bundle',177],['config.json',178],['mounts',178],['process',179],['user',179],['hostname',180],['platform',180],['运行时钩子',181]],
  '7.5':[['containerd 架构',187],['项目演变',187],['Docker 的分工',188],['OCI 与 runc',188],['编排接口',188]],
  '7.6':[['CRI',189],['引入动机',192],['容器与 Pod 沙箱',193],['使用 CRI',193],['接口目标',194],['历史限制',194]]
}
export function topics(id:string){
  if(!id.startsWith('d'))return []
  return (docker[id.slice(1)]??[]).map(([label,page],i)=>({label,page,num:id.slice(1)+'.'+(i+1)}))
}
