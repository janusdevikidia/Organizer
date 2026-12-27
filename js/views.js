'use strict';
// Rendu HTML. Chaque fonction renvoie une chaîne ; app.js gère les actions.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5"/>',
  tasks: '<path d="M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  notes: '<path d="M6 3h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v6h6M8 13h8M8 17h5"/>',
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  stats: '<path d="M4 20V11M12 20V4M20 20v-6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const catColor = (name) => state.categories.find((c) => c.name === name)?.color || '#64748b';
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

function taskRow(t) {
  const d = t.due ? diffDays(t.due) : null;
  const done = t.subtasks.filter((s) => s.done).length;
  return `
  <article class="task ${t.priority} ${t.done ? 'done' : ''}" data-task="${t.id}">
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="${t.done ? 'Rouvrir' : 'Terminer'} : ${esc(t.title)}">${icon('check')}</button>
    <button class="task-body" data-action="edit" data-id="${t.id}">
      <span class="title">${esc(t.title)}</span>
      <span class="meta">
        ${t.due ? `<span class="${t.done ? '' : d < 0 ? 'late' : d <= 1 ? 'soon' : ''}">${friendlyDate(t.due)}</span>` : ''}
        ${t.category ? `<span><i class="dot" style="--c:${catColor(t.category)}"></i>${esc(t.category)}</span>` : ''}
        ${t.priority === 'high' ? '<span>Urgente</span>' : ''}
        ${t.repeat ? `<span>↻ ${REPEAT[t.repeat]}</span>` : ''}
        ${t.subtasks.length ? `<span>${done}/${t.subtasks.length} étapes</span>` : ''}
        ${t.details ? '<span>Détails</span>' : ''}
      </span>
    </button>
  </article>`;
}

const taskList = (tasks) => `<div class="list">${tasks.map(taskRow).join('')}</div>`;
const section = (title, tasks) => tasks.length ? `<h2>${title} · ${tasks.length}</h2>${taskList(tasks)}` : '';
const empty = (title, text, extra = '') => `<div class="empty"><strong>${title}</strong>${text}${extra}</div>`;
const head = (title, sub = '', right = '') => `<div class="head"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${right}</div>`;

function todayView() {
  const now = today();
  const open = state.tasks.filter((t) => !t.done).sort(bySmart);
  const late = open.filter((t) => t.due && t.due < now);
  const due = open.filter((t) => t.due === now);
  const done = state.tasks.filter((t) => t.done && t.doneAt === now);
  const total = late.length + due.length + done.length;
  const ideas = open.filter((t) => !t.due || t.due > now).slice(0, 3);
  const hour = new Date().getHours();
  const hello = (hour < 18 && hour >= 5 ? 'Bonjour' : 'Bonsoir') + (state.settings.name ? `, ${esc(state.settings.name)}` : '');
  let html = head(hello, fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' }));
  if (total) html += `<div class="progress" role="progressbar" aria-valuenow="${done.length}" aria-valuemax="${total}"><i style="width:${Math.round(done.length / total * 100)}%"></i></div><p class="sub">${done.length} sur ${total} pour aujourd'hui</p>`;
  if (!state.tasks.length) {
    return html + empty('Bienvenue dans Organizer', "Écris ta première tâche dans la barre d'ajout. Essaie « Acheter du pain demain #courses ».",
      '<br><button class="btn" data-action="demo">Voir avec des exemples</button>');
  }
  html += section('En retard', late);
  if (late.length > 1) html += '<p><button class="btn" data-action="reschedule">Tout reporter à aujourd\'hui</button></p>';
  html += section("Aujourd'hui", due);
  if (!late.length && !due.length) html += empty(done.length ? 'Journée bouclée 🎉' : "Rien de prévu aujourd'hui", 'Profite, ou avance sur la suite.');
  html += section('À faire ensuite', ideas) + section("Terminées aujourd'hui", done);
  return html;
}

function tasksView(ui) {
  const chip = (value, label, color) => `<button class="chip ${ui.category === value ? 'active' : ''}" data-action="filter" data-value="${esc(value)}">${color ? `<i class="dot" style="--c:${color}"></i>` : ''}${esc(label)}</button>`;
  const list = state.tasks.filter((t) => !ui.category || t.category === ui.category).sort(bySmart);
  const open = list.filter((t) => !t.done);
  const done = list.filter((t) => t.done).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
  const weekEnd = addDays(today(), 7);
  let html = head('Tâches', plural(open.length, 'tâche') + ' à faire');
  html += `<div class="chips">${chip('', 'Toutes')}${state.categories.map((c) => chip(c.name, c.name, c.color)).join('')}</div>`;
  html += section('En retard', open.filter((t) => t.due && t.due < today()));
  html += section('7 prochains jours', open.filter((t) => t.due >= today() && t.due <= weekEnd));
  html += section('Plus tard', open.filter((t) => t.due > weekEnd));
  html += section('Sans date', open.filter((t) => !t.due));
  if (!open.length) html += empty('Tout est fait', 'Aucune tâche en attente ici.');
  if (done.length) {
    html += `<p><button class="btn" data-action="show-done">${ui.showDone ? 'Masquer' : 'Voir'} les terminées (${done.length})</button>
      ${ui.showDone ? '<button class="btn danger" data-action="clear-done">Les supprimer</button>' : ''}</p>`;
    if (ui.showDone) html += taskList(done.slice(0, 100));
  }
  return html;
}

function calendarView(ui) {
  const first = fromISO(`${ui.month}-01`);
  const start = addDays(toISO(first), -((first.getDay() + 6) % 7));
  let cells = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((d) => `<div class="weekday">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const iso = addDays(start, i);
    const tasks = state.tasks.filter((t) => t.due === iso && !t.done);
    cells += `<button class="day ${iso.startsWith(ui.month) ? '' : 'other'} ${iso === today() ? 'today' : ''} ${iso === ui.day ? 'selected' : ''}" data-action="day" data-value="${iso}" aria-label="${fmtDate(iso, { day: 'numeric', month: 'long' })}, ${plural(tasks.length, 'tâche')}">
      <b>${fromISO(iso).getDate()}</b>
      <span class="pills">${tasks.slice(0, 3).map((t) => `<span class="pill" draggable="true" data-drag="${t.id}" style="--c:${catColor(t.category)}">${esc(t.title)}</span>`).join('')}</span>
      ${tasks.length > 3 ? `<small>+${tasks.length - 3}</small>` : ''}
    </button>`;
  }
  const arrows = `<div><button class="icon-btn" data-action="month" data-value="-1" aria-label="Mois précédent">${icon('left')}</button>
    <button class="btn" data-action="month" data-value="0">Aujourd'hui</button>
    <button class="icon-btn" data-action="month" data-value="1" aria-label="Mois suivant">${icon('right')}</button></div>`;
  const dayTasks = state.tasks.filter((t) => t.due === ui.day).sort(bySmart);
  return head(fmtDate(toISO(first), { month: 'long', year: 'numeric' }), 'Touche un jour pour voir ses tâches. À la souris, glisse une tâche pour la déplacer.', arrows)
    + `<div class="calendar">${cells}</div>
    <h2>${fmtDate(ui.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
    ${dayTasks.length ? taskList(dayTasks) : empty('Journée libre', '')}
    <p><button class="btn" data-action="new-on-day">${icon('plus')} Ajouter ce jour-là</button></p>`;
}

function noteCard(n) {
  return `<button class="note" data-action="edit-note" data-id="${n.id}" style="${n.color ? `--c:${n.color}` : ''}">
    ${n.title ? `<strong>${n.pinned ? '📌 ' : ''}${esc(n.title)}</strong>` : n.pinned ? '📌' : ''}
    <p>${esc(n.body)}</p><small>${new Date(n.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small>
  </button>`;
}
const sortNotes = (notes) => [...notes].sort((a, b) => (b.pinned - a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

function notesView() {
  return head('Notes', plural(state.notes.length, 'note'), `<button class="btn primary" data-action="new-note">${icon('plus')} Nouvelle note</button>`)
    + (state.notes.length ? `<div class="notes">${sortNotes(state.notes).map(noteCard).join('')}</div>`
      : empty('Aucune note', 'Idées, listes, pense-bêtes : écris ce que tu veux garder.'));
}

function focusView(ui) {
  const open = state.tasks.filter((t) => !t.done).sort(bySmart);
  const minutes = state.focus[today()] || 0;
  return head('Concentration', `${minutes} min de concentration aujourd'hui`) + `
  <div class="card timer">
    <label class="field">Je travaille sur
      <select id="focus-task"><option value="">Rien de précis</option>${open.map((t) => `<option value="${t.id}" ${t.id === ui.focusTask ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
    </label>
    <div class="ring" id="ring"><div id="clock" role="timer"></div></div>
    <div class="actions">
      ${[[25, 'Focus 25 min'], [50, 'Long 50 min'], [5, 'Pause 5 min']].map(([m, l]) => `<button class="chip ${ui.timer.length === m ? 'active' : ''}" data-action="timer-set" data-value="${m}">${l}</button>`).join('')}
    </div>
    <p class="actions">
      <button class="btn primary" data-action="timer-toggle">${ui.timer.end ? 'Mettre en pause' : 'Démarrer'}</button>
      <button class="btn" data-action="timer-reset">Réinitialiser</button>
      ${ui.focusTask ? '<button class="btn" data-action="focus-done">Tâche terminée</button>' : ''}
    </p>
  </div>`;
}

function statsView() {
  const done = state.tasks.filter((t) => t.done);
  const count = (iso) => done.filter((t) => t.doneAt === iso).length;
  const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13));
  const max = Math.max(1, ...days.map(count));
  let streak = 0;
  for (let d = count(today()) ? today() : addDays(today(), -1); count(d); d = addDays(d, -1)) streak++;
  const week = days.slice(7).reduce((s, d) => s + count(d), 0);
  const focus = days.slice(7).reduce((s, d) => s + (state.focus[d] || 0), 0);
  const stat = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  const open = state.tasks.filter((t) => !t.done);
  return head('Statistiques', 'Ta progression, sans pression.') + `
  <div class="stats">
    ${stat(week, 'terminées sur 7 jours')}${stat(streak, `${streak > 1 ? 'jours' : 'jour'} d'affilée`)}
    ${stat(focus, 'min de concentration sur 7 jours')}${stat(open.filter((t) => t.due && t.due < today()).length, 'en retard')}
  </div>
  <div class="card"><h2>Tâches terminées, 14 derniers jours</h2><div class="bars">
    ${days.map((d) => `<div class="bar" title="${fmtDate(d)} : ${count(d)}">${count(d) || ''}<i style="height:${count(d) / max * 78}%;opacity:${count(d) ? 1 : .25}"></i><span class="label">${fromISO(d).getDate()}</span></div>`).join('')}
  </div></div>
  <div class="card"><h2>À faire par catégorie</h2>
    ${state.categories.map((c) => {
      const n = open.filter((t) => t.category === c.name).length;
      return `<div class="row"><span class="grow"><i class="dot" style="--c:${c.color}"></i>${esc(c.name)}</span><div class="progress meter"><i style="width:${open.length ? n / open.length * 100 : 0}%;background:${c.color}"></i></div><b>${n}</b></div>`;
    }).join('')}
  </div>`;
}

const swatches = (name, selected, withNone) => `<div class="swatches">${[...(withNone ? [''] : []), ...COLORS].map((c) =>
  `<input type="radio" name="${name}" value="${c}" style="--c:${c}" aria-label="Couleur ${c || 'aucune'}" ${c === selected ? 'checked' : ''}>`).join('')}</div>`;

function settingsView() {
  const s = state.settings;
  return head('Réglages') + `
  <div class="card"><h2>Personnalisation</h2>
    <label class="field">Ton prénom<input data-setting="name" value="${esc(s.name)}" maxlength="30" placeholder="Facultatif"></label>
    <label class="field">Thème<select data-setting="theme">${[['auto', 'Comme mon appareil'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => `<option value="${v}" ${s.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="field">Couleur principale</div>${swatches('accent', s.accent)}
  </div>
  <div class="card"><h2>Catégories</h2>
    ${state.categories.map((c) => `<div class="row"><span class="grow"><i class="dot" style="--c:${c.color}"></i>${esc(c.name)}</span><button class="btn danger" data-action="delete-category" data-value="${esc(c.name)}">Retirer</button></div>`).join('')}
    <form data-form="category"><label class="field">Nouvelle catégorie<input name="name" maxlength="30" required></label>${swatches('color', COLORS[0])}<button class="btn">Ajouter</button></form>
  </div>
  <div class="card"><h2>Mes données</h2>
    <p class="sub">Tout reste dans ce navigateur. Exporte une sauvegarde de temps en temps, ou pour changer d'appareil.</p>
    <p class="actions" style="justify-content:flex-start">
      <button class="btn" data-action="export">Exporter</button>
      <label class="btn">Importer<input id="import" type="file" accept=".json,application/json" hidden></label>
      <button class="btn danger" data-action="wipe">Tout effacer</button>
    </p>
  </div>
  <div class="card"><h2>Astuces</h2>
    <p><b>Saisie rapide :</b> demain, vendredi, dans 3 jours, 12/02, !urgent, !basse, #travail, chaque lundi, tous les mois.</p>
    <p><b>Clavier :</b> <kbd>N</kbd> ajouter, <kbd>/</kbd> chercher, <kbd>1</kbd> à <kbd>6</kbd> changer de vue, <kbd>Échap</kbd> fermer.</p>
    <p><b>Mobile :</b> glisse une tâche vers la droite pour la terminer. Pour installer l'appli, choisis « Ajouter à l'écran d'accueil » dans le menu du navigateur.</p>
  </div>`;
}

function searchView(q) {
  const match = (...parts) => fold(parts.join(' ')).includes(fold(q));
  const tasks = state.tasks.filter((t) => match(t.title, t.details, t.category, ...t.subtasks.map((s) => s.title))).sort(bySmart);
  const notes = sortNotes(state.notes.filter((n) => match(n.title, n.body)));
  return head('Recherche', plural(tasks.length + notes.length, 'résultat'))
    + section('Tâches', tasks) + (notes.length ? `<h2>Notes · ${notes.length}</h2><div class="notes">${notes.map(noteCard).join('')}</div>` : '')
    + (tasks.length + notes.length ? '' : empty('Aucun résultat', 'Essaie un autre mot.'));
}

const subtaskRow = (s) => `<div class="subtask" data-sub="${s.id}"><input type="checkbox" ${s.done ? 'checked' : ''} aria-label="Étape faite"><input class="input" value="${esc(s.title)}" maxlength="200" aria-label="Étape" placeholder="Étape"><button type="button" class="icon-btn" data-action="remove-sub" aria-label="Retirer l'étape">✕</button></div>`;

function taskDialog(t) {
  const names = state.categories.map((c) => c.name);
  if (t.category && !names.includes(t.category)) names.push(t.category);
  const opts = (entries, selected) => entries.map(([v, l]) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(l)}</option>`).join('');
  return `<form data-form="task" data-id="${t.id}">
    <label class="field">Titre<input name="title" value="${esc(t.title)}" maxlength="200" required></label>
    <div class="grid-2">
      <label class="field">Date<input type="date" name="due" value="${t.due}"></label>
      <label class="field">Répétition<select name="repeat">${opts(Object.entries(REPEAT), t.repeat)}</select></label>
      <label class="field">Priorité<select name="priority">${opts(Object.entries(PRIORITY).map(([k, v]) => [k, v.label]), t.priority)}</select></label>
      <label class="field">Catégorie<select name="category">${opts([['', 'Aucune'], ...names.map((n) => [n, n])], t.category)}</select></label>
    </div>
    <div class="field">Étapes</div><div id="subtasks">${t.subtasks.map(subtaskRow).join('')}</div>
    <button type="button" class="btn" data-action="add-sub">${icon('plus')} Étape</button>
    <label class="field" style="margin-top:14px">Détails<textarea name="details" rows="3" maxlength="5000">${esc(t.details)}</textarea></label>
    <div class="dialog-actions">
      <button type="button" class="btn danger" data-action="delete-task" data-id="${t.id}">Supprimer</button><span class="spacer"></span>
      <button type="button" class="btn" data-action="close">Annuler</button><button class="btn primary">Enregistrer</button>
    </div></form>`;
}

function noteDialog(n) {
  return `<form data-form="note" data-id="${n.id}">
    <label class="field">Titre<input name="title" value="${esc(n.title)}" maxlength="120" placeholder="Facultatif"></label>
    <label class="field">Note<textarea name="body" rows="10" maxlength="20000" required>${esc(n.body)}</textarea></label>
    ${swatches('color', n.color, true)}
    <label class="row"><input type="checkbox" name="pinned" ${n.pinned ? 'checked' : ''}> Épingler en haut</label>
    <div class="dialog-actions">
      ${n.id ? `<button type="button" class="btn danger" data-action="delete-note" data-id="${n.id}">Supprimer</button>` : ''}<span class="spacer"></span>
      <button type="button" class="btn" data-action="close">Annuler</button><button class="btn primary">Enregistrer</button>
    </div></form>`;
}
