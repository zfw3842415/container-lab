import type { ComponentType } from 'react'
import type { SceneProps } from '../types'
import { VolumeMatch, LocalDisk, CsiMount, CsiRetry } from './storage'
import { Bridge, Tunnel, Ipam, LayerThree } from './network'
import { Policy, ServiceMembers, NodePort, IngressMatch } from './services'
import { ResourcePeak, SchedulerCache, Scores, Preempt, Devices } from './scheduling'
import { KubeletRestart, CriImage, RuntimeLayers } from './runtime'
import { Rates, Hpa, LogQueue } from './observability'
import { Reconnect, Reconciler, FieldOwners, Definitions, Review, Release } from './platform'

export const systemsScenes: Readonly<Record<string, ComponentType>> = {
  'k6.1': VolumeMatch,
  'k6.2': LocalDisk,
  'k6.3': CsiMount,
  'k6.4': CsiRetry,
  'k7.1': Bridge,
  'k7.2': Tunnel,
  'k7.3': Ipam,
  'k7.4': LayerThree,
  'k7.5': Policy,
  'k7.6': ServiceMembers,
  'k7.7': NodePort,
  'k7.8': IngressMatch,
  'k8.1': ResourcePeak,
  'k8.2': SchedulerCache,
  'k8.3': Scores,
  'k8.4': Preempt,
  'k8.5': Devices,
  'k9.1': KubeletRestart,
  'k9.2': CriImage,
  'k9.3': RuntimeLayers,
  'k10.1': Rates,
  'k10.2': Hpa,
  'k10.3': LogQueue,
  'k11.1': Reconnect,
  'k11.2': Reconciler,
  'k11.3': FieldOwners,
  'k11.4': Definitions,
  k12: Review,
  kx: Release,
}

export default function SystemsScene({ lesson }: SceneProps) {
  const Scene = systemsScenes[lesson.id]
  if (!Scene) return null
  return <div key={lesson.id} className="ss-root" data-scene={lesson.id}>
    <Scene/>
  </div>
}
