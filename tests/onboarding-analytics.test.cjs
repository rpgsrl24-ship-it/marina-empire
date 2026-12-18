'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('player-tracker-v2.js','utf8');
function scenario(consent,{challenge=false,query='?utm_source=meta&utm_medium=paid_social&utm_campaign=launch',admin=false}={}){
 const choiceKey='marina_empire_analytics_choice_v1';
 const data=new Map();if(consent)data.set(choiceKey,consent);if(admin)data.set('me_admin_analytics_optout_v1','1');
 const session=new Map(),storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),get length(){return m.size},key:i=>[...m.keys()][i]});
 const events=[];let uuids=0;const listeners={};let mounted=null;
 const el=()=>({style:{},setAttribute(){},querySelectorAll(){return this.buttons=[{dataset:{choice:'no'}},{dataset:{choice:'yes'}}]},appendChild(node){if(node.id==='meAnalyticsChoice')mounted=node},remove(){mounted=null}});
 const document={body:el(),createElement:el,getElementById:id=>id==='meAnalyticsChoice'?mounted:null,querySelector:()=>null,addEventListener(){},hidden:false};
 const window={MarinaDockPreview:challenge,supabase:{createClient:()=>({from:()=>({insert:async(row)=>{events.push(row);return{error:null}}})})},addEventListener(name,fn){listeners[name]=fn}};
 vm.runInNewContext(source,{window,document,localStorage:storage(data),sessionStorage:storage(session),location:{pathname:challenge?'/cabina-mobile.html':'/mobile-home.html',search:query},URLSearchParams,crypto:{randomUUID(){uuids++;return '11111111-1111-4111-8111-111111111111'}},setInterval(){},console,Date});
 return {api:window.MarinaEmpirePlayerTracker,data,session,listeners,events,get choiceBanner(){return mounted},get writes(){return events.length},get uuids(){return uuids}};
}
async function flush(){for(let i=0;i<20;i++)await Promise.resolve()}
(async()=>{
 for(const choice of ['', 'no']){const s=scenario(choice);assert.equal(await s.api.track('mission_started'),false);assert.equal(s.uuids,0);assert.equal(s.writes,0);}

 const s=scenario('yes');await flush();assert.deepEqual(s.events.map(x=>x.event_type),['page_view'],'passive visit does not start play');
 assert.equal(s.listeners.pointerdown,undefined,'random interactions do not count as play');
 await s.api.stage('mission_started',1);await s.api.stage('mission_started',1);
 assert.deepEqual(s.events.map(x=>x.event_type),['page_view','play_start','mission_started'],'only confirmed mission emits play_start; both distinct events count once');
 assert.equal(JSON.parse(s.session.get('marina_empire_analytics_attribution_v3')).source,'meta');
 s.session.set('unrelated','preserve');
 s.data.set('marina_empire_analytics_choice_v1','no');s.listeners.storage({key:'marina_empire_analytics_choice_v1'});assert.equal(await s.api.track('mission_complete'),false);assert.equal(s.writes,3);
 assert.equal(s.session.has('me_stage_mission_started|1'),false,'revoking consent clears analytics stage markers');
 assert.equal(s.session.get('unrelated'),'preserve','do not erase unrelated game state');
 assert.equal(s.api.visitorId,null);
 const challenge={challenge:true,query:'?anteprima=ormeggio&sfida=cervia1&record=0-0-77'};
 const fresh=scenario('',challenge); assert(fresh.choiceBanner,'direct link offers optional consent');
 assert.equal(fresh.api.challengeStart(),false);await flush();assert.equal(fresh.uuids,0);assert.equal(fresh.writes,0);
 fresh.choiceBanner.buttons[1].onclick();
 assert.equal(fresh.api.challengeFinish(false),false,'finish requires observed start');
 assert.equal(fresh.api.challengeStart(),true);assert.equal(fresh.api.challengeStart(),false);
 assert.equal(fresh.api.challengeFinish(false),true);assert.equal(fresh.api.challengeFinish(true),false);
 await flush();
 assert.deepEqual(fresh.events.map(row=>row.event_type),['cervia_view','cervia_start','cervia_complete_manual']);
 assert(fresh.events.every(row=>row.source==='friend'&&row.medium==='challenge'&&row.campaign==='cervia1'&&!JSON.stringify(row).includes('0-0-77')));
 assert.equal(await fresh.api.track('page_view'),false,'direct challenge must not emit a general page view');
 const assisted=scenario('yes',challenge);assisted.api.challengeStart();assisted.api.challengeFinish(true);await flush();
 assert.deepEqual(assisted.events.map(row=>row.event_type),['cervia_view','cervia_start','cervia_complete_assisted']);
 for(const skip of [scenario('yes',{...challenge,query:challenge.query+'&qa=1'}),scenario('yes',{...challenge,admin:true}),scenario('no',challenge)]){
  assert.equal(skip.api.challengeStart(),false);await flush();assert.equal(skip.writes,0);assert.equal(skip.uuids,0);
 }
 for(const p of ['index.html','mobile-home.html','missions-mobile.html','map-mobile.html','cabina-mobile.html','account-mobile.html','admin.html'])for(const m of fs.readFileSync(p,'utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1],{filename:p});
 assert(fs.readFileSync('mobile-home.html','utf8').includes('id="academyStart"'));
 console.log('PASS: optional consent, campaign attribution, genuine mission and Cervia events, exclusions, deduplication, inline scripts and Academy entry');
})().catch(e=>{console.error(e);process.exitCode=1});
