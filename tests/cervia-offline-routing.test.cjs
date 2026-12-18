'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const source=fs.readFileSync('sw.js','utf8');
test('offline campaign opens Cervia even with UTM; optional cache failures do not remove the core',async()=>{
 const base='https://example.test/marina-empire/';
 const challenge=base+'cabina-mobile.html?anteprima=ormeggio&sfida=cervia1';
 const listeners={}, urls=new Set();
 const cache={
   addAll:async paths=>paths.forEach(p=>urls.add(new URL(p,base).href)),
   add:async p=>{if(p.includes('community'))throw Error('offline');urls.add(new URL(p,base).href);},
 };
 let installed=false;
 const caches={open:async()=>cache,match:async input=>urls.has(typeof input==='string'?new URL(input,base).href:input.url)?'cached':undefined};
 vm.runInNewContext(source,{URL,Response,caches,fetch:async()=>{throw Error('offline');},self:{registration:{scope:base},location:{origin:'https://example.test'},addEventListener:(name,fn)=>listeners[name]=fn,skipWaiting:async()=>{installed=true;}}});
 let waiting;listeners.install({waitUntil:value=>waiting=value});await waiting;
 assert.equal(installed,true);
 assert.ok(urls.has(challenge));
 assert.ok(urls.has(base+'mobile-map-lite-v2.js?v=20261206-manual-turn'));
 let response;listeners.fetch({request:{method:'GET',mode:'navigate',url:challenge+'&utm_source=facebook&utm_medium=organic_social'},respondWith:value=>response=value});
 assert.equal(await response,'cached');
});
