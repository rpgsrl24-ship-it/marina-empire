'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const site = path.resolve(process.argv[2]);
const play = path.join(site, 'play');
fs.mkdirSync(play, {recursive: true});

// Use the same origin and relative navigation as the web game so that
// verified accounts, cloud saves and wallet claims keep their existing IDs.
for (const entry of fs.readdirSync(site, {withFileTypes: true})) {
  if (entry.isFile() && /\.(html|js|json|webmanifest|css|jpg|png|svg|webp)$/.test(entry.name)) {
    fs.copyFileSync(path.join(site, entry.name), path.join(play, entry.name));
  }
}
for (const dir of ['assets', 'anteprima/assets', 'visual-2026', 'cervia-3d']) {
  if (fs.existsSync(path.join(site, dir))) fs.cpSync(path.join(site, dir), path.join(play, dir), {recursive: true});
}

const marketPath = path.join(play, 'marketplace-mobile.html');
const market = fs.readFileSync(marketPath, 'utf8');
const wallet = `<section class="sec" id="creditShop">
<div class="sec-h"><strong>Saldo crediti</strong></div>
<p class="marketNote">Usa il tuo account Marina Empire per consultare i crediti. Puoi guadagnarne altri completando le missioni.</p>
<a class="marketButton" href="./account-mobile.html">Account comandante</a>
<p id="meCreditWalletSummary" class="marketNote" aria-live="polite"></p>
<button type="button" class="marketButton" id="claimPlayCredits" hidden>Aggiorna crediti nella partita</button>
<p id="meCreditPurchaseStatus" role="status"></p>
</section>`;
const output = market.replace(/<section class="sec" id="creditShop">[\s\S]*?<\/section>/, wallet);
assert.notEqual(output, market, 'Missing web credit shop');
assert.ok(!output.includes('data-me-credit-product'), 'Paid package leaked into Google Play');
fs.writeFileSync(marketPath, output);

const homePath = path.join(play, 'mobile-home.html');
fs.writeFileSync(homePath, fs.readFileSync(homePath, 'utf8').replace('STORE / CREDITI', 'SALDO CREDITI'));
