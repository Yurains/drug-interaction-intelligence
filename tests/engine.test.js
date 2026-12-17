import test from 'node:test';
import assert from 'node:assert/strict';
import {searchDrugs,entities,checkPairs,retrieve} from '../public/engine.js';
import {drugs,interactions,sources} from '../public/data.js';
test('搜尋中文、學名、成分、適應症及分類',()=>{
 assert.equal(searchDrugs('華法林')[0].id,'warfarin');
 assert.equal(searchDrugs('METFORMIN HYDROCHLORIDE')[0].id,'metformin');
 assert.equal(searchDrugs('糖尿病')[0].id,'metformin');
 assert.equal(searchDrugs('', 'NSAID').length,2);
 assert.equal(searchDrugs('不存在').length,0);
});
test('NLP 辨識中英藥名與別名，避免英文子字串誤判',()=>{
 assert.deepEqual(entities('Warfarin 和阿斯匹靈').map(d=>d.id),['warfarin','aspirin']);
 assert.deepEqual(entities('coumadin 與二甲雙胍').map(d=>d.id),['warfarin','metformin']);
 assert.equal(entities('xwarfarinx').length,0);
});
test('逐對檢查，反向順序一致，未知不能標示安全',()=>{
 const a=checkPairs(['aspirin','warfarin','metformin','metformin']);
 assert.equal(a.total,3);assert.equal(a.known.length,1);assert.equal(a.unknown.length,2);
 assert.equal(checkPairs(['warfarin','aspirin']).known[0].id,a.known[0].id);
 assert.equal(checkPairs(['not-a-drug']).total,0);
});
test('兩藥問題僅檢索直接關係，缺資料時保留未知狀態',()=>{
 const r=retrieve('Warfarin 與 Aspirin 的交互作用');
 assert.equal(r.docs.length,3);assert.ok(r.docs.some(d=>d.id==='wa-as'));
 assert.ok(!r.docs.some(d=>d.id==='wa-am'));
 assert.equal(retrieve('Warfarin 與 Metformin').unknown.length,1);
 assert.equal(retrieve('不認識的藥').docs.length,0);
});
test('每條關係有有效節點、明確來源且無重複配對',()=>{
 const pairs=new Set();for(const e of interactions){assert.ok(drugs.some(d=>d.id===e.a));assert.ok(drugs.some(d=>d.id===e.b));assert.ok(sources[e.source]);const key=[e.a,e.b].sort().join(':');assert.ok(!pairs.has(key));pairs.add(key)}
});
