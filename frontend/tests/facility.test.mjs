import {test} from 'node:test'
import assert from 'node:assert/strict'
import {labs, ROOM_D, ROOM_W, walkable, roomAt, nearestDoor, moveWithCollision,flightEase,flightLift} from '../src/utils/facility.ts'
test('facility has the specified unique 3 x 4 floor plan and distinct routes',()=>{
 assert.equal(labs.length,12)
 assert.equal(new Set(labs.map(l=>l.route)).size,12)
 assert.equal(new Set(labs.map(l=>l.x)).size,3)
 assert.equal(new Set(labs.map(l=>l.z)).size,4)
 assert.equal(labs[0].name,'Qubit Lab')
 assert.equal(labs.at(-1).name,'Applications Lab')
})
test('door interaction and wall collision',()=>{
 const r=labs[0], front=r.z+ROOM_D/2
 assert.equal(roomAt(r.x,r.z)?.id,r.id)
 assert.equal(nearestDoor(r.x,front+.6)?.id,r.id)
 assert.equal(walkable(r.x,front,new Set()),false)
 assert.equal(walkable(r.x,front,new Set([r.id])),true)
 assert.equal(walkable(r.x+ROOM_W/2,r.z,new Set([r.id])),false)
 assert.equal(walkable(r.x,r.z-.5,new Set([r.id])),false)
 assert.equal(walkable(r.x,r.z+2.3,new Set([r.id])),true)
 assert.equal(walkable(30,0,new Set()),false)
 const blocked=moveWithCollision(r.x,front+.4,0,-.2,new Set())
 assert.equal(blocked.z,front+.4)
})

test('camera flight is bounded, smooth, monotonic, and ends precisely',()=>{
 assert.equal(flightEase(-1),0)
 assert.equal(flightEase(0),0)
 assert.equal(flightEase(.5),.5)
 assert.equal(flightEase(1),1)
 assert.equal(flightEase(2),1)
 let previous=0
 for(let i=1;i<=100;i++){const next=flightEase(i/100);assert.ok(next>=previous);previous=next}
 assert.ok(flightEase(.001)<1e-6)
 assert.ok(1-flightEase(.999)<1e-6)
 assert.equal(flightLift(0,4),0)
 assert.ok(Math.abs(flightLift(1,4))<1e-8)
 assert.equal(flightLift(.5,4),4)
})
