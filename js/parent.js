/* Cyber Elyes : espace parent (superviseur / coach) */
'use strict';
(function (CE) {
  const { $, $$, esc } = CE;
  const A = () => CE.app, S = () => CE.app.S, C = () => CE.contenus;
  const pc = (x) => (x === null || x === undefined ? '–' : Math.round(x * 100) + ' %');

  /* =================================================================== */
  /* EXPORT : format de exemple-journal-export.json, enrichi (version 2)  */
  /* =================================================================== */
  const noteExport = (n) => {
    const o = { id: 'n-' + String(n.n).padStart(4, '0'), horodatage: n.t, seance: n.s, exercice: n.e || null, type: n.type, texte: n.texte };
    if (n.recherche) o.recherche = { mots_cles: n.recherche.mots_cles || '-', source: n.recherche.source || '-', langue: n.recherche.langue === 'en' ? 'en' : 'fr' };
    if (typeof n.cm === 'number') o.chrono_min = Math.round(n.cm * 10) / 10;
    if (n.e && !n.valide) o.signalee = true;
    return o;
  };
  CE.construireExport = async (s, evts, periode, complet) => {
    const dans = (t) => !periode || (t.slice(0, 10) >= periode.debut && t.slice(0, 10) <= periode.fin);
    const notes = s.notes.filter((n) => dans(n.t)).map(noteExport);
    s.journaux.filter((j) => dans(j.t)).forEach((j) => {
      [['bilan_fait', j.fait], ['bilan_bloque', j.bloque], ['bilan_appris', j.appris]].forEach(([type, texte]) => texte && notes.push({ id: `j-${j.t}-${type}`, horodatage: j.t, seance: j.s, exercice: null, type, texte }));
    });
    Object.values(s.soumissions).filter((x) => dans(x.t)).forEach((x) => notes.push({ id: `r-${x.e}`, horodatage: x.t, seance: x.s, exercice: x.e, type: 'reponse_ouverte', texte: x.texte }));
    notes.sort((a, b) => a.horodatage.localeCompare(b.horodatage));
    const chaine = await CE.Base.verifierChaine(evts);
    let bilan;
    if (periode) {
      const st = CE.statsSemaine(s, evts, CE.lundi(periode.debut));
      bilan = {
        seances_prevues: st.cible, seances_faites: st.faites, seances: st.seancesFaites.map((x) => ({ ...x, temps: Math.round(x.temps * 10) / 10 })), temps_reel_min: Math.round(st.temps),
        exercices_reussis: st.exosReussis.length, exercices_sans_indice: st.sansIndice, exercices: st.exosReussis,
        indices_accordes: st.indicesAccordes, indices_refuses: st.indicesRefuses, refus: st.refus.map((r) => ({ horodatage: r.t, exercice: r.e, palier: r.palier, chrono_min: r.cm, raison: r.raison })),
        temps_moyen_avant_premier_indice_min: st.moyAvantIndice === null ? null : Math.round(st.moyAvantIndice * 10) / 10,
        quiz: st.quiz.map((q) => ({ seance: q.s, bons: q.bons, total: q.total, pourcentage: Math.round(q.pc * 100) })),
        taux_bonnes_reponses: st.tauxReponses === null ? null : Math.round(st.tauxReponses * 100), notions_en_difficulte: st.difficiles,
        alertes: st.alertes, questions_a_poser: st.aPoser, points_semaine: st.points,
      };
    }
    const ry = CE.rythme(s);
    const o = {
      type_fichier: 'journal', version: 2, application: 'Cyber Elyes ' + CE.VERSION, mode: C().mode, eleve: s.prenom, genere_le: CE.horodatage(),
      ...(periode ? { periode } : {}),
      bilan: { ...(bilan || {}), total_points: s.total, niveau: CE.niveau(s.total).niveau, seances_faites_total: ry.faites, retard: C().mode === 'reel' ? ry.retard : null, avance: C().mode === 'reel' ? ry.avance : null, badges: s.badges.map((b) => b.id), modules_valides: Object.keys(s.modulesValides), validations_en_attente: CE.enAttente(s).validations.length },
      integrite: { nb_evenements: evts.length, empreinte_finale: evts.length ? evts[evts.length - 1].h : CE.GENESE, chaine_intacte: chaine === -1, anomalies: s.anomalies.slice() },
      notes,
      evenements_points: s.points.filter((p) => dans(p.horodatage)).map((p) => ({ horodatage: p.horodatage, regle: p.regle, points: p.points, reference: p.reference })),
    };
    if (complet !== false) o.registre = evts.map((e) => ({ n: e.n, t: e.t, k: e.k, d: e.d, h: e.h }));
    return o;
  };

  CE.resumeTexte = (st, s) => {
    const L = [];
    const titre = (id) => (C().seanceParId[id] || {}).titre || (C().exercices[id] || { e: {} }).e.titre || id;
    L.push(`CYBER ELYES : bilan de la semaine du ${CE.dateTexte(st.lundi)} au ${CE.dateTexte(st.fin)} (${C().mode === 'essai' ? 'mode essai' : 'programme réel'})`);
    L.push('');
    L.push(`Séances : ${st.faites} faites${C().mode === 'reel' ? ` pour ${st.cible} prévues` : ''} · temps réel ${CE.minutes(st.temps)} · ${st.points} points gagnés (total ${s.total}, niveau ${CE.niveau(s.total).niveau}).`);
    st.seancesFaites.forEach((x) => L.push(`  - ${x.id} ${x.titre || ''} (${CE.minutes(x.temps)}, le ${CE.dateTexte(x.fin.slice(0, 10))})`));
    L.push(`Exercices réussis : ${st.exosReussis.length} dont ${st.sansIndice} sans indice. Indices : ${st.indicesAccordes} accordés, ${st.indicesRefuses} refusés.`);
    L.push(`Temps moyen de recherche avant le premier indice : ${st.moyAvantIndice === null ? 'aucun indice cette semaine' : CE.minutes(st.moyAvantIndice)}.`);
    st.refus.forEach((r) => L.push(`  - Indice refusé : ${r.e} palier ${r.palier} à ${CE.minutes(r.cm)} (${r.raison === 'delai' ? 'trop tôt' : 'notes manquantes'})`));
    L.push(`Quiz : ${st.quiz.length ? st.quiz.map((q) => `${q.s} ${Math.round(q.pc * 100)} %`).join(', ') : 'aucun'} · bonnes réponses aux questions : ${pc(st.tauxReponses)} sur ${st.nbReponses}.`);
    if (st.difficiles.length) L.push(`Notions en difficulté : ${st.difficiles.map((d) => `${d.notion} (${d.ko} raté${d.ko > 1 ? 's' : ''}, ${d.ok} réussi${d.ok > 1 ? 's' : ''})`).join(', ')}.`);
    L.push('');
    L.push('Alertes : ' + (st.alertes.length ? '' : 'aucune.'));
    st.alertes.forEach((a) => L.push('  - ' + a));
    if (s.anomalies.length) { L.push('Contrôles anti-triche :'); s.anomalies.forEach((a) => L.push('  - ' + a)); }
    L.push('');
    L.push('Extraits du journal :');
    st.journaux.slice(-3).forEach((j) => L.push(`  [${j.s}] Fait : ${j.fait} / Bloqué : ${j.bloque} / Appris : ${j.appris}`));
    st.notes.filter((n) => n.e).slice(-6).forEach((n) => L.push(`  [${n.e}, ${n.type}${n.valide ? '' : ', signalée'}] ${n.texte}`));
    L.push('');
    L.push('Questions à poser à Elyes :');
    st.aPoser.forEach((q) => L.push(`  - ${q.question}\n    Réponse attendue : ${q.reponse_attendue}${q.signe_d_alerte ? `\n    Signe d'alerte : ${q.signe_d_alerte}` : ''}`));
    const att = CE.enAttente(s);
    if (att.validations.length) { L.push(''); L.push(`À valider : ${att.validations.map((v) => titre(v.e)).join(', ')}.`); }
    return L.join('\n');
  };

  /* =================================================================== */
  /* GRILLE D1 (restitution de mission)                                   */
  /* =================================================================== */
  CE.grilleD1 = (z, sc, apres) => {
    const g = C().regles.grilles.D1, mod = C().modules[sc.module];
    const mission = mod ? C().seanceParId[mod.mission] : null;
    const exos = mission ? mission.pratique.exercices : [];
    const valides = exos.filter((e) => { const x = S().exos[e.id]; return x && (e.validation.mode === 'parent' ? x.valide && x.valide.decision === 'valide' : x.reussi); });
    const enAttente = exos.filter((e) => e.validation.mode === 'parent' && S().exos[e.id] && S().exos[e.id].soumis && !(S().exos[e.id].valide));
    const resultat = exos.length ? Math.round(g.criteres.resultat * valides.length / exos.length * 2) / 2 : 0;
    const maxPalier = Math.max(0, ...exos.map((e) => Math.max(0, ...((S().exos[e.id] || { paliers: new Set() }).paliers))));
    const autonomie = [3, 2, 1, 0][maxPalier];
    z.innerHTML = `<div class="pile" style="max-width:900px"><h2>${esc(CE.H('restitution'))} : votre écran</h2>
      <p class="aide">Elyes vient de présenter. Posez les 3 questions, une par une, avec la relance si besoin. La réponse attendue est écrite en mots simples.</p>
      ${sc.restitution.questions.map((q, i) => `<div class="question"><div class="enonce">${i + 1}. ${esc(q.question)}</div><p><b>Réponse attendue :</b> ${esc(q.reponse_attendue)}</p>${q.relance ? `<p><b>Relance :</b> ${esc(q.relance)}</p>` : ''}${q.signe_d_alerte ? `<p class="aide"><b>Signe d'alerte :</b> ${esc(q.signe_d_alerte)}</p>` : ''}</div>`).join('')}
      ${enAttente.length ? `<div class="msg warn">À valider d'abord dans votre espace (onglet « À valider ») : ${enAttente.map((e) => esc(e.titre)).join(', ')}. Le résultat ci-dessous en tiendra compte.</div>` : ''}
      <h3>Grille D1 (sur ${g.sur}, validé à ${g.seuil})</h3>
      <div class="scroll"><table class="grille-eval"><thead><tr><th>Critère</th><th>Ce que vous observez</th><th class="n">Note</th></tr></thead><tbody>
        <tr><td>Résultat (${g.criteres.resultat})</td><td>Épreuves validées : ${valides.length} sur ${exos.length} (calculé)</td><td class="n"><input type="number" data-c="resultat" min="0" max="${g.criteres.resultat}" step="0.5" value="${resultat}"></td></tr>
        <tr><td>Méthode (${g.criteres.methode})</td><td>Le journal montre ce qu'il a essayé, dans quel ordre, et ce qu'il a cherché. <a href="#journal" target="_blank">Ouvrir le journal</a></td><td class="n"><input type="number" data-c="methode" min="0" max="${g.criteres.methode}" step="0.5"></td></tr>
        <tr><td>Explication (${g.criteres.explication})</td><td>Il explique avec ses mots et tient bon à la relance.</td><td class="n"><input type="number" data-c="explication" min="0" max="${g.criteres.explication}" step="0.5"></td></tr>
        <tr><td>Autonomie (${g.criteres.autonomie})</td><td>Indice le plus haut utilisé : ${maxPalier ? 'palier ' + maxPalier : 'aucun'} (calculé)</td><td class="n"><input type="number" data-c="autonomie" min="0" max="${g.criteres.autonomie}" step="0.5" value="${autonomie}"></td></tr>
        <tr><td>Vocabulaire (${g.criteres.vocabulaire})</td><td>3 mots du glossaire bien employés, dont un en anglais.</td><td class="n"><input type="number" data-c="vocabulaire" min="0" max="${g.criteres.vocabulaire}" step="0.5"></td></tr>
      </tbody><tfoot><tr><th colspan="2">Total</th><th class="n" id="tot">–</th></tr></tfoot></table></div>
      <label class="champ"><span>Commentaire (facultatif)</span><textarea id="com" rows="2"></textarea></label>
      <div id="verdict"></div><button class="btn p" id="enr">Enregistrer la note</button></div>`;
    const calc = () => {
      let t = 0, complet = true;
      $$('[data-c]', z).forEach((i) => { const v = parseFloat(i.value); const max = g.criteres[i.dataset.c]; if (isNaN(v)) complet = false; else t += Math.max(0, Math.min(max, v)); });
      $('#tot', z).textContent = complet ? `${t} / ${g.sur}` : '–';
      $('#verdict', z).innerHTML = complet ? `<div class="msg ${t >= g.seuil ? 'ok' : t >= 10 ? 'warn' : 'ko'}">${t >= g.seuil ? 'Module validé : le suivant s\'ouvre.' : t >= 10 ? 'Validé avec une séance de reprise ciblée sur le critère le plus faible.' : 'Non validé : deux séances de révision, puis une variante de la mission.'}</div>` : '';
      return complet ? t : null;
    };
    $$('[data-c]', z).forEach((i) => (i.oninput = calc)); calc();
    $('#enr', z).onclick = async () => {
      const t = calc(); if (t === null) { CE.dialogue('<p>Remplissez les cinq critères.</p>'); return; }
      const notes = Object.fromEntries($$('[data-c]', z).map((i) => [i.dataset.c, parseFloat(i.value)]));
      const faible = Object.entries(notes).sort((a, b) => a[1] / g.criteres[a[0]] - b[1] / g.criteres[b[0]])[0][0];
      await A().ajouter('restitution_notee', { s: sc.id, module: sc.module, grille: 'D1', notes, total: t, sansIndice: maxPalier === 0, critere_faible: faible, commentaire: $('#com', z).value.trim(), resultat: t >= g.seuil ? 'valide' : t >= 10 ? 'valide_reprise' : 'a_rejouer' });
      A().parentJusqua = 0; apres();
    };
  };

  /* =================================================================== */
  /* ESPACE PARENT                                                        */
  /* =================================================================== */
  const SOUS = [['semaine', 'Semaine'], ['valider', 'À valider'], ['grilles', 'Grilles'], ['reglages', 'Réglages'], ['sauvegarde', 'Sauvegarde'], ['integrite', 'Intégrité']];
  CE.vues.parent = async (r) => {
    if (!A().parentOuvert()) {
      r.innerHTML = `<form class="carte" style="max-width:460px;margin:30px auto" id="f"><h1>Espace ${esc(CE.Hmin('parent'))}</h1><label class="champ"><span>Code</span><input type="password" id="code" autocomplete="off" required></label><button class="btn p">Ouvrir</button><p class="aide" style="margin-top:12px">L'espace se referme tout seul après 15 minutes.</p></form>`;
      $('#code', r).focus();
      $('#f', r).onsubmit = async (e) => { e.preventDefault(); if (await A().verifierCode($('#code', r).value)) A().afficher(); };
      return;
    }
    A().parentJusqua = Date.now() + 15 * 60000;
    const sous = (location.hash.split('-')[1]) || 'semaine';
    const att = CE.enAttente(S());
    r.innerHTML = `<div class="parent-haut"><h1 style="margin:0">Espace ${esc(CE.Hmin('parent'))}</h1><div class="ligne"><span class="puce ${C().mode === 'essai' ? 'warn' : 'ok'}">${C().mode === 'essai' ? 'mode essai' : 'programme réel'}</span><button class="btn mini" id="verrou">Verrouiller</button></div></div>
      <div class="onglets-exo">${SOUS.map(([id, t]) => `<a class="btn mini ${id === sous ? 'p' : ''}" href="#parent-${id}">${t}${id === 'valider' && (att.validations.length + att.portes.length) ? ` (${att.validations.length + att.portes.length})` : ''}</a>`).join('')}</div><div id="pz"></div>`;
    $('#verrou', r).onclick = () => { A().parentJusqua = 0; location.hash = '#accueil'; };
    await ({ semaine: vSemaine, valider: vValider, grilles: vGrilles, reglages: vReglages, sauvegarde: vSauvegarde, integrite: vIntegrite }[sous] || vSemaine)($('#pz', r));
  };

  /* --- Semaine --- */
  const vSemaine = (z) => {
    const s = S(); const l = A().semaineVue || CE.lundi(CE.jour());
    const st = CE.statsSemaine(s, A().base.evts, l);
    const att = CE.enAttente(s);
    const titre = (id) => (C().exercices[id] || { e: {} }).e.titre || id;
    z.innerHTML = `<div class="ligne" style="justify-content:space-between;margin-bottom:12px"><div class="ligne"><button class="btn mini" id="prec" aria-label="Semaine précédente">←</button><b>Semaine du ${CE.dateTexte(st.lundi)} au ${CE.dateTexte(st.fin)}</b><button class="btn mini" id="suiv" aria-label="Semaine suivante">→</button></div>
        <div class="ligne"><button class="btn p" id="exp">Exporter le bilan</button><button class="btn" id="copier">Copier le résumé</button></div></div>
      <div class="kpis">
        <div class="kpi"><div class="l">Séances</div><div class="chiffre">${st.faites}${C().mode === 'reel' ? `<span style="font-size:18px"> / ${st.cible}</span>` : ''}</div><div class="s">${C().mode === 'reel' ? 'faites / prévues' : 'faites'}</div></div>
        <div class="kpi"><div class="l">Temps réel</div><div class="chiffre">${CE.minutes(st.temps)}</div><div class="s">mesuré par l'application</div></div>
        <div class="kpi"><div class="l">Exercices réussis</div><div class="chiffre">${st.exosReussis.length}</div><div class="s">dont ${st.sansIndice} sans indice</div></div>
        <div class="kpi"><div class="l">Indices</div><div class="chiffre">${st.indicesAccordes}</div><div class="s">accordés · ${st.indicesRefuses} refusé${st.indicesRefuses > 1 ? 's' : ''}</div></div>
        <div class="kpi"><div class="l">Avant le 1er indice</div><div class="chiffre">${st.moyAvantIndice === null ? '–' : CE.minutes(st.moyAvantIndice)}</div><div class="s">temps moyen de recherche (persévérance)</div></div>
        <div class="kpi"><div class="l">Quiz et questions</div><div class="chiffre">${pc(st.tauxReponses)}</div><div class="s">${st.nbReponses} réponse${st.nbReponses > 1 ? 's' : ''}${st.quiz.length ? ' · ' + st.quiz.map((q) => q.s + ' ' + Math.round(q.pc * 100) + ' %').join(', ') : ''}</div></div>
      </div>
      <div class="grille2">
        <section class="carte"><h2>Alertes</h2>${st.alertes.length || s.anomalies.length ? `<ul>${st.alertes.map((a) => `<li>${esc(a)}</li>`).join('')}${s.anomalies.length ? `<li><a href="#parent-integrite">${s.anomalies.length} anomalie${s.anomalies.length > 1 ? 's' : ''} à regarder</a></li>` : ''}</ul>` : '<p class="aide">Aucune alerte.</p>'}
          ${att.portes.length || att.validations.length ? `<p><a class="btn mini" href="#parent-valider">${att.portes.length ? att.portes.length + ' porte en attente' : ''}${att.portes.length && att.validations.length ? ' · ' : ''}${att.validations.length ? att.validations.length + ' à valider' : ''}</a></p>` : ''}</section>
        <section class="carte"><h2>Questions à poser</h2>${st.aPoser.length ? st.aPoser.map((q) => `<div style="margin-bottom:12px"><b>${esc(q.question)}</b><br><span class="aide">Réponse attendue :</span> ${esc(q.reponse_attendue)}${q.relance ? `<br><span class="aide">Relance :</span> ${esc(q.relance)}` : ''}${q.signe_d_alerte ? `<br><span class="aide">Signe d'alerte :</span> ${esc(q.signe_d_alerte)}` : ''}</div>`).join('') : '<p class="aide">Elles apparaissent quand des séances sont faites dans la semaine.</p>'}</section>
        <section class="carte"><h2>Notions en difficulté</h2>${st.difficiles.length ? `<ul>${st.difficiles.map((d) => `<li><b>${esc(d.notion)}</b> : ${d.ko} raté${d.ko > 1 ? 's' : ''}, ${d.ok} réussi${d.ok > 1 ? 's' : ''}</li>`).join('')}</ul>` : '<p class="aide">Rien à signaler.</p>'}</section>
        <section class="carte"><h2>Séances de la semaine</h2>${st.seancesFaites.length ? `<table><tbody>${st.seancesFaites.map((x) => `<tr><td>${esc(x.id)}</td><td>${esc(x.titre || '')}</td><td class="n nowrap">${CE.minutes(x.temps)}</td></tr>`).join('')}</tbody></table>` : '<p class="aide">Aucune.</p>'}
          ${st.refus.length ? `<h3 style="margin-top:14px">Indices refusés</h3><ul>${st.refus.map((r) => `<li>${esc(titre(r.e))}, palier ${r.palier}, à ${CE.minutes(r.cm)} : ${r.raison === 'delai' ? 'demandé trop tôt' : 'notes de journal manquantes'}</li>`).join('')}</ul>` : ''}</section>
      </div>
      <section class="carte" style="margin-top:16px"><h2>Extraits du journal</h2>
        ${st.journaux.length ? st.journaux.slice(-3).reverse().map((j) => `<div class="citation"><span class="aide">${esc(j.s)} · ${CE.dateTexte(j.t.slice(0, 10))}</span><br><b>Fait :</b> ${esc(j.fait)}<br><b>Bloqué :</b> ${esc(j.bloque)}<br><b>Appris :</b> ${esc(j.appris)}</div>`).join('') : ''}
        ${st.notes.filter((n) => n.e).slice(-8).reverse().map((n) => `<div class="citation"><span class="aide">${esc(titre(n.e))} · ${esc(n.type)}${n.recherche ? ` (${n.recherche.langue})` : ''} · chrono ${CE.minutes(n.cm)}${n.valide ? '' : ' · <b style="color:var(--warn)">signalée</b>'}</span><br>${esc(n.texte)}</div>`).join('') || (st.journaux.length ? '' : '<p class="aide">Rien cette semaine.</p>')}</section>`;
    $('#prec', z).onclick = () => { A().semaineVue = CE.ajouterJours(l, -7); vSemaine(z); };
    $('#suiv', z).onclick = () => { A().semaineVue = CE.ajouterJours(l, 7); vSemaine(z); };
    $('#exp', z).onclick = async () => {
      const periode = { debut: st.lundi, fin: st.fin };
      await A().ajouter('export', { periode, n: A().base.evts.length, empreinte: A().base.dernierH });
      const o = await CE.construireExport(S(), A().base.evts, periode, true);
      const txt = CE.resumeTexte(CE.statsSemaine(S(), A().base.evts, st.lundi), S());
      CE.telecharger(`cyber-elyes-bilan-${st.lundi}.json`, JSON.stringify(o, null, 1));
      setTimeout(() => CE.telecharger(`cyber-elyes-bilan-${st.lundi}.txt`, txt, 'text/plain;charset=utf-8'), 400);
      CE.dialogue(`<h2>Bilan exporté</h2><p>Deux fichiers sont dans votre dossier Téléchargements :</p><ul><li><b>cyber-elyes-bilan-${st.lundi}.json</b> : à joindre (ou coller) dans votre point hebdomadaire avec Claude ;</li><li><b>cyber-elyes-bilan-${st.lundi}.txt</b> : le résumé lisible.</li></ul><p class="aide">Gardez les fichiers JSON d'une semaine sur l'autre : ils servent de témoins pour repérer une réécriture de l'historique.</p>`);
    };
    $('#copier', z).onclick = async () => {
      const txt = CE.resumeTexte(st, S());
      try { await navigator.clipboard.writeText(txt); CE.dialogue('<p>Résumé copié : collez-le où vous voulez.</p>'); }
      catch (e) { CE.dialogue(`<p>Copie impossible ici. Sélectionnez le texte :</p><textarea rows="12" style="font-size:13px">${esc(txt)}</textarea>`); }
    };
  };

  /* --- À valider : portes, exercices ouverts, write-ups --- */
  const vValider = (z) => {
    const s = S(), att = CE.enAttente(s);
    const faits = Object.values(s.validations).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 10);
    z.innerHTML = `<div class="pile">
      <section class="carte"><h2>Portes</h2>${att.portes.length ? att.portes.map((p) => { const sc = C().seanceParId[p.id]; return `<div class="ligne" style="justify-content:space-between"><div><b>${esc(p.titre)}</b> (n° ${p.n})<br><span class="aide">${sc ? esc(sc.porte_parent.raison || '') + ' ' + esc(sc.porte_parent.a_preparer || '') : 'Contenu pas encore produit.'}</span></div>${sc ? `<button class="btn p" data-porte="${esc(p.id)}">Ouvrir la porte</button>` : ''}</div>`; }).join('') : '<p class="aide">Aucune porte en attente. Une porte s\'ouvre de préférence avec Elyes à côté de vous, au moment de faire la séance.</p>'}</section>
      <section class="carte"><h2>Réponses à valider</h2>${att.validations.length ? att.validations.map((v) => `<div class="question" data-v="${esc(v.e)}"><div class="enonce">${esc(v.info.e.titre)} <span class="puce">${v.nature === 'write_up' ? 'write-up' : 'exercice ouvert'}</span></div><p class="aide"><b>Ce que vous devez voir :</b> ${esc(v.info.e.validation.consigne_parent)}</p><div class="citation">${esc(v.texte).replace(/\n/g, '<br>')}</div><label class="champ"><span>Commentaire pour Elyes</span><input type="text" data-com></label><div class="ligne"><button class="btn ok" data-dec="valide">Valider</button><button class="btn" data-dec="a_refaire">À reprendre</button></div></div>`).join('') : '<p class="aide">Rien à valider.</p>'}</section>
      ${faits.length ? `<section class="carte"><h2>Déjà traité</h2><table><tbody>${faits.map((v) => `<tr><td>${esc((C().exercices[v.e] || { e: {} }).e.titre || v.e)}</td><td>${v.decision === 'valide' ? '<span class="puce ok">validé</span>' : '<span class="puce warn">à reprendre</span>'}</td><td class="aide">${CE.dateTexte(v.t.slice(0, 10))}</td></tr>`).join('')}</tbody></table></section>` : ''}</div>`;
    $$('[data-porte]', z).forEach((b) => (b.onclick = async () => { await A().ajouter('porte_ouverte', { s: b.dataset.porte }); vValider(z); }));
    $$('[data-dec]', z).forEach((b) => (b.onclick = async () => {
      const bloc = b.closest('[data-v]'); const e = bloc.dataset.v; const v = att.validations.find((x) => x.e === e);
      await A().ajouter('validation_parent', { e, decision: b.dataset.dec, commentaire: $('[data-com]', bloc).value.trim(), nature: v.nature });
      vValider(z);
    }));
  };

  /* --- Grilles D1 (historique), D2, D3 --- */
  const vGrilles = (z) => {
    const s = S(), R = C().regles.grilles;
    const rest = Object.values(s.restitutions);
    const d3 = critD3(s);
    z.innerHTML = `<div class="pile">
      <section class="carte"><h2>D1 · Restitutions notées</h2><p class="aide">La grille D1 s'ouvre pendant la séance de restitution, sur le PC d'Elyes, avec votre code.</p>
        ${rest.length ? `<table><thead><tr><th>Séance</th><th>Date</th><th class="n">Note</th><th>Résultat</th><th>Critère le plus faible</th></tr></thead><tbody>${rest.map((x) => `<tr><td>${esc(x.s)}</td><td>${CE.dateTexte(x.t.slice(0, 10))}</td><td class="n">${x.total}/20</td><td>${esc({ valide: 'validé', valide_reprise: 'validé + reprise', a_rejouer: 'à rejouer' }[x.resultat] || '')}</td><td>${esc(x.critere_faible || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="aide">Aucune pour l\'instant.</p>'}</section>
      <section class="carte"><h2>D2 · Mission Maison (fin d'année 1)</h2>
        <p class="aide">Trois fautes éliminatoires se reprennent avant toute note.</p>
        ${R.D2.eliminatoires.map((e, i) => `<label class="ligne"><input type="checkbox" data-elim="${i}"> ${esc(e)}</label>`).join('')}
        <table class="grille-eval" style="margin-top:10px"><tbody>${Object.entries(R.D2.criteres).map(([k, v]) => `<tr><td>${esc({ inventaire_schema: '1. Inventaire et schéma du réseau', capture: '2. Capture réseau commentée', programme: '3. Programme Python', audit: '4. Audit de sécurité de la famille', presentation_writeups: '5. Présentation et 3 write-ups' }[k] || k)}</td><td class="n"><input type="number" data-d2="${k}" min="0" max="${v}" step="0.5"> / ${v}</td></tr>`).join('')}</tbody></table>
        <button class="btn p" id="d2">Enregistrer la grille D2</button>
        ${s.grilles.filter((g) => g.grille === 'D2').map((g) => `<p class="aide">${CE.dateTexte(g.t.slice(0, 10))} : ${g.total}/20, ${esc(g.resultat)}</p>`).join('')}</section>
      <section class="carte"><h2>D3 · Passage en année 2</h2>
        <table><tbody>${d3.auto.map((c) => `<tr><td>${esc(c.l)}</td><td>${esc(c.v)}</td><td>${c.ok ? '<span class="puce ok">atteint</span>' : '<span class="puce gris">pas encore</span>'}</td></tr>`).join('')}
        <tr><td>OverTheWire Bandit niveau 15 (rejoué devant vous en 30 min)</td><td colspan="2"><label class="ligne"><input type="checkbox" id="d3b"> vérifié</label></td></tr>
        <tr><td>Charte familiale : aucun manquement</td><td colspan="2"><label class="ligne"><input type="checkbox" id="d3c" checked> respectée</label></td></tr></tbody></table>
        <button class="btn p" id="d3">Enregistrer la décision D3</button>
        ${s.grilles.filter((g) => g.grille === 'D3').map((g) => `<p class="aide">${CE.dateTexte(g.t.slice(0, 10))} : ${esc(g.resultat)}</p>`).join('')}</section></div>`;
    $('#d2', z).onclick = async () => {
      const notes = Object.fromEntries($$('[data-d2]', z).map((i) => [i.dataset.d2, parseFloat(i.value)]));
      if (Object.values(notes).some(isNaN)) { CE.dialogue('<p>Notez les cinq livrables.</p>'); return; }
      const elim = $$('[data-elim]', z).filter((i) => i.checked).map((i) => R.D2.eliminatoires[Number(i.dataset.elim)]);
      const total = Object.values(notes).reduce((a, b) => a + b, 0);
      await A().ajouter('grille', { grille: 'D2', notes, eliminatoires: elim, total, resultat: elim.length ? 'à reprendre (faute éliminatoire)' : total >= R.D2.seuil ? 'validé' : 'non validé' });
      vGrilles(z);
    };
    $('#d3', z).onclick = async () => {
      const auto = critD3(S()); const bandit = $('#d3b', z).checked, charte = $('#d3c', z).checked;
      const manquants = auto.auto.filter((c) => !c.ok).length + (bandit ? 0 : 1);
      const resultat = !charte ? 'suspendu (charte)' : manquants === 0 ? 'passage' : manquants <= 2 ? 'passage avec un mois de rattrapage' : 'non validé';
      await A().ajouter('grille', { grille: 'D3', criteres: auto.auto.map((c) => ({ critere: c.l, valeur: c.v, ok: c.ok })), bandit, charte, resultat });
      vGrilles(z);
    };
  };
  const critD3 = (s) => {
    const R = C().regles.grilles.D3;
    const faites = C().ordre.filter((o) => s.seances[o.id] && s.seances[o.id].fin).length;
    const missions = R.missions_requises.filter((m) => s.modulesValides[m]);
    const quiz = Object.values(s.quizResultats); const moy = quiz.length ? quiz.reduce((a, q) => a + q.pc, 0) / quiz.length : 0;
    const pers = Object.values(s.exos).filter((x) => x.premierIndiceCm !== null && R.modules_perseverance.some((m) => x.id.startsWith(m + '-')));
    const moyP = pers.length ? pers.reduce((a, x) => a + x.premierIndiceCm, 0) / pers.length : null;
    const d2 = s.grilles.filter((g) => g.grille === 'D2').pop();
    return { auto: [
      { l: `Séances faites (au moins ${R.seances_min} sur ${R.seances_total})`, v: `${faites}`, ok: faites >= R.seances_min },
      { l: 'Missions M0 à M8 validées', v: `${missions.length} sur ${R.missions_requises.length}`, ok: missions.length === R.missions_requises.length },
      { l: `Moyenne des quiz (au moins ${R.quiz_moyenne_min * 100} %)`, v: quiz.length ? Math.round(moy * 100) + ' %' : '–', ok: quiz.length > 0 && moy >= R.quiz_moyenne_min },
      { l: `Persévérance sur M8 et M9 (au moins ${R.perseverance_min_moyenne} min avant le 1er indice)`, v: moyP === null ? 'aucun indice' : CE.minutes(moyP), ok: moyP === null ? pers.length === 0 && faites >= R.seances_min : moyP >= R.perseverance_min_moyenne },
      { l: `Mission Maison (au moins ${R.projet_min}/20)`, v: d2 ? `${d2.total}/20` : '–', ok: !!d2 && d2.total >= R.projet_min && !d2.eliminatoires.length },
    ] };
  };

  /* --- Réglages --- */
  const vReglages = (z) => {
    const s = S(), RP = C().regles.reglages_parent;
    const champ = (cle, lib, unite) => { const b = RP[cle]; return `<label class="champ"><span>${lib} <span class="aide">(par défaut ${b.defaut === null ? 'aucun' : b.defaut}${unite || ''}, de ${b.min} à ${b.max})</span></span><input type="number" data-r="${cle}" min="${b.min}" max="${b.max}" value="${CE.reglage(s, cle) ?? ''}" style="max-width:160px"></label>`; };
    const l = CE.lundi(CE.jour()), l2 = CE.ajouterJours(l, 7);
    const mods = Object.keys(C().modules);
    z.innerHTML = `<div class="grille2">
      <section class="carte"><h2>Indices</h2>${champ('palier1_delai_min', 'Délai du palier 1', ' min')}${champ('palier2_delai_min', 'Délai du palier 2', ' min')}${champ('palier3_delai_min', 'Délai du palier 3', ' min')}${champ('palier1_essais', 'Essais notés exigés pour le palier 1')}
        <p class="aide">Dans les missions, le palier 2 reste à 30 minutes au moins, et le palier 3 est toujours fermé.</p>
        <h3>Palier 3 désactivé pour un module</h3>${mods.map((m) => `<label class="ligne"><input type="checkbox" data-p3="${m}" ${s.reglages['palier3_desactive_' + m] ? 'checked' : ''}> ${esc(m)} · ${esc(C().modules[m].titre)}</label>`).join('')}</section>
      <section class="carte"><h2>Rythme</h2>${champ('seances_au_dela_porte', 'Séances permises au-delà d\'une porte')}${champ('plafond_hebdo_min', 'Plafond hebdomadaire', ' min ; vide = aucun')}
        <p class="aide">Pendant la pause brevet, le plafond de 60 minutes s'applique tout seul.</p>
        <h3>Semaine allégée</h3><p class="aide">Brevet blanc, contrôle, maladie : le rythme cible de la semaine passe à zéro, aucune série n'est cassée.</p>
        <label class="ligne"><input type="checkbox" data-all="${l}" ${s.allegees.has(l) ? 'checked' : ''}> Cette semaine (du ${CE.dateTexte(l)})</label>
        <label class="ligne"><input type="checkbox" data-all="${l2}" ${s.allegees.has(l2) ? 'checked' : ''}> La semaine prochaine (du ${CE.dateTexte(l2)})</label></section>
      <section class="carte"><h2>Code superviseur</h2><label class="champ"><span>Nouveau code (8 caractères au moins)</span><input type="password" id="nc1" autocomplete="new-password"></label><label class="champ"><span>Encore une fois</span><input type="password" id="nc2" autocomplete="new-password"></label><button class="btn" id="chg">Changer le code</button></section>
      <section class="carte"><h2>Mode</h2><p>Mode actuel : <b>${C().mode === 'essai' ? 'essai (démonstration)' : 'programme réel'}</b>. Les deux modes ont des données séparées : passer de l'un à l'autre n'efface rien.</p>
        <button class="btn" id="mode">Passer en mode ${C().mode === 'essai' ? 'réel' : 'essai'}</button>
        ${C().mode === 'essai' ? '<p style="margin-top:12px"><button class="btn" id="raz">Effacer les données du mode essai</button></p>' : ''}</section></div>
      <p><button class="btn p" id="enr">Enregistrer les réglages</button></p>`;
    $('#enr', z).onclick = async () => {
      for (const i of $$('[data-r]', z)) {
        const cle = i.dataset.r, b = RP[cle]; let v = i.value === '' ? null : Math.max(b.min, Math.min(b.max, Number(i.value)));
        if (v === 0 && cle === 'plafond_hebdo_min') v = null;
        if (v !== CE.reglage(S(), cle)) await A().ajouter('reglage', { cle, valeur: v });
      }
      for (const c of $$('[data-p3]', z)) if (!!S().reglages['palier3_desactive_' + c.dataset.p3] !== c.checked) await A().ajouter('reglage', { cle: 'palier3_desactive_' + c.dataset.p3, valeur: c.checked });
      for (const c of $$('[data-all]', z)) if (S().allegees.has(c.dataset.all) !== c.checked) await A().ajouter('semaine_allegee', { lundi: c.dataset.all, active: c.checked });
      CE.dialogue('<p>Réglages enregistrés.</p>'); vReglages(z);
    };
    $('#chg', z).onclick = async () => {
      const a = $('#nc1', z).value, b = $('#nc2', z).value;
      if (a.length < 8 || a !== b) { CE.dialogue('<p>Les deux codes doivent être identiques et faire 8 caractères au moins.</p>'); return; }
      const sel = CE.hasard(16), iter = 210000; await A().ajouter('parent_code', { sel, iter, hash: await CE.deriverCode(a, sel, iter) });
      CE.dialogue('<p>Code changé.</p>'); vReglages(z);
    };
    $('#mode', z).onclick = async () => {
      const ok = await CE.dialogue(`<p>Passer en mode ${C().mode === 'essai' ? 'réel' : 'essai'} ? L'application va se recharger.</p>`, [{ t: 'Annuler', v: false }, { t: 'Changer', v: true, p: true }]);
      if (ok) { CE.choisirMode(C().mode === 'essai' ? 'reel' : 'essai'); location.hash = ''; location.reload(); }
    };
    const raz = $('#raz', z);
    if (raz) raz.onclick = async () => {
      const ok = await CE.dialogue('<p>Effacer toutes les données du mode essai ? Le programme réel n\'est pas touché. Cette action ne peut pas être annulée.</p>', [{ t: 'Annuler', v: false }, { t: 'Effacer', v: true, p: true }]);
      if (!ok) return;
      const code = S().parentCode, prenom = S().prenom;
      await A().base.toutEffacer(); await A().base.ajouter('installation', { prenom, mode: 'essai', version: CE.VERSION }); await A().base.ajouter('parent_code', code);
      A().vif = { s: null, seanceMin: 0, nonEnregistre: 0, exos: {}, exoActif: null, sonne: false }; A().recalculer(); A().afficher();
    };
  };

  /* --- Sauvegarde --- */
  const vSauvegarde = async (z) => {
    const dossier = await A().base.lireVif('dossier'); const der = await A().base.lireVif('derniereSauvegarde');
    z.innerHTML = `<div class="grille2">
      <section class="carte"><h2>Sauvegarde automatique (Google Drive)</h2>
        ${A().dossierPossible() ? `<p>À la fin de chaque séance, l'application écrit un fichier dans le dossier choisi. Choisissez le dossier <b>synchronisé par Google Drive</b> sur ce PC (par exemple « Google Drive &gt; Mon Drive &gt; Cyber Elyes sauvegardes »).</p>
        <p>Dossier : <b>${dossier ? esc(dossier.name) : 'aucun'}</b>${der ? `<br><span class="aide">Dernière sauvegarde : ${CE.dateTexte(der.slice(0, 10))} à ${CE.heureTexte(der)}</span>` : ''}</p>
        <p class="ligne"><button class="btn p" id="choisir">${dossier ? 'Changer de dossier' : 'Choisir le dossier'}</button>${dossier ? '<button class="btn" id="maint">Sauvegarder maintenant</button>' : ''}</p>
        <p class="aide">Edge peut demander « Autoriser les modifications ». Cochez « Autoriser à chaque visite » si la case est proposée.</p>`
          : '<p class="msg warn">Ce navigateur ne permet pas d\'écrire dans un dossier. Utilisez Microsoft Edge ou Google Chrome, ou le téléchargement manuel ci-contre.</p>'}</section>
      <section class="carte"><h2>Sauvegarde manuelle</h2><p>Télécharge un fichier complet (tout l'historique). À ranger dans votre Drive.</p><button class="btn" id="tel">Télécharger une sauvegarde</button>
        <h3 style="margin-top:18px">Restaurer</h3><p class="aide">Après un nettoyage du navigateur ou un changement de PC : choisissez le dernier fichier de sauvegarde. Sa chaîne d'empreintes est vérifiée avant import.</p><input type="file" id="fichier" accept=".json,application/json"></section></div>`;
    const ch = $('#choisir', z);
    if (ch) ch.onclick = async () => {
      try { const h = await window.showDirectoryPicker({ id: 'cyber-elyes', mode: 'readwrite' }); await A().base.ecrireVif('dossier', h); const r = await A().sauvegarderDossier(true); CE.dialogue(r.ok ? '<p>Dossier choisi, première sauvegarde faite.</p>' : `<p>Dossier choisi, mais l'écriture a échoué (${esc(r.raison)}).</p>`); vSauvegarde(z); }
      catch (e) { if (e.name !== 'AbortError') CE.dialogue(`<p>Impossible d'utiliser ce dossier : ${esc(e.message)}</p>`); }
    };
    const m = $('#maint', z); if (m) m.onclick = async () => { const r = await A().sauvegarderDossier(true); CE.dialogue(r.ok ? '<p>Sauvegarde faite.</p>' : `<p>Échec : ${esc(r.raison)}</p>`); vSauvegarde(z); };
    $('#tel', z).onclick = async () => { const o = await A().sauvegardeObjet(); CE.telecharger(A().nomSauvegarde(), JSON.stringify(o, null, 1)); };
    $('#fichier', z).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      let o; try { o = JSON.parse(await f.text()); } catch (er) { CE.dialogue('<p>Ce fichier n\'est pas une sauvegarde lisible.</p>'); return; }
      if (!o.registre || !Array.isArray(o.registre)) { CE.dialogue('<p>Ce fichier ne contient pas de registre : ce n\'est pas une sauvegarde complète.</p>'); return; }
      if (o.mode && o.mode !== C().mode) { CE.dialogue(`<p>Cette sauvegarde vient du mode ${esc(o.mode)}. Passez d'abord dans ce mode (onglet Réglages).</p>`); return; }
      const casse = await CE.Base.verifierChaine(o.registre);
      if (casse !== -1) { CE.dialogue(`<h2>Sauvegarde refusée</h2><p>La chaîne d'empreintes est cassée à l'événement n° ${casse + 1} : le fichier a été modifié à la main. Gardez-le et montrez-le au point hebdomadaire.</p>`); return; }
      const ok = await CE.dialogue(`<p>Restaurer ${o.registre.length} événements (sauvegarde du ${esc((o.genere_le || '').slice(0, 10))}) ? Les données actuelles de ce mode (${A().base.evts.length} événements) seront remplacées.</p>`, [{ t: 'Annuler', v: false }, { t: 'Restaurer', v: true, p: true }]);
      if (!ok) return;
      await A().base.remplacer(o.registre); A().recalculer(); CE.dialogue('<p>Restauration faite.</p>'); A().afficher();
    };
  };

  /* --- Intégrité --- */
  const vIntegrite = async (z) => {
    const evts = A().base.evts; const casse = await CE.Base.verifierChaine(evts); const s = S();
    const recompte = CE.calculer(evts).total;
    z.innerHTML = `<div class="pile" style="max-width:860px">
      <section class="carte"><h2>Chaîne d'empreintes</h2>${casse === -1 ? `<div class="msg ok">Intacte : ${evts.length} événements, chacun scellé au précédent.</div>` : `<div class="msg ko">Cassée à l'événement n° ${evts[casse].n} : l'historique a été modifié en dehors de l'application.</div>`}
        <p class="aide">Empreinte finale : <code>${esc(evts.length ? evts[evts.length - 1].h.slice(0, 16) : '–')}…</code>. Elle figure dans chaque export : si un export ultérieur ne la contient plus au même rang, l'historique a été réécrit.</p>
        <p>Points recalculés depuis le registre : <b>${recompte}</b>. Les points ne sont jamais stockés, ils sont toujours recalculés.</p></section>
      <section class="carte"><h2>Anomalies repérées</h2>${s.anomalies.length ? `<ul>${s.anomalies.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="aide">Aucune.</p>'}</section>
      <section class="carte"><h2>Ce qui reste contournable (honnêtement)</h2>
        <ul><li>Les données sont sur le PC d'Elyes. Avec les outils de développement d'Edge, il peut lire et modifier le registre. Une modification <b>simple</b> casse la chaîne ; une modification <b>habile</b> recalcule toute la chaîne et passe ce contrôle, mais pas la comparaison avec vos exports et les sauvegardes Drive des jours précédents.</li>
        <li>Les réponses ne sont pas dans le code, seulement leur empreinte. Mais une réponse courte (une lettre de QCM, un mot) se devine en essayant toutes les possibilités : les rafales de réponses fausses sont signalées ci-dessus.</li>
        <li>Le code superviseur est vérifié sur ce PC. Un code long (une phrase) résiste ; un code de 4 chiffres se trouve en quelques minutes.</li></ul>
        <p>Proposition : en faire un <b>défi bonus annoncé</b>. S'il trouve une faille, il vient l'expliquer (write-up), et ça vaut des points et un badge, comme dans un vrai programme de « bug bounty ».</p></section></div>`;
  };
})(window.CE);
