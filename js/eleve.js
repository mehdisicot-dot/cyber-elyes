/* Cyber Elyes : écrans de l'élève */
'use strict';
(function (CE) {
  const { $, $$, esc } = CE;
  const A = () => CE.app;
  const S = () => CE.app.S;
  const C = () => CE.contenus;
  CE.vues = CE.vues || {};

  const fmtChrono = (m) => { const s = Math.floor((m || 0) * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const TYPES = { notion: 'Notion', pratique: 'Pratique', quiz: 'Quiz', mission: 'mission', restitution: 'restitution' };
  const typeTexte = (t) => (t === 'mission' ? CE.H('mission') : t === 'restitution' ? CE.H('restitution') : TYPES[t] || t);
  const nomModule = (id) => {
    const m = C().modules[id]; const foot = S().habillage === 'foot';
    if (foot && m && m.habillage_foot && m.habillage_foot.nom_journee) return m.habillage_foot.nom_journee;
    if (id === 'ES') return 'Essai';
    return `${CE.H('module')} ${id.replace('M', '')}`;
  };

  /* ---------- icônes de badges (formes simples, dessinées ici) ---------- */
  const icone = (id, obtenu) => {
    const c = obtenu ? 'var(--accent)' : 'var(--muted)';
    return `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="none" stroke="${c}" stroke-width="2"/><path d="M13 6l2.1 4.4 4.8.6-3.5 3.3.9 4.7L13 16.7 8.7 19l.9-4.7L6.1 11l4.8-.6z" fill="${c}" opacity="${obtenu ? 1 : .5}"/></svg>`;
  };

  /* =================================================================== */
  /* ACCUEIL                                                              */
  /* =================================================================== */
  CE.vues.accueil = async (r) => {
    const s = S(), c = C(), pr = CE.prochaine(s), ry = CE.rythme(s), n = CE.niveau(s.total), h = s.habillage || 'neutre';
    let jour = '';
    if (pr.o) {
      const sc = pr.seance;
      jour = `<div class="eyebrow">${pr.enCours ? 'À reprendre' : `${CE.H('seance')} du jour`} · ${esc(nomModule(sc.module))} · n° ${pr.o.n}${c.mode === 'reel' ? ' sur ' + c.ordre.length : ''}</div>
        <h1>${esc(sc.titre)}</h1><p>${esc(sc.objectif)}</p>
        <p class="ligne"><span class="puce" style="background:rgba(255,255,255,.15);color:#fff">${esc(typeTexte(sc.type))}</span><span class="puce" style="background:rgba(255,255,255,.15);color:#fff">${sc.duree_min} min</span>${pr.porte && !pr.enCours ? `<span class="puce warn">Porte en attente : ${pr.restantAuDela} séance${pr.restantAuDela > 1 ? 's' : ''} d'avance possible${pr.restantAuDela > 1 ? 's' : ''}</span>` : ''}</p>
        <p><a class="btn p" href="#seance">${pr.enCours ? 'Reprendre' : 'Commencer'}</a></p>`;
    } else if (pr.bloque || (pr.porte && !pr.manque)) {
      jour = `<div class="eyebrow">En attente de ton ${esc(CE.Hmin('parent'))}</div><h1>${esc(pr.porte.titre)}</h1>
        <p>${CE.G('seance', 'ce', 1)} se fait avec ton ${esc(CE.Hmin('parent'))}. En attendant, le ${esc(CE.Hmin('zone_libre'))} est ouvert : des défis qui rapportent des points.</p>
        <p class="ligne"><a class="btn p" href="#seance">Ouvrir avec le code</a><a class="btn" href="#zone" style="color:inherit;background:transparent">${esc(CE.H('zone_libre'))}</a></p>`;
    } else if (pr.manque) {
      jour = `<div class="eyebrow">Bientôt</div><h1>${esc(pr.manque.titre)}</h1><p>${CE.G('seance', 'le', 1)} n° ${pr.manque.n} n'est pas encore prêt${CE.E('seance')}. ${c.mode === 'reel' && CE.jour() < c.programme.debut ? `Le programme commence le ${CE.dateTexte(c.programme.debut, true)}.` : `Ton ${esc(CE.Hmin('parent'))} la prépare.`}</p><p><a class="btn p" href="#zone">${esc(CE.H('zone_libre'))}</a></p>`;
    } else {
      jour = `<h1>Tout est fait !</h1><p>Tout ce qui est disponible est fait. Bravo.</p><p><a class="btn p" href="#zone">${esc(CE.H('zone_libre'))}</a></p>`;
    }
    let rythme;
    if (c.mode === 'essai') rythme = `<p class="aide">Mode essai : pas de rythme cible.</p>`;
    else if (ry.retard > 0) rythme = `<div class="chiffre">${ry.retard}</div><p>${esc(CE.Hmin('retard'))}. ${ry.periode === 'vacances' ? `Deux blocs de 90 minutes cette semaine et c'est réglé.` : `${CE.G('seance', 'un', 1)} de plus certains jours suffit.`}</p>`;
    else if (ry.avance > 0) rythme = `<div class="chiffre">+${ry.avance}</div><p>d'avance sur le rythme cible. Rien ne t'oblige à t'arrêter.</p>`;
    else rythme = `<div class="chiffre">${ry.faitesSemaine}/${ry.cibleSemaine}</div><p>cette semaine. Tu es dans le rythme.</p>`;
    const dues = CE.revisionsDues(s, CE.jour(), 99).length;
    const finsRecentes = Object.values(s.seances).filter((x) => x.fin && Date.now() - new Date(x.fin) < 100 * 60000).length;
    const badges = c.regles.badges.map((b) => { const o = s.badges.find((x) => x.id === b.id); return `<div class="badge ${o ? '' : 'non'}" title="${esc(b.condition)}">${icone(b.id, !!o)}${esc(b[h])}</div>`; }).join('');
    r.innerHTML = `
      ${!s.habillage ? choixHabillage() : ''}
      <section class="du-jour">
        <div>${jour}</div>
        ${terrain()}
      </section>
      ${finsRecentes >= 2 ? `<div class="msg">Deux ${esc(CE.Hmin('seance'))}s d'affilée : prends 10 minutes de pause avant la suivante. Bois un verre d'eau, bouge un peu.</div>` : ''}
      ${A().sauvegardeARefaire ? `<div class="msg warn">La sauvegarde automatique attend ton autorisation. <button class="btn mini" id="resauver">Autoriser la sauvegarde</button></div>` : ''}
      <div class="grille3" style="margin-top:18px">
        <div class="carte"><h3>Rythme</h3>${rythme}</div>
        <div class="carte"><h3>Niveau ${n.niveau} · ${esc(n[h])}</h3><div class="chiffre">${s.total} <span style="font-size:16px">pts</span></div>
          <div class="barre" style="margin:10px 0 6px"><i style="width:${Math.round(n.progression * 100)}%"></i></div>
          <p class="aide">${n.suivant ? `${n.suivant.points - s.total} points avant « ${esc(n.suivant[h])} »` : 'Niveau maximum de l\'année 1'}</p></div>
        <div class="carte"><h3>Séries</h3><div class="chiffre">${s.series.jours} j</div><p class="aide">Record : ${s.series.joursRecord} jours. Le week-end ne casse jamais la série.${c.mode === 'reel' ? ` Semaines au rythme : ${s.series.semaines} (record ${s.series.semainesRecord}).` : ''}</p></div>
        <div class="carte"><h3>Révisions</h3><div class="chiffre">${dues}</div><p class="aide">${dues ? 'question' + (dues > 1 ? 's' : '') + ' à revoir : elles arrivent au début de ' + CE.G('seance', 'prochain') + '.' : 'Aucune question à revoir aujourd\'hui.'}</p></div>
      </div>
      <section class="carte" style="margin-top:18px"><h2>${esc(CE.H('badges'))}</h2><div class="badges">${badges}</div></section>`;
    $$('[data-hab]', r).forEach((b) => b.onclick = async () => { await A().ajouter('habillage', { choix: b.dataset.hab }); A().afficher(); });
    const rs = $('#resauver', r); if (rs) rs.onclick = async () => { const res = await A().sauvegarderDossier(true); A().afficher(); if (!res.ok) CE.dialogue('<p>La sauvegarde n\'a pas pu se faire. Préviens ton superviseur.</p>'); };
  };
  const choixHabillage = () => `<section class="carte" style="margin-bottom:18px"><h2>Choisis ton habillage</h2><p>Les règles sont les mêmes, seuls les mots et les couleurs changent. Tu pourras changer plus tard dans « Mon profil ».</p>
    <div class="grille2"><button class="carte" data-hab="neutre" style="text-align:left"><h3>Opérations</h3><p class="aide">Zones, sessions, opérations, insignes. Ambiance agent de sécurité.</p></button>
    <button class="carte" data-hab="foot" style="text-align:left;border-color:#0b7a3b"><h3>Saison</h3><p class="aide">Journées de championnat, entraînements, matchs officiels, trophées. Ambiance foot.</p></button></div></section>`;
  const terrain = () => (S().habillage === 'foot'
    ? `<svg class="terrain" viewBox="0 0 320 200" aria-hidden="true"><rect x="6" y="6" width="308" height="188" rx="6" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2"/><line x1="160" y1="6" x2="160" y2="194" stroke="rgba(255,255,255,.7)" stroke-width="2"/><circle cx="160" cy="100" r="30" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2"/><rect x="6" y="60" width="40" height="80" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2"/><rect x="274" y="60" width="40" height="80" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2"/><circle cx="232" cy="78" r="9" fill="#fff"/><path d="M232 69l3 5-3 4-3-4z M223 78h5M236 78h5" stroke="#0b5d2e" stroke-width="1.4" fill="none"/><path d="M70 150 Q150 60 223 82" fill="none" stroke="#ffe45c" stroke-width="2.5" stroke-dasharray="6 6"/></svg>`
    : `<svg class="terrain" viewBox="0 0 320 200" aria-hidden="true"><defs><linearGradient id="g1" x1="0" x2="1"><stop offset="0" stop-color="#7c9cff"/><stop offset="1" stop-color="#3a63f0"/></linearGradient></defs><rect x="20" y="24" width="280" height="152" rx="10" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.35)"/><rect x="20" y="24" width="280" height="24" rx="10" fill="rgba(255,255,255,.12)"/><circle cx="36" cy="36" r="4" fill="#ff8a80"/><circle cx="50" cy="36" r="4" fill="#ffd36b"/><circle cx="64" cy="36" r="4" fill="#6be3a0"/><text x="36" y="78" fill="#9fe7b8" font-family="Consolas,monospace" font-size="14">$ find . -size 777c</text><text x="36" y="102" fill="#dfe6ee" font-family="Consolas,monospace" font-size="14">./sacs/bleu/chaussette-12</text><text x="36" y="126" fill="#dfe6ee" font-family="Consolas,monospace" font-size="14">$ cat ./sacs/bleu/chau…</text><rect x="36" y="140" width="10" height="16" fill="url(#g1)"/><path d="M250 120l26 10v18c0 14-11 24-26 28-15-4-26-14-26-28v-18z" fill="url(#g1)" opacity=".9"/><path d="m240 146 7 7 13-15" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`);

  /* =================================================================== */
  /* QUESTIONS (rappel, compréhension, quiz, révision, contrôle)         */
  /* =================================================================== */
  /* Rend une question. Une seule tentative : la correction s'affiche ensuite. */
  CE.question = (q, ctx, sId, conteneur, surFin) => {
    const deja = (S().questions[q.id] || { reponses: [] }).reponses.filter((x) => x.ctx === ctx && (ctx !== 'revision' || x.t.slice(0, 10) === CE.jour()));
    const div = document.createElement('div'); div.className = 'question';
    const repondue = deja.length > 0;
    const rendu = () => {
      const rep = (S().questions[q.id] || { reponses: [] }).reponses.filter((x) => x.ctx === ctx && (ctx !== 'revision' || x.t.slice(0, 10) === CE.jour())).pop();
      div.innerHTML = `${ctx === 'revision' ? '<span class="puce warn">Révision</span> ' : ''}<div class="enonce">${CE.md(q.enonce)}</div>
        ${q.type === 'reponse_courte'
          ? `<div class="ligne"><input type="text" autocomplete="off" spellcheck="false" ${rep ? 'disabled' : ''} value="${rep ? esc(rep.r) : ''}" style="max-width:420px" aria-label="Ta réponse"><button class="btn p" ${rep ? 'disabled' : ''}>Valider</button></div>`
          : `<div class="choix">${q.choix.map((ch) => `<button type="button" data-c="${ch.id}" ${rep ? 'disabled' : ''} class="${rep && rep.r === ch.id ? (rep.ok ? 'bon' : 'faux') : ''}">${esc(ch.texte)}</button>`).join('')}</div>`}
        ${rep ? `<div class="msg ${rep.ok ? 'ok' : 'ko'}"><b>${rep.ok ? 'Juste.' : 'Pas cette fois.'}</b> ${CE.md(q.explication)}</div>` : ''}`;
      if (rep) return;
      const envoyer = async (val) => {
        $$('button,input', div).forEach((b) => (b.disabled = true));
        const ok = await CE.verifier(q.validation, q.id, val);
        await A().ajouter('reponse', { s: sId, q: q.id, ok, ctx, r: String(val).slice(0, 200) });
        rendu(); A().majStats(); surFin && surFin(ok);
      };
      if (q.type === 'reponse_courte') {
        const i = $('input', div), b = $('button', div);
        b.onclick = () => { if (i.value.trim()) envoyer(i.value); };
        i.onkeydown = (e) => { if (e.key === 'Enter' && i.value.trim()) envoyer(i.value); };
      } else $$('[data-c]', div).forEach((b) => (b.onclick = () => envoyer(b.dataset.c)));
    };
    rendu(); conteneur.appendChild(div);
    return repondue;
  };

  /* =================================================================== */
  /* NOTION                                                               */
  /* =================================================================== */
  const STYLES = { astuce: 'Astuce', attention: 'Attention', loi: 'Ce que dit la loi', anglais: 'En anglais' };
  CE.blocsNotion = (blocs, module) => blocs.map((b) => {
    if (b.type === 'texte') return CE.md(b.markdown);
    if (b.type === 'commande') return `<div class="bloc-commande"><pre class="code"><code>${esc(b.code)}</code></pre><p class="aide">${esc(b.explication)}</p></div>`;
    if (b.type === 'encadre') return `<div class="encadre ${b.style}"><div class="titre">${STYLES[b.style] || ''}</div>${CE.md(b.markdown)}</div>`;
    if (b.type === 'schema') return `<figure style="margin:0 0 1em"><img src="contenus/modules/${esc(module)}/ressources/${esc(b.fichier)}" alt="${esc(b.alt)}" style="max-width:100%;border-radius:8px;border:1px solid var(--line)"><figcaption class="aide">${esc(b.alt)}</figcaption></figure>`;
    if (b.type === 'video') return `<div class="encadre"><div class="titre">Vidéo</div>${CE.md(b.markdown)}<p><a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">Ouvrir la vidéo</a></p></div>`;
    return '';
  }).join('');

  /* =================================================================== */
  /* EXERCICE                                                             */
  /* =================================================================== */
  CE.exercice = (eId, conteneur, opts = {}) => {
    const info = C().exercices[eId]; const ex = info.e;
    const sId = opts.sId || info.s;
    const div = document.createElement('div'); conteneur.appendChild(div);
    const x = () => S().exos[eId] || { notes: [], paliers: new Set(), tentatives: [], refus: [] };
    if (!S().exos[eId] || !S().exos[eId].ouvert) A().ajouter('exo_ouvert', { s: sId, e: eId });
    A().vif.exoActif = eId;
    const mode = ex.validation.mode;
    const rendu = () => {
      const xx = x(); const fini = !!xx.reussi || (mode === 'parent' && xx.soumis && !(xx.valide && xx.valide.decision === 'a_refaire'));
      const sc = C().seanceParId[info.s];
      const res = (ex.ressources || []).map((r) => `<li><a href="contenus/modules/${esc(sc ? sc.module : 'ZL')}/ressources/${esc(r.fichier)}" data-ressource download>${esc(r.nom)}</a> <span class="aide">${esc(r.description)}</span></li>`).join('');
      div.innerHTML = `<div class="exo">
        <div>
          <div class="exo-tete"><h2 style="margin:0">${esc(ex.titre)}</h2><span class="puce">${'●'.repeat(ex.difficulte)}${'○'.repeat(3 - ex.difficulte)}</span>${ex.duree_estimee_min ? `<span class="puce gris">≈ ${ex.duree_estimee_min} min</span>` : ''}<span class="chrono" data-chrono title="Chronomètre de l'exercice">${fmtChrono(A().cm(eId))}</span></div>
          ${ex.rappel_legal ? `<div class="encadre loi"><div class="titre">Sur quoi ai-je le droit ?</div>${esc(ex.rappel_legal)}</div>` : ''}
          ${CE.md(ex.consigne)}
          ${ex.plateforme ? `<p><a class="btn" href="${esc(ex.plateforme.url)}" target="_blank" rel="noopener noreferrer">Ouvrir ${esc(ex.plateforme.nom)}${ex.plateforme.niveau ? ' · ' + esc(ex.plateforme.niveau) : ''}</a></p>` : ''}
          ${res ? `<ul>${res}</ul>` : ''}
          <div id="rep-${eId}">${reponseHTML(ex, xx, fini)}</div>
          ${xx.reussi && xx.paliers.has(3) ? reexpHTML(eId, xx) : ''}
        </div>
        <div class="pile">
          ${ex.indices.length ? `<div class="carte"><h3>${esc(CE.H('indices'))}</h3><div class="paliers" data-paliers>${paliersHTML(eId)}</div></div>` : ''}
          <div class="carte"><h3>${esc(CE.H('journal'))} de cet exercice</h3>${composeurHTML()}<div class="notes" style="margin-top:12px">${notesHTML(xx.notes)}</div></div>
        </div></div>`;
      brancher();
    };
    const reponseHTML = (ex, xx, fini) => {
      if (mode === 'empreinte') {
        if (xx.reussi) return `<div class="msg ok"><b>Réussi !</b> ${xx.paliers.size ? (xx.paliers.has(3) ? 'Avec la solution guidée : réexplique-la pour gagner tes points.' : 'Avec un indice : 10 points.') : 'Sans indice : 15 points.'}</div>`;
        const faux = xx.tentatives.filter((t) => !t.ok).length;
        return `<div class="carte" style="margin-top:10px"><label class="champ"><span>Ta réponse</span><input type="text" data-rep autocomplete="off" spellcheck="false"></label><div class="ligne"><button class="btn p" data-verif>Vérifier</button>${faux ? `<span class="aide">${faux} essai${faux > 1 ? 's' : ''} faux. Note ce que tu as tenté dans le ${esc(CE.Hmin('journal'))}.</span>` : ''}</div><div data-retour></div></div>`;
      }
      if (mode === 'declaratif') {
        if (xx.reussi) return `<div class="msg ok"><b>Validé !</b> Ta réponse à la question de contrôle confirme ta réussite.</div>`;
        return `<div class="carte" style="margin-top:10px"><p>Quand tu as réussi sur la plateforme, clique ici puis réponds à la question de contrôle.</p><button class="btn p" data-declare>J'ai réussi</button><div data-controle></div></div>`;
      }
      if (mode === 'parent') {
        const v = xx.valide;
        if (v && v.decision === 'valide') return `<div class="msg ok"><b>Validé par ton ${esc(CE.Hmin('parent'))}.</b> ${v.commentaire ? esc(v.commentaire) : ''}</div>`;
        if (xx.soumis && !(v && v.decision === 'a_refaire' && v.t > xx.soumis.t)) return `<div class="msg"><b>Envoyé.</b> Ton ${esc(CE.Hmin('parent'))} le lira au point hebdomadaire.</div><details><summary>Relire ce que j'ai envoyé</summary><div class="citation">${esc(xx.soumis.texte).replace(/\n/g, '<br>')}</div></details>`;
        return `${v && v.decision === 'a_refaire' ? `<div class="msg warn"><b>À reprendre :</b> ${esc(v.commentaire || '')}</div>` : ''}<div class="carte" style="margin-top:10px"><label class="champ"><span>${ex.validation.nature === 'write_up' ? 'Ton write-up' : 'Ta réponse'}</span><textarea data-ouvert rows="10">${xx.soumis ? esc(xx.soumis.texte) : ''}</textarea></label><button class="btn p" data-soumettre>Envoyer à mon ${esc(CE.Hmin('parent'))}</button></div>`;
      }
      return '';
    };
    const reexpHTML = (eId, xx) => {
      const faite = xx.notes.some((n) => n.type === 'reexplication' && S().points.some((p) => p.regle === 'exercice_palier_3_reexplique' && p.reference === eId));
      if (faite) return `<div class="msg ok">Réexplication enregistrée : 5 points.</div>`;
      return `<div class="carte" style="margin-top:12px"><h3>Réexplique avec tes mots</h3><p class="aide">Trois phrases : ce qu'il fallait faire, pourquoi ça marche, et ce que tu referais autrement. C'est ce qui transforme une solution lue en chose apprise.</p><textarea data-reexp rows="5"></textarea><button class="btn p" data-envoyer-reexp style="margin-top:8px">Enregistrer</button></div>`;
    };
    const paliersHTML = (eId) => ex.indices.map((ind) => {
      const xx = x(); const vu = xx.paliers.has(ind.palier);
      if (vu) return `<div class="palier ouvert"><h4><span>Palier ${ind.palier}</span><span class="puce ok">ouvert</span></h4>${CE.md(ind.markdown)}</div>`;
      const cond = CE.conditionsIndice(S(), eId, ind.palier, A().cm(eId));
      if (cond.desactive) return `<div class="palier"><h4><span>Palier ${ind.palier}</span><span class="puce gris">fermé</span></h4><p class="aide">${esc(cond.manque[0])}</p></div>`;
      const lignes = [
        [cond.delaiOk, `${cond.delai} min de recherche${ind.palier === 3 ? ' (ou séance suivante)' : ''}`],
        [cond.nbEssais >= cond.essais, `${cond.essais} essai${cond.essais > 1 ? 's' : ''} noté${cond.essais > 1 ? 's' : ''} (${cond.nbEssais})`],
      ];
      if (ind.conditions.recherches) lignes.push([cond.recherches >= ind.conditions.recherches, `${ind.conditions.recherches} recherche${ind.conditions.recherches > 1 ? 's' : ''} notée${ind.conditions.recherches > 1 ? 's' : ''} (${cond.recherches})`]);
      if (ind.palier > 1) lignes.push([xx.paliers.has(ind.palier - 1), `palier ${ind.palier - 1} ouvert`]);
      return `<div class="palier"><h4><span>Palier ${ind.palier} · ${['', 'une piste', 'la méthode', 'la solution guidée'][ind.palier]}</span><span class="puce ${cond.ok ? 'ok' : 'gris'}">${cond.ok ? 'disponible' : 'verrouillé'}</span></h4>
        <ul class="cond">${lignes.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}">${esc(t)}</li>`).join('')}</ul>
        <button class="btn mini" data-palier="${ind.palier}">Demander le palier ${ind.palier}</button></div>`;
    }).join('');
    const composeurHTML = () => `<div class="pile" data-composeur>
        <div class="ligne" role="radiogroup" aria-label="Type de note"><label><input type="radio" name="t-${eId}" value="essai" checked> Un essai</label><label><input type="radio" name="t-${eId}" value="recherche"> Une recherche</label></div>
        <textarea data-note rows="3" placeholder="Ce que j'ai tapé ou fait, et ce qui s'est passé…"></textarea>
        <div data-rech class="cache grille2" style="gap:8px"><input type="text" data-mots placeholder="Mots-clés tapés"><input type="text" data-source placeholder="Site ou document consulté"><select data-langue aria-label="Langue de la recherche"><option value="fr">Recherche en français</option><option value="en">Recherche en anglais</option></select></div>
        <button class="btn mini" data-ajouter-note>Ajouter au ${esc(CE.Hmin('journal'))}</button><div data-note-retour></div></div>`;
    const notesHTML = (notes) => notes.length ? notes.slice().reverse().map((n) => `<div class="note ${n.valide ? '' : 'signalee'}"><div class="meta"><span>${n.type === 'recherche' ? 'Recherche' + (n.recherche && n.recherche.langue === 'en' ? ' (anglais)' : '') : n.type === 'reexplication' ? 'Réexplication' : 'Essai'} · chrono ${CE.minutes(n.cm)}</span>${n.valide ? '' : '<span>trop courte ou répétée : ne compte pas</span>'}</div>${esc(n.texte)}${n.recherche ? `<div class="aide">Mots-clés : ${esc(n.recherche.mots_cles)} · ${esc(n.recherche.source)}</div>` : ''}</div>`).join('') : '<p class="aide">Aucune note pour l\'instant. Chaque essai noté, même raté, rapproche des indices.</p>';

    const brancher = () => {
      const v = $('[data-verif]', div);
      if (v) {
        const i = $('[data-rep]', div);
        const go = async () => {
          if (!i.value.trim()) return; v.disabled = true;
          const ok = await CE.verifier(ex.validation, eId, i.value);
          await A().ajouter('tentative', { s: sId, e: eId, ok, cm: arrondi(A().cm(eId)) });
          A().majStats();
          if (ok) { rendu(); opts.surChange && opts.surChange(); }
          else { rendu(); const r2 = $('[data-retour]', div); if (r2) r2.innerHTML = `<div class="msg ko">Ce n'est pas ça. Que s'est-il passé ? Note-le dans ton ${esc(CE.Hmin('journal'))} : c'est ce qui débloque les ${esc(CE.Hmin('indices'))}.</div>`; }
        };
        v.onclick = go; i.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      }
      const dcl = $('[data-declare]', div);
      if (dcl) dcl.onclick = () => {
        dcl.disabled = true; const zone = $('[data-controle]', div); const q = ex.validation.question_controle;
        const rendCtl = () => {
          zone.innerHTML = `<div class="question" style="margin-top:12px"><div class="enonce">${CE.md(q.enonce)}</div>${q.type === 'reponse_courte' ? `<div class="ligne"><input type="text" data-ctl autocomplete="off" style="max-width:360px"><button class="btn p" data-ctl-ok>Valider</button></div>` : `<div class="choix">${q.choix.map((c) => `<button data-c="${c.id}">${esc(c.texte)}</button>`).join('')}</div>`}<div data-ctl-retour></div></div>`;
          const envoyer = async (val) => {
            $$('button,input', zone).forEach((b) => (b.disabled = true));
            const ok = await CE.verifier(q.validation, q.id, val);
            const premiere = !((S().questions[q.id] || { reponses: [] }).reponses.length);
            if (premiere) await A().ajouter('reponse', { s: sId, q: q.id, ok, ctx: 'controle', r: String(val).slice(0, 200) });
            await A().ajouter('tentative', { s: sId, e: eId, ok, cm: arrondi(A().cm(eId)), declaratif: true });
            A().majStats();
            if (ok) { rendu(); opts.surChange && opts.surChange(); }
            else { $('[data-ctl-retour]', zone).innerHTML = `<div class="msg ko">Ce n'est pas la bonne réponse. ${CE.md(q.explication)} Relis tes notes puis réessaie.</div><button class="btn mini" data-ctl-re>Réessayer</button>`; $('[data-ctl-re]', zone).onclick = rendCtl; }
          };
          if (q.type === 'reponse_courte') { const i = $('[data-ctl]', zone); $('[data-ctl-ok]', zone).onclick = () => i.value.trim() && envoyer(i.value); }
          else $$('[data-c]', zone).forEach((b) => (b.onclick = () => envoyer(b.dataset.c)));
        };
        rendCtl();
      };
      const sm = $('[data-soumettre]', div);
      if (sm) sm.onclick = async () => {
        const t = $('[data-ouvert]', div).value.trim();
        if (t.length < 40) { CE.dialogue('<p>C\'est un peu court : développe davantage avant d\'envoyer.</p>'); return; }
        sm.disabled = true; await A().ajouter('soumission', { s: sId, e: eId, texte: t, nature: ex.validation.nature || 'exercice_ouvert' }); rendu(); opts.surChange && opts.surChange();
      };
      const re = $('[data-envoyer-reexp]', div);
      if (re) re.onclick = async () => {
        const t = $('[data-reexp]', div).value.trim();
        const nb = (t.match(/[^.!?]+[.!?]+/g) || []).length;
        if (nb < 3 || t.length < 60) { CE.dialogue('<p>Il faut trois vraies phrases (terminées par un point), avec tes mots.</p>'); return; }
        await A().ajouter('note', { s: sId, e: eId, type: 'reexplication', texte: t, cm: arrondi(A().cm(eId)) }); rendu(); A().majStats();
      };
      const radios = $$(`input[name="t-${eId}"]`, div);
      radios.forEach((r) => (r.onchange = () => { $('[data-rech]', div).classList.toggle('cache', r.value !== 'recherche' || !r.checked); $('[data-note]', div).placeholder = r.value === 'recherche' ? 'Ce que j\'ai cherché, et ce que j\'ai trouvé…' : 'Ce que j\'ai tapé ou fait, et ce qui s\'est passé…'; }));
      const an = $('[data-ajouter-note]', div);
      if (an) an.onclick = async () => {
        const type = radios.find((r) => r.checked).value; const texte = $('[data-note]', div).value.trim();
        if (!texte) return;
        const d = { s: sId, e: eId, type, texte, cm: arrondi(A().cm(eId)) };
        if (type === 'recherche') d.recherche = { mots_cles: $('[data-mots]', div).value.trim(), source: $('[data-source]', div).value.trim(), langue: $('[data-langue]', div).value };
        if (type === 'recherche' && !d.recherche.mots_cles) { $('[data-note-retour]', div).innerHTML = '<div class="msg warn">Indique les mots-clés que tu as tapés.</div>'; return; }
        await A().ajouter('note', d);
        const n = S().exos[eId].notes.slice(-1)[0];
        rendu();
        if (!n.valide) $('[data-note-retour]', div).innerHTML = '<div class="msg warn">Note enregistrée, mais trop courte (20 caractères au moins) ou identique à la précédente : elle ne compte pas pour les indices.</div>';
      };
      brancherPaliers();
      $$('[data-ressource]', div).forEach((a) => {
        const url = a.getAttribute('href'); CE._ressources = CE._ressources || {};
        const p = CE._ressources[url] || (CE._ressources[url] = fetch(url, { method: 'HEAD' }).then((r) => r.ok).catch(() => false));
        p.then((ok) => { if (!ok && a.isConnected && a.hasAttribute('href')) { a.removeAttribute('href'); a.insertAdjacentHTML('afterend', ' <span class="puce warn">pas encore disponible : préviens ton superviseur</span>'); } });
      });
    };
    const brancherPaliers = () => {
      $$('[data-palier]', div).forEach((b) => (b.onclick = async () => {
        const p = Number(b.dataset.palier); const cm = A().cm(eId);
        const cond = CE.conditionsIndice(S(), eId, p, cm);
        await A().ajouter('indice_demande', { s: sId, e: eId, palier: p, cm: arrondi(cm), accorde: cond.ok, raison: cond.ok ? null : cond.raison });
        if (!cond.ok) {
          CE.dialogue(`<h2>Pas encore</h2><p>Pour ouvrir le palier ${p}, il te manque :</p><ul>${cond.manque.map((m) => `<li>${esc(m)}</li>`).join('')}</ul><p class="aide">Ton ${esc(CE.Hmin('parent'))} voit les demandes trop tôt. Cherche encore un peu : c'est souvent dans ces minutes-là que ça se débloque.</p>`);
        }
        rendu(); A().majStats();
      }));
    };
    const arrondi = (m) => Math.round(m * 100) / 100;
    let dernierMaj = 0;
    const tic = () => {
      if (!div.isConnected) { document.removeEventListener('ce:tic', tic); return; }
      const ch = $('[data-chrono]', div); if (ch) ch.textContent = fmtChrono(A().cm(eId));
      if (Date.now() - dernierMaj > 15000) { dernierMaj = Date.now(); const p = $('[data-paliers]', div); if (p && !div.contains(document.activeElement)) { p.innerHTML = paliersHTML(eId); brancherPaliers(); } }
    };
    document.addEventListener('ce:tic', tic);
    rendu();
    return div;
  };
  CE.exoTermine = (eId) => {
    const xx = S().exos[eId]; if (!xx) return false;
    const ex = C().exercices[eId].e;
    if (ex.validation.mode === 'parent') return !!xx.soumis;
    return !!xx.reussi;
  };

  /* =================================================================== */
  /* SÉANCE                                                               */
  /* =================================================================== */
  const PHASES = (sc) => ({
    notion: [['rappel', 'Rappel', 5], ['notion', 'Notion', 10], ['pratique', 'Pratique', 25], ['journal', CE.H('journal'), 5]],
    pratique: [['rappel', 'Rappel', 5], ['notion', 'Méthode', 5], ['pratique', 'Pratique', 30], ['journal', CE.H('journal'), 5]],
    quiz: [['rappel', 'Rappel', 5], ['quiz', 'Quiz', 25], ['correction', 'Correction', 10], ['journal', CE.H('journal'), 5]],
    mission: [['consigne', 'Consigne', 5], ['pratique', CE.H('mission'), 35], ['journal', CE.H('journal'), 5]],
    restitution: [['preparation', 'Préparation', 5], ['oral', 'Oral', 15], ['pratique', 'Write-up', 20], ['journal', CE.H('journal'), 5]],
  }[sc.type]);

  CE.vues.seance = async (r) => {
    const s = S(), V = A().vif;
    const pr = CE.prochaine(s);
    /* séance en cours dans le minuteur ? */
    if (V.s && !(s.seances[V.s] && s.seances[V.s].fin) && C().seanceParId[V.s]) return deroule(r, C().seanceParId[V.s]);
    if (pr.o && pr.enCours) return demarrer(r, pr.seance, true);
    if (pr.o) return avantSeance(r, pr);
    if (pr.porte) return portes(r, pr);
    return CE.vues.accueil(r);
  };

  const plafondAtteint = () => {
    const s = S(); const l = CE.lundi(CE.jour()); const sem = CE.semaineDe(CE.jour());
    let plafond = CE.reglage(s, 'plafond_hebdo_min'); if (!plafond && sem && sem.plafond_min) plafond = sem.plafond_min;
    if (!plafond) return null;
    const fait = s.temps.filter((t) => CE.lundi(t.t.slice(0, 10)) === l).reduce((a, t) => a + t.min, 0);
    return fait >= plafond ? { plafond, fait } : null;
  };

  const avantSeance = (r, pr) => {
    const sc = pr.seance; const ph = PHASES(sc);
    const pl = plafondAtteint();
    r.innerHTML = `<div class="phase pile">
      <p class="aide">${esc(nomModule(sc.module))} · ${esc(CE.H('seance'))} n° ${pr.o.n}</p>
      <h1>${esc(sc.titre)}</h1><p>${esc(sc.objectif)}</p>
      <div class="frise" style="--cols:${ph.map((p) => p[2] + 'fr').join(' ')}">${ph.map((p) => `<div class="t"><span>${esc(p[1])}</span><span>${p[2]}′</span></div>`).join('')}</div>
      <p class="aide">Le minuteur tourne du début à la fin. À 40 minutes, il sonne : c'est l'heure du ${esc(CE.Hmin('journal'))}. Si tu dois t'arrêter, rien n'est perdu.</p>
      ${pr.porte ? `<div class="msg warn">${CE.G('seance', 'le', 1)} « ${esc(pr.porte.titre)} » attend ton ${esc(CE.Hmin('parent'))}. Tu peux encore en faire ${pr.restantAuDela} d'avance.</div>` : ''}
      ${pl ? `<div class="msg warn">Plafond de la semaine atteint (${CE.minutes(pl.fait)} sur ${CE.minutes(pl.plafond)}). Reviens lundi, ou fais une révision dans le glossaire.</div>` : `<p><button class="btn p" id="go">C'est parti</button></p>`}
    </div>`;
    const go = $('#go', r); if (go) go.onclick = () => demarrer(r, sc, false);
  };

  const portes = (r, pr) => {
    const sc = C().seanceParId[pr.porte.id];
    r.innerHTML = `<div class="phase pile"><h1>${esc(pr.porte.titre)}</h1>
      <div class="msg warn">${CE.G('seance', 'ce', 1)} se fait avec ton ${esc(CE.Hmin('parent'))}.${sc && sc.porte_parent.raison ? ' ' + esc(sc.porte_parent.raison) : ''}</div>
      ${sc && sc.porte_parent.a_preparer ? `<p><b>Pour le ${esc(CE.Hmin('parent'))} :</b> ${esc(sc.porte_parent.a_preparer)}</p>` : ''}
      <p class="ligne"><button class="btn p" id="ouvrir">${esc(CE.H('parent'))} : ouvrir avec le code</button>${pr.bloque ? `<a class="btn" href="#zone">${esc(CE.H('zone_libre'))}</a>` : ''}</p>
      ${pr.bloque ? `<p class="aide">Tu as fait les ${CE.reglage(S(), 'seances_au_dela_porte')} ${esc(CE.Hmin('seance'))}s d'avance permises. Direction le ${esc(CE.Hmin('zone_libre'))} !</p>` : ''}</div>`;
    $('#ouvrir', r).onclick = async () => { if (await CE.demanderCode()) { await A().ajouter('porte_ouverte', { s: pr.porte.id }); A().afficher(); } };
  };

  const demarrer = async (r, sc, reprise) => {
    const s = S();
    if (sc.porte_parent.requise && !s.porteOuverte.has(sc.id)) return portes(r, { porte: C().ordre.find((o) => o.id === sc.id) });
    await A().ajouter('seance_debut', { s: sc.id, reprise: !!reprise });
    const V = A().vif; V.s = sc.id; V.seanceMin = (S().seances[sc.id] || { temps: 0 }).temps; V.nonEnregistre = 0; V.sonne = V.seanceMin >= 40; A().persisterVif();
    deroule(r, sc);
  };

  const phaseCourante = (sc) => { const fait = (S().seances[sc.id] || { phases: new Set() }).phases; return PHASES(sc).find((p) => !fait.has(p[0])) || null; };
  const finPhase = async (sc, phase) => { await A().enregistrerTemps(); await A().ajouter('phase_fin', { s: sc.id, phase }); window.scrollTo(0, 0); deroule($('#vue'), sc); };

  const deroule = (r, sc) => {
    const ph = PHASES(sc), cour = phaseCourante(sc), fait = (S().seances[sc.id] || { phases: new Set() }).phases;
    r.innerHTML = `<div class="pile">
      <p class="aide">${esc(nomModule(sc.module))} · ${esc(sc.titre)}</p>
      <div class="frise" style="--cols:${ph.map((p) => p[2] + 'fr').join(' ')}">${ph.map((p) => `<div class="t ${fait.has(p[0]) ? 'fait' : cour && cour[0] === p[0] ? 'cours' : ''}"><span>${esc(p[1])}</span><span>${p[2]}′</span></div>`).join('')}</div>
      <div class="minuteur" id="minuteur"><span class="temps" id="m-temps"></span><div class="barre"><i id="m-barre"></i></div><span class="aide" id="m-txt"></span></div>
      <div id="phase"></div></div>`;
    const maj = () => {
      const m = A().vif.seanceMin; const t = $('#m-temps'); if (!t) { document.removeEventListener('ce:tic', maj); return; }
      t.textContent = `${fmtChrono(m)} / 45:00`; $('#m-barre').style.width = Math.min(100, m / 45 * 100) + '%';
      $('#m-txt').textContent = m >= 40 ? `C'est l'heure du ${CE.Hmin('journal')}.` : cour ? `Repère : ${cour[1]} (${cour[2]} min)` : '';
    };
    document.addEventListener('ce:tic', maj); maj();
    A().surSonnerie = () => { const mi = $('#minuteur'); if (mi) { mi.classList.add('sonnerie'); } };
    const zone = $('#phase', r);
    if (!cour) return terminee(zone, sc);
    ({ rappel: phRappel, notion: phNotion, pratique: phPratique, journal: phJournal, quiz: phQuiz, correction: phCorrection, consigne: phConsigne, preparation: phPreparation, oral: phOral }[cour[0]])(zone, sc, cour[0]);
  };

  /* --- Rappel : 2 questions + révisions espacées dues --- */
  const phRappel = (z, sc, ph) => {
    const dues = CE.revisionsDues(S(), CE.jour(), 3).filter((q) => !(sc.rappel || []).some((x) => x.id === q.id));
    const qs = [...(sc.rappel || []).map((q) => [q, 'rappel']), ...dues.map((d) => [C().questions[d.id].q, 'revision'])];
    if (!qs.length) { finPhase(sc, ph); return; }
    z.innerHTML = `<div class="phase"><h2>Rappel</h2><p class="aide">Réponds sans chercher : c'est pour vérifier ce qui est resté. Une question ratée revient dans 3 jours.</p><div id="qs"></div><button class="btn p" id="suite" disabled>Suite</button></div>`;
    const box = $('#qs', z); let restant = 0;
    const verif = () => { $('#suite', z).disabled = restant > 0; };
    qs.forEach(([q, ctx]) => { if (!CE.question(q, ctx, sc.id, box, () => { restant--; verif(); })) restant++; });
    verif(); $('#suite', z).onclick = () => finPhase(sc, ph);
  };

  /* --- Notion (ou rappel de méthode) --- */
  const phNotion = (z, sc, ph) => {
    if (!sc.notion) { finPhase(sc, ph); return; }
    z.innerHTML = `<div class="phase"><h2>${sc.type === 'pratique' ? 'Rappel de méthode' : 'La notion du jour'}</h2>${CE.blocsNotion(sc.notion.blocs, sc.module)}
      ${sc.notion.mots_glossaire.length ? `<p class="aide">Mots ajoutés à ton glossaire : ${sc.notion.mots_glossaire.map((m) => { const g = C().motParId[m]; return g ? `<button type="button" class="mot-en" data-mot="${esc(g.id)}">${esc(g.terme_en)}</button>` : ''; }).join(' ')}</p>` : ''}
      <div id="qc"></div><button class="btn p" id="suite">J'ai compris, à la pratique</button></div>`;
    const b = $('#suite', z); const q = sc.notion.question_comprehension;
    if (q) { b.disabled = !CE.question(q, 'comprehension', sc.id, $('#qc', z), () => { b.disabled = false; }); }
    b.onclick = () => finPhase(sc, ph);
  };

  /* --- Pratique (exercices), aussi pour la mission et le write-up --- */
  const phPratique = (z, sc, ph) => {
    const ids = sc.pratique.exercices.map((e) => e.id);
    const aReprendre = Object.values(S().exos).filter((x) => x.ouvert && !CE.exoTermine(x.id) && x.s !== sc.id && C().exercices[x.id] && !C().exercices[x.id].zl && S().seances[x.s] && S().seances[x.s].fin).map((x) => x.id).slice(-3);
    const tous = [...ids, ...aReprendre];
    if (!tous.length) { finPhase(sc, ph); return; }
    const titre = sc.type === 'mission' ? CE.H('mission') : sc.type === 'restitution' ? 'Write-up' : 'Pratique';
    z.innerHTML = `<div class="pile"><h2>${esc(titre)}</h2>
      <div class="onglets-exo" role="group" aria-label="Exercices">${tous.map((id, i) => `<button data-ex="${id}" aria-pressed="false">${aReprendre.includes(id) ? 'À reprendre : ' : ''}${esc(C().exercices[id].e.titre)}${CE.exoTermine(id) ? ' ✓' : ''}</button>`).join('')}</div>
      <div id="ex"></div>
      <div class="carte ligne" style="justify-content:space-between"><span class="aide" id="p-txt"></span><button class="btn p" id="suite">Passer au ${esc(CE.Hmin('journal'))}</button></div></div>`;
    const ouvrir = (id) => { $$('[data-ex]', z).forEach((b) => b.setAttribute('aria-pressed', b.dataset.ex === id)); const ex = $('#ex', z); ex.innerHTML = ''; CE.exercice(id, ex, { sId: sc.id, surChange: majBas }); };
    const majBas = () => {
      const finis = ids.filter(CE.exoTermine).length; const m = A().vif.seanceMin;
      const ok = finis === ids.length || m >= 40;
      $('#suite', z).disabled = !ok;
      $('#p-txt', z).textContent = ok ? (finis === ids.length ? 'Tout est fait. Bravo !' : 'Un exercice non terminé reprendra à la séance suivante, avec son chrono et ses notes.') : `${finis}/${ids.length} terminé${finis > 1 ? 's' : ''}. Le ${CE.Hmin('journal')} s'ouvre quand tout est fait ou à 40 minutes.`;
      $$('[data-ex]', z).forEach((b) => { const t = C().exercices[b.dataset.ex].e.titre; b.textContent = (aReprendre.includes(b.dataset.ex) ? 'À reprendre : ' : '') + t + (CE.exoTermine(b.dataset.ex) ? ' ✓' : ''); });
    };
    $$('[data-ex]', z).forEach((b) => (b.onclick = () => ouvrir(b.dataset.ex)));
    ouvrir(tous.find((id) => !CE.exoTermine(id)) || tous[0]);
    majBas();
    const t = () => { if (!$('#suite', z)) { document.removeEventListener('ce:tic', t); return; } if (Math.floor(A().vif.seanceMin * 60) % 15 === 0) majBas(); };
    document.addEventListener('ce:tic', t);
    $('#suite', z).onclick = () => { A().vif.exoActif = null; finPhase(sc, ph); };
  };

  /* --- Quiz --- */
  const phQuiz = (z, sc, ph) => {
    z.innerHTML = `<div class="phase"><h2>Quiz</h2><p class="aide">${sc.quiz.length} questions, une seule réponse chacune. L'explication s'affiche après. 80 % ou plus : +10 points.</p><div id="qs"></div><button class="btn p" id="suite" disabled>Voir mon résultat</button></div>`;
    let restant = 0; const b = $('#suite', z);
    sc.quiz.forEach((q) => { if (!CE.question(q, 'quiz', sc.id, $('#qs', z), () => { restant--; b.disabled = restant > 0; })) restant++; });
    b.disabled = restant > 0; b.onclick = () => finPhase(sc, ph);
  };
  const phCorrection = (z, sc, ph) => {
    const res = S().quizResultats[sc.id];
    const ratees = sc.quiz.filter((q) => { const r = (S().questions[q.id] || { reponses: [] }).reponses.find((x) => x.ctx === 'quiz'); return r && !r.ok; }).slice(0, 2);
    z.innerHTML = `<div class="phase"><h2>Correction</h2>
      <div class="msg ${res && res.pc >= 0.8 ? 'ok' : res && res.pc >= 0.5 ? '' : 'warn'}"><b>${res ? Math.round(res.pc * 100) : 0} %</b> (${res ? res.bons : 0} sur ${res ? res.total : 0}). ${res && res.pc >= 0.8 ? '+10 points de bonus.' : 'Les questions ratées reviendront en révision.'}</div>
      ${ratees.length ? `<p>Réexplique avec tes mots ${ratees.length > 1 ? 'ces deux questions ratées' : 'cette question ratée'} : pourquoi la bonne réponse est la bonne.</p>${ratees.map((q) => `<div class="question"><div class="enonce">${CE.md(q.enonce)}</div><div class="aide">${CE.md(q.explication)}</div><textarea data-q="${q.id}" rows="3" placeholder="Avec mes mots…"></textarea></div>`).join('')}` : '<p>Aucune question ratée : rien à réexpliquer.</p>'}
      <button class="btn p" id="suite">Suite</button></div>`;
    $('#suite', z).onclick = async () => {
      const tx = $$('textarea[data-q]', z);
      if (tx.some((t) => t.value.trim().length < 40)) { CE.dialogue('<p>Chaque réexplication doit faire au moins une vraie phrase (40 caractères).</p>'); return; }
      for (const t of tx) await A().ajouter('note', { s: sc.id, e: null, q: t.dataset.q, type: 'reexplication', texte: t.value.trim() });
      finPhase(sc, ph);
    };
  };

  /* --- Mission : consigne et grille --- */
  const phConsigne = (z, sc, ph) => {
    const g = C().regles.grilles.D1;
    z.innerHTML = `<div class="phase"><h2>${esc(CE.H('mission'))} : la consigne</h2><p>${esc(sc.objectif)}</p>
      <div class="encadre attention"><div class="titre">Règles ${CE.G('mission', 'du')}</div>Pas de solution guidée (palier 3). Le palier 2 n'arrive qu'à 30 minutes, et il compte dans la note. ${CE.G('mission', 'le', 1)} peut déborder sur ${CE.G('seance', 'un')} de plus, pas davantage.</div>
      <h3>Comment tu seras noté (grille D1, sur ${g.sur})</h3>
      <table><tbody>${Object.entries(g.criteres).map(([k, v]) => `<tr><td>${esc({ resultat: 'Résultat : les épreuves validées', methode: 'Méthode : ton journal montre ce que tu as essayé et cherché', explication: 'Explication : à l\'oral, avec tes mots', autonomie: 'Autonomie : sans indice, c\'est le maximum', vocabulaire: 'Vocabulaire : 3 mots du glossaire, dont un en anglais' }[k] || k)}</td><td class="n">${v}</td></tr>`).join('')}</tbody></table>
      <p class="aide">${g.seuil} sur 20 ou plus : ${CE.G('module', 'le')} est validé${CE.E('module')}.</p>
      <button class="btn p" id="suite">C'est parti</button></div>`;
    $('#suite', z).onclick = () => finPhase(sc, ph);
  };

  /* --- Restitution : préparation, oral avec le parent --- */
  const phPreparation = (z, sc, ph) => {
    z.innerHTML = `<div class="phase"><h2>Préparation</h2><p>${esc(sc.restitution.consigne_eleve)}</p>
      ${[1, 2, 3].map((i) => `<label class="champ"><span>Point-clé ${i}</span><input type="text" data-pk maxlength="200"></label>`).join('')}
      <button class="btn p" id="suite">Je suis prêt</button></div>`;
    $('#suite', z).onclick = async () => {
      const v = $$('[data-pk]', z).map((i) => i.value.trim());
      if (v.some((x) => x.length < 10)) { CE.dialogue('<p>Écris tes trois points-clés (une courte phrase chacun).</p>'); return; }
      await A().ajouter('note', { s: sc.id, e: null, type: 'fiche_recherche', texte: `Points-clés : 1) ${v[0]} 2) ${v[1]} 3) ${v[2]}` });
      finPhase(sc, ph);
    };
  };
  const phOral = (z, sc, ph) => {
    z.innerHTML = `<div class="phase"><h2>${esc(CE.H('restitution'))}</h2><p>Ferme l'écran ou retourne-toi : tu présentes ta méthode à l'oral pendant 5 minutes, sans lire. Ensuite ton ${esc(CE.Hmin('parent'))} prend la main sur ce PC.</p><button class="btn p" id="ouvrir">${esc(CE.H('parent'))} : ouvrir la grille</button></div>`;
    $('#ouvrir', z).onclick = async () => { if (await CE.demanderCode()) CE.grilleD1(z, sc, () => finPhase(sc, ph)); };
  };

  /* --- Journal de fin de séance --- */
  const phJournal = (z, sc, ph) => {
    const q = sc.journal.questions;
    z.innerHTML = `<div class="phase"><h2>${esc(CE.H('journal'))}</h2><p class="aide">Une phrase au moins pour chaque question. C'est la matière première de tes write-ups.</p>
      ${q.map((t, i) => `<label class="champ"><span>${esc(t)}</span><textarea data-j="${i}" rows="3"></textarea></label>`).join('')}
      <button class="btn ok" id="fin">Terminer ${CE.G('seance', 'le')}</button></div>`;
    $('#fin', z).onclick = async () => {
      const v = $$('[data-j]', z).map((t) => t.value.trim());
      if (v.some((x) => x.length < 15)) { CE.dialogue('<p>Écris au moins une vraie phrase pour chaque question.</p>'); return; }
      const sauvegarde = A().sauvegarderDossier(true); /* pendant le clic : l'autorisation peut être demandée */
      await A().ajouter('journal_seance', { s: sc.id, fait: v[0], bloque: v[1] || '', appris: v[2] || '' });
      await A().enregistrerTemps();
      await A().ajouter('phase_fin', { s: sc.id, phase: ph });
      await A().ajouter('seance_fin', { s: sc.id, complete: true });
      const V = A().vif; V.s = null; V.seanceMin = 0; V.sonne = false; V.exoActif = null; A().persisterVif();
      await sauvegarde; A().sauvegarderDossier(false);
      A().majStats(); window.scrollTo(0, 0); terminee($('#vue'), sc);
    };
  };

  const terminee = (z, sc) => {
    const st = S().seances[sc.id]; const debut = st.debuts[0];
    const gagnes = S().points.filter((p) => p.horodatage >= debut);
    const total = gagnes.reduce((a, p) => a + p.points, 0);
    const LIB = { seance_complete: 'Les 4 temps remplis', exercice_sans_indice: 'Exercice sans indice', exercice_palier_1_ou_2: 'Exercice avec indice', exercice_palier_3_reexplique: 'Solution réexpliquée', bonus_perseverance: 'Bonus persévérance', revision_espacee: 'Révision réussie', quiz_80: 'Quiz à 80 % ou plus', semaine_bouclee: 'Semaine bouclée', write_up: 'Write-up validé', restitution: CE.H('restitution'), mission_module: CE.H('mission') + ' validé' + CE.E('mission'), defi_zone_libre: 'Défi ' + CE.Hmin('zone_libre') };
    const pr = CE.prochaine(S());
    z.innerHTML = `<div class="phase pile"><h1>${esc(CE.H('seance'))} terminé${CE.E('seance')} !</h1>
      <div class="carte"><div class="chiffre">+${total} points</div><table style="margin-top:10px"><tbody>${gagnes.map((p) => `<tr><td>${esc(LIB[p.regle] || p.regle)}</td><td class="n">+${p.points}</td></tr>`).join('')}</tbody></table></div>
      ${A().sauvegardeARefaire ? `<div class="msg warn">La sauvegarde dans le dossier Drive n'a pas pu se faire. <button class="btn mini" id="resauver">Réessayer</button></div>` : ''}
      ${pr.o ? `<p>Prochaine : <b>${esc(pr.o.titre)}</b>${CE.contenus.mode === 'reel' && pr.o.semaine ? ` (semaine cible du ${CE.dateTexte(pr.o.semaine)})` : ''}.</p>` : ''}
      <p class="ligne"><a class="btn p" href="#accueil">Retour à l'accueil</a></p></div>`;
    const rs = $('#resauver', z); if (rs) rs.onclick = async () => { await A().sauvegarderDossier(true); terminee(z, sc); };
  };

  /* =================================================================== */
  /* JOURNAL DE RECHERCHE                                                 */
  /* =================================================================== */
  CE.vues.journal = (r) => {
    const s = S();
    const groupes = {};
    s.notes.forEach((n) => { const k = n.e || n.s; (groupes[k] = groupes[k] || []).push(n); });
    const journaux = s.journaux.slice().reverse();
    r.innerHTML = `<div class="pile"><h1>${esc(CE.H('journal'))}</h1>
      <div class="carte"><h3>Nouvelle fiche de recherche</h3><p class="aide">Une question qui te trotte dans la tête ? Note ce que tu as cherché, où, et ce que tu as trouvé.</p>
        <label class="champ"><span>Ma question</span><input type="text" id="fq"></label><label class="champ"><span>Mots-clés et sites</span><input type="text" id="fm"></label><label class="champ"><span>Ce que j'ai trouvé</span><textarea id="ft" rows="3"></textarea></label><button class="btn p" id="fok">Enregistrer</button></div>
      <h2>Par exercice</h2>
      ${Object.keys(groupes).length ? Object.entries(groupes).reverse().map(([k, ns]) => `<details class="carte"><summary><b>${esc((C().exercices[k] && C().exercices[k].e.titre) || (C().seanceParId[k] && C().seanceParId[k].titre) || k)}</b> <span class="aide">· ${ns.length} note${ns.length > 1 ? 's' : ''}</span></summary><div class="notes" style="margin-top:10px;max-height:none">${ns.map((n) => `<div class="note ${n.valide ? '' : 'signalee'}"><div class="meta"><span>${esc(n.type)} · ${CE.dateTexte(n.t.slice(0, 10))} ${CE.heureTexte(n.t)}</span></div>${esc(n.texte)}${n.recherche ? `<div class="aide">${esc(n.recherche.mots_cles)} · ${esc(n.recherche.source)} · ${n.recherche.langue}</div>` : ''}</div>`).join('')}</div></details>`).join('') : '<p class="aide">Ton journal est vide pour l\'instant.</p>'}
      <h2>Fins de ${esc(CE.Hmin('seance'))}</h2>
      ${journaux.length ? journaux.map((j) => `<div class="carte"><p class="aide">${esc((C().seanceParId[j.s] || {}).titre || j.s)} · ${CE.dateTexte(j.t.slice(0, 10))}</p><p><b>Fait :</b> ${esc(j.fait)}</p><p><b>Bloqué :</b> ${esc(j.bloque)}</p><p><b>Appris :</b> ${esc(j.appris)}</p></div>`).join('') : '<p class="aide">Rien encore.</p>'}</div>`;
    $('#fok', r).onclick = async () => {
      const q = $('#fq', r).value.trim(), m = $('#fm', r).value.trim(), t = $('#ft', r).value.trim();
      if (!q || !t) return;
      const sId = A().vif.s || (Object.values(S().seances).filter((x) => x.fin).sort((a, b) => b.fin.localeCompare(a.fin))[0] || {}).id || C().ordre[0].id;
      await A().ajouter('note', { s: sId, e: null, type: 'fiche_recherche', texte: `Question : ${q}\nTrouvé : ${t}`, recherche: { mots_cles: m || '-', source: m || '-', langue: /[a-z]+ [a-z]+/i.test(m) && !/[éèàùç]/.test(m) ? 'en' : 'fr' } });
      CE.vues.journal(r);
    };
  };

  /* =================================================================== */
  /* GLOSSAIRE                                                            */
  /* =================================================================== */
  CE.vues.glossaire = (r) => {
    const s = S(); const pr = CE.prochaine(s); const modCourant = pr.seance ? pr.seance.module : null;
    const vus = new Set(); Object.keys(s.seances).forEach((id) => { const sc = C().seanceParId[id]; if (sc && sc.notion) sc.notion.mots_glossaire.forEach((m) => vus.add(m)); });
    const mots = C().glossaire.filter((g) => vus.has(g.id) || (s.seances[g.seance] && s.seances[g.seance].fin)).sort((a, b) => (b.module === modCourant) - (a.module === modCourant) || a.terme_en.localeCompare(b.terme_en));
    const maitrise = (id) => ((s.cartes[id] || { su: [] }).su.length >= 3);
    r.innerHTML = `<div class="pile"><h1>Glossaire</h1><p class="aide">Retourne la carte, puis dis honnêtement si tu savais. Un mot est maîtrisé après 3 « Je savais » donnés trois jours différents. ${Object.values(s.cartes).filter((c) => c.su.length >= 3).length} maîtrisé${Object.values(s.cartes).filter((c) => c.su.length >= 3).length > 1 ? 's' : ''} sur 100 pour l'insigne Polyglotte.</p>
      <input type="text" id="cherche" placeholder="Chercher un mot (anglais ou français)" style="max-width:420px">
      ${mots.length ? `<div class="cartes" id="cartes">${mots.map((g) => `<div class="carte-mot" data-id="${esc(g.id)}" data-txt="${esc((g.terme_en + ' ' + g.terme_fr).toLowerCase())}"><div class="f"><div class="face"><div><span class="puce ${maitrise(g.id) ? 'ok' : 'gris'}">${maitrise(g.id) ? 'maîtrisé' : esc(g.module)}</span></div><div class="en">${esc(g.terme_en)}</div><button class="btn mini" data-retourner>Retourner</button></div><div class="face dos"><div><b>${esc(g.terme_fr)}</b><p style="font-size:14px;margin:.3em 0">${esc(g.definition)}</p><p class="aide" style="font-size:13px"><i>${esc(g.exemple)}</i></p></div><div class="ligne"><button class="btn mini ok" data-su="1">Je savais</button><button class="btn mini" data-su="0">Pas encore</button></div></div></div></div>`).join('')}</div>` : `<p class="aide">Les mots arrivent avec les notions de tes ${esc(CE.Hmin('seance'))}s.</p>`}</div>`;
    $$('[data-retourner]', r).forEach((b) => (b.onclick = () => b.closest('.carte-mot').classList.add('retournee')));
    $$('[data-su]', r).forEach((b) => (b.onclick = async () => { const c = b.closest('.carte-mot'); await A().ajouter('carte', { mot: c.dataset.id, su: b.dataset.su === '1' }); c.classList.remove('retournee'); A().majStats(); }));
    $('#cherche', r).oninput = (e) => { const q = e.target.value.toLowerCase(); $$('.carte-mot', r).forEach((c) => c.classList.toggle('cache', !c.dataset.txt.includes(q))); };
  };

  /* =================================================================== */
  /* CARTE DES MODULES                                                    */
  /* =================================================================== */
  CE.vues.carte = (r) => {
    const s = S(), c = C();
    const mods = [...new Set(c.ordre.map((o) => o.module))];
    const pr = CE.prochaine(s); const courant = pr.o ? pr.o.module : null;
    r.innerHTML = `<div class="pile"><h1>La carte</h1>
      <p class="aide">${c.mode === 'reel' ? `${CE.rythme(s).faites} ${esc(CE.Hmin('seance'))}s fait${CE.E('seance')}s sur ${c.ordre.length}.` : 'Mode essai.'} Un carré vert = ${CE.G('seance', 'un')} fait${CE.E('seance')} ; cerclé d'orange = avec ton ${esc(CE.Hmin('parent'))}.</p>
      <div class="modules">${mods.map((m) => {
        const os = c.ordre.filter((o) => o.module === m); const faites = os.filter((o) => s.seances[o.id] && s.seances[o.id].fin).length;
        const valide = !!s.modulesValides[m]; const cours = !valide && (faites > 0 || m === courant);
        const titre = (c.modules[m] && c.modules[m].titre) || (m === 'BR' ? 'Pause brevet' : m === 'BI' ? 'Bilan de l\'année' : os[0].titre);
        return `<div class="module ${valide ? 'valide' : cours ? 'cours' : ''}"><div class="num">${esc(m)}</div><div><b>${esc(titre)}</b>${s.habillage === 'foot' && c.modules[m] && c.modules[m].habillage_foot ? ` <span class="aide">· ${esc(c.modules[m].habillage_foot.nom_journee)}</span>` : ''}
          <div class="points-seances">${os.map((o) => `<i class="${s.seances[o.id] && s.seances[o.id].fin ? 'f' : pr.o && pr.o.id === o.id ? 'c' : ''} ${o.porte ? 'p' : ''}" title="${esc(o.n + '. ' + o.titre)}"></i>`).join('')}</div></div>
          <span class="puce ${valide ? 'ok' : cours ? '' : 'gris'}">${valide ? 'validé' : cours ? 'en cours' : 'verrouillé'} · ${faites}/${os.length}</span></div>`;
      }).join('')}</div></div>`;
  };

  /* =================================================================== */
  /* ZONE LIBRE                                                           */
  /* =================================================================== */
  CE.vues.zone = (r) => {
    const s = S(), c = C();
    const id = (location.hash.match(/^#zone-(ZL-\d{3}-E\d+)$/) || [])[1];
    const dispo = c.zoneLibre.filter((d) => !d.accessible_apres || (s.seances[d.accessible_apres] && s.seances[d.accessible_apres].fin));
    if (id && c.exercices[id]) {
      A().vif.zl = true;
      r.innerHTML = `<p><a href="#zone">← ${esc(CE.H('zone_libre'))}</a></p><div id="zx"></div><p class="aide">Pour gagner les 10 points d'un défi, il faut au moins une note dans le ${esc(CE.Hmin('journal'))} du défi.</p>`;
      CE.exercice(id, $('#zx', r), { sId: id.slice(0, 6) });
      return;
    }
    r.innerHTML = `<div class="pile"><h1>${esc(CE.H('zone_libre'))}</h1><p>Des défis hors programme : ils rapportent des points sans faire avancer le programme. Chronomètre et ${esc(CE.Hmin('indices'))} fonctionnent comme d'habitude.</p>
      ${dispo.length ? `<div class="grille2">${dispo.map((d) => `<a class="carte" href="#zone-${esc(d.id)}" style="text-decoration:none;color:inherit"><h3>${esc(d.titre)} ${CE.exoTermine(d.id) ? '<span class="puce ok">réussi</span>' : ''}</h3><p class="aide">${'●'.repeat(d.difficulte)}${'○'.repeat(3 - d.difficulte)} · ≈ ${d.duree_estimee_min || 10} min</p></a>`).join('')}</div>` : `<p class="aide">Aucun défi ouvert pour l'instant : ils se débloquent au fil des ${esc(CE.Hmin('seance'))}s.</p>`}</div>`;
  };

  /* =================================================================== */
  /* PROFIL                                                               */
  /* =================================================================== */
  CE.vues.profil = async (r) => {
    const s = S(); const der = await A().base.lireVif('derniereSauvegarde');
    r.innerHTML = `<div class="pile" style="max-width:720px"><h1>Mon profil</h1>
      <div class="carte"><h3>${esc(s.prenom)}</h3><p>${s.total} points · ${s.badges.length} ${esc(CE.Hmin('badges'))}</p></div>
      ${choixHabillage().replace('Choisis ton habillage', 'Habillage : ' + (s.habillage === 'foot' ? 'Saison' : 'Opérations'))}
      <div class="carte"><h3>Sauvegarde</h3><p class="aide">${der ? 'Dernière sauvegarde automatique : ' + CE.dateTexte(der.slice(0, 10)) + ' à ' + CE.heureTexte(der) : 'Pas encore de sauvegarde automatique : ton superviseur choisit le dossier dans son espace.'}</p></div>
      <div class="carte"><h3>Défi bonus : l'application elle-même</h3><p>Tu apprends la sécurité : tôt ou tard, tu te demanderas si on peut tricher ici. Les réponses ne sont pas dans le code (seulement leur empreinte), et chaque action est enchaînée à la précédente par une empreinte. Si tu trouves une faille, <b>ne l'utilise pas : viens l'expliquer</b>. Une faille bien expliquée vaut un vrai défi, avec ses points.</p></div></div>`;
    $$('[data-hab]', r).forEach((b) => (b.onclick = async () => { await A().ajouter('habillage', { choix: b.dataset.hab }); A().afficher(); }));
  };
})(window.CE);
