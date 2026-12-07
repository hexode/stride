import {program,phases} from './program.ts';
import {instructions} from './instructions.ts';
import {newStore,uid,type Store,type Exercise,type Session} from './core.ts';
const legacyId=(e:any)=>`legacy:${e.id}:${e.name}:${e.detail}`;
function convertExercise(e:any):Exercise {
 const h=instructions[e.id];let steps=h?[...h.steps]:[];
 if(e.id==='squat'){
  if(e.detail.includes('стула'))steps[2]='Встань без рывка. Колени направляй в сторону носков.';
  else{steps[0]='Встань примерно на ширину плеч, носки слегка наружу. Держи гирю двумя руками перед грудью.';steps[1]='Согни колени и тазобедренные суставы, сохраняя всю стопу на полу. Опускайся в контролируемой амплитуде.';steps[2]='Встань без рывка. Колени направляй в сторону носков.'}
 }
 if(e.id==='deadlift')steps[0]=e.name.includes('Elevated')?'Поставь гирю на устойчивое возвышение между стопами.':'Поставь гирю на пол между стопами.';
 if(e.id==='split'){
  steps[0]='Встань в разножку: одна нога впереди, другая сзади на носке.'+(e.name.includes('Supported')?' Держись рукой за устойчивую опору.':'');
  steps[2]='Поднимись, сохраняя стопы на месте. После подхода поменяй ноги.'+(e.name.includes('Front Rack')?' Удерживай гирю у плеча.':'');
 }
 const name=e.name.includes('Heavy')?'Приседание с тяжёлой гирей':e.detail||e.name;
 return {id:legacyId(e),name,unit:e.unit,instruction:h?[...steps,h.count,h.cue].join('\n'):'',helpKey:e.id};
}
export function seed():Store{const d=newStore();for(const [pi,groups] of program.entries()){for(const [ki,items] of groups.entries()){for(const e of items){const ex=convertExercise(e);if(!d.exercises.some(x=>x.id===ex.id))d.exercises.push(ex)}d.templates.push({id:`legacy-template-${pi}-${ki}`,name:`Гири ${ki?'B':'A'} · ${phases[pi]}`,items:items.map(e=>({id:uid(),exerciseId:legacyId(e),sets:e.sets,target:e.min,weight:0}))})}}d.programs=[{id:'kettlebells',name:'Гири',templateIds:d.templates.map(t=>t.id),rules:[]}];return d}
export function migrate(old:any):Store{const d=seed();const convert=(s:any,done:boolean):Session=>({id:s.id,name:`Тренировка ${s.kind?'B':'A'}`,templateId:`legacy-template-${s.phase}-${s.kind}`,startedAt:s.start,endedAt:done?s.start+s.duration*1000:null,note:[s.note,`RPE: ${s.rpe}; дискомфорт: ${s.pain}; утром: ${s.morning||'не отмечено'}`].filter(Boolean).join('\n'),items:s.exercises.map((e:any)=>{const ex=convertExercise(e);if(!d.exercises.some(x=>x.id===ex.id))d.exercises.push(ex);return {id:uid(),exercise:ex,sets:e.logs.map((l:any)=>({weight:l.weight,value:l.reps,done:l.done}))}})});d.sessions=old.history.map((s:any)=>convert(s,true));d.draft=old.active?convert(old.active,false):null;d.backupAt=old.backup;return d}
