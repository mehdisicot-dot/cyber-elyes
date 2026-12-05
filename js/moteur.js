/* Cyber Elyes : moteur. Tout l'état (points, niveaux, badges, séries, révisions, tableau de bord)
   est recalculé à partir du registre d'événements : rien d'autre ne fait foi. */
'use strict';
(function (CE) {
  const R = () => CE.contenus.regles;

  /* Réglage parent effectif : la dernière valeur saisie, sinon la valeur par défaut des règles */
  CE.reglage = (S, cle) => {
    if (Object.prototype.hasOwnProperty.call(S.reglages, cle)) return S.reglages[cle];
    const def = R().reglages_parent[cle];
    return def ? def.defaut : undefined;
  };

  const phrases = (t) => (String(t).match(/[^.!?]+[.!?]+/g) || []).filter((p) => p.trim().length > 3).length;
  CE.noteValide = (texte, precedent, min) => {
    const n = (x) => CE.normaliser(x || '', ['trim', 'minuscules', 'sans_accents', 'espaces_simples']);
    if (n(texte).length < (min || R().note_valide.caracteres_min)) return false;
    if (precedent && n(precedent) === n(texte)) return false;
    return true;
  };

  /* Semaine du programme qui contient une date */
  CE.semaineDe = (jour) => {
    const l = CE.lundi(jour);
    return (CE.contenus.programme.semaines || []).find((s) => s.lundi === l) || null;
  };
  CE.cibleSemaine = (S, lundi) => {
    const s = (CE.contenus.programme.semaines || []).find((x) => x.lundi === lundi);
    if (!s) return 0;
    if (S.allegees.has(lundi)) return 0;
    return s.seances_cibles;
  };

  /* ------------------------------------------------------------------ */
  CE.calculer = (evts) => {
    const C = CE.contenus;
    const S = {
      prenom: 'Elyes', parentCode: null, habillage: null, reglages: {}, allegees: new Set(),
      seances: {}, exos: {}, questions: {}, notes: [], journaux: [], temps: [], sessions: 0,
      points: [], total: 0, badges: [], porteOuverte: new Set(), restitutions: {}, grilles: [],
      validations: {}, soumissions: {}, cartes: {}, exports: [], anomalies: [], modulesValides: {},
      quizResultats: {}, refus: [], accordes: [], revisionsPts: {}, revisionOk: [], installe: null,
    };
    const pts = (e, regle, reference) => { const p = R().bareme[regle]; if (p) S.points.push({ horodatage: e.t, regle, points: p, reference }); };
    const seance = (id) => S.seances[id] || (S.seances[id] = { id, debuts: [], phases: new Set(), fin: null, temps: 0, sessions: [] });
    const exo = (id) => S.exos[id] || (S.exos[id] = { id, ouvert: null, session: null, cm: 0, notes: [], paliers: new Set(), refus: [], reussi: null, tentatives: [], premierIndiceCm: null, bonus: false, attentePalier3: false, ptsZL: false, soumis: null, valide: null });
    const question = (id) => S.questions[id] || (S.questions[id] = { id, reponses: [], rev: null });
    const semainePts = new Set();
    let tPrec = null; let sessionCourante = null;

    for (const e of evts) {
      const d = e.d || {};
      /* contrôle d'horloge : un retour en arrière de plus de 2 minutes est signalé */
      if (tPrec && new Date(e.t) - new Date(tPrec) < -120000) S.anomalies.push(`Horloge reculée à l'événement n° ${e.n} (${e.t.slice(0, 16)} après ${tPrec.slice(0, 16)})`);
      tPrec = e.t;
      switch (e.k) {
        case 'installation': S.prenom = d.prenom || 'Elyes'; S.installe = e.t; break;
        case 'parent_code': S.parentCode = d; break;
        case 'habillage': S.habillage = d.choix; break;
        case 'reglage': S.reglages[d.cle] = d.valeur; break;
        case 'semaine_allegee': if (d.active) S.allegees.add(d.lundi); else S.allegees.delete(d.lundi); break;
        case 'porte_ouverte': S.porteOuverte.add(d.s); break;
        case 'seance_debut': {
          S.sessions += 1; sessionCourante = { n: S.sessions, s: d.s, t: e.t, revPts: 0 };
          const s = seance(d.s); s.debuts.push(e.t); s.sessions.push(S.sessions); break;
        }
        case 'phase_fin': {
          seance(d.s).phases.add(d.phase);
          if (d.phase === 'quiz') {
            const sc = C.seanceParId[d.s];
            if (sc && sc.quiz) {
              const ids = sc.quiz.map((q) => q.id);
              const premieres = ids.map((id) => (S.questions[id] && S.questions[id].reponses.find((r) => r.ctx === 'quiz')) || null);
              const bons = premieres.filter((r) => r && r.ok).length;
              const pc = ids.length ? bons / ids.length : 0;
              S.quizResultats[d.s] = { t: e.t, bons, total: ids.length, pc };
              if (pc >= 0.8 && !S.points.some((p) => p.regle === 'quiz_80' && p.reference === d.s)) pts(e, 'quiz_80', d.s);
            }
          }
          break;
        }
        case 'temps': seance(d.s).temps += d.min || 0; S.temps.push({ t: e.t, s: d.s, min: d.min || 0 }); break;
        case 'seance_fin': {
          const s = seance(d.s);
          if (!s.fin) {
            s.fin = e.t; pts(e, 'seance_complete', d.s);
            const j = e.t.slice(0, 10), l = CE.lundi(j);
            const cible = CE.cibleSemaine(S, l);
            const faites = Object.values(S.seances).filter((x) => x.fin && CE.lundi(x.fin.slice(0, 10)) === l).length;
            if (cible > 0 && faites >= cible && !semainePts.has(l)) { semainePts.add(l); pts(e, 'semaine_bouclee', 'semaine du ' + l); }
          }
          break;
        }
        case 'journal_seance': S.journaux.push({ t: e.t, ...d }); break;
        case 'reponse': {
          const q = question(d.q); q.reponses.push({ t: e.t, ok: !!d.ok, ctx: d.ctx, r: d.r || '', s: d.s });
          const jour = e.t.slice(0, 10), J = R().revision_espacee_jours;
          if (d.ctx === 'revision') {
            if (d.ok) {
              const max = R().bareme.revision_espacee_max_par_seance || 5;
              if (sessionCourante && sessionCourante.revPts < max) { sessionCourante.revPts++; pts(e, 'revision_espacee', d.q); }
              S.revisionOk.push({ t: e.t, q: d.q });
              const etape = (q.rev ? q.rev.etape : 0) + 1;
              q.rev = etape >= J.length ? { etape, due: null, fini: true } : { etape, due: CE.ajouterJours(jour, J[etape]) };
            } else q.rev = { etape: 0, due: CE.ajouterJours(jour, J[0]) };
          } else if (!d.ok) {
            const q0 = C.questions[d.q];
            if (!q0 || q0.q.revision_espacee !== false) { if (!q.rev || q.rev.fini) q.rev = { etape: 0, due: CE.ajouterJours(jour, J[0]) }; }
          }
          break;
        }
        case 'exo_ouvert': { const x = exo(d.e); if (!x.ouvert) { x.ouvert = e.t; x.session = S.sessions; x.s = d.s; } break; }
        case 'note': {
          const n = { ...d, t: e.t, n: e.n };
          if (d.e) {
            const x = exo(d.e); const prec = x.notes.length ? x.notes[x.notes.length - 1].texte : null;
            const min = (C.exercices[d.e] && C.exercices[d.e].e.indices[0] && C.exercices[d.e].e.indices[0].conditions.caracteres_min) || undefined;
            n.valide = CE.noteValide(d.texte, prec, min) && (d.type !== 'recherche' || (d.recherche && d.recherche.mots_cles && d.recherche.mots_cles.trim().length > 1));
            x.notes.push(n); x.cm = Math.max(x.cm, d.cm || 0);
            if (d.type === 'reexplication' && x.attentePalier3 && x.reussi && phrases(d.texte) >= R().paliers[2].reexplication_phrases && d.texte.trim().length >= 60) {
              x.attentePalier3 = false; pts(e, 'exercice_palier_3_reexplique', d.e);
            }
            if (C.exercices[d.e] && C.exercices[d.e].zl && x.reussi && !x.ptsZL && n.valide) { x.ptsZL = true; pts(e, 'defi_zone_libre', d.e); }
          } else n.valide = CE.noteValide(d.texte, null, 10);
          S.notes.push(n);
          break;
        }
        case 'indice_demande': {
          const x = exo(d.e); x.cm = Math.max(x.cm, d.cm || 0);
          if (d.accorde) {
            if (!x.paliers.size) {
              x.premierIndiceCm = d.cm || 0;
              const vn = x.notes.filter((n) => n.valide).length;
              if (!x.bonus && (d.cm || 0) >= R().bonus_perseverance.chrono_min && vn >= R().bonus_perseverance.notes_min) { x.bonus = true; pts(e, 'bonus_perseverance', d.e); }
            }
            x.paliers.add(d.palier); S.accordes.push({ t: e.t, ...d });
          } else { x.refus.push({ t: e.t, ...d }); S.refus.push({ t: e.t, ...d }); }
          break;
        }
        case 'tentative': {
          const x = exo(d.e); x.tentatives.push({ t: e.t, ok: d.ok, cm: d.cm }); x.cm = Math.max(x.cm, d.cm || 0);
          if (d.ok && !x.reussi) {
            x.reussi = e.t; x.cmReussi = d.cm || 0;
            const zl = C.exercices[d.e] && C.exercices[d.e].zl;
            const vn = x.notes.filter((n) => n.valide).length;
            if (!x.paliers.size && !x.bonus && (d.cm || 0) >= R().bonus_perseverance.chrono_min && vn >= R().bonus_perseverance.notes_min) { x.bonus = true; pts(e, 'bonus_perseverance', d.e); }
            if (zl) { if (vn >= 1) { x.ptsZL = true; pts(e, 'defi_zone_libre', d.e); } }
            else if (!x.paliers.size) pts(e, 'exercice_sans_indice', d.e);
            else if (!x.paliers.has(3)) pts(e, 'exercice_palier_1_ou_2', d.e);
            else {
              const re = x.notes.find((n) => n.type === 'reexplication' && phrases(n.texte) >= R().paliers[2].reexplication_phrases && n.texte.trim().length >= 60);
              if (re) pts(e, 'exercice_palier_3_reexplique', d.e); else x.attentePalier3 = true;
            }
          }
          /* tentatives en rafale = essai de deviner la réponse au hasard */
          const recentes = x.tentatives.filter((t) => !t.ok && new Date(e.t) - new Date(t.t) < 60000);
          if (recentes.length === 10) S.anomalies.push(`10 réponses fausses en moins d'une minute sur ${d.e} (${e.t.slice(0, 16)}) : essai de deviner au hasard ?`);
          if (d.ok && (d.cm || 0) < 1 && C.exercices[d.e] && C.exercices[d.e].e.difficulte >= 1 && !(C.exercices[d.e].e.validation.mode === 'declaratif'))
            S.anomalies.push(`${d.e} réussi en moins d'une minute de chronomètre (${e.t.slice(0, 16)}) : réponse connue d'avance ?`);
          break;
        }
        case 'soumission': { const x = exo(d.e); x.soumis = { t: e.t, texte: d.texte, nature: d.nature }; x.valide = null; S.soumissions[d.e] = { t: e.t, ...d }; break; }
        case 'validation_parent': {
          const x = exo(d.e); x.valide = { t: e.t, decision: d.decision, commentaire: d.commentaire || '' };
          if (d.decision === 'valide' && !S.points.some((p) => p.reference === d.e && ['write_up', 'exercice_sans_indice'].includes(p.regle))) {
            if (d.nature === 'write_up') pts(e, 'write_up', d.e); else pts(e, 'exercice_sans_indice', d.e);
            if (!x.reussi) x.reussi = e.t;
          }
          S.validations[d.e] = { t: e.t, ...d };
          break;
        }
        case 'restitution_notee': {
          S.restitutions[d.s] = { t: e.t, ...d };
          if (!S.points.some((p) => p.regle === 'restitution' && p.reference === d.s)) pts(e, 'restitution', d.s);
          const mod = C.modules[d.module];
          if (d.total >= 10 && mod && !S.modulesValides[d.module]) {
            S.modulesValides[d.module] = { t: e.t, total: d.total, sansIndice: !!d.sansIndice };
            pts(e, 'mission_module', mod.mission);
          }
          break;
        }
        case 'grille': S.grilles.push({ t: e.t, ...d }); break;
        case 'carte': { const c = S.cartes[d.mot] || (S.cartes[d.mot] = { su: [], pas: 0 }); if (d.su) { if (!c.su.includes(e.t.slice(0, 10))) c.su.push(e.t.slice(0, 10)); } else c.pas++; break; }
        case 'export': S.exports.push({ t: e.t, ...d }); break;
        default: break;
      }
    }
    S.total = S.points.reduce((a, p) => a + p.points, 0);
    S.series = CE.series(S);
    calculerBadges(S, evts);
    return S;
  };

  /* ------------------------------------------------------------------ */
  function calculerBadges(S) {
    const C = CE.contenus, B = [];
    const ajoute = (id, t) => { if (!B.some((b) => b.id === id)) B.push({ id, t }); };
    const fins = Object.values(S.seances).filter((s) => s.fin).sort((a, b) => a.fin.localeCompare(b.fin));
    if (fins.length) ajoute('premier-pas', fins[0].fin);
    const qj = S.quizResultats['M1-S07']; if (qj && qj.pc === 1) ajoute('juriste', qj.t);
    const tetus = Object.values(S.exos).filter((x) => x.reussi && (x.cmReussi || 0) > 30).sort((a, b) => a.reussi.localeCompare(b.reussi));
    if (tetus.length >= 5) ajoute('tetu', tetus[4].reussi);
    const bonus = S.points.filter((p) => p.regle === 'bonus_perseverance'); if (bonus.length >= 10) ajoute('perseverant', bonus[9].horodatage);
    const sem = S.series.semainesDetail || [];
    let suite = 0; for (const w of sem) { if (w.neutre) continue; suite = w.atteinte ? suite + 1 : 0; if (suite >= 4) { ajoute('semaine-parfaite', w.lundi); break; } }
    for (const w of sem) { if (w.retardDebut >= 5 && w.faites - w.cible >= 5) { ajoute('remontada', w.lundi); break; } }
    Object.entries(S.modulesValides).forEach(([m, v]) => {
      if (v.sansIndice) ajoute('sans-filet', v.t);
      const mod = C.modules[m]; (mod && mod.badges || []).forEach((b) => ajoute(b, v.t));
    });
    const maitrises = Object.entries(S.cartes).filter(([, c]) => c.su.length >= 3); if (maitrises.length >= 100) ajoute('polyglotte', CE.horodatage());
    const wu = Object.values(S.validations).filter((v) => v.nature === 'write_up' && v.decision === 'valide'); if (wu.length >= 3) ajoute('plume', wu[2].t);
    const zl = Object.values(S.exos).filter((x) => x.reussi && C.exercices[x.id] && C.exercices[x.id].zl); if (zl.length >= 10) ajoute('electron-libre', zl[9].reussi);
    const d3 = S.grilles.find((g) => g.grille === 'D3' && g.resultat === 'passage'); if (d3) ajoute('fin-de-saison', d3.t);
    S.badges = B;
  }

  /* Séries : jours (week-end neutre) et semaines (tampon et allégée neutres) */
  CE.series = (S, aujourdhui = CE.jour()) => {
    const jours = new Set(Object.values(S.seances).filter((s) => s.fin).map((s) => s.fin.slice(0, 10)));
    const debut = S.installe ? S.installe.slice(0, 10) : aujourdhui;
    let cur = 0, rec = 0;
    for (let j = debut; j <= aujourdhui; j = CE.ajouterJours(j, 1)) {
      if (jours.has(j)) cur++;
      else if (!CE.estWeekend(j) && j !== aujourdhui) cur = 0;
      rec = Math.max(rec, cur);
    }
    const sem = []; let sc = 0, sr = 0, retard = 0;
    const prog = CE.contenus.programme.semaines || [];
    const lundiAuj = CE.lundi(aujourdhui);
    let cumulCible = 0, cumulFaites = 0;
    for (const w of prog) {
      if (w.lundi > lundiAuj) break;
      const cible = CE.cibleSemaine(S, w.lundi);
      const faites = Object.values(S.seances).filter((s) => s.fin && CE.lundi(s.fin.slice(0, 10)) === w.lundi).length;
      retard = Math.max(0, cumulCible - cumulFaites);
      const neutre = cible === 0;
      const atteinte = !neutre && faites >= cible;
      const finie = w.lundi < lundiAuj;
      sem.push({ lundi: w.lundi, cible, faites, neutre, atteinte, retardDebut: retard });
      if (!neutre) { if (atteinte) sc++; else if (finie) sc = 0; }
      sr = Math.max(sr, sc);
      cumulCible += cible; cumulFaites += faites;
    }
    return { jours: cur, joursRecord: rec, semaines: sc, semainesRecord: sr, semainesDetail: sem };
  };

  /* Avance ou retard, en séances */
  CE.rythme = (S, aujourdhui = CE.jour()) => {
    const C = CE.contenus;
    const faites = C.ordre.filter((o) => S.seances[o.id] && S.seances[o.id].fin).length;
    const lAuj = CE.lundi(aujourdhui);
    let prevuesAvant = 0, cibleSemaine = 0;
    for (const w of C.programme.semaines || []) {
      if (w.lundi < lAuj) prevuesAvant += CE.cibleSemaine(S, w.lundi);
      else if (w.lundi === lAuj) cibleSemaine = CE.cibleSemaine(S, w.lundi);
    }
    const faitesSemaine = Object.values(S.seances).filter((s) => s.fin && CE.lundi(s.fin.slice(0, 10)) === lAuj).length;
    const retard = Math.max(0, prevuesAvant - faites);
    const avance = Math.max(0, faites - (prevuesAvant + cibleSemaine));
    const semaine = CE.semaineDe(aujourdhui);
    return { faites, prevuesAvant, cibleSemaine, faitesSemaine, retard, avance, periode: semaine ? semaine.periode : null, total: C.ordre.length };
  };

  CE.niveau = (total) => {
    const N = R().niveaux; let n = N[0];
    for (const x of N) if (total >= x.points) n = x;
    const suiv = N.find((x) => x.points > total) || null;
    return { ...n, suivant: suiv, progression: suiv ? (total - n.points) / (suiv.points - n.points) : 1 };
  };

  /* Prochaine séance, en tenant compte des portes et du contenu disponible */
  CE.prochaine = (S) => {
    const C = CE.contenus, N = CE.reglage(S, 'seances_au_dela_porte');
    const enCours = C.ordre.find((o) => S.seances[o.id] && S.seances[o.id].debuts.length && !S.seances[o.id].fin);
    let porte = null, sautees = 0;
    for (const o of C.ordre) {
      const st = S.seances[o.id];
      if (st && st.fin) continue;
      if (enCours && o.id === enCours.id) return { o, seance: C.seanceParId[o.id], enCours: true, porte };
      if (o.porte && !S.porteOuverte.has(o.id)) {
        if (!porte) porte = o;
        if (!C.seanceParId[o.id]) return { o: null, manque: o, porte };
        continue;
      }
      if (porte) { if (sautees >= N) return { o: null, porte, bloque: true }; sautees++; }
      if (!C.seanceParId[o.id]) return { o: null, manque: o, porte };
      return { o, seance: C.seanceParId[o.id], porte, sautees: porte ? sautees : 0, restantAuDela: porte ? N - sautees : null };
    }
    return { o: null, fini: true, porte };
  };

  /* Questions de révision espacée dues aujourd'hui */
  CE.revisionsDues = (S, aujourdhui = CE.jour(), max = 3) => Object.values(S.questions)
    .filter((q) => q.rev && !q.rev.fini && q.rev.due && q.rev.due <= aujourdhui && CE.contenus.questions[q.id])
    .sort((a, b) => a.rev.due.localeCompare(b.rev.due)).slice(0, max);

  /* Conditions d'un palier d'indice */
  CE.conditionsIndice = (S, eId, palier, cmMaintenant) => {
    const C = CE.contenus, info = C.exercices[eId]; const ex = info.e;
    const ind = ex.indices.find((i) => i.palier === palier);
    if (!ind) return { existe: false };
    const sc = C.seanceParId[info.s]; const estMission = sc && sc.type === 'mission';
    const mod = sc && C.modules[sc.module];
    const x = S.exos[eId] || { notes: [], paliers: new Set(), session: S.sessions };
    let delai = ind.delai_min;
    const cleDelai = `palier${palier}_delai_min`;
    if (Object.prototype.hasOwnProperty.call(S.reglages, cleDelai)) delai = estMission ? Math.max(S.reglages[cleDelai], ind.delai_min) : S.reglages[cleDelai];
    let essais = ind.conditions.essais;
    if (palier === 1 && Object.prototype.hasOwnProperty.call(S.reglages, 'palier1_essais')) essais = S.reglages.palier1_essais;
    const valides = x.notes.filter((n) => n.valide);
    const nbEssais = valides.filter((n) => n.type === 'essai').length;
    const recherches = valides.filter((n) => n.type === 'recherche');
    const manque = [];
    const desactive = palier === 3 && (estMission || (mod && mod.palier3_desactive) || S.reglages['palier3_desactive_' + (sc && sc.module)]);
    if (desactive) return { existe: true, desactive: true, ok: false, manque: ['Pas de solution guidée dans une mission : c\'est le moment de montrer ce que tu sais faire.'] };
    if (palier > 1 && !x.paliers.has(palier - 1)) manque.push(`Ouvre d'abord le palier ${palier - 1}.`);
    const vs = CE.app && CE.app.vif ? CE.app.vif.s : null;
    const seanceSuivante = palier === 3 && R().paliers[2].ou_seance_suivante && !!x.ouvert && ((vs && x.s && vs !== x.s) || (info.zl && x.ouvert.slice(0, 10) < CE.jour()));
    const delaiOk = (cmMaintenant || 0) >= delai || seanceSuivante;
    if (!delaiOk) manque.push(`Encore ${Math.ceil(delai - (cmMaintenant || 0))} min de recherche (palier ${palier} à ${delai} min${palier === 3 ? ', ou à la séance suivante' : ''}).`);
    if (nbEssais < essais) manque.push(`Note encore ${essais - nbEssais} essai${essais - nbEssais > 1 ? 's' : ''} dans ton journal (ce que tu as tapé ou fait, et ce qui s'est passé).`);
    if (recherches.length < ind.conditions.recherches) manque.push(`Note encore ${ind.conditions.recherches - recherches.length} recherche${ind.conditions.recherches - recherches.length > 1 ? 's' : ''} (mots-clés et site consulté).`);
    const anglaisRequis = ind.conditions.anglais || (palier === 3 && C.modules && sc && moduleApres(sc.module, R().paliers[2].anglais_a_partir_de));
    if (anglaisRequis && !recherches.some((n) => n.recherche && n.recherche.langue === 'en')) manque.push('Au moins une recherche doit être faite en anglais.');
    return { existe: true, ok: manque.length === 0, manque, delai, essais, nbEssais, recherches: recherches.length, delaiOk, raison: !delaiOk ? 'delai' : manque.length ? 'notes' : null };
  };
  const moduleApres = (m, seuil) => { const n = (x) => (/^M\d+$/.test(x) ? Number(x.slice(1)) : -1); return n(m) >= n(seuil) && n(seuil) >= 0; };

  /* ------------------------------------------------------------------ */
  /* Statistiques d'une semaine pour le tableau de bord */
  CE.statsSemaine = (S, evts, lundi) => {
    const C = CE.contenus, fin = CE.ajouterJours(lundi, 7);
    const dans = (t) => t && t.slice(0, 10) >= lundi && t.slice(0, 10) < fin;
    const seancesFaites = Object.values(S.seances).filter((s) => dans(s.fin)).sort((a, b) => a.fin.localeCompare(b.fin));
    const temps = S.temps.filter((x) => dans(x.t)).reduce((a, x) => a + x.min, 0);
    const exosReussis = Object.values(S.exos).filter((x) => dans(x.reussi));
    const accordes = S.accordes.filter((x) => dans(x.t)); const refus = S.refus.filter((x) => dans(x.t));
    const premiers = Object.values(S.exos).filter((x) => x.premierIndiceCm !== null && accordes.some((a) => a.e === x.id));
    const moyAvantIndice = premiers.length ? premiers.reduce((a, x) => a + x.premierIndiceCm, 0) / premiers.length : null;
    const sansIndice = exosReussis.filter((x) => !x.paliers.size).length;
    const reponses = []; Object.values(S.questions).forEach((q) => q.reponses.forEach((r) => { if (dans(r.t)) reponses.push({ ...r, q: q.id }); }));
    const parNotion = {};
    reponses.forEach((r) => {
      const qq = C.questions[r.q]; const notion = (qq && qq.q.notion) || 'autre';
      const p = parNotion[notion] || (parNotion[notion] = { ok: 0, ko: 0 }); r.ok ? p.ok++ : p.ko++;
    });
    const difficiles = Object.entries(parNotion).filter(([, v]) => v.ko > 0 && v.ko >= v.ok).map(([n, v]) => ({ notion: n, ...v })).sort((a, b) => b.ko - a.ko);
    const quiz = Object.entries(S.quizResultats).filter(([, v]) => dans(v.t)).map(([s, v]) => ({ s, ...v }));
    const taux = reponses.length ? reponses.filter((r) => r.ok).length / reponses.length : null;
    const notes = S.notes.filter((n) => dans(n.t));
    const journaux = S.journaux.filter((j) => dans(j.t));
    const pointsSem = S.points.filter((p) => dans(p.horodatage));
    const cible = CE.cibleSemaine(S, lundi);
    /* alertes */
    const alertes = [];
    const aujourdhui = CE.jour();
    const derniere = Object.values(S.seances).filter((s) => s.fin).map((s) => s.fin.slice(0, 10)).sort().pop();
    let joursSans = 0;
    if (derniere || S.installe) for (let j = CE.ajouterJours(derniere || S.installe.slice(0, 10), 1); j < aujourdhui; j = CE.ajouterJours(j, 1)) if (!CE.estWeekend(j)) joursSans++;
    if (joursSans >= R().alertes_parent.jours_sans_seance) alertes.push(`${joursSans} jours de semaine sans séance (dernière : ${derniere ? CE.dateTexte(derniere) : 'aucune'}).`);
    const refusDelai = refus.filter((r) => r.raison === 'delai');
    if (refusDelai.length) alertes.push(`${refusDelai.length} indice${refusDelai.length > 1 ? 's demandés' : ' demandé'} avant le temps minimum.`);
    quiz.filter((q) => q.pc < 0.5).forEach((q) => alertes.push(`Quiz ${q.s} sous 50 % (${Math.round(q.pc * 100)} %).`));
    const ry = CE.rythme(S); if (C.mode === 'reel' && ry.retard >= R().alertes_parent.retard_seances) alertes.push(`Retard de ${ry.retard} séances.`);
    const pr = CE.prochaine(S);
    if (pr.porte) {
      const idx = C.ordre.findIndex((o) => o.id === pr.porte.id); const avant = idx > 0 ? S.seances[C.ordre[idx - 1].id] : null;
      const depuis = avant && avant.fin ? CE.joursEntre(avant.fin.slice(0, 10), aujourdhui) : 0;
      if (depuis > R().alertes_parent.porte_en_attente_jours) alertes.push(`La porte « ${pr.porte.titre} » attend depuis ${depuis} jours.`);
    }
    const signalees = notes.filter((n) => n.e && !n.valide);
    if (signalees.length) alertes.push(`${signalees.length} note${signalees.length > 1 ? 's' : ''} de journal trop courte${signalees.length > 1 ? 's' : ''} ou répétée${signalees.length > 1 ? 's' : ''} (à lire).`);
    /* questions à poser : celles des séances faites dans la semaine */
    const aPoser = [];
    seancesFaites.forEach((s) => { const sc = C.seanceParId[s.id]; if (sc) sc.parent.questions_hebdo.forEach((q) => aPoser.push({ s: s.id, ...q })); });
    return {
      lundi, fin: CE.ajouterJours(lundi, 6), cible, faites: seancesFaites.length, seancesFaites: seancesFaites.map((s) => ({ id: s.id, fin: s.fin, temps: s.temps, titre: (C.seanceParId[s.id] || {}).titre })),
      temps, exosReussis: exosReussis.map((x) => ({ id: x.id, cm: x.cmReussi, paliers: [...x.paliers] })), sansIndice,
      indicesAccordes: accordes.length, indicesRefuses: refus.length, refus, accordes, moyAvantIndice,
      quiz, tauxReponses: taux, nbReponses: reponses.length, difficiles, notes, journaux, alertes, aPoser: aPoser.slice(0, 3),
      points: pointsSem.reduce((a, p) => a + p.points, 0), pointsDetail: pointsSem,
    };
  };

  /* Éléments en attente du parent */
  CE.enAttente = (S) => {
    const C = CE.contenus;
    const validations = Object.values(S.exos).filter((x) => x.soumis && !(x.valide && x.valide.t > x.soumis.t)).map((x) => ({ e: x.id, ...x.soumis, info: C.exercices[x.id] }));
    const pr = CE.prochaine(S);
    const portes = pr.porte ? [pr.porte] : [];
    return { validations, portes };
  };
})(window.CE);
