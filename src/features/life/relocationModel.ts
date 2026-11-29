import {calendarDay,daysUntil,COUNTRY_OPTIONS} from '../../utils/compliance';
export const stages=['Prepare','Arrive','Settle'] as const;
export type Stage=typeof stages[number];
export const purposes=['work','study','remote','family','other'] as const;
export type Purpose=typeof purposes[number];
export const housing=['searching','temporary','secured'] as const;
export type Task={id:string;title:string;stage:Stage;due:string;done:boolean;source?:string;country?:string};
export type Plan={country_code:string;city:string;move_date:string;purpose:Purpose;housing_status:typeof housing[number];monthly_rent:number;deposit:number;moving_cost:number;other_cost:number;budget:number;tasks:Task[]};
export const blankPlan=():Plan=>({country_code:'',city:'',move_date:'',purpose:'other',housing_status:'searching',monthly_rent:0,deposit:0,moving_cost:0,other_cost:0,budget:0,tasks:[]});
export const sources:Record<string,{label:string;url:string}>={
 deArrival:{label:'Make it in Germany · arrival guide',url:'https://www.make-it-in-germany.com/en/arriving-living/getting-started'},
 deHousing:{label:'Make it in Germany · housing and registration',url:'https://www.make-it-in-germany.com/en/arriving-living/getting-started/housing-registration'},
 deBank:{label:'Make it in Germany · banking',url:'https://www.make-it-in-germany.com/en/arriving-living/getting-started/open-bank-account'},
 frVisa:{label:'France-Visas · long-stay formalities',url:'https://france-visas.gouv.fr/en-US/web/france-visas/visa-de-long-sejour'},
 frHealth:{label:'Service Public · health coverage',url:'https://www.service-public.gouv.fr/particuliers/vosdroits/F12859'},
 ptIDs:{label:'gov.pt · tax, social security and health numbers',url:'https://www.gov.pt/servicos/pedir-os-numeros-de-identificacao-fiscal-seguranca-social-e-nacional-de-utente-saude-para-estrangeiros'},
 ptHealth:{label:'gov.pt · health centre registration',url:'https://www2.gov.pt/en/servicos/inscrever-se-no-centro-de-saude'},
 ptRenew:{label:'Justiça · residence permit renewal',url:'https://justica.gov.pt/en-gb/Servicos/Renewal-of-Residence-Permit'}
};
type Template=Omit<Task,'done'|'due'>;
const general:Template[]=[
 {id:'g-entry',stage:'Prepare',title:'Verify entry, residence and work permissions for your circumstances'},
 {id:'g-housing',stage:'Prepare',title:'Arrange initial accommodation and review the contract'},
 {id:'g-insurance',stage:'Prepare',title:'Arrange appropriate health and travel insurance'},
 {id:'g-budget',stage:'Prepare',title:'Estimate move costs, deposits and emergency funds'},
 {id:'g-register',stage:'Arrive',title:'Check whether local address registration is required'},
 {id:'g-bank',stage:'Arrive',title:'Compare banking and payment options'},
 {id:'g-phone',stage:'Arrive',title:'Arrange mobile service and local transport'},
 {id:'g-care',stage:'Settle',title:'Find local healthcare and emergency contacts'},
 {id:'g-tax',stage:'Settle',title:'Review tax and social security obligations with qualified advice'},
 {id:'g-renew',stage:'Settle',title:'Record official residence or visa renewal dates if applicable'}
];
const specific:Record<string,Template[]>={
 DE:[{id:'de-registration',stage:'Arrive',title:'Check the registration deadline for your residence and book the appropriate office',source:'deHousing',country:'DE'},{id:'de-cover',stage:'Prepare',title:'Confirm health insurance arrangements for arrival',source:'deArrival',country:'DE'},{id:'de-bank',stage:'Arrive',title:'Check documents required by your chosen bank',source:'deBank',country:'DE'},{id:'de-residence',stage:'Settle',title:'Check whether you need to obtain or extend a residence title',source:'deArrival',country:'DE'}],
 FR:[{id:'fr-validation',stage:'Arrive',title:'Check whether your visa requires online validation or a residence permit application',source:'frVisa',country:'FR'},{id:'fr-health',stage:'Settle',title:'Verify health coverage eligibility based on your status',source:'frHealth',country:'FR'}],
 PT:[{id:'pt-ids',stage:'Arrive',title:'Check eligibility and documents for NIF, NISS and SNS numbers',source:'ptIDs',country:'PT'},{id:'pt-health',stage:'Settle',title:'Check health centre registration requirements',source:'ptHealth',country:'PT'},{id:'pt-renew',stage:'Settle',title:'Check residence renewal route and record your official due date',source:'ptRenew',country:'PT'}]
};
const purposeTask:Record<Purpose,string>={work:'Confirm employer onboarding and authorization to work',study:'Confirm enrolment, student residence and insurance requirements',remote:'Verify remote-work permission and cross-border tax obligations',family:'Check family residence and dependent documentation',other:'Verify requirements for your intended purpose of stay'};
export function addTemplates(plan:Plan):Task[]{
 const templates=[...general,{id:'purpose-'+plan.purpose,stage:'Prepare' as const,title:purposeTask[plan.purpose]},...(specific[plan.country_code]||[])];
 const existing=new Set(plan.tasks.map(t=>t.id));return [...plan.tasks,...templates.filter(t=>!existing.has(t.id)).slice(0,Math.max(0,100-plan.tasks.length)).map(t=>({...t,due:'',done:false}))];
}
export function validTask(x:unknown):x is Task{
 if(!x||typeof x!=='object')return false;const t=x as Task;
 return typeof t.id==='string'&&t.id.length>0&&t.id.length<=80&&typeof t.title==='string'&&t.title.trim().length>0&&t.title.length<=160&&stages.includes(t.stage)&&typeof t.done==='boolean'&&typeof t.due==='string'&&(!t.due||calendarDay(t.due)!==null)&&(!t.source||Object.prototype.hasOwnProperty.call(sources,t.source))&&(!t.country||COUNTRY_OPTIONS.some(c=>c.code===t.country));
}
export function validatePlan(p:Plan):string|null{
 if(!COUNTRY_OPTIONS.some(c=>c.code===p.country_code)||!p.city.trim()||p.city.length>100)return 'Select a destination and enter a city.';
 if(calendarDay(p.move_date)===null||p.move_date<'1900-01-01'||p.move_date>'2200-12-31')return 'Enter a valid move date.';
 if(!purposes.includes(p.purpose)||!housing.includes(p.housing_status))return 'Invalid plan settings.';
 if([p.monthly_rent,p.deposit,p.moving_cost,p.other_cost,p.budget].some(n=>!Number.isFinite(n)||n<0||n>100000000))return 'Costs must be between 0 and 100,000,000 USD.';
 if(!Array.isArray(p.tasks)||p.tasks.length>100||p.tasks.some(t=>!validTask(t))||new Set(p.tasks.map(t=>t.id)).size!==p.tasks.length)return 'Checklist contains invalid or duplicate tasks.';
 return null;
}
export function planStats(p:Plan,today:string){
 const total=p.monthly_rent+p.deposit+p.moving_cost+p.other_cost;
 return {total,remaining:p.budget-total,done:p.tasks.filter(t=>t.done).length,overdue:p.tasks.filter(t=>!t.done&&t.due&&daysUntil(t.due,today)!<0).length,upcoming:p.tasks.filter(t=>!t.done&&t.due&&daysUntil(t.due,today)!>=0&&daysUntil(t.due,today)!<=30).length};
}
export function legacyTasks(raw:unknown):Task[]{
 if(!Array.isArray(raw))return [];
 return raw.slice(0,100).flatMap(t=>{if(!t||typeof t.title!=='string'||!t.title.trim()||typeof t.done!=='boolean')return [];return [{id:'legacy-'+String(t.id||'').slice(0,60),title:t.title.trim().slice(0,160),stage:'Prepare' as const,due:typeof t.due==='string'&&calendarDay(t.due)!==null?t.due:'',done:t.done}];}).filter((t,i,a)=>a.findIndex(x=>x.id===t.id)===i);
}
