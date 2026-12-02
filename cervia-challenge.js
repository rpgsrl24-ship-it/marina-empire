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
    motion(port,starboard) {
      if (motor && context) motor.frequency.setTargetAtTime(49+16*(Math.abs(port)+Math.abs(starboard)),context.currentTime,0.2);
    },
    finish(trip,arrival) {
      stopSound();
      const score=[Math.max(0,Number(trip.dockingContacts)||0),arrival.dockingGrade==="PERFETTO"?0:1,Math.max(1,Math.ceil(arrival.dockingElapsedMs/1000))];
      const assisted=!!trip.dockingAssistUsed || !!trip.dockingAssist;
      byId("cerviaScore").textContent=summary(score);
      const comparable=!assisted && parseScore(score.join("-"));
      let message="Meno contatti, poi precisione e tempo decidono la sfida.";
      if (assisted) message="Prova assistita completata. Riprova in manuale per sfidare un amico.";
      else if (invited) {
        const first=score.findIndex((value,i)=>value!==invited[i]);
        message=first===-1?"Pareggio!":score[first]<invited[first]?"Hai battuto il risultato dell’invito!":"Il risultato dell’invito resiste. Riprova!";
      }
      byId("cerviaMessage").textContent=message;
      if (comparable) {base.searchParams.set("record",score.join("-"));shareUrl=base.href;}
      byId("cerviaShare").hidden=!comparable;
      result.hidden=false;
      result.scrollIntoView({block:"center"});
    }
  };
})();
