export type Track = 'docker' | 'kube'
export type Course = Track | 'compose'
export type Step = [
  node: string,         // 实体名，2–14 字符，如 kubelet
  state: string,        // 此时关键读数，2–22 字符，如 Ready 2 / 3
  why: string           // 状态怎样改变，为什么
]
export type Quiz = [question:string, choices:[string,string,string], correct:0|1|2, explanation:string]
export interface Lesson {
  id: string            // d1.1, k5.13, k12, kx（结语）
  title: string         // 6–22 字的原创教学标题，要有实际术语
  page: number          // 印刷起始页，Docker PDF -16，Kubernetes PDF -10。原创 Compose 课程用 0
  lead: string          // 一至两句实际疑问或学习目标
  sections: [heading:string, body:string][]   // 3–6个原创知识段，可用 \n\n 分段及反引号标注术语
  example: { label:string;lang:string; code:string; result:string } // 具体案例及预期解释
  pitfall: string       // 案例的边界、排查方法或旧版本差异
  trace: Step[]         // 4–7帧有因果关系的具体案例，事件名/状态/解释
  quizzes: Quiz[]       // 至少2题，选项文字勿带前缀，答案从0开始
  refs: [label:string, url:string][]  // 至少一条可靠的官方文档或项目资料链接
}
