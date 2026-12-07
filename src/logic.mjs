export const volume = session => session.exercises.reduce((total,e)=>total+(e.unit==='sec'?0:e.logs.filter(s=>s.done).reduce((n,s)=>n+s.weight*s.reps,0)),0);
export function suggestion(exercise,history,phase,equipment){
 const recent=history.filter(s=>s.phase===phase&&s.exercises.some(e=>e.id===exercise.id)).slice(-2);
 const last=recent.at(-1); const previous=last?.exercises.find(e=>e.id===exercise.id)?.logs.filter(s=>s.done);
 if(!previous?.length)return {weight:0,reps:exercise.min,message:'Укажи свой рабочий вес'};
 const weight=Math.min(...previous.map(s=>s.weight));
 if(last.morning==='worse'||last.pain>0)return {weight,reps:exercise.min,message:'Не повышай нагрузку: отметь восстановление и обсуди симптомы со специалистом'};
 const ready=recent.length===2&&recent.every(s=>s.morning==='good'&&s.pain===0&&s.rpe<=6&&s.exercises.find(e=>e.id===exercise.id)?.logs.every(l=>l.done&&l.reps>=exercise.max));
 const weights=equipment.split(/[,;\s]+/).map(Number).filter(n=>n>weight).sort((a,b)=>a-b);
 if(ready&&exercise.unit==='reps'&&weights.length)return {weight:weights[0],reps:exercise.min,message:'Две тренировки без ухудшения: можно рассмотреть следующий вес. Проверь предложенный вес перед началом.'};
 return {weight,reps:Math.min(exercise.max,Math.min(...previous.map(s=>s.reps))+(last.morning==='good'&&last.rpe<=6?1:0)),message:last.morning?'Продолжай в комфортном темпе':'Сначала отметь состояние на следующее утро'};
}
export function validBackup(d){return d?.version===1&&Number.isInteger(d.phase)&&d.phase>=0&&d.phase<=3&&typeof d.equipment==='string'&&Number.isFinite(d.backup)&&Array.isArray(d.history)&&d.history.length<10000&&d.history.every(validSession)&&(d.active===null||validSession(d.active));}
function validSession(s){return s&&typeof s.id==='string'&&typeof s.date==='string'&&Number.isFinite(Date.parse(s.date))&&Number.isFinite(s.start)&&Number.isFinite(s.duration)&&Number.isInteger(s.phase)&&s.phase>=0&&s.phase<=3&&[0,1].includes(s.kind)&&Number.isFinite(s.rpe)&&Number.isFinite(s.pain)&&['','good','same','worse'].includes(s.morning)&&typeof s.note==='string'&&Array.isArray(s.exercises)&&s.exercises.every(e=>typeof e.id==='string'&&typeof e.name==='string'&&typeof e.detail==='string'&&['reps','sec'].includes(e.unit)&&Array.isArray(e.logs)&&e.logs.every(l=>Number.isFinite(l.weight)&&l.weight>=0&&Number.isFinite(l.reps)&&l.reps>0&&typeof l.done==='boolean'));}
