import {describe,it,expect} from 'vitest';
import {prices,portalURL,requestAction,summarize,parseSnapshot} from '../../../supabase/functions/nomados-billing/contract';
const active={environment:'live',plan:'monthly',status:'active',period_end:'2027-01-01T00:00:00Z',provider_updated_at:'2026-11-29T00:00:00Z',customer_id:'ctm_x',subscription_id:'sub_x'};
const now=Date.parse('2026-11-29T00:00:00Z');
const event={event_id:'evt_'+'a'.repeat(26),event_type:'subscription.updated',occurred_at:'2026-11-29T00:00:00Z',data:{id:'sub_'+'b'.repeat(26),customer_id:'ctm_'+'c'.repeat(26),status:'active',items:[{quantity:1,price:{id:'monthly'}}],current_billing_period:{ends_at:'2027-01-01T00:00:00Z'},scheduled_change:{action:'cancel'}}};
describe('billing safety',()=>{
 it('uses consistent catalog prices',()=>expect(prices).toEqual({monthly:499,yearly:3999}));
 it('rejects client supplied account identifiers',()=>expect(requestAction({action:'portal',customer_id:'other'})).toBeNull());
 it('denies access for missing, expired and sandbox subscriptions',()=>{expect(summarize(null,false,false,now).pro).toBe(false);expect(summarize({...active,environment:'sandbox'},false,false,now).pro).toBe(false);expect(summarize({...active,period_end:'2026-01-01'},false,false,now).pro).toBe(false);});
 it('allows verified active live access through the scheduled end',()=>expect(summarize({...active,cancel_at_end:true},false,false,now)).toMatchObject({pro:true,cancelAtEnd:true,portalAvailable:false}));
 it('fails closed on cancellation or past due',()=>{expect(summarize({...active,status:'canceled'},false,false,now).pro).toBe(false);expect(summarize({...active,status:'past_due'},false,false,now).pro).toBe(false);});
 it('validates exact portal hostname and token',()=>{expect(portalURL('https://customer-portal.paddle.com/cpl_a?token=x','live')).not.toBeNull();expect(portalURL('https://customer-portal.paddle.com.evil.test/?token=x','live')).toBeNull();expect(portalURL('https://sandbox-customer-portal.paddle.com/?token=x','live')).toBeNull();});
 it('accepts only recognized subscription prices',()=>{expect(parseSnapshot(event,'monthly','yearly')).toMatchObject({plan:'monthly',cancel:true});expect(parseSnapshot(event,'other','yearly')).toBeNull();});
 it('rejects multi-item and invalid periods',()=>{expect(parseSnapshot({...event,data:{...event.data,items:[...event.data.items,...event.data.items]}},'monthly','yearly')).toBeNull();expect(parseSnapshot({...event,data:{...event.data,current_billing_period:null}},'monthly','yearly')).toBeNull();});
});
