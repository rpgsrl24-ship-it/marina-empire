/* Friendly challenges use the isolated practice boat. Scores in invitations are informal. */
(() => {
  const params = new URLSearchParams(location.search);
  if (!window.MarinaDockPreview || params.get("sfida") !== "cervia1") return;
  const byId = id => document.getElementById(id);
  const base = new URL("./cabina-mobile.html?anteprima=ormeggio&sfida=cervia1", location.href);
  const parseScore = value => {
    const match = /^(0|[1-9]\d{0,3})-([01])-([1-9]\d{0,5})$/.exec(value || "");
    return match && match.slice(1).map(Number);
  };
  const invited = parseScore(params.get("record"));
  const summary = ([contacts, grade, seconds]) =>
    (grade === 0 ? "Perfetto" : "Buono") + " · " + contacts + " contatti · " + seconds + " s";
  const banner = byId("dockPreviewBanner");
  banner.textContent = "SFIDA DI CERVIA · RPG Elite 20 · vento 4 kn · corrente 0,3 kn";
  if (invited) banner.append(document.createElement("br"), "Da battere: " + summary(invited));
  const result = byId("cerviaResult");
  const sound = document.createElement("button");
  sound.type = "button";
  sound.textContent = "Audio motori";
  sound.setAttribute("aria-pressed","false");
  banner.append(" ",sound);
  let context, motor, gain;
  function stopSound() {
    if (context) context.close().catch(()=>{});
    context = motor = gain = null;
    sound.setAttribute("aria-pressed","false");
  }
  sound.onclick = async () => {
    if (context) { stopSound(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      context = new Audio();
      motor = context.createOscillator(); gain = context.createGain();
      motor.type = "triangle"; motor.frequency.value = 49; gain.gain.value = 0.025;
      motor.connect(gain); gain.connect(context.destination); motor.start();
      await context.resume(); sound.setAttribute("aria-pressed","true");
    } catch { stopSound(); }
  };
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) stopSound(); });
  window.addEventListener("pagehide",stopSound);
  // A visit, a deliberate docking action and a validated finish are separate.
  // Never start from incidental clicks, opening audio or setting privacy preferences.
  const start = () => window.MarinaEmpirePlayerTracker?.challengeStart?.();
  const buttonControls = "[data-dock-engine],[data-bow],#dockAssist,#dockHelmLeft,#dockHelmRight,#dockHelmWheel,#dockBowMode,#dockSternMode,#dockRotateLeft,#dockRotateRight,#dockNow";
  const activeDock = () => window.MarinaEmpireMapLite?.snapshot?.()?.trip?.dockingReady;
  document.addEventListener("click",event=>{
    const button=event.target?.closest?.(buttonControls);
    if(button&&!button.disabled&&activeDock())start();
  },true);
  document.addEventListener("pointerdown",event=>{
    if((event.pointerType!=="mouse"||event.button===0)&&event.target?.closest?.("[data-lever-side]")&&activeDock())start();
  },true);
  document.addEventListener("keydown",event=>{
    if(["ArrowUp","ArrowDown","Home","Enter"," "].includes(event.key)&&event.target?.closest?.("[data-lever-side]")&&activeDock())start();
  },true);
  const track = [];
  let interval = 400;
  function readBest(key) {
    if (!key) return null;
    try {
      const raw = localStorage.getItem(key);
      if (!raw || raw.length > 80000) return null;
      const best = JSON.parse(raw);
      if (!Array.isArray(best.score) || !parseScore(best.score.join("-")) ||
          !Array.isArray(best.track) || best.track.length < 2 || best.track.length > 1200) return null;
      if (!best.track.every((point,i) => Array.isArray(point) && point.length === 4 &&
          point.every(Number.isSafeInteger) && point[0] >= 0 &&
          (!i || point[0] > best.track[i-1][0]))) return null;
      return best;
    } catch { return null; }
  }
  function replayKey() {
    try { return window.cerviaReplayKey?.(); } catch { return null; }
  }
  const key = replayKey();
  const best = readBest(key);
  let ghost, cursor = 0;
  if (best) {
    const yacht = byId("dockYacht");
    ghost = document.createElementNS(yacht.namespaceURI,"use");
    ghost.setAttribute("href","#dockHull");
    ghost.setAttribute("opacity",".34");
    ghost.setAttribute("pointer-events","none");
    ghost.setAttribute("aria-hidden","true");
    yacht.before(ghost);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "Fantasma del record";
    toggle.setAttribute("aria-pressed","true");
    toggle.onclick = () => {
      const show = toggle.getAttribute("aria-pressed") !== "true";
      toggle.setAttribute("aria-pressed",String(show));
      ghost.style.display = show ? "" : "none";
    };
    banner.append(document.createElement("br"),toggle," " + summary(best.score));
  }
  function sample(ms,x,y,angle) {
    if (![ms,x,y,angle].every(Number.isFinite) || ms < 0) return;
    if (!track.length || ms-track[track.length-1][0] >= interval) {
      if (track.length >= 1200) {
        const retained = track.filter((_,i) => i % 2 === 0);
        track.splice(0,track.length,...retained);
        interval *= 2;
      }
      track.push([ms,x,y,angle].map(Math.round));
    }
    if (!ghost) return;
    const points = best.track;
    while (cursor+1 < points.length && points[cursor+1][0] <= ms) cursor++;
    const a = points[cursor], b = points[cursor+1] || a;
    const f = Math.max(0,Math.min(1,(ms-a[0])/(b[0]-a[0] || 1)));
    const lerp = i => a[i]+f*(b[i]-a[i]);
    ghost.setAttribute("transform","translate("+lerp(1)+" "+lerp(2)+") rotate("+lerp(3)+") scale(1.2)");
  }
  function saveBest(score) {
    if (!key || key !== replayKey() || track.length < 2) return false;
    try {
      const previous = readBest(key);
      if (previous) {
        const i = score.findIndex((v,i) => v !== previous.score[i]);
        if (i < 0 || score[i] >= previous.score[i]) return false;
      }
      localStorage.setItem(key,JSON.stringify({score,track}));
      return true;
    } catch { return false; }
  }
  let shareUrl = "";
  byId("cerviaRetry").href = location.href;
  byId("dockPreviewEntry").href = location.href;
  byId("cerviaShare").onclick = async () => {
    if (!shareUrl) return;
    if (navigator.share) {
      try { await navigator.share({title:"Batti il mio ormeggio a Cervia",url:shareUrl}); return; }
      catch (error) { if (error.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(shareUrl); byId("cerviaMessage").textContent="Link copiato."; }
    catch { const field=byId("cerviaLink"); field.hidden=false; field.value=shareUrl; field.select(); }
  };
  window.CerviaChallenge = {
    motion(port,starboard,ms,x,y,angle) {
      sample(ms,x,y,angle);
      if (motor && context) motor.frequency.setTargetAtTime(49+16*(Math.abs(port)+Math.abs(starboard)),context.currentTime,0.2);
    },
    finish(trip,arrival) {
      stopSound();
      const score=[Math.max(0,Number(trip.dockingContacts)||0),arrival.dockingGrade==="PERFETTO"?0:1,Math.max(1,Math.ceil(arrival.dockingElapsedMs/1000))];
      const assisted=!!trip.dockingAssistUsed || !!trip.dockingAssist;
      byId("cerviaScore").textContent=(score[0]===0?"Senza contatti":score[0]+(score[0]===1?" contatto":" contatti"))+" · Posizione finale "+(score[1]===0?"perfetta":"buona")+" · "+score[2]+" s";
      const comparable=!assisted && parseScore(score.join("-"));
      let message="Meno contatti, poi precisione e tempo decidono la sfida.";
      if (assisted) message="Prova assistita completata. Riprova in manuale per sfidare un amico.";
      else if (invited) {
        const first=score.findIndex((value,i)=>value!==invited[i]);
        message=first===-1?"Pareggio!":score[first]<invited[first]?"Hai battuto il risultato dell’invito!":"Il risultato dell’invito resiste. Riprova!";
      }
      if (comparable && saveBest(score)) message+=" Nuovo record su questo dispositivo! Riprova per affiancare il tuo fantasma.";
      byId("cerviaMessage").textContent=message;
      if (comparable) {base.searchParams.set("record",score.join("-"));shareUrl=base.href;}
      byId("cerviaShare").hidden=!comparable;
      result.hidden=false;
      window.MarinaEmpirePlayerTracker?.challengeFinish?.(assisted);
      result.scrollIntoView({block:"center"});
    }
  };
})();
