'use strict';
// Rendu HTML. Chaque fonction renvoie une chaîne ; app.js gère les actions.

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  lists: '<path d="M10 6h10M10 12h10M10 18h10"/><rect x="3" y="4" width="4" height="4" rx="1"/><rect x="3" y="10" width="4" height="4" rx="1"/><rect x="3" y="16" width="4" height="4" rx="1"/>',
  later: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5"/>',
  tasks: '<path d="M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  notes: '<path d="M6 3h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v6h6M8 13h8M8 17h5"/>',
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  stats: '<path d="M4 20V11M12 20V4M20 20v-6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  inbox: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 14h4.5a3.5 3.5 0 0 0 7 0H20"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  newfolder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 11v5M9.500 13.500h5"/>',
  alarm: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9.500V13l2.500 1.500M5 4 2.500 6.500M19 4l2.500 2.500"/>',
  pin: '<path d="M8 4h8M9.500 4v6L7 14h10l-2.500-4V4M12 14v7"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="m8 12.500 3 3 5-6"/>',
  drag: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  work: '<rect x="3" y="7.500" width="18" height="12.500" rx="2"/><path d="M9 7.500V5.500A1.500 1.500 0 0 1 10.500 4h3A1.500 1.500 0 0 1 15 5.500v2M3 13h18"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.500s.5-2.500 2-2.500H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><path d="M7.500 11h.01M10 7.500h.01M14.500 7.500h.01" stroke-width="2.600"/>',
  home: '<path d="m3 11 9-7 9 7M5.500 9.500V20h13V9.500M10 20v-5h4v5"/>',
  study: '<path d="m2 9 10-5 10 5-10 5zM6 11.500V16c3 3 9 3 12 0v-4.500M22 9v5"/>',
  cart: '<path d="M3 4h2l2.500 11h11L21 7H6M9 20h.01M17 20h.01" />',
  heart: '<path d="M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z"/>',
  star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.800-5.200-2.800-5.200 2.800 1-5.800-4.300-4.100 5.900-.8z"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const catColor = (name) => state.categories.find((c) => c.name === name)?.color || '#64748b';
const projectHref = (name) => `#/project/${encodeURIComponent(name)}`;
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

function taskRow(t) {
  const d = t.due ? diffDays(t.due) : null;
  const done = t.subtasks.filter((s) => s.done).length;
  const when = [t.due ? friendlyDate(t.due) : '', t.time].filter(Boolean).join(' · ');
  return `
  <article class="task ${t.priority} ${t.done ? 'done' : ''}" data-task="${t.id}">
    <button class="check" data-action="toggle" data-id="${t.id}" aria-label="${t.done ? 'Rouvrir' : 'Terminer'} : ${esc(t.title)}">${icon('check')}</button>
    <button class="task-body" data-action="edit" data-id="${t.id}">
      <span class="title">${esc(t.title)}</span>
      <span class="meta">
        ${when ? `<span class="${t.done ? '' : d !== null && d < 0 ? 'late' : d !== null && d <= 1 ? 'soon' : ''}">${when}</span>` : ''}
        ${t.category ? `<span><i class="dot" style="--c:${catColor(t.category)}"></i>${esc(t.category)}</span>` : ''}
        ${t.priority === 'high' ? '<span class="late">Important</span>' : ''}
        ${t.repeat ? `<span>↻ ${REPEAT[t.repeat]}</span>` : ''}
        ${!t.done && t.postponed >= 3 ? `<span class="soon">Reportée ${t.postponed} fois</span>` : ''}
        ${t.subtasks.length ? `<span>${done}/${t.subtasks.length} étapes</span>` : ''}
      </span>
    </button>
    ${!t.done && d !== null && d <= 0 ? `<button class="icon-btn" data-action="postpone" data-id="${t.id}" aria-label="Reporter : ${esc(t.title)}">${icon('later')}</button>` : ''}
  </article>`;
}

const taskList = (tasks) => `<div class="list">${tasks.map(taskRow).join('')}</div>`;
const section = (title, tasks) => tasks.length ? `<h2>${title} · ${tasks.length}</h2>${taskList(tasks)}` : '';
const empty = (title, text, extra = '') => `<div class="empty"><strong>${title}</strong>${text}${extra}</div>`;
const head = (title, sub = '', right = '') => `<div class="head"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${right}</div>`;

const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99') || bySmart(a, b);

function inboxView(ui) {
  const now = today();
  const open = state.tasks.filter((t) => !t.done);
  const late = open.filter((t) => t.due && t.due < now).sort(bySmart);
  const due = open.filter((t) => t.due === now).sort(byTime);
  const done = state.tasks.filter((t) => t.done && t.doneAt === now);
  const undated = open.filter((t) => !t.due).sort(bySmart);
  const total = late.length + due.length + done.length;
  const clock = new Date();
  const hour = clock.getHours();
  const hello = (hour < 18 && hour >= 5 ? 'Bonjour' : 'Bonsoir') + (state.settings.name ? `, ${esc(state.settings.name)}` : '');
  let html = head(hello, fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' }));
  if (!state.tasks.length && !state.habits.length) {
    return html + empty('Bienvenue', 'Touche « + » pour noter ta première chose à faire.',
      '<br><button class="btn primary" data-action="new-task">Ajouter une tâche</button> <button class="btn" data-action="demo">Voir un exemple</button>');
  }
  if (total) {
    html += `<a class="summary" href="#/stats"><span>${done.length} sur ${total} fait${done.length > 1 ? 's' : ''}</span><span>Ma progression ›</span></a>
      <div class="progress" role="progressbar" aria-label="Progression du jour" aria-valuenow="${done.length}" aria-valuemax="${total}"><i style="width:${Math.round(done.length / total * 100)}%"></i></div>`;
  }
  const first = nextUp(state.tasks, `${pad(hour)}:${pad(clock.getMinutes())}`);
  if (first) {
    const t = first.task;
    html += `<section class="hero" aria-label="Commence par ça"><p>Commence par ça · ${first.reason}</p>
      <button class="hero-title" data-action="edit" data-id="${t.id}">${esc(t.title)}</button>
      <div><button class="btn primary" data-action="toggle" data-id="${t.id}">${icon('check')} Fait</button>
      <button class="btn" data-action="focus" data-id="${t.id}">${icon('focus')} Me concentrer</button></div></section>`;
  }
  if (late.length) {
    html += `<div class="banner"><span><b>${plural(late.length, 'tâche')} en retard.</b> On fait le tri ?</span><button class="btn" data-action="plan">Préparer ma journée</button></div>`;
  }
  const lighter = lightenPlan(state.tasks);
  if (lighter.length) {
    html += `<div class="banner warn"><span><b>Journée chargée : ${due.length} tâches.</b> J'en décale ${lighter.length} ?</span><button class="btn" data-action="lighten">Voir lesquelles</button></div>`;
  }
  html += section('En retard', late) + section("Aujourd'hui", due);
  if (!late.length && !due.length) html += empty(done.length ? 'Tout est fait 🎉' : "Rien de prévu aujourd'hui", 'Profite, ou avance sur la suite.');

  if (undated.length) {
    html += `<div class="title-row"><h2>À trier · ${undated.length}</h2><button class="link" data-action="triage">Trier une par une</button></div>${taskList(undated.slice(0, 3))}`;
  }

  html += `<h2>Habitudes</h2><div class="habits">${state.habits.map((h) => {
    const on = h.log.includes(now), streak = streakOf(h.log);
    return `<div class="habit ${on ? 'on' : ''}">
      <button class="habit-main" data-action="habit" data-id="${h.id}" aria-pressed="${on}"><span class="check">${icon('check')}</span><span>${esc(h.name)}<small>${streak ? `${plural(streak, 'jour')} d'affilée` : 'À commencer'}</small></span></button>
      <button class="icon-btn" data-action="edit-habit" data-id="${h.id}" aria-label="Modifier l'habitude ${esc(h.name)}">⋯</button></div>`;
  }).join('')}<button class="habit add" data-action="edit-habit" data-id="">${icon('plus')} Habitude</button></div>`;

  if (done.length) {
    html += `<p><button class="btn" data-action="show-done">${ui.showDone ? 'Masquer' : 'Voir'} les terminées (${done.length})</button></p>`;
    if (ui.showDone) html += taskList(done);
  }
  return html;
}

const segmented = (items, current) => `<div class="segmented">${items.map(([id, label]) => `<a href="#/${id}" class="${id === current ? 'active' : ''}">${label}</a>`).join('')}</div>`;
const planningSwitch = (current) => segmented([['calendar', 'Mois'], ['planning', 'Liste']], current);

function planningView(ui) {
  const chip = (value, label, color) => `<button class="chip ${ui.category === value ? 'active' : ''}" data-action="filter" data-value="${esc(value)}">${color ? `<i class="dot" style="--c:${color}"></i>` : ''}${esc(label)}</button>`;
  const open = state.tasks.filter((t) => !t.done && (!ui.category || t.category === ui.category)).sort(bySmart);
  const now = today(), tomorrow = addDays(now, 1), weekEnd = addDays(now, 7);
  return head('Calendrier', plural(open.length, 'tâche') + ' à faire') + planningSwitch('planning')
    + `<div class="chips">${chip('', 'Toutes')}${state.categories.map((c) => chip(c.name, c.name, c.color)).join('')}</div>`
    + section('En retard', open.filter((t) => t.due && t.due < now))
    + section("Aujourd'hui", open.filter((t) => t.due === now).sort(byTime))
    + section('Demain', open.filter((t) => t.due === tomorrow).sort(byTime))
    + section('Cette semaine', open.filter((t) => t.due > tomorrow && t.due <= weekEnd))
    + section('Plus tard', open.filter((t) => t.due > weekEnd))
    + section('Sans date', open.filter((t) => !t.due))
    + (open.length ? '' : empty('Rien en attente', 'Touche « + » pour prévoir quelque chose.'));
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
  return head(fmtDate(toISO(first), { month: 'long', year: 'numeric' }), 'Touche un jour pour voir ses tâches.', arrows)
    + planningSwitch('calendar') + `<div class="calendar">${cells}</div>
    <h2>${fmtDate(ui.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
    ${dayTasks.length ? taskList(dayTasks) : empty('Journée libre', '')}
    <p><button class="btn" data-action="new-task" data-due="${ui.day}">${icon('plus')} Ajouter ce jour-là</button></p>`;
}

function noteCard(n) {
  return `<button class="note" data-action="edit-note" data-id="${n.id}" style="${n.color ? `--c:${n.color}` : ''}">
    ${n.title ? `<strong>${n.pinned ? '📌 ' : ''}${esc(n.title)}</strong>` : n.pinned ? '📌' : ''}
    <p>${esc(n.body)}</p><small>${n.category ? `${esc(n.category)} · ` : ''}${new Date(n.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small>
  </button>`;
}
const sortNotes = (notes) => [...notes].sort((a, b) => (b.pinned - a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

const backLink = `<a class="back" href="#/folders">${icon('back')} Dossiers</a>`;
const noteGrid = (notes) => `<div class="notes">${sortNotes(notes).map(noteCard).join('')}</div>`;

function notesView() {
  return backLink + head('Notes', plural(state.notes.length, 'note'), `<button class="btn" data-action="new-note">${icon('plus')} Nouvelle note</button>`)
    + (state.notes.length ? `<div class="notes">${sortNotes(state.notes).map(noteCard).join('')}</div>`
      : empty('Aucune note', 'Idées, listes, pense-bêtes : écris ce que tu veux garder.'));
}

const TEMPLATES = {
  Courses: ['Pain', 'Lait', 'Fruits', 'Légumes'],
  Valise: ['Papiers', 'Chargeur', 'Brosse à dents', 'Vêtements'],
  'Ménage': ['Aspirateur', 'Poubelles', 'Lessive', 'Salle de bain'],
  'Liste vide': [],
};

const listCard = (l) => {
  const done = l.items.filter((i) => i.done).length;
  return `<a class="list-card" href="#/list/${l.id}"><b>${esc(l.name)}</b><span>${done}/${l.items.length}</span><div class="progress"><i style="width:${l.items.length ? done / l.items.length * 100 : 0}%"></i></div></a>`;
};

// --- Vues rapides : un seul endroit définit leur contenu et leur compteur ---
const QUICK = {
  due: { label: 'Échéances', icon: 'alarm', sub: 'En retard et dans les 7 jours',
    tasks: () => state.tasks.filter((t) => !t.done && t.due && t.due <= addDays(today(), 7)).sort(bySmart) },
  pinned: { label: 'Épinglées', icon: 'pin', sub: 'Tes notes importantes', notes: () => state.notes.filter((n) => n.pinned) },
  later: { label: 'Plus tard', icon: 'later', sub: 'Au-delà de 7 jours ou sans date',
    tasks: () => state.tasks.filter((t) => !t.done && (!t.due || t.due > addDays(today(), 7))).sort(bySmart) },
  done: { label: 'Terminées', icon: 'done', sub: 'Tout ce que tu as accompli',
    tasks: () => state.tasks.filter((t) => t.done).sort((a, b) => b.doneAt.localeCompare(a.doneAt)) },
};
const quickItems = (q) => (q.tasks || q.notes)();

function projectCard(c) {
  const tasks = state.tasks.filter((t) => !t.done && t.category === c.name).length;
  const notes = state.notes.filter((n) => n.category === c.name).length;
  return `<article class="project" data-project="${esc(c.name)}">
    <a href="${projectHref(c.name)}" draggable="false"><span class="tile" style="--c:${c.color}">${icon(c.icon)}</span>
      <span><b>${esc(c.name)}</b><small>${plural(tasks, 'tâche')} • ${plural(notes, 'note')}</small></span></a>
    <button class="handle" aria-label="Déplacer ${esc(c.name)} (glisser, ou flèches haut et bas)">${icon('drag')}</button>
  </article>`;
}

function foldersView() {
  return `<div class="folders-head">
      <a class="round" href="#/inbox" aria-label="Retour à la Boîte">${icon('back')}</a>
      <h1>Dossiers</h1>
      <button class="btn new" data-action="create">${icon('newfolder')} Nouveau</button>
    </div>
    <label class="search field-search">${icon('search')}<input id="folder-search" type="search" placeholder="Rechercher un dossier, un tag..." autocomplete="off" aria-label="Rechercher"></label>
    <div id="folder-results" hidden></div>
    <div id="folder-content">
      <h2 class="big">Vues rapides</h2>
      <div class="quick">${Object.entries(QUICK).map(([id, q]) => `<a class="quick-card ${id}" href="#/smart/${id}">
        <span>${icon(q.icon)}<em>${quickItems(q).length}</em></span><b>${q.label}</b></a>`).join('')}</div>
      <div class="title-row"><h2 class="big">Projets</h2><small>Maintenir pour trier</small></div>
      <div class="projects" id="project-list">${state.categories.map(projectCard).join('')}</div>
      <h2 class="big">Listes et notes</h2>
      <div class="list">
        <a class="list-card" href="#/notes"><b>Toutes les notes</b><span>${state.notes.length}</span></a>
        ${state.lists.map(listCard).join('')}
      </div>
      <nav class="tools" aria-label="Outils">
        <a class="chip" href="#/focus">${icon('focus')} Concentration</a>
        <a class="chip" href="#/stats">${icon('stats')} Statistiques</a>
        <a class="chip" href="#/settings">${icon('settings')} Réglages</a>
      </nav>
    </div>`;
}

function smartView(ui, id) {
  const q = QUICK[id];
  if (!q) return foldersView();
  const items = quickItems(q);
  const body = !items.length ? empty('Rien ici', 'Cette vue se remplit toute seule.')
    : q.notes ? noteGrid(items) : taskList(items);
  return backLink + head(q.label, q.sub) + body
    + (id === 'done' && items.length ? '<p><button class="btn danger" data-action="clear-done">Supprimer les terminées</button></p>' : '');
}

function projectView(ui, id) {
  let name = '';
  try { name = decodeURIComponent(id || ''); } catch (e) { /* adresse invalide */ }
  const c = state.categories.find((x) => x.name === name);
  if (!c) return foldersView();
  const tasks = state.tasks.filter((t) => t.category === name);
  const open = tasks.filter((t) => !t.done).sort(bySmart);
  const done = tasks.filter((t) => t.done);
  const notes = state.notes.filter((n) => n.category === name);
  return backLink
    + head(esc(name), `${plural(open.length, 'tâche')} • ${plural(notes.length, 'note')}`, `<button class="btn" data-action="edit-folder" data-value="${esc(name)}">Modifier</button>`)
    + `<div class="actions start"><button class="btn primary" data-action="new-task">${icon('plus')} Tâche</button><button class="btn" data-action="new-note">${icon('plus')} Note</button></div>`
    + section('À faire', open) + (notes.length ? `<h2>Notes · ${notes.length}</h2>${noteGrid(notes)}` : '')
    + section('Terminées', done.slice(-10))
    + (tasks.length || notes.length ? '' : empty('Projet vide', 'Ajoute une première tâche ou une note.'));
}

function listView(ui, id) {
  const l = state.lists.find((x) => x.id === id);
  if (!l) return foldersView();
  const items = [...l.items].sort((a, b) => a.done - b.done);
  return `${backLink}
    <input class="list-name" data-list-name="${l.id}" value="${esc(l.name)}" maxlength="60" aria-label="Nom de la liste">
    <form class="add-item" data-form="item" data-id="${l.id}" autocomplete="off"><input id="item-input" class="input" name="title" maxlength="200" placeholder="Ajouter un élément" aria-label="Ajouter un élément" enterkeyhint="done"><button class="btn primary">Ajouter</button></form>
    <div class="list">${items.map((i) => `<div class="task ${i.done ? 'done' : ''}">
      <button class="check" data-action="item" data-list="${l.id}" data-id="${i.id}" aria-label="Cocher ${esc(i.title)}">${icon('check')}</button>
      <span class="task-body title">${esc(i.title)}</span>
      <button class="icon-btn" data-action="delete-item" data-list="${l.id}" data-id="${i.id}" aria-label="Retirer ${esc(i.title)}">✕</button></div>`).join('')}</div>
    <p class="actions start"><button class="btn" data-action="uncheck" data-id="${l.id}">Tout décocher</button><button class="btn danger" data-action="delete-list" data-id="${l.id}">Supprimer la liste</button></p>`;
}

function focusView(ui) {
  const open = state.tasks.filter((t) => !t.done).sort(bySmart);
  const minutes = state.focus[today()] || 0;
  return backLink + head('Concentration', `${minutes} min de concentration aujourd'hui`) + `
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
  return backLink + head('Statistiques', 'Ta progression, sans pression.') + `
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
  return backLink + head('Réglages') + `
  <div class="card"><h2>Personnalisation</h2>
    <label class="field">Ton prénom<input data-setting="name" value="${esc(s.name)}" maxlength="30" placeholder="Facultatif"></label>
    <label class="field">Thème<select data-setting="theme">${[['auto', 'Comme mon appareil'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => `<option value="${v}" ${s.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="field">Couleur principale</div>${swatches('accent', s.accent)}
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
    <p><b>En écrivant le titre :</b> « Dentiste mardi à 14h #perso !urgente » règle la date, l'heure, le projet et l'importance.</p>
    <p><b>Clavier :</b> <kbd>N</kbd> ajouter, <kbd>/</kbd> chercher, <kbd>1</kbd> à <kbd>3</kbd> Boîte, Calendrier, Dossiers, <kbd>Échap</kbd> fermer.</p>
    <p><b>Mobile :</b> glisse une tâche vers la droite pour la terminer, vers la gauche pour la reporter. Pour installer l'appli, choisis « Ajouter à l'écran d'accueil » dans le menu du navigateur.</p>
  </div>`;
}

function searchView(q, withHead = true) {
  const match = (...parts) => fold(parts.join(' ')).includes(fold(q));
  const tasks = state.tasks.filter((t) => match(t.title, t.details, t.category, ...t.subtasks.map((s) => s.title))).sort(bySmart);
  const notes = sortNotes(state.notes.filter((n) => match(n.title, n.body)));
  const lists = state.lists.filter((l) => match(l.name, ...l.items.map((i) => i.title)));
  const folders = state.categories.filter((c) => match(c.name));
  const count = tasks.length + notes.length + lists.length + folders.length;
  return (withHead ? head('Recherche', plural(count, 'résultat')) : '')
    + (folders.length ? `<h2>Projets</h2><div class="projects">${folders.map(projectCard).join('')}</div>` : '')
    + section('Tâches', tasks) + (notes.length ? `<h2>Notes · ${notes.length}</h2><div class="notes">${notes.map(noteCard).join('')}</div>` : '')
    + (lists.length ? `<h2>Listes</h2><div class="list">${lists.map((l) => `<a class="list-card" href="#/list/${l.id}"><b>${esc(l.name)}</b></a>`).join('')}</div>` : '')
    + (count ? '' : empty('Aucun résultat', 'Essaie un autre mot.'));
}

const subtaskRow = (s) => `<div class="subtask" data-sub="${s.id}"><input type="checkbox" ${s.done ? 'checked' : ''} aria-label="Étape faite"><input class="input" value="${esc(s.title)}" maxlength="200" aria-label="Étape" placeholder="Étape"><button type="button" class="icon-btn" data-action="remove-sub" aria-label="Retirer l'étape">✕</button></div>`;

const choice = (name, value, label, selected) => `<label class="pick"><input type="radio" name="${name}" value="${esc(value)}" ${value === selected ? 'checked' : ''}><span>${label}</span></label>`;

function datePresets() {
  const all = [[today(), "Aujourd'hui"], [addDays(today(), 1), 'Demain'], [nextWeekday(6), 'Week-end'], [nextWeekday(1), 'Semaine pro.'], ['', 'Sans date']];
  return all.filter(([v], i) => all.findIndex((x) => x[0] === v) === i);
}

function taskDialog(t, isNew) {
  const names = state.categories.map((c) => c.name);
  if (t.category && !names.includes(t.category)) names.push(t.category);
  const presets = datePresets();
  const when = presets.some(([v]) => v === t.due) ? t.due : 'custom';
  const more = !isNew && (t.time || t.repeat || t.subtasks.length || t.details || t.priority === 'high');
  return `<form data-form="task" data-id="${isNew ? '' : t.id}" autocomplete="off">
    <input class="big-input" name="title" value="${esc(t.title)}" maxlength="200" required placeholder="Que dois-tu faire ?" aria-label="Titre">
    <p id="recognized" class="sub" hidden></p>
    <p id="suggested" class="sub" hidden></p>
    <div class="field">Quand ?</div>
    <div class="picks">${presets.map(([v, l]) => choice('when', v, l, when)).join('')}${choice('when', 'custom', 'Autre date', when)}</div>
    <input class="input" type="date" name="date" value="${t.due}" aria-label="Date" ${when === 'custom' ? '' : 'hidden'}>
    <div class="field">Projet</div>
    <div class="picks">${choice('category', '', 'Aucune', t.category)}${names.map((n) => choice('category', n, `<i class="dot" style="--c:${catColor(n)}"></i>${esc(n)}`, t.category)).join('')}</div>
    <details ${more ? 'open' : ''}><summary>Plus d'options</summary>
      <div class="grid-2">
        <label class="field">Heure<input type="time" name="time" value="${t.time}"></label>
        <label class="field">Répétition<select name="repeat">${Object.entries(REPEAT).map(([v, l]) => `<option value="${v}" ${v === t.repeat ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <label class="row"><input type="checkbox" name="important" ${t.priority === 'high' ? 'checked' : ''}> Important</label>
      <div class="field">Étapes</div><div id="subtasks">${t.subtasks.map(subtaskRow).join('')}</div>
      <button type="button" class="btn" data-action="add-sub">${icon('plus')} Étape</button>
      <label class="field gap">Détails<textarea name="details" rows="3" maxlength="5000">${esc(t.details)}</textarea></label>
    </details>
    ${isNew ? '' : `<div class="actions start gap"><button type="button" class="btn" data-action="ics" data-id="${t.id}">${icon('calendar')} Ajouter à mon agenda</button><button type="button" class="btn" data-action="focus" data-id="${t.id}">${icon('focus')} Me concentrer</button></div>`}
    <div class="dialog-actions">
      ${isNew ? '' : `<button type="button" class="btn danger" data-action="delete-task" data-id="${t.id}">Supprimer</button>`}<span class="spacer"></span>
      <button type="button" class="btn" data-action="close">Annuler</button><button class="btn primary">${isNew ? 'Ajouter' : 'Enregistrer'}</button>
    </div></form>`;
}

const postponeDialog = (t) => `<h3>Reporter « ${esc(t.title)} »</h3>
  ${t.postponed >= 3 ? `<div class="banner warn"><span>Déjà reportée <b>${t.postponed} fois</b>. La découper en petites étapes, ou la supprimer ?</span>
    <button class="btn" data-action="split" data-id="${t.id}">Découper</button><button class="btn danger" data-action="delete-task" data-id="${t.id}">Supprimer</button></div>` : ''}
  <div class="stack">
    <button class="btn" data-action="move" data-id="${t.id}" data-value="${addDays(today(), 1)}">Demain</button>
    <button class="btn" data-action="move" data-id="${t.id}" data-value="${nextWeekday(6)}">Ce week-end</button>
    <button class="btn" data-action="move" data-id="${t.id}" data-value="${nextWeekday(1)}">La semaine prochaine</button>
    <button class="btn" data-action="edit" data-id="${t.id}">Choisir une date</button>
    <button class="btn" data-action="close">Annuler</button>
  </div>`;

function planDialog(t, position, total) {
  const btn = (value, label, cls = '') => `<button class="btn ${cls}" data-action="decide" data-id="${t.id}" data-value="${value}">${label}</button>`;
  return `<p class="sub">Préparer ma journée · ${position} sur ${total}</p>
    <h3>${esc(t.title)}</h3><p class="sub">Prévue : ${fmtDate(t.due, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <div class="stack">${btn('today', "Je la fais aujourd'hui", 'primary')}${btn('tomorrow', 'Demain')}${btn('week', 'La semaine prochaine')}${btn('done', 'Déjà faite')}${btn('delete', 'Supprimer', 'danger')}
    <button class="btn" data-action="close">Arrêter là</button></div>`;
}

const habitDialog = (h) => `<form data-form="habit" data-id="${h?.id || ''}" autocomplete="off">
  <label class="field">Habitude à suivre chaque jour<input name="name" value="${esc(h?.name || '')}" maxlength="60" required placeholder="Lire 10 pages, marcher, méditer"></label>
  <div class="dialog-actions">${h ? `<button type="button" class="btn danger" data-action="delete-habit" data-id="${h.id}">Supprimer</button>` : ''}<span class="spacer"></span>
  <button type="button" class="btn" data-action="close">Annuler</button><button class="btn primary">Enregistrer</button></div></form>`;

const lightenDialog = (plan) => `<h3>Alléger ta journée</h3>
  <p class="sub">Les tâches importantes, à heure fixe ou répétées restent aujourd'hui.</p>
  <ul class="moves">${plan.map(({ task, due }) => `<li><span>${esc(task.title)}</span><b>${friendlyDate(due)}</b></li>`).join('')}</ul>
  <div class="dialog-actions"><span class="spacer"></span><button class="btn" data-action="close">Garder</button><button class="btn primary" data-action="apply-lighten">Décaler</button></div>`;

const triageDialog = (t, position, total) => {
  const btn = (value, label, cls = '') => `<button class="btn ${cls}" data-action="decide" data-id="${t.id}" data-value="${value}">${label}</button>`;
  return `<p class="sub">Tri · ${position} sur ${total}</p><h3>${esc(t.title)}</h3>
    <div class="stack">${btn('today', "Aujourd'hui", 'primary')}${btn('tomorrow', 'Demain')}${btn('week', 'La semaine prochaine')}${btn('keep', 'Laisser sans date')}${btn('delete', 'Supprimer', 'danger')}
    <button class="btn" data-action="close">Arrêter là</button></div>`;
};

const createDialog = () => `<h3>Nouveau</h3>
  <div class="stack"><button class="btn primary" data-action="new-folder">Projet</button><button class="btn" data-action="new-note">Note</button><button class="btn" data-action="new-task">Tâche</button></div>
  <div class="field gap">Liste à cocher et réutiliser</div>
  <div class="actions start">${Object.keys(TEMPLATES).map((n) => `<button class="chip" data-action="new-list" data-value="${n}">+ ${n}</button>`).join('')}</div>
  <div class="dialog-actions"><span class="spacer"></span><button class="btn" data-action="close">Annuler</button></div>`;

function folderDialog(c) {
  return `<form data-form="folder" data-id="${esc(c?.name || '')}" autocomplete="off">
    <label class="field">Nom du projet<input name="name" value="${esc(c?.name || '')}" maxlength="30" required></label>
    <div class="field">Icône</div>
    <div class="picks">${PROJECT_ICONS.map((i) => choice('icon', i, icon(i), c?.icon || 'folder')).join('')}</div>
    <div class="field">Couleur</div>${swatches('color', c?.color || COLORS[0])}
    <div class="dialog-actions">${c ? `<button type="button" class="btn danger" data-action="delete-category" data-value="${esc(c.name)}">Retirer</button>` : ''}<span class="spacer"></span>
    <button type="button" class="btn" data-action="close">Annuler</button><button class="btn primary">${c ? 'Enregistrer' : 'Créer'}</button></div></form>`;
}

function noteDialog(n) {
  return `<form data-form="note" data-id="${n.id}">
    <label class="field">Titre<input name="title" value="${esc(n.title)}" maxlength="120" placeholder="Facultatif"></label>
    <label class="field">Note<textarea name="body" rows="10" maxlength="20000" required>${esc(n.body)}</textarea></label>
    <label class="field">Projet<select name="category"><option value="">Aucun</option>${state.categories.map((c) => `<option ${c.name === n.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    ${swatches('color', n.color, true)}
    <label class="row"><input type="checkbox" name="pinned" ${n.pinned ? 'checked' : ''}> Épingler en haut</label>
    <div class="dialog-actions">
      ${n.id ? `<button type="button" class="btn danger" data-action="delete-note" data-id="${n.id}">Supprimer</button>` : ''}<span class="spacer"></span>
      <button type="button" class="btn" data-action="close">Annuler</button><button class="btn primary">Enregistrer</button>
    </div></form>`;
}
