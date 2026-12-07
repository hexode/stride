import {validStore,type Store} from './core.ts';
import {validBackup} from './logic.mjs';
import {migrate} from './seed.ts';
export function decodeBackup(text:string):Store {
 if(new TextEncoder().encode(text).length>20e6)throw Error('Файл больше 20 МБ.');
 let input:unknown;try{input=JSON.parse(text)}catch{throw Error('Файл не содержит корректный JSON.')}
 const result=validStore(input)?input:validBackup(input)?migrate(input):null;
 if(!result||!validStore(result))throw Error('Файл не является корректной резервной копией Stride.');
 return result;
}
export async function restoreBackup(text:string,confirm:()=>boolean|Promise<boolean>,save:(s:Store)=>Promise<unknown>):Promise<Store|null>{
 const result=decodeBackup(text);
 if(!await confirm())return null;
 await save(result);
 return result;
}
