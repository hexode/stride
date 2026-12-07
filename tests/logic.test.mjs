import {test} from 'node:test';import assert from 'node:assert/strict';import {volume,suggestion,validBackup} from '../src/logic.mjs';
const e={id:'squat',unit:'reps',min:8,max:12};const session={phase:0,morning:'good',pain:0,rpe:6,exercises:[{...e,logs:[{weight:8,reps:12,done:true}]}]};
test('volume excludes incomplete sets and timed carries',()=>assert.equal(volume({exercises:[...session.exercises,{unit:'sec',logs:[{weight:20,reps:30,done:true}]},{unit:'reps',logs:[{weight:100,reps:10,done:false}]}]}),96));
test('progression requires two successful sessions and recovery',()=>{assert.equal(suggestion(e,[session],0,'8, 12').weight,8);assert.equal(suggestion(e,[session,session],0,'8, 12').weight,12);assert.equal(suggestion(e,[session,{...session,morning:''}],0,'8, 12').weight,8)});
test('pain prevents progression',()=>assert.equal(suggestion(e,[session,{...session,pain:3}],0,'8, 12').weight,8));
test('rejects malformed import',()=>{assert.equal(validBackup({version:1}),false);assert.equal(validBackup({version:1,phase:0,equipment:'',backup:0,history:[],active:null}),true)});
