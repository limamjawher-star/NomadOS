import {calendarDay} from '../../utils/compliance';
export const categories=['passport','visa','residence','insurance','receipt','other'] as const;
export const mimeExt={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'} as const;
export type Mime=keyof typeof mimeExt;
export type VaultDocument={id:string;user_id:string;label:string;category:typeof categories[number];expiry_date:string|null;mime_type:Mime;size_bytes:number;status:'pending'|'ready';created_at:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function vaultPath(owner:string,id:string,mime:Mime){
 if(!uuid.test(owner)||!uuid.test(id)||!Object.prototype.hasOwnProperty.call(mimeExt,mime))throw Error('Invalid file identity.');
 return owner+'/vault/'+id+'.'+mimeExt[mime];
}
export function validMetadata(label:string,category:string,expiry:string){
 return label.trim().length>0&&label.trim().length<=100&&categories.includes(category as VaultDocument['category'])&&(!expiry||calendarDay(expiry)!==null&&expiry>='1900-01-01'&&expiry<='2200-12-31');
}
export function signatureMatches(mime:string,b:Uint8Array){
 if(mime==='application/pdf')return [37,80,68,70,45].every((v,i)=>b[i]===v);
 if(mime==='image/jpeg')return [255,216,255].every((v,i)=>b[i]===v);
 if(mime==='image/png')return [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
 return false;
}
export async function validateFile(file:File):Promise<Mime>{
 if(!Object.prototype.hasOwnProperty.call(mimeExt,file.type)||file.size<1||file.size>10485760)throw Error('Choose PDF, JPEG or PNG, up to 10 MiB.');
 if(!signatureMatches(file.type,new Uint8Array(await file.slice(0,8).arrayBuffer())))throw Error('File contents do not match the chosen type.');
 return file.type as Mime;
}
