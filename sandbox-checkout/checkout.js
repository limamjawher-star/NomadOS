'use strict';
const form=document.getElementById('checkout'),token=document.getElementById('token'),transaction=document.getElementById('transaction'),status=document.getElementById('status'),button=document.getElementById('open');
let initialized=false,locked=false;
const load=()=>new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.paddle.com/paddle/v2/paddle.js';script.onload=resolve;script.onerror=reject;document.head.appendChild(script);});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(locked)return;
 const t=token.value.trim(),id=transaction.value.trim();
 if(!/^test_[A-Za-z0-9_]{8,200}$/.test(t)||!/^txn_[a-z0-9]{26}$/.test(id)){status.textContent='Sandbox token and valid transaction ID required. Live tokens and API keys are rejected.';return;}
 locked=true;button.disabled=true;
 try{
  if(!initialized){await load();if(!window.Paddle)throw Error();
   window.Paddle.Environment.set('sandbox');
   window.Paddle.Initialize({token:t,eventCallback:event=>{if(event.name==='checkout.completed')status.textContent='Test checkout reports completion. Verify by server reconciliation; this event grants no access.';else if(event.name==='checkout.closed')status.textContent='Checkout closed. Reconcile status in the administrator laboratory.';}});
   initialized=true;token.readOnly=true;
  }
  window.Paddle.Checkout.open({transactionId:id,settings:{displayMode:'overlay',theme:'light'}});
  status.textContent='Test checkout requested. Verify the Test Mode watermark before entering test details.';
 }catch{status.textContent='Checkout unavailable. Check sandbox configuration and reload this local page.';}
 finally{locked=false;button.disabled=false;}
});
