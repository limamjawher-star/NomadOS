import React from 'react';
import type {NomadExpense} from '../../types';
type Preset={description:string;amount:string;currency:string;category:NomadExpense['category'];isDeductible:boolean};
const presets:[string,NomadExpense['category']][]=[['Coworking','Coworking & Cafes'],['Meal','Food & Groceries'],['Transit','Flights & Transit'],['Rent','Accommodation'],['Visa fee','Health & Visas'],['Subscription','Tech & Subscriptions']];
export function SmartExpenseQuickLogger({onPrefillModal}:{currentCity?:string;onAddExpense:(expense:NomadExpense)=>void|Promise<void>;onPrefillModal?:(preset:Preset)=>void}){
 return <section className="nd-card space-y-3"><h3 className="font-semibold text-sm">Quick expense categories</h3><p className="text-xs text-stone-600">Choose a category, then enter the actual amount, date and currency. Nothing is recorded until you save.</p><div className="flex flex-wrap gap-2">{presets.map(([description,category])=><button key={description} className="nd-secondary" type="button" disabled={!onPrefillModal} onClick={()=>onPrefillModal?.({description,category,amount:'',currency:'USD',isDeductible:false})}>{description}</button>)}</div></section>;
}
