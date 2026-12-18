'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');

const html=fs.readFileSync('account-mobile.html','utf8');
const script=html.split('<script>').pop().split('</script>')[0];

function setup({hash='', sessionUser=null}={}){
 const user={id:'fixture-account',email:'fixture@example.test',email_confirmed_at:'confirmed'};
 let current=sessionUser?user:null, listener, afterInit, updateError=null, updated=[], cloudCalls=0, uploads=0, downloads=0, uploadFails=true;
 const timers=[], elements={};
 for(const m of html.matchAll(/<([a-z]+)[^>]*\sid="([^"]+)"[^>]*>/g)){
  const [whole,tag,id]=m;
  elements[id]={hidden:/\shidden(?:\s|>)/.test(whole),disabled:/\sdisabled(?:\s|>)/.test(whole),value:'',focus(){this.focused=true},reset(){
   if(tag==='form'){elements.recoveryPassword.value='';elements.recoveryConfirm.value='';}
  }};
 }
 const auth={
  async getUser(){return {data:{user:current},error:null};},
  initialize(){return new Promise(cb=>afterInit=cb);},
  onAuthStateChange(cb){listener=cb;},
  async updateUser({password}){updated.push(password);if(updateError)return {error:updateError};listener('USER_UPDATED',{user});return {data:{user}};},
  async signOut(){current=null;listener('SIGNED_OUT',null);return {error:null};}
 };
 const saves={selected:null,select(id){this.selected=id;return true},capture(){return{accountId:this.selected}},readGame(){return null}};
 const cloud={
  async reconcile(){cloudCalls++;return{ok:false,status:'conflict'};},
  async forceUpload(){uploads++;if(uploadFails){uploadFails=false;throw new Error('test network failure');}return{ok:true,status:'uploaded-forced'};},
  async forceDownload(){downloads++;return{ok:true,status:'downloaded-forced'};}
 };
 const window={supabase:{createClient:()=>({auth})},MarinaCloudSync:()=>cloud,MarinaLocalSaveContext:saves};
 vm.runInNewContext(script,{window,...elements,document:{getElementById:id=>elements[id]},location:{hash,search:'',origin:'https://example.test',pathname:'/account-mobile.html'},URLSearchParams,setTimeout:fn=>timers.push(fn)});
 return {...elements,updated,user,
  current:id=>current=id?{...user,id}:null, emit:(event,withUser=true)=>listener(event,withUser?{user}:null),
  init:()=>afterInit(), updateError:err=>updateError=err, counts:()=>({cloudCalls,uploads,downloads}),
  async flush(){for(let i=0;i<5;i++){await Promise.resolve();while(timers.length)await timers.shift()();}}
 };
}

async function test(){
 const normal=setup({sessionUser:true});
 normal.emit('INITIAL_SESSION');await normal.flush();
 assert.match(normal.cloudStatus.textContent,/Conflitto/);
 assert.equal(normal.keepLocal.hidden,false);
 assert.equal(normal.keepLocal.disabled,false);
 assert.equal(normal.useCloud.disabled,false);
 await normal.keepLocal.onclick();
 assert.match(normal.cloudStatus.textContent,/Riprova/);
 assert.equal(normal.keepLocal.disabled,false);
 assert.equal(normal.useCloud.hidden,false);
 await normal.keepLocal.onclick();
 assert.match(normal.cloudStatus.textContent,/salvata nel cloud/);
 assert.equal(normal.keepLocal.hidden,true);
 await normal.syncNow.onclick();
 await normal.useCloud.onclick();
 assert.match(normal.cloudStatus.textContent,/scaricata su questo dispositivo/);
 assert.deepEqual(normal.counts(),{cloudCalls:2,uploads:2,downloads:1});
 assert.equal(normal.login.disabled,true);

 const reset=setup({hash:'#type=recovery',sessionUser:true});
 reset.emit('INITIAL_SESSION');
 await reset.flush();
 assert.equal(reset.counts().cloudCalls,0);
 reset.emit('PASSWORD_RECOVERY');reset.init();await reset.flush();
 assert.equal(reset.recoveryCard.hidden,false);
 assert.equal(reset.recoveryPassword.focused,true);
 assert.equal(reset.cloudCard.hidden,true);
 assert.equal(reset.counts().cloudCalls,0);
 const submit=()=>reset.recoveryForm.onsubmit({preventDefault(){}});
 reset.recoveryPassword.value='fixture-only';
 reset.recoveryConfirm.value='not-the-same';
 await submit();
 assert.match(reset.recoveryStatus.textContent,/non coincidono/);
 assert.equal(reset.updated.length,0);
 reset.recoveryConfirm.value='fixture-only';
 reset.current('other-test-account');
 await submit();
 assert.match(reset.recoveryStatus.textContent,/non è più valida/);
 assert.equal(reset.updated.length,0);
 reset.current(reset.user.id);
 reset.updateError({code:'same_password'});
 await submit();
 assert.match(reset.recoveryStatus.textContent,/diversa/);
 assert.equal(reset.recoverySubmit.disabled,false);
 reset.updateError(null);await submit();await reset.flush();
 assert.equal(reset.updated.length,2);
 assert.equal(reset.recoveryCard.hidden,true);
 assert.equal(reset.cloudCard.hidden,false);
 assert.equal(reset.recoveryPassword.value,'');
 assert.match(reset.accountStatus.textContent,/Password aggiornata/);
 assert.equal(reset.counts().cloudCalls,1);

 const expired=setup({hash:'#error=access_denied'});
 expired.emit('INITIAL_SESSION',false);expired.init();await expired.flush();
 assert.match(expired.accountStatus.textContent,/Link non valido o scaduto/);
 assert.equal(expired.recoveryCard.hidden,true);

 const cancel=setup({hash:'#type=recovery',sessionUser:true});
 cancel.emit('PASSWORD_RECOVERY');cancel.init();await cancel.flush();
 await cancel.recoveryCancel.onclick();await cancel.flush();
 assert.equal(cancel.recoveryCard.hidden,true);
 assert.equal(cancel.updated.length,0);
 assert.equal(cancel.counts().cloudCalls,0);
 assert.match(cancel.accountStatus.textContent,/Recupero annullato/);
 console.log('PASS: password recovery UI and cloud conflicts (mocked auth and storage)');
}
test().catch(error=>{console.error(error);process.exitCode=1;});
