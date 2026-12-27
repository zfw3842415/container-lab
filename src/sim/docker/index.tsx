import type { ComponentType } from 'react'
import type { SceneProps } from '../types'
import { ArgsPipe, CpuQuota, GoTasks, Memory, Namespaces, Replicas, RunInit } from './basics'
import { CommitOne, CopyUp, MountData, PackFiles, SwitchRoot, WorkLayers } from './storage'
import { Detach, Environment, ExtraProcess, Logs, PsList, RemoveJob, StopJob } from './process'
import { Bridge, Endpoints, Overlay, Pool, Publish, RouteChoice } from './network'
import { Bundle, Nginx, Redis, Sandbox, Snapshot, StartTime } from './runtime'

const scenes: Record<string, ComponentType> = {
  'd1.1': Replicas, 'd1.2': GoTasks,
  'd2.1': Namespaces, 'd2.2': Memory, 'd2.3': CopyUp,
  'd3.1': RunInit, 'd3.2': CpuQuota, 'd3.3': ArgsPipe,
  'd4.1': SwitchRoot, 'd4.2': WorkLayers, 'd4.3': MountData, 'd4.4': PackFiles,
  'd5.1': Detach, 'd5.2': PsList, 'd5.3': Logs, 'd5.4': ExtraProcess,
  'd5.5': StopJob, 'd5.6': RemoveJob, 'd5.7': CommitOne, 'd5.8': Environment,
  'd6.1': RouteChoice, 'd6.2': Endpoints, 'd6.3': Pool, 'd6.4': Bridge,
  'd6.5': Publish, 'd6.6': Overlay,
  'd7.1': Nginx, 'd7.2': Redis, 'd7.3': Bundle, 'd7.4': StartTime, 'd7.5': Snapshot, 'd7.6': Sandbox,
}

export default function DockerScene({lesson}: SceneProps) {
  const Scene = scenes[lesson.id]
  return Scene ? <section key={lesson.id} className="sd-lab" data-docker-scene={lesson.id} aria-label={lesson.title}>
    <Scene/>
  </section> : null
}
