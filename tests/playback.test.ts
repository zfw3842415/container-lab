import {strict as assert} from 'node:assert'
import test from 'node:test'
import {timeLeft} from '../src/lib/playback'

test('A speed change consumes only the unused part of a trace step',()=>{
  const step=3500
  assert.deepEqual(timeLeft(step,0,1),{fraction:0,delay:3500})
  assert.deepEqual(timeLeft(step,1750,1),{fraction:.5,delay:1750})
  assert.deepEqual(timeLeft(step,1750,2),{fraction:.5,delay:875})
  assert.deepEqual(timeLeft(step,1750,.5),{fraction:.5,delay:3500})
})

test('Slow frames never produce a backwards timer or overshoot the fill',()=>{
  for(const duration of [1350,1450,1600,3500]){
    for(const rate of [.5,1,1.5,2]){
      assert.deepEqual(timeLeft(duration,duration+25,rate),{fraction:1,delay:0})
      const state=timeLeft(duration,duration*.75,rate)
      assert.equal(state.fraction,.75)
      assert.equal(state.delay,duration*.25/rate)
    }
  }
})
