'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');

async function test(){
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'marina-play-'));
  try {
    for(const dir of ['assets','anteprima/assets']) fs.mkdirSync(path.join(site,dir),{recursive:true});
    for(const name of ['mobile-home.html','marketplace-mobile.html','credit-purchase-rc.js']){
      fs.copyFileSync(name,path.join(site,name));
    }
    execFileSync(process.execPath,['scripts/build-play-edition.cjs',site]);
    assert.match(fs.readFileSync(path.join(site,'marketplace-mobile.html'),'utf8'),/data-me-credit-product/);
    const playMarket=fs.readFileSync(path.join(site,'play/marketplace-mobile.html'),'utf8');
    assert.doesNotMatch(playMarket,/data-me-credit-product|id="paidCreditPackages"/);
    assert.match(playMarket,/meCreditWalletSummary/);
    assert.match(playMarket,/credit-sync-guard\.js/);
    const location=new URL('https://rpgsrl24-ship-it.github.io/marina-empire/play/marketplace-mobile.html');
    const balance={}, user={id:'review-test',email_confirmed_at:'confirmed'};
    const client={
      auth:{getUser:async()=>({data:{user}})},
      from(table){
        assert.equal(table,'me_credit_wallets');
        return {select:()=>({eq:(key,id)=>{
          assert.equal(key,'user_id');assert.equal(id,user.id);
          return {maybeSingle:async()=>({data:{balance:1234}})};
        }})};
      }
    };
    const window={location,addEventListener(){},supabase:{createClient:()=>client},
      MarinaLocalSaveContext:{capture:()=>({accountId:user.id})}};
    const document={readyState:'complete',querySelectorAll:()=>[],
      getElementById:id=>id==='meCreditWalletSummary'?balance:null};
    vm.runInNewContext(fs.readFileSync('credit-purchase-rc.js','utf8'),{window,location,document,URL,Intl});
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(balance.textContent,/1[.]?234/);
    console.log('PASS: web shop retained, Play shop absent, same-account wallet read');
  } finally {fs.rmSync(site,{recursive:true,force:true});}
}
test().catch(error=>{console.error(error);process.exitCode=1;});
