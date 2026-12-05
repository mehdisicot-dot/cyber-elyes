/* Cyber Elyes : noyau (outils, empreintes, stockage, contenus, rendu Markdown)
   Aucun appel réseau hors des fichiers du site. Aucun traceur. */
'use strict';
window.CE = window.CE || {};
(function (CE) {
  CE.VERSION = '1.0.0';

  /* ---------- petits outils ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  CE.$ = $; CE.$$ = $$; CE.esc = esc;

  /* Dates : toujours en heure locale (jamais toISOString pour une date du jour) */
  CE.jour = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  CE.horodatage = (d = new Date()) => {
    const off = -d.getTimezoneOffset(), sg = off >= 0 ? '+' : '-', a = Math.abs(off);
    return `${CE.jour(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sg}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
  };
  CE.dateLocale = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  CE.ajouterJours = (s, n) => { const d = CE.dateLocale(s); d.setDate(d.getDate() + n); return CE.jour(d); };
  CE.lundi = (s) => { const d = CE.dateLocale(s); const j = (d.getDay() + 6) % 7; d.setDate(d.getDate() - j); return CE.jour(d); };
  CE.joursEntre = (a, b) => Math.round((CE.dateLocale(b) - CE.dateLocale(a)) / 864e5);
  CE.estWeekend = (s) => { const j = CE.dateLocale(s).getDay(); return j === 0 || j === 6; };
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  CE.dateTexte = (s, avecJour) => { const d = CE.dateLocale(s); return `${avecJour ? JOURS[d.getDay()] + ' ' : ''}${d.getDate()} ${MOIS[d.getMonth()]}${avecJour ? '' : ' ' + d.getFullYear()}`; };
  CE.heureTexte = (iso) => iso ? iso.slice(11, 16).replace(':', ' h ') : '';
  CE.minutes = (m) => { m = Math.round(m || 0); if (m < 60) return `${m} min`; return `${Math.floor(m / 60)} h ${pad(m % 60)}`; };

  /* ---------- empreintes (SHA-256) et normalisation des réponses ---------- */
  CE.sha256 = async (texte) => {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  CE.normaliser = (t, regles = []) => {
    t = String(t ?? '');
    if (regles.includes('trim')) t = t.trim();
    if (regles.includes('minuscules')) t = t.toLowerCase();
    if (regles.includes('sans_accents')) t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (regles.includes('espaces_simples')) t = t.replace(/\s+/g, ' ');
    return t;
  };
  /* Vérifie une réponse contre un bloc « validation » du contenu (modes empreinte et qcm) */
  CE.verifier = async (validation, idParDefaut, reponse) => {
    const sel = validation.sel || idParDefaut;
    const h = await CE.sha256(`${sel}:${CE.normaliser(reponse, validation.normalisation || [])}`);
    return (validation.empreintes || []).includes(h);
  };

  /* Code parent : PBKDF2 (ralentit les essais au hasard, sans les rendre impossibles) */
  CE.deriverCode = async (code, selHex, iter = 210000) => {
    const sel = Uint8Array.from(selHex.match(/../g).map((h) => parseInt(h, 16)));
    const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: iter }, cle, 256);
    return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  CE.hasard = (n = 16) => Array.from(crypto.getRandomValues(new Uint8Array(n))).map((b) => b.toString(16).padStart(2, '0')).join('');

  /* ---------- stockage : IndexedDB, un registre d'événements chaîné ---------- */
  const GENESE = '0'.repeat(64);
  const nomBase = (mode) => (mode === 'essai' ? 'cyber-elyes-essai' : 'cyber-elyes');
  CE.mode = () => { try { return localStorage.getItem('ce-mode') || null; } catch (e) { return CE._modeMem || null; } };
  CE.choisirMode = (m) => { try { localStorage.setItem('ce-mode', m); } catch (e) { CE._modeMem = m; } };

  const ouvrir = (mode) => new Promise((ok, ko) => {
    const r = indexedDB.open(nomBase(mode), 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('registre')) db.createObjectStore('registre', { keyPath: 'n' });
      if (!db.objectStoreNames.contains('vif')) db.createObjectStore('vif');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  const tx = (db, store, modeTx, fn) => new Promise((ok, ko) => {
    const t = db.transaction(store, modeTx); const s = t.objectStore(store);
    const res = fn(s); t.oncomplete = () => ok(res instanceof IDBRequest ? res.result : res); t.onerror = () => ko(t.error);
  });

  CE.Base = class {
    constructor(mode) { this.mode = mode; this.evts = []; this.dernierH = GENESE; this.file = Promise.resolve(); }
    async ouvrir() {
      this.db = await ouvrir(this.mode);
      this.evts = await new Promise((ok, ko) => {
        const r = this.db.transaction('registre').objectStore('registre').getAll();
        r.onsuccess = () => ok(r.result.sort((a, b) => a.n - b.n)); r.onerror = () => ko(r.error);
      });
      this.dernierH = this.evts.length ? this.evts[this.evts.length - 1].h : GENESE;
      return this;
    }
    static async empreinteEvt(prec, e) { return CE.sha256(prec + '|' + JSON.stringify({ n: e.n, t: e.t, k: e.k, d: e.d })); }
    /* Ajoute un événement (les ajouts sont mis en file pour garder l'ordre et la chaîne) */
    ajouter(k, d = {}) {
      const p = this.file.then(async () => {
        const e = { n: this.evts.length ? this.evts[this.evts.length - 1].n + 1 : 1, t: CE.horodatage(), k, d };
        e.h = await CE.Base.empreinteEvt(this.dernierH, e);
        await tx(this.db, 'registre', 'readwrite', (s) => s.add(e));
        this.evts.push(e); this.dernierH = e.h;
        return e;
      });
      this.file = p.catch(() => {});
      return p;
    }
    async lireVif(cle) { return tx(this.db, 'vif', 'readonly', (s) => s.get(cle)); }
    async ecrireVif(cle, val) { return tx(this.db, 'vif', 'readwrite', (s) => s.put(val, cle)); }
    /* Vérifie toute la chaîne : renvoie l'indice du premier maillon cassé, ou -1 */
    static async verifierChaine(evts) {
      let prec = GENESE;
      for (let i = 0; i < evts.length; i++) {
        const e = evts[i];
        if (e.n !== (i ? evts[i - 1].n + 1 : 1)) return i;
        const h = await CE.Base.empreinteEvt(prec, e);
        if (h !== e.h) return i;
        prec = h;
      }
      return -1;
    }
    async remplacer(evts) {
      await tx(this.db, 'registre', 'readwrite', (s) => s.clear());
      await tx(this.db, 'registre', 'readwrite', (s) => { evts.forEach((e) => s.add(e)); return null; });
      this.evts = evts.slice(); this.dernierH = evts.length ? evts[evts.length - 1].h : GENESE;
    }
    async toutEffacer() {
      await tx(this.db, 'registre', 'readwrite', (s) => s.clear());
      await tx(this.db, 'vif', 'readwrite', (s) => s.clear());
      this.evts = []; this.dernierH = GENESE;
    }
  };
  CE.GENESE = GENESE;

  /* ---------- contenus : lus depuis contenus/index.json ---------- */
  const lireJSON = async (chemin) => {
    const r = await fetch('contenus/' + chemin, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${chemin} : ${r.status}`);
    return r.json();
  };
  const lireCSV = async (chemin) => {
    const r = await fetch('contenus/' + chemin, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${chemin} : ${r.status}`);
    const lignes = []; const txt = await r.text(); let ligne = [], champ = '', guil = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (guil) { if (c === '"' && txt[i + 1] === '"') { champ += '"'; i++; } else if (c === '"') guil = false; else champ += c; }
      else if (c === '"') guil = true;
      else if (c === ',') { ligne.push(champ); champ = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; ligne.push(champ); champ = ''; if (ligne.length > 1) lignes.push(ligne); ligne = []; }
      else champ += c;
    }
    if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    const tete = lignes.shift();
    return lignes.map((l) => Object.fromEntries(tete.map((t, i) => [t, l[i]])));
  };

  CE.chargerContenus = async (mode) => {
    const erreurs = [];
    const index = await lireJSON('index.json');
    const p = index.parcours[mode];
    const [regles, programme, planning, glossaire, zl] = await Promise.all([
      lireJSON(index.regles), lireJSON(p.programme), lireCSV(p.planning), lireJSON(p.glossaire),
      lireJSON(p.zone_libre).catch((e) => { erreurs.push(e.message); return { defis: [] }; }),
    ]);
    const modules = {}; const seances = [];
    await Promise.all(p.modules.map(async (m) => { try { const d = await lireJSON(m); modules[d.id] = d; } catch (e) { erreurs.push(e.message); } }));
    const lues = await Promise.all(p.seances.map(async (s) => { try { return await lireJSON(s); } catch (e) { erreurs.push(e.message); return null; } }));
    lues.forEach((s) => s && seances.push(s));
    if (mode === 'reel') seances.sort((a, b) => a.numero_global - b.numero_global);
    const C = { mode, index, regles, programme, planning, glossaire: glossaire.entrees.filter((g) => mode === 'essai' || g.module !== 'ES'), zoneLibre: zl.defis || [], modules, seances, erreurs };
    /* Tables de recherche */
    C.seanceParId = Object.fromEntries(seances.map((s) => [s.id, s]));
    C.exercices = {}; C.questions = {};
    const indexer = (q, s, ctx) => { if (q && q.id) C.questions[q.id] = { q, s: s.id, ctx }; };
    seances.forEach((s) => {
      (s.rappel || []).forEach((q) => indexer(q, s, 'rappel'));
      if (s.notion && s.notion.question_comprehension) indexer(s.notion.question_comprehension, s, 'comprehension');
      (s.quiz || []).forEach((q) => indexer(q, s, 'quiz'));
      s.pratique.exercices.forEach((e) => {
        C.exercices[e.id] = { e, s: s.id };
        if (e.validation.question_controle) indexer(e.validation.question_controle, s, 'controle');
      });
    });
    C.zoneLibre.forEach((e) => { C.exercices[e.id] = { e, s: e.id.slice(0, 6), zl: true }; });
    C.motParId = {};
    C.glossaire.forEach((g) => { C.motParId[g.id] = g; C.motParId[g.terme_en.toLowerCase()] = g; });
    /* Ordre du parcours : en mode réel, le planning (172 séances) ; en mode essai, l'ordre de l'index */
    if (mode === 'reel') {
      C.ordre = planning.map((l) => ({ id: l.id, n: Number(l.n), titre: l.titre, type: l.type, module: l.module, porte: l.porte_parent === 'oui', semaine: l.semaine_cible, date: l.date_indicative }));
    } else {
      C.ordre = seances.map((s, i) => ({ id: s.id, n: i + 1, titre: s.titre, type: s.type, module: s.module, porte: !!s.porte_parent.requise, semaine: s.semaine_cible, date: s.semaine_cible }));
    }
    return C;
  };

  /* ---------- Markdown simple et sûr (tout est échappé avant mise en forme) ---------- */
  CE.md = (src, opts = {}) => {
    const blocs = []; let t = String(src ?? '');
    t = t.replace(/```[a-z]*\n?([\s\S]*?)```/g, (m, code) => { blocs.push(`<pre class="code"><code>${esc(code.replace(/\n$/, ''))}</code></pre>`); return `\u0000${blocs.length - 1}\u0000`; });
    const inline = (s) => {
      s = esc(s);
      s = s.replace(/`([^`]+)`/g, (m, c) => `<code>${c}</code>`);
      s = s.replace(/\[\[([^\]]+)\]\]/g, (m, mot) => {
        const g = CE.contenus && CE.contenus.motParId[mot.toLowerCase()];
        return g ? `<button type="button" class="mot-en" data-mot="${esc(g.id)}" title="${esc(g.terme_fr)}">${mot}</button>` : `<em>${mot}</em>`;
      });
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
      s = s.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (m, txt, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${txt}</a>`);
      return s;
    };
    const lignes = t.split('\n'); let html = '', liste = null;
    const fermer = () => { if (liste) { html += `</${liste}>`; liste = null; } };
    let para = [];
    const vider = () => { if (para.length) { html += `<p>${para.map(inline).join('<br>')}</p>`; para = []; } };
    for (const l of lignes) {
      const b = l.match(/^\u0000(\d+)\u0000$/);
      const ul = l.match(/^\s*[-*] (.*)$/); const ol = l.match(/^\s*\d+\. (.*)$/);
      if (b) { vider(); fermer(); html += blocs[Number(b[1])]; }
      else if (ul) { vider(); if (liste !== 'ul') { fermer(); html += '<ul>'; liste = 'ul'; } html += `<li>${inline(ul[1])}</li>`; }
      else if (ol) { vider(); if (liste !== 'ol') { fermer(); html += '<ol>'; liste = 'ol'; } html += `<li>${inline(ol[1])}</li>`; }
      else if (!l.trim()) { vider(); fermer(); }
      else { fermer(); para.push(l); }
    }
    vider(); fermer();
    return html.replace(/\u0000(\d+)\u0000/g, (m, i) => blocs[Number(i)]);
  };

  /* ---------- son (minuteur) ---------- */
  CE.bip = (fois = 3) => {
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const ctx = CE._audio || (CE._audio = new A());
      for (let i = 0; i < fois; i++) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = i % 2 ? 660 : 880;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.35); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.35 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.35 + 0.3);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.35); o.stop(ctx.currentTime + i * 0.35 + 0.32);
      }
    } catch (e) { /* le son est un plus, jamais bloquant */ }
  };

  /* ---------- téléchargement d'un fichier généré ---------- */
  CE.telecharger = (nom, contenu, type = 'application/json') => {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };
})(window.CE);
