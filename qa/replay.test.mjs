import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {agents,sample,routes,duration} from '../src/simulation.js'
import {cast,partKey} from '../src/cast.js'
import {events,transcript,interactionEvents} from '../src/traces.js'

test('Each transfer has one speaker, a sending log, and a receipt',()=>{
  assert.equal(transcript(duration).length,routes.length)
  for(const {from,to,start,end,label} of routes){
    assert.ok(sample(start).links.some(l=>l.label===label&&l.from===from&&l.to===to))
    assert.ok(transcript(start).some(m=>m.from===from&&m.to===to&&m.time===start))
    assert.ok(sample(end).states[to].logs.some(l=>l.time===end&&l.title==='收到'+label))
  }
  assert.equal(events.at(-1).type,'RUN_FINISHED')
  assert.ok(sample(duration).states.every(s=>s.status==='done'))
})
test('Approval creates a local receipt only at or after the decision',()=>{
  const extra=interactionEvents([{time:23,msg:{action:{name:'acceptCorrection'}}}])
  assert.deepEqual(transcript(22,extra),transcript(22))
  assert.equal(transcript(23,extra).at(-1).to,'user')
})
test('All six seats have standalone assets with the pose controls',()=>{
  assert.equal(cast.length,agents.length)
  const paths=new Set()
  for(const {id} of agents){
    for(const kind of ['head','body']){
      const name=partKey(id,kind)
      const data=readFileSync('public/models/'+name+'.glb')
      assert.equal(data.toString('ascii',0,4),'glTF')
      assert.equal(data.readUInt32LE(8),data.length)
      const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
      assert.ok(doc.buffers.every(b=>!b.uri))
      for(const key of kind==='head'?['Porcelain','HairL','HairR','EyeOpen','PupilR','MouthClosed']:['Waist','ElbowL','WristL','FingersR'])
        assert.ok(doc.nodes.some(n=>n.name===key),name+' '+key)
      paths.add(name)
    }
  }
  assert.equal(paths.size,12)
})
