import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
test('靜態網站、Pages 子路徑資源及 API 輸入防護',async()=>{
 const port=24173,base=`http://localhost:${port}`;
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),OPENAI_API_KEY:'',OPENAI_MODEL:''},stdio:['ignore','pipe','pipe']});
 try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server exited')})]);
  const page=await fetch(base);assert.equal(page.status,200);assert.match(await page.text(),/src="\.\/app.js"/);
  for(const file of ['app.js','engine.js','data.js','styles.css','favicon.svg'])assert.equal((await fetch(`${base}/${file}`)).status,200);
  assert.equal((await fetch(`${base}/missing`)).status,404);
  const req=(body,origin=base)=>fetch(`${base}/api/explain`,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body});
  assert.equal((await req('{')).status,400);
  assert.equal((await req('null')).status,400);
  assert.equal((await req(JSON.stringify({question:'Warfarin'}),'https://other.example')).status,403);
  assert.equal((await req(JSON.stringify({question:'Warfarin'}))).status,503);
  const unknown=await req(JSON.stringify({question:'未知藥物'}));assert.equal(unknown.status,200);assert.match((await unknown.json()).answer,/無足夠證據/);
 }finally{child.kill();await once(child,'exit')}
});
