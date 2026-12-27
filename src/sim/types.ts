import type {Lesson} from '../model'
// One small interactive experiment per lesson, in addition to its case timeline.
export type SceneProps={lesson: Lesson}
export const neutralScene='var(--soft)'
// The host provides its own section, heading and expand/restart buttons.
// The scene owns its local inputs, drawing and explanation.
