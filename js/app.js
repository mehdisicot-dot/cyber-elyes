/* Cyber Elyes : démarrage, navigation, chronomètres, sauvegarde */
'use strict';
(function (CE) {
  const { $, esc } = CE;
  const A = CE.app = { vif: { s: null, seanceMin: 0, nonEnregistre: 0, exos: {}, exoActif: null, sonne: false }, parentJusqua: 0 };
  CE.vues = CE.vues || {};

  /* ---------- vocabulaire de l'habillage ---------- */
  CE.H = (cle) => {
    const h = (A.S && A.S.habillage) || 'neutre';
    const t = CE.contenus.regles.habillages[h][cle];
    return t || cle;
  };
  CE.Hmin = (cle) => { const t = CE.H(cle); return t.charAt(0).toLowerCase() + t.slice(1); };
  /* Accords : « la session » mais « l'entraînement », « cette opération » mais « ce match officiel » */
  const GENRE = { neutre: { seance: 'f', module: 'f', mission: 'f', restitution: 'm', zone_libre: 'm' }, foot: { seance: 'm', module: 'f', mission: 'm', restitution: 'f', zone_libre: 'm' } };
  CE.E = (cle) => (GENRE[(A.S && A.S.habillage) || 'neutre'][cle] === 'f' ? 'e' : '');
  CE.G = (cle, forme, majuscule) => {
    const nom = CE.Hmin(cle), f = CE.E(cle) === 'e', v = /^[aeiouyéèêàâîh]/i.test(nom);
    const art = { le: f ? (v ? "l'" : 'la ') : (v ? "l'" : 'le '), ce: f ? 'cette ' : (v ? 'cet ' : 'ce '), un: f ? 'une ' : 'un ', du: f ? (v ? "de l'" : 'de la ') : (v ? "de l'" : 'du '), prochain: f ? 'ta prochaine ' : 'ton prochain ' }[forme];
    const t = CE.esc(art + nom); return majuscule ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  };

  /* ---------- événements ---------- */
  A.ajouter = async (k, d) => { const e = await A.base.ajouter(k, d); A.S = CE.calculer(A.base.evts); return e; };
  A.recalculer = () => { A.S = CE.calculer(A.base.evts); };

  /* ---------- dialogues intégrés (alert/confirm ne sont pas utilisés) ---------- */
  CE.dialogue = (html, boutons = [{ t: 'Fermer', v: true, p: true }]) => new Promise((ok) => {
    const v = document.createElement('div'); v.className = 'voile';
    v.innerHTML = `<div class="dialogue" role="dialog" aria-modal="true"><div class="pile">${html}</div><div class="ligne" style="margin-top:18px;justify-content:flex-end">${boutons.map((b, i) => `<button class="btn ${b.p ? 'p' : ''}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></div>`;
    document.body.appendChild(v);
    const f = (val) => { v.remove(); ok(val); };
    v.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) f(boutons[Number(b.dataset.i)].v); });
    v.addEventListener('keydown', (e) => { if (e.key === 'Escape') f(null); });
    const premier = v.querySelector('input,textarea,button.p') || v.querySelector('button'); if (premier) premier.focus();
  });
  CE.demanderCode = async (titre = 'Code du superviseur') => {
    const code = await new Promise((ok) => {
      const v = document.createElement('div'); v.className = 'voile';
      v.innerHTML = `<form class="dialogue" role="dialog" aria-modal="true"><h2>${esc(titre)}</h2><label class="champ"><span>Code</span><input type="password" autocomplete="off" required></label><p class="aide">Seul votre code ouvre cet espace.</p><div class="ligne" style="justify-content:flex-end"><button type="button" class="btn" data-a="non">Annuler</button><button class="btn p">Valider</button></div></form>`;
      document.body.appendChild(v); const i = v.querySelector('input'); i.focus();
      v.querySelector('[data-a=non]').onclick = () => { v.remove(); ok(null); };
      v.querySelector('form').onsubmit = (e) => { e.preventDefault(); const c = i.value; v.remove(); ok(c); };
    });
    if (code === null) return false;
    return A.verifierCode(code);
  };
  A.verifierCode = async (code) => {
    const pc = A.S.parentCode; if (!pc) return false;
    const h = await CE.deriverCode(code, pc.sel, pc.iter);
    if (h === pc.hash) { A.parentJusqua = Date.now() + 15 * 60000; return true; }
    await CE.dialogue('<h2>Code incorrect</h2><p>Ce n\'est pas le bon code.</p>');
    return false;
  };
  A.parentOuvert = () => Date.now() < A.parentJusqua;

  /* ---------- chronomètres (temps mesuré avec performance.now : insensible à l'horloge du PC) ---------- */
  let dernier = performance.now(), dernierePersist = 0;
  A.tic = () => {
    const now = performance.now(); let dmin = (now - dernier) / 60000; dernier = now;
    if (dmin > 2) dmin = 2; /* veille de l'ordinateur : on ne compte pas plus de 2 minutes */
    const V = A.vif;
    if (V.s) { V.seanceMin += dmin; V.nonEnregistre += dmin; }
    if (V.exoActif && (V.s || V.zl)) V.exos[V.exoActif] = (V.exos[V.exoActif] || 0) + dmin;
    if (V.s && !V.sonne && V.seanceMin >= 40 && A.sonnerieActive) { V.sonne = true; CE.bip(4); A.surSonnerie && A.surSonnerie(); }
    if (now - dernierePersist > 10000) { dernierePersist = now; A.persisterVif(); }
    document.dispatchEvent(new CustomEvent('ce:tic'));
  };
  A.persisterVif = () => { if (A.base) A.base.ecrireVif('chrono', JSON.parse(JSON.stringify(A.vif))).catch(() => {}); };
  A.cm = (eId) => Math.max(A.vif.exos[eId] || 0, (A.S.exos[eId] && A.S.exos[eId].cm) || 0);
  A.enregistrerTemps = async () => {
    const V = A.vif; if (!V.s || V.nonEnregistre < 0.05) return;
    const min = Math.round(V.nonEnregistre * 100) / 100; V.nonEnregistre = 0;
    await A.ajouter('temps', { s: V.s, min }); A.persisterVif();
  };

  /* ---------- sauvegarde automatique (dossier Google Drive) ---------- */
  A.sauvegardeObjet = (periode) => CE.construireExport(A.S, A.base.evts, periode || null, true);
  A.nomSauvegarde = () => `cyber-elyes-${CE.contenus.mode}-${CE.jour()}.json`;
  A.sauvegarderDossier = async (interactif) => {
    try {
      const dossier = await A.base.lireVif('dossier'); if (!dossier) return { ok: false, raison: 'aucun' };
      let perm = await dossier.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && interactif) perm = await dossier.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') { A.sauvegardeARefaire = true; return { ok: false, raison: 'permission' }; }
      const obj = await A.sauvegardeObjet();
      const ecrire = async (nom) => { const f = await dossier.getFileHandle(nom, { create: true }); const w = await f.createWritable(); await w.write(JSON.stringify(obj, null, 1)); await w.close(); };
      await ecrire(A.nomSauvegarde()); await ecrire(`cyber-elyes-${CE.contenus.mode}-derniere.json`);
      await A.base.ecrireVif('derniereSauvegarde', CE.horodatage()); A.sauvegardeARefaire = false;
      return { ok: true };
    } catch (e) { A.sauvegardeARefaire = true; return { ok: false, raison: e.message }; }
  };
  A.dossierPossible = () => typeof window.showDirectoryPicker === 'function';

  /* ---------- navigation ---------- */
  const ONGLETS = () => [
    ['accueil', 'Accueil'], ['seance', CE.H('seance')], ['journal', CE.H('journal')], ['glossaire', 'Glossaire'],
    ['carte', 'Carte'], ['zone', CE.H('zone_libre')], ['profil', 'Mon profil'],
  ];
  A.route = () => (location.hash || '#accueil').slice(1).split('-')[0] || 'accueil';
  A.afficher = async () => {
    const r = A.route();
    document.body.dataset.habillage = (A.S && A.S.habillage) || 'neutre';
    $('#essai').classList.toggle('cache', CE.contenus.mode !== 'essai');
    $('#nav').innerHTML = ONGLETS().map(([id, t]) => `<a href="#${id}" ${id === r ? 'aria-current="page"' : ''}>${esc(t)}</a>`).join('');
    $('#lien-parent').textContent = `Espace ${CE.Hmin('parent')}`;
    A.majStats();
    const v = CE.vues[r] || CE.vues.accueil;
    if (r !== 'seance') A.vif.exoActif = A.vif.zl ? A.vif.exoActif : null;
    if (r !== 'zone' && A.vif.zl) { A.vif.zl = false; A.vif.exoActif = null; }
    A.sonnerieActive = r === 'seance';
    try { await v($('#vue')); } catch (e) { console.error(e); $('#vue').innerHTML = `<div class="msg ko"><b>Un problème est survenu.</b><br>${esc(e.message)}<br>Recharge la page. Si ça recommence, préviens ton ${esc(CE.Hmin('parent'))}.</div>`; }
    const h = document.querySelector('.haut'); if (h) document.documentElement.style.setProperty('--haut-h', h.offsetHeight + 'px');
  };
  A.majStats = () => {
    if (!A.S) return;
    const n = CE.niveau(A.S.total), nom = n[(A.S.habillage || 'neutre')];
    $('#stats').innerHTML = `<span>Niveau <b>${n.niveau}</b> · ${esc(nom)}</span><span><b>${A.S.total}</b> pts</span><span title="Série de jours">Série <b>${A.S.series.jours}</b></span>`;
    $('#pied').textContent = `Cyber Elyes ${CE.VERSION} · données gardées sur ce PC, aucun traceur`;
  };

  /* ---------- installation (premier lancement) ---------- */
  A.ecranInstallation = (racine, modeDemande) => new Promise((fini) => {
    racine.innerHTML = `<div class="carte" style="max-width:620px;margin:0 auto">
      <h1>Installation</h1>
      <p>Cette étape est à faire <b>par le parent</b>, une seule fois. Elle crée le code qui protège l'espace superviseur.</p>
      <form id="f-inst" class="pile">
        <label class="champ"><span>Prénom de l'élève</span><input type="text" name="prenom" value="Elyes" required maxlength="30" autocomplete="off"></label>
        <label class="champ"><span>Code superviseur (8 caractères au moins)</span><input type="password" name="c1" minlength="8" required autocomplete="new-password"></label>
        <label class="champ"><span>Le même code, encore une fois</span><input type="password" name="c2" minlength="8" required autocomplete="new-password"></label>
        <p class="aide">Choisissez une petite phrase plutôt qu'un code à 4 chiffres : « maillot-vert-1998 » résiste bien mieux qu'un « 1234 ». Ne l'écrivez pas sur le PC.</p>
        <fieldset class="carte"><legend><b>Mode</b></legend>
          <label class="ligne"><input type="radio" name="mode" value="essai" ${modeDemande !== 'reel' ? 'checked' : ''}> Essai : séances de démonstration, pour découvrir l'application</label>
          <label class="ligne"><input type="radio" name="mode" value="reel" ${modeDemande === 'reel' ? 'checked' : ''}> Réel : le programme de l'année 1 (à partir du 21 décembre)</label>
        </fieldset>
        <div id="err"></div>
        <button class="btn p">Installer</button>
      </form></div>`;
    $('#f-inst').onsubmit = async (ev) => {
      ev.preventDefault(); const f = new FormData(ev.target);
      if (f.get('c1') !== f.get('c2')) { $('#err').innerHTML = '<div class="msg ko">Les deux codes ne sont pas identiques.</div>'; return; }
      const mode = f.get('mode'); const sel = CE.hasard(16); const iter = 210000;
      const hash = await CE.deriverCode(f.get('c1'), sel, iter);
      fini({ mode, prenom: String(f.get('prenom')).trim() || 'Elyes', code: { sel, iter, hash } });
    };
  });

  /* ---------- démarrage ---------- */
  A.demarrer = async () => {
    const racine = $('#vue');
    if (!window.crypto || !crypto.subtle || !window.indexedDB) { racine.innerHTML = '<div class="msg ko">Ce navigateur ne permet pas de faire tourner l\'application. Ouvre-la dans Microsoft Edge ou Google Chrome, à son adresse en https.</div>'; return; }
    let mode = CE.mode();
    let install = null;
    if (!mode) { install = await A.ecranInstallation(racine); mode = install.mode; CE.choisirMode(mode); }
    racine.innerHTML = '<p>Chargement des contenus…</p>';
    try { CE.contenus = await CE.chargerContenus(mode); } catch (e) { racine.innerHTML = `<div class="msg ko"><b>Les contenus ne se chargent pas.</b><br>${esc(e.message)}</div>`; return; }
    A.base = await new CE.Base(mode).ouvrir();
    if (!A.base.evts.length) {
      if (!install) {
        /* changement de mode : on reprend le code de l'autre base si possible */
        const autre = await new CE.Base(mode === 'essai' ? 'reel' : 'essai').ouvrir();
        const pc = autre.evts.filter((e) => e.k === 'parent_code').pop(); const ins = autre.evts.find((e) => e.k === 'installation');
        if (pc) install = { prenom: ins ? ins.d.prenom : 'Elyes', code: pc.d };
        else { install = await A.ecranInstallation(racine, mode); }
      }
      await A.base.ajouter('installation', { prenom: install.prenom, mode, version: CE.VERSION });
      await A.base.ajouter('parent_code', install.code);
    }
    A.recalculer();
    /* temps resté en mémoire vive lors d'une fermeture brutale */
    const v = await A.base.lireVif('chrono');
    if (v && v.s) { A.vif = { ...A.vif, ...v, exoActif: null, sonne: v.sonne }; if (v.nonEnregistre > 0.05 && !(A.S.seances[v.s] && A.S.seances[v.s].fin)) await A.enregistrerTemps(); else A.vif.nonEnregistre = 0; }
    if (v && !v.s) A.vif.exos = v.exos || {};
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const chaine = await CE.Base.verifierChaine(A.base.evts); A.chaineCassee = chaine;
    window.addEventListener('hashchange', A.afficher);
    document.addEventListener('visibilitychange', () => { if (document.hidden) A.persisterVif(); });
    window.addEventListener('pagehide', A.persisterVif);
    document.body.addEventListener('click', A.clicMot);
    setInterval(A.tic, 1000);
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
    A.afficher();
  };

  /* ---------- bulle du glossaire sur les mots anglais ---------- */
  A.clicMot = (e) => {
    const old = document.querySelector('.bulle'); if (old && !e.target.closest('.bulle')) old.remove();
    const b = e.target.closest('.mot-en'); if (!b) return;
    const g = CE.contenus.motParId[b.dataset.mot]; if (!g) return;
    const d = document.createElement('div'); d.className = 'bulle';
    d.innerHTML = `<b style="font-family:var(--mono)">${esc(g.terme_en)}</b> = <b>${esc(g.terme_fr)}</b><br>${esc(g.definition)}<br><span class="aide"><i>${esc(g.exemple)}</i></span>`;
    document.body.appendChild(d); const r = b.getBoundingClientRect();
    d.style.left = Math.max(8, Math.min(window.innerWidth - 310, r.left + window.scrollX)) + 'px'; d.style.top = (r.bottom + window.scrollY + 6) + 'px';
  };

  document.addEventListener('DOMContentLoaded', () => A.demarrer());
})(window.CE);
