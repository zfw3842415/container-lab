import type { ComponentType } from 'react'
import type { SceneProps } from '../types'
import { Buildpack, LayerReuse, Placement, RuntimePath, ProcessIds, Quota, Overlay, Mounts } from './origins'
import { Scheduling, Endpoints, Bootstrap, ClusterDns, FirstRelease } from './cluster'
import { PodSharing, Shutdown, ProbeTest, FeedbackLoop, Rolling } from './pods'
import { AddressBook, Books, CatchUp, Daemons, Batch } from './stateful'
import { Ownership, Registration, Queue, Permission, Majority } from './api'

export const coreScenes: Readonly<Record<string, ComponentType>> = {
  'k1.1': Buildpack, 'k1.2': LayerReuse, 'k1.3': Placement, 'k1.4': RuntimePath,
  'k2.1': ProcessIds, 'k2.2': Quota, 'k2.3': Overlay, 'k2.4': Mounts,
  'k3.1': Scheduling, 'k3.2': Endpoints,
  'k4.1': Bootstrap, 'k4.2': ClusterDns, 'k4.3': FirstRelease,
  'k5.1': PodSharing, 'k5.2': Shutdown, 'k5.3': ProbeTest, 'k5.4': FeedbackLoop, 'k5.5': Rolling,
  'k5.6': AddressBook, 'k5.7': Books, 'k5.8': CatchUp, 'k5.9': Daemons, 'k5.10': Batch,
  'k5.11': Ownership, 'k5.12': Registration, 'k5.13': Queue, 'k5.14': Permission, 'k5.15': Majority
}

export default function CoreScene({lesson}: SceneProps) {
  const Scene = coreScenes[lesson.id]
  return Scene ? <Scene key={lesson.id}/> : null
}
