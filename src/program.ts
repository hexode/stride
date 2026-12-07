export type Entry = { id:string; name:string; detail:string; sets:number; min:number; max:number; unit:'reps'|'sec' };
const e=(id:string,name:string,detail:string,sets:number,min:number,max=min,unit:'reps'|'sec'='reps'):Entry=>({id,name,detail,sets,min,max,unit});
export const phases=['Адаптация','Силовая база','Сила','Интеграция'];
export const program:Entry[][][]=[
[[e('squat','Goblet Squat','Приседание с гирей до стула',2,8,12),e('row','Supported Row','Тяга гири с опорой',2,10,12),e('press','Floor Press','Жим гири лёжа',2,10,12),e('suitcase','Suitcase Carry','Ходьба с гирей в одной руке',2,30,30,'sec'),e('pallof','Pallof Press','Жим резинки',2,10,12)],
[e('deadlift','Elevated Deadlift','Тяга гири с возвышения',2,8,12),e('split','Supported Split Squat','Раздельное приседание с опорой',2,8,12),e('band','Band Row','Тяга резинки',2,12),e('farmer','Farmer Carry','Ходьба с двумя гирями',2,30,30,'sec'),e('bridge','Glute Bridge','Ягодичный мост',2,12)]],
[[e('squat','Goblet Squat','Приседание с гирей',3,8,12),e('row','Supported Row','Тяга гири с опорой',3,10,12),e('press','Floor Press','Жим гири лёжа',3,8,12),e('suitcase','Suitcase Carry','Перенос гири',3,40,40,'sec'),e('pallof','Pallof Press','Жим резинки',2,12)],
[e('deadlift','Kettlebell Deadlift','Тяга гири',3,8,10),e('split','Weighted Split Squat','Раздельное приседание с весом',3,8),e('step','Step-Up','Подъём на платформу',2,10),e('farmer','Farmer Carry','Перенос двух гирь',3,40,40,'sec'),e('bridge','Weighted Glute Bridge','Ягодичный мост с весом',2,12)]],
[[e('squat','Heavy Goblet Squat','Приседание с гирей',3,6,8),e('row','Single Arm Row','Тяга одной рукой',3,8,10),e('press','Single Arm Floor Press','Жим одной рукой лёжа',3,8),e('suitcase','Suitcase Carry','Перенос гири',3,45,45,'sec'),e('rack','Front Rack Hold','Удержание гири у груди',3,30,30,'sec')],
[e('deadlift','Kettlebell Deadlift','Тяга гири',3,6,8),e('split','Front Rack Split Squat','Раздельное приседание',3,8),e('rdl','Supported Single Leg RDL','Тяга на одной ноге с опорой',2,8),e('farmer','Farmer Carry','Перенос двух гирь',3,45,45,'sec'),e('pallof','Pallof Press','Жим резинки',3,10)]],
[[e('squat','Heavy Goblet Squat','Приседание с гирей',3,8),e('lunge','Front Rack Reverse Lunge','Обратный выпад',3,8),e('kneel','Half Kneeling Press','Жим с одного колена',3,8),e('offset','Offset Farmer Carry','Перенос разного веса',3,45,45,'sec')],
[e('deadlift','Kettlebell Deadlift','Тяга гири',3,8),e('rdl','Supported Single Leg RDL','Тяга на одной ноге с опорой',3,8),e('chop','Controlled Band Wood Chop','Диагональная тяга резинки',2,10),e('offset','Offset Farmer Carry','Перенос разного веса',3,45,45,'sec')]]];
export type SetLog={weight:number;reps:number;done:boolean};
export type ExerciseLog=Entry & {logs:SetLog[]};
export type Session={id:string;date:string;start:number;duration:number;phase:number;kind:number;exercises:ExerciseLog[];rpe:number;pain:number;morning:string;note:string};
export type Data={version:1;phase:number;equipment:string;history:Session[];active:Session|null;backup:number};
export const initial:Data={version:1,phase:0,equipment:'',history:[],active:null,backup:0};
