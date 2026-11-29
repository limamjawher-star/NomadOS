import type { NomadUser } from '../../types';
type Preferences = Partial<Pick<NomadUser,'name'|'tag'|'profession'|'bio'|'nationality'|'nationalityCode'|'gender'|'countriesVisited'|'avatarUrl'>> & {currentCity?:string; onboardingComplete?:boolean};
const limits={name:80,tag:40,profession:80,bio:500,nationality:80,currentCity:100} as const;
export function safePreferences(input:unknown):Preferences {
 if(!input||typeof input!=='object')return {};
 const x=input as Record<string,unknown>, p:Preferences={};
 for(const k of Object.keys(limits) as (keyof typeof limits)[])if(typeof x[k]==='string')p[k]=(x[k] as string).trim().slice(0,limits[k]);
 if(typeof x.nationalityCode==='string'&&/^[A-Z]{2}$/.test(x.nationalityCode))p.nationalityCode=x.nationalityCode;
 if(x.gender==='Male'||x.gender==='Female'||x.gender==='Other'||x.gender==='Prefer not to say')p.gender=x.gender;
 if(Array.isArray(x.countriesVisited))p.countriesVisited=[...new Set(x.countriesVisited.filter((v):v is string=>typeof v==='string'&&/^[A-Z]{2}$/.test(v)))].slice(0,249);
 // Images are intentionally not persisted to auth metadata. Private uploads are a later phase.
 if(x.avatarUrl==='')p.avatarUrl='';
 if(typeof x.onboardingComplete==='boolean')p.onboardingComplete=x.onboardingComplete;
 return p;
}
export function passwordIssue(password:string,confirm:string):string|null{
 if(password.length<12)return 'Use at least 12 characters.';
 if(new TextEncoder().encode(password).length>72)return 'Use at most 72 UTF-8 bytes (some characters use more than one byte).';
 if(password!==confirm)return 'Passwords do not match.';
 return null;
}
