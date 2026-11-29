import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const files={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/checkout.js':['checkout.js','text/javascript; charset=utf-8']};
createServer(async(req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1:4178').pathname;
 if(req.method!=='GET'||!Object.hasOwn(files,path)){res.writeHead(404);res.end();return;}
 try{const [name,type]=files[path];const data=await readFile(new URL('../sandbox-checkout/'+name,import.meta.url));res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(data);}catch{res.writeHead(500);res.end();}
}).listen(4178,'127.0.0.1',()=>console.log('Sandbox-only checkout harness: http://127.0.0.1:4178'));
