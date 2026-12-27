import type {SceneProps} from './types'
import Docker from './docker'
import Foundation from './compose/foundation'
import Advanced from './compose/advanced'
import Core from './core'
import Systems from './systems'
export function Scene({lesson}:SceneProps){
  const group=Number(lesson.id.slice(1).split('.')[0])
  const Renderer=lesson.id.startsWith('d')?Docker:lesson.id.startsWith('c')?(group<=2?Foundation:Advanced):group<=5?Core:Systems
  return <Renderer lesson={lesson}/>
}
