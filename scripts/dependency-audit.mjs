import {readFileSync} from 'node:fs';
let blocked=false;
for(const scope of ['all','production']){
 const d=JSON.parse(readFileSync('artifacts/dependency-audit/'+scope+'.json','utf8'));
 if(d.error||!d.metadata?.vulnerabilities||!d.vulnerabilities)throw Error('Audit unavailable: '+scope);
 console.log(scope,JSON.stringify(d.metadata.vulnerabilities));
 for(const [name,v] of Object.entries(d.vulnerabilities))console.log(JSON.stringify({scope,name,severity:v.severity,direct:v.isDirect,range:v.range,fix:v.fixAvailable,advisories:v.via.map(x=>typeof x==='string'?x:{title:x.title,url:x.url,range:x.range})}));
 if(d.metadata.vulnerabilities.high>0||d.metadata.vulnerabilities.critical>0)blocked=true;
}
if(blocked){console.error('Commercial release blocked: high/critical dependency advisories require remediation or documented review.');process.exitCode=1;}
