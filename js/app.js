'use strict';
// Navigation, actions et interactions.

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view'), dialog = $('#dialog'), search = $('#search'), searchBar = $('#search-bar');

const NAV = [['inbox', 'Tâches', 'tasks'], ['calendar', 'Calendrier', 'calendar'], ['folders', 'Projets', 'folder']];
const SECTION = { notes: 'folders', list: 'folders', project: 'folders', smart: 'folders', focus: 'folders', stats: 'folders', settings: 'folders' };
const VIEWS = { inbox: inboxView, calendar: calendarView, folders: foldersView, smart: smartView, project: projectView, list: listView, notes: notesView, focus: focusView, stats: statsView, settings: settingsView };
const TIMER_KEY = 'organizer-timer';

function loadTimer() {
  try {
    const t = JSON.parse(localStorage.getItem(TIMER_KEY));
    if (t && t.length > 0) return { length: Number(t.length), end: Number(t.end) || 0, left: Number(t.left) || 0 };
  } catch (e) { /* minuteur par défaut */ }
  return { length: 25, end: 0, left: 25 * 60 };
}

const ui = { tab: 'today', expanded: new Set(), folded: new Set(), category: '', showDone: false, month: today().slice(0, 7), day: today(), focusTask: '', timer: loadTimer() };
const currentRoute = () => location.hash.replace('#/', '').split('/');
const currentPage = () => VIEWS[currentRoute()[0]] ? currentRoute()[0] : 'inbox';
const currentProject = () => { try { return currentPage() === 'project' ? decodeURIComponent(currentRoute()[1]) : ''; } catch (e) { return ''; } };

// Chaque couleur principale a sa version claire, sa version sombre et la couleur du texte posé dessus.
const ACCENTS = { '#881337': ['#640023', '#ffb2bd'] };

function applyTheme() {
  const { theme, accent } = state.settings;
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  const [light, night] = ACCENTS[accent] || [accent, `color-mix(in srgb, ${accent} 55%, white)`];
  root.style.setProperty('--accent', dark ? night : light);
  const pale = ['#feb63c', '#f59e0b', '#0ea5e9', '#10b981'].includes(accent);
  root.style.setProperty('--on-accent', dark ? '#3a0014' : pale ? '#1b1c19' : '#fff');
  $('meta[name=theme-color]').content = dark ? '#131411' : '#fbf9f4';
}

function renderNav(page) {
  const due = state.tasks.filter((t) => !t.done && t.due && t.due <= today()).length;
  const current = SECTION[page] || page;
  const html = NAV.map(([id, label, glyph]) => `<a href="#/${id}" class="${current === id ? 'active' : ''}" ${current === id ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span>${id === 'inbox' && due ? `<b class="count">${due}</b>` : ''}</a>`).join('');
  $('#side-nav').innerHTML = html;
  $('#bottom-nav').innerHTML = html;
}

function render() {
  const [, id] = currentRoute();
  const page = currentPage();
  const q = search.value.trim();
  // La recherche de l'écran Dossiers doit survivre à un nouveau rendu.
  const folderQuery = $('#folder-search')?.value || '';
  view.innerHTML = q ? searchView(q) : VIEWS[page](ui, id);
  if (folderQuery && $('#folder-search')) { $('#folder-search').value = folderQuery; filterFolders(); }
  document.body.dataset.page = q ? 'search' : page;
  renderNav(page);
  updateComposer();
  applyTheme();
  $('#warning').textContent = storageProblem;
  $('#warning').hidden = !storageProblem;
  tick();
}

function filterFolders() {
  const q = $('#folder-search').value.trim();
  $('#folder-results').hidden = !q;
  $('#folder-content').hidden = !!q;
  $('#folder-results').innerHTML = q ? searchView(q, false) : '';
}

function commit() { save(); render(); }

// --- Message temporaire avec annulation ---
let toastTimer;
function toast(message, undo) {
  const box = $('#toast');
  box.innerHTML = `<span>${esc(message)}</span>`;
  if (undo) {
    const button = document.createElement('button');
    button.textContent = 'Annuler';
    button.onclick = () => { undo(); box.hidden = true; commit(); };
    box.append(button);
  }
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 6000);
}

// Retire des éléments et permet de les remettre.
function remove(kind, ids, message) {
  const removed = state[kind].filter((x) => ids.includes(x.id));
  state[kind] = state[kind].filter((x) => !ids.includes(x.id));
  commit();
  toast(message, () => { state[kind].push(...removed.filter((r) => !state[kind].some((x) => x.id === r.id))); });
}

const newTask = (fields) => normalize({ categories: state.categories, tasks: [{ id: uid(), ...fields }] }).tasks[0];
const findTask = (id) => state.tasks.find((t) => t.id === id);

function toggle(id) {
  const t = findTask(id);
  if (!t) return;
  const flip = () => {
    const task = findTask(id);
    if (!task) return;
    task.done = !task.done;
    task.doneAt = task.done ? today() : '';
    if (task.done && task.repeat) {
      const next = newTask({
        ...task, id: uid(), done: false, doneAt: '', due: nextOccurrence(task), spawned: '',
        repeatDay: task.repeatDay || fromISO(task.due || today()).getDate(), createdAt: new Date().toISOString(),
        subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
      });
      state.tasks.push(next);
      next.postponed = 0;
      task.spawned = next.id;
    } else if (!task.done && task.spawned) {
      state.tasks = state.tasks.filter((x) => x.id !== task.spawned || x.done);
      task.spawned = '';
    }
  };
  flip();
  commit();
  if (findTask(id).done) toast(t.repeat ? 'Fait ! La prochaine fois est planifiée.' : 'Tâche terminée', () => { if (findTask(id)?.done) flip(); });
}

function openDialog(html) {
  dialog.innerHTML = html;
  if (!dialog.open) dialog.showModal();
}
const editTask = (id) => findTask(id) && openDialog(taskDialog(findTask(id), false));

function addTask(due) {
  if (!due && !composer.hidden && !dialog.open) return composerInput.focus();
  openFullDialog(due);
}

function openFullDialog(due, text = '') {
  const page = currentPage();
  const inFolder = page === 'project';
  const draft = { id: '', title: text, due: due ?? (inFolder ? '' : today()), time: '', repeat: '', priority: 'medium', category: inFolder ? currentProject() : page === 'inbox' ? ui.category : '', subtasks: [], details: '' };
  if (page === 'calendar' && !due) draft.due = ui.day;
  defaults = { due: draft.due, category: draft.category };
  openDialog(taskDialog(draft, true));
  touched = new Set(due ? ['when'] : []);
  keepText = false;
  dialog.querySelector('[name=title]').focus();
  if (text) recognize(dialog.querySelector('form'));
}

// --- Ajout en une ligne : écrire, Entrée, c'est fait ---
const composer = $('#composer'), composerInput = $('#composer-input');

// La date et le projet par défaut suivent ce qui est affiché à l'écran.
function context() {
  const [page, id] = currentRoute();
  const tab = { today: today(), next: addDays(today(), 1), all: '' };
  if (page === 'calendar') return { due: ui.day, category: '' };
  if (page === 'project') return { due: '', category: currentProject() };
  if (page === 'smart') return { due: id === 'due' ? today() : '', category: '' };
  return { due: tab[ui.tab], category: ui.category };
}

function draftFrom(text) {
  const p = parseQuick(text, state.categories), c = context();
  const category = p.category || c.category || suggestCategory(p.title, state.tasks, state.categories);
  return { title: p.title || text.trim(), due: p.due || c.due, time: p.time, repeat: p.repeat, priority: p.priority, category };
}

function updateComposer() {
  const [page, id] = currentRoute();
  const visible = !search.value.trim() && (['inbox', 'calendar', 'project'].includes(currentPage()) || (page === 'smart' && ['due', 'later'].includes(id)));
  composer.hidden = !visible;
  document.body.classList.toggle('composing', visible);
  preview();
}

function preview() {
  const text = composerInput.value.trim();
  const box = $('#composer-preview');
  box.hidden = !text;
  if (!text) return;
  const d = draftFrom(text);
  box.innerHTML = [d.due ? friendlyDate(d.due) : 'Sans date', d.time, d.category, d.priority === 'high' ? 'Important' : '', d.repeat ? REPEAT[d.repeat] : '']
    .filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');
}

// Une ligne par tâche : coller une liste crée toutes les tâches d'un coup.
function quickAdd(lines) {
  const added = [];
  for (const line of lines) {
    const text = line.replace(/^\s*(?:[-*•]|\d+[.)]|\[ ?\])\s*/, '').trim();
    if (!text) continue;
    const task = newTask({ ...draftFrom(text), id: uid() });
    if (task) { state.tasks.push(task); added.push(task); }
  }
  if (!added.length) return;
  commit();
  const [one] = added;
  const message = added.length > 1 ? `${added.length} tâches ajoutées`
    : `Ajoutée : ${[one.due ? friendlyDate(one.due).toLowerCase() : 'sans date', one.category].filter(Boolean).join(' · ')}`;
  toast(message, () => { state.tasks = state.tasks.filter((t) => !added.some((a) => a.id === t.id)); });
}

composerInput.addEventListener('input', preview);
composerInput.addEventListener('paste', (e) => {
  const text = e.clipboardData.getData('text');
  if (!/\n./.test(text.trim())) return;
  e.preventDefault();
  quickAdd(text.split(/\r?\n/));
});
composer.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = composerInput.value;
  composerInput.value = '';
  quickAdd([text]);
  preview();
  composerInput.focus();
});

// Les mots comme « demain » dans le titre règlent les choix, tant qu'on n'y a pas touché.
let touched = new Set(), keepText = false, defaults = {};

function recognize(form) {
  const p = parseQuick(form.elements.title.value, state.categories);
  const note = $('#recognized');
  const found = !keepText && (p.due || p.time || p.category || p.repeat || p.priority !== 'medium');
  const set = (name, value) => { const el = [...form.querySelectorAll(`[name=${name}]`)].find((x) => x.value === value); if (el) el.checked = true; return !!el; };
  if (!touched.has('when')) {
    const due = found && p.due ? p.due : defaults.due;
    if (!set('when', due)) set('when', 'custom');
    form.elements.date.value = due;
    form.elements.date.hidden = form.elements.when.value !== 'custom';
  }
  const guess = found && p.category ? '' : !defaults.category && suggestCategory(p.title, state.tasks, state.categories);
  if (!touched.has('category')) set('category', found && p.category ? p.category : guess || defaults.category);
  if (!touched.has('time')) {
    form.elements.time.value = found ? p.time : '';
    if (found && p.time) form.querySelector('details').open = true;
  }
  const hint = $('#suggested');
  hint.hidden = !guess || touched.has('category');
  hint.textContent = guess ? `Projet proposé d'après tes tâches : ${guess}` : '';
  if (!touched.has('repeat')) form.elements.repeat.value = found ? p.repeat : '';
  if (!touched.has('important')) form.elements.important.checked = !!found && p.priority === 'high';
  note.hidden = !found;
  if (found) note.innerHTML = `Titre enregistré : <b>${esc(p.title || '…')}</b> · <button type="button" class="link" data-action="keep-text">Garder mon texte tel quel</button>`;
}

// Préparer ma journée
let planQueue = [], planTotal = 0, planBackup = null, planView = planDialog;
function planNext() {
  const t = planQueue.length && findTask(planQueue[0]);
  if (t) openDialog(planView(t, planTotal - planQueue.length + 1, planTotal));
  else dialog.close();
}
dialog.addEventListener('close', () => {
  if (!planBackup) return;
  const backup = planBackup;
  planBackup = null;
  if (JSON.stringify(backup) !== JSON.stringify(state.tasks)) toast(planView === triageDialog ? 'Tri terminé' : 'Journée préparée', () => { state.tasks = backup; });
});

function moveTask(id, due) {
  const t = findTask(id);
  const before = t.due;
  const count = t.postponed;
  reschedule(t, due);
  commit();
  toast(`Reportée : ${friendlyDate(due).toLowerCase()}`, () => { const x = findTask(id); if (x) Object.assign(x, { due: before, postponed: count }); });
}
const editNote = (id) => openDialog(noteDialog(state.notes.find((n) => n.id === id) || { id: '', title: '', body: '', color: '', pinned: false, category: currentProject() }));

// --- Minuteur ---
const secondsLeft = () => ui.timer.end ? Math.max(0, Math.round((ui.timer.end - Date.now()) / 1000)) : ui.timer.left;
function saveTimer() { try { localStorage.setItem(TIMER_KEY, JSON.stringify(ui.timer)); } catch (e) { /* facultatif */ } }

function beep() {
  try {
    const audio = new AudioContext(), osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = 660; gain.gain.value = 0.15;
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + 0.6);
    osc.onended = () => audio.close();
  } catch (e) { /* son indisponible */ }
}

function tick() {
  const left = secondsLeft();
  if (ui.timer.end && left === 0) {
    const { length } = ui.timer;
    const day = toISO(new Date(ui.timer.end));
    ui.timer = { length, end: 0, left: length * 60 };
    saveTimer();
    if (length > 5) state.focus[day] = (state.focus[day] || 0) + length;
    beep();
    toast(length > 5 ? 'Session terminée. Prends une pause !' : 'Pause terminée.');
    commit();
    return;
  }
  const text = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
  document.title = ui.timer.end ? `${text} · Organizer` : 'Organizer';
  if ($('#clock')) {
    $('#clock').textContent = text;
    $('#ring').style.setProperty('--p', `${100 - left / (ui.timer.length * 60) * 100}%`);
  }
}

function loadDemo() {
  const add = (title, offset, category, priority = 'medium', extra = {}) =>
    state.tasks.push(newTask({ id: uid(), title, category, priority, due: offset === null ? '' : addDays(today(), offset), ...extra }));
  add('Répondre au mail de l’équipe', 0, 'Travail', 'high');
  add('Faire les courses', 0, 'Courses', 'medium', { subtasks: [{ title: 'Pain' }, { title: 'Fruits' }, { title: 'Café' }] });
  add('Réviser le chapitre 3', 2, 'Études');
  add('Arroser les plantes', 1, 'Perso', 'low', { repeat: 'weekly' });
  add('Planifier les vacances', null, 'Perso', 'low');
  add('Rappeler le dentiste', -1, 'Perso');
  state.habits.push({ id: uid(), name: 'Lire 10 pages', log: [addDays(today(), -2), addDays(today(), -1)] });
  state.lists.push({ id: uid(), name: 'Courses', items: TEMPLATES.Courses.map((title) => ({ id: uid(), title, done: false })) });
  state.notes.push({ id: uid(), title: 'Idées', body: 'Une note épinglée reste toujours en haut.', pinned: true, color: COLORS[3], updatedAt: new Date().toISOString() });
}

const findList = (id) => state.lists.find((l) => l.id === id);

function download(name, text, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const ACTIONS = {
  toggle: (el) => toggle(el.dataset.id),
  edit: (el) => editTask(el.dataset.id),
  'edit-note': (el) => editNote(el.dataset.id),
  'new-note': () => editNote(''),
  close: () => dialog.close(),
  'add-sub': () => { $('#subtasks').insertAdjacentHTML('beforeend', subtaskRow({ id: uid(), title: '', done: false })); $('#subtasks .subtask:last-child .input').focus(); },
  'remove-sub': (el) => el.closest('.subtask').remove(),
  'delete-task': (el) => { dialog.close(); remove('tasks', [el.dataset.id], 'Tâche supprimée'); },
  'delete-note': (el) => { dialog.close(); remove('notes', [el.dataset.id], 'Note supprimée'); },
  'clear-done': () => remove('tasks', state.tasks.filter((t) => t.done && (!ui.category || t.category === ui.category)).map((t) => t.id), 'Tâches terminées supprimées'),
  filter: (el) => { ui.category = el.dataset.value; render(); },
  'show-done': () => { ui.showDone = !ui.showDone; render(); },
  demo: () => { loadDemo(); commit(); },
  day: (el) => { ui.day = el.dataset.value; ui.month = ui.day.slice(0, 7); render(); },
  month: (el) => {
    const step = Number(el.dataset.value);
    const d = step ? fromISO(`${ui.month}-01`) : new Date();
    d.setMonth(d.getMonth() + step);
    ui.month = toISO(d).slice(0, 7);
    ui.day = step ? `${ui.month}-01` : today();
    render();
  },
  'new-task': (el) => addTask(el.dataset.due),
  'more-options': () => { const text = composerInput.value; composerInput.value = ''; preview(); openFullDialog(context().due, text); },
  tab: (el) => { ui.tab = el.dataset.value; render(); },
  expand: (el) => { const { id } = el.dataset; if (!ui.expanded.delete(id)) ui.expanded.add(id); render(); },
  fold: (el) => { const name = el.dataset.value; if (!ui.folded.delete(name)) ui.folded.add(name); render(); },
  'keep-text': () => { keepText = true; recognize(dialog.querySelector('form')); },
  postpone: (el) => openDialog(postponeDialog(findTask(el.dataset.id))),
  move: (el) => { dialog.close(); moveTask(el.dataset.id, el.dataset.value); },
  plan: () => startQueue(planDialog, state.tasks.filter((t) => !t.done && t.due && t.due < today())),
  triage: () => startQueue(triageDialog, state.tasks.filter((t) => !t.done && !t.due)),
  lighten: () => openDialog(lightenDialog(lightenPlan(state.tasks))),
  'apply-lighten': () => {
    const backup = structuredClone(state.tasks);
    const plan = lightenPlan(state.tasks);
    plan.forEach(({ task, due }) => reschedule(task, due));
    dialog.close();
    commit();
    toast(`${plural(plan.length, 'tâche')} décalée${plan.length > 1 ? 's' : ''}`, () => { state.tasks = backup; });
  },
  split: (el) => {
    editTask(el.dataset.id);
    dialog.querySelector('details').open = true;
    ACTIONS['add-sub']();
  },
  create: () => openDialog(createDialog()),
  'new-folder': () => openDialog(folderDialog()),
  'edit-folder': (el) => openDialog(folderDialog(state.categories.find((c) => c.name === el.dataset.value))),
  decide: (el) => {
    const t = findTask(el.dataset.id), what = el.dataset.value;
    if (t && what === 'delete') state.tasks = state.tasks.filter((x) => x.id !== t.id);
    else if (t && what === 'done') toggle(t.id);
    else if (t && what !== 'keep') reschedule(t, what === 'today' ? today() : what === 'tomorrow' ? addDays(today(), 1) : nextWeekday(1));
    planQueue.shift();
    commit();
    planNext();
  },
  habit: (el) => {
    const h = state.habits.find((x) => x.id === el.dataset.id);
    h.log = h.log.includes(today()) ? h.log.filter((d) => d !== today()) : [...h.log, today()];
    commit();
  },
  'edit-habit': (el) => openDialog(habitDialog(state.habits.find((h) => h.id === el.dataset.id))),
  'delete-habit': (el) => { dialog.close(); remove('habits', [el.dataset.id], 'Habitude supprimée'); },
  'new-list': (el) => {
    const name = el.dataset.value;
    const list = { id: uid(), name: name === 'Liste vide' ? 'Nouvelle liste' : name, items: TEMPLATES[name].map((title) => ({ id: uid(), title, done: false })) };
    state.lists.push(list);
    save();
    if (dialog.open) dialog.close();
    location.hash = `#/list/${list.id}`;
  },
  item: (el) => { const i = findList(el.dataset.list).items.find((x) => x.id === el.dataset.id); i.done = !i.done; commit(); },
  'delete-item': (el) => {
    const list = findList(el.dataset.list);
    const index = list.items.findIndex((x) => x.id === el.dataset.id);
    const [gone] = list.items.splice(index, 1);
    commit();
    toast('Élément retiré', () => findList(list.id)?.items.splice(index, 0, gone));
  },
  uncheck: (el) => {
    const list = findList(el.dataset.id);
    const ids = list.items.filter((i) => i.done).map((i) => i.id);
    list.items.forEach((i) => { i.done = false; });
    commit();
    toast('Liste remise à zéro', () => findList(list.id)?.items.forEach((i) => { if (ids.includes(i.id)) i.done = true; }));
  },
  'delete-list': (el) => { location.hash = '#/folders'; remove('lists', [el.dataset.id], 'Liste supprimée'); },
  ics: (el) => {
    const t = findTask(el.dataset.id);
    if (!t.due) return toast("Donne d'abord une date à la tâche, puis enregistre.");
    download(`rappel-${t.due}.ics`, toICS(t), 'text/calendar');
  },
  focus: (el) => { ui.focusTask = el.dataset.id; dialog.close(); location.hash = '#/focus'; },
  'toggle-search': () => {
    searchBar.hidden = !searchBar.hidden;
    if (searchBar.hidden) { search.value = ''; render(); } else search.focus();
  },
  'timer-set': (el) => { const m = Number(el.dataset.value); ui.timer = { length: m, end: 0, left: m * 60 }; saveTimer(); render(); },
  'timer-toggle': () => {
    const t = ui.timer;
    if (t.end) { t.left = secondsLeft(); t.end = 0; } else t.end = Date.now() + t.left * 1000;
    saveTimer(); render();
  },
  'timer-reset': () => { ui.timer.end = 0; ui.timer.left = ui.timer.length * 60; saveTimer(); render(); },
  'focus-done': () => { const id = ui.focusTask; ui.focusTask = ''; if (findTask(id) && !findTask(id).done) toggle(id); else render(); },
  'delete-category': (el) => {
    if (state.categories.length === 1) return toast('Garde au moins un projet.');
    const index = state.categories.findIndex((c) => c.name === el.dataset.value);
    const [gone] = state.categories.splice(index, 1);
    if (ui.category === gone.name) ui.category = '';
    if (dialog.open) dialog.close();
    if (currentPage() === 'project') location.hash = '#/folders';
    commit();
    toast('Projet retiré (tâches et notes conservées)', () => state.categories.splice(index, 0, gone));
  },
  export: () => download(`organizer-${today()}.json`, JSON.stringify(state, null, 2), 'application/json'),
  wipe: () => {
    if (!confirm('Effacer toutes les tâches, listes, notes, habitudes et réglages de cet appareil ?')) return;
    const backup = state;
    state = normalize({});
    commit();
    toast('Tout a été effacé', () => { state = backup; });
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) ACTIONS[el.dataset.action]?.(el);
});

dialog.addEventListener('input', (e) => {
  const form = e.target.form;
  if (form?.dataset.form !== 'task') return;
  const name = e.target.name === 'date' ? 'when' : e.target.name;
  if (name === 'title') { if (!form.dataset.id) recognize(form); return; }
  touched.add(name);
  if (e.target.name === 'date') form.querySelector('[name=when][value=custom]').checked = true;
  if (name === 'when') form.elements.date.hidden = form.elements.when.value !== 'custom';
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  const type = form.dataset.form;
  if (!type) return;
  e.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const { id } = form.dataset;
  if (type === 'folder') {
    const name = values.name.trim();
    if (!name) return;
    const current = state.categories.find((c) => c.name === id);
    if (state.categories.some((c) => c !== current && fold(c.name) === fold(name))) return toast('Ce projet existe déjà.');
    const fields = { name, color: values.color, icon: values.icon };
    dialog.close();
    if (current) {
      [...state.tasks, ...state.notes].forEach((x) => { if (x.category === id) x.category = name; });
      Object.assign(current, fields);
      if (ui.category === id) ui.category = name;
      if (currentPage() === 'project') { save(); location.hash = projectHref(name); }
    } else state.categories.push(fields);
  } else if (type === 'task') {
    const existing = findTask(id);
    let title = values.title.trim();
    if (!existing && !keepText) title = parseQuick(title, state.categories).title || title;
    if (!title) return;
    const due = values.when === 'custom' ? values.date : values.when;
    const fields = {
      title, due: values.repeat && !due ? today() : due, time: values.time, repeat: values.repeat, category: values.category || '', details: values.details,
      priority: values.important ? 'high' : existing && existing.priority !== 'high' ? existing.priority : 'medium',
      subtasks: [...form.querySelectorAll('.subtask')].map((row) => ({
        id: row.dataset.sub, done: row.querySelector('[type=checkbox]').checked, title: row.querySelector('.input').value.trim(),
      })).filter((s) => s.title),
    };
    if (fields.time && !fields.due) fields.due = today();
    if (existing) {
      if (fields.due !== existing.due) reschedule(existing, fields.due);
      Object.assign(existing, fields);
    } else {
      const task = newTask({ ...fields, id: uid() });
      state.tasks.push(task);
      toast(task.due ? `Ajoutée pour : ${friendlyDate(task.due).toLowerCase()}` : 'Ajoutée sans date', () => { state.tasks = state.tasks.filter((t) => t.id !== task.id); });
    }
    dialog.close();
  } else if (type === 'habit') {
    const name = values.name.trim();
    if (!name) return;
    const habit = state.habits.find((h) => h.id === id);
    if (habit) habit.name = name; else state.habits.push({ id: uid(), name, log: [] });
    dialog.close();
  } else if (type === 'item') {
    const title = values.title.trim();
    if (!title) return;
    findList(id).items.push({ id: uid(), title, done: false });
    commit();
    return $('#item-input').focus();
  } else if (type === 'note') {
    if (!values.body.trim()) return;
    const note = { title: values.title.trim(), body: values.body, color: values.color || '', category: values.category || '', pinned: !!values.pinned, updatedAt: new Date().toISOString() };
    const existing = state.notes.find((n) => n.id === id);
    if (existing) Object.assign(existing, note); else state.notes.push({ id: uid(), ...note });
    dialog.close();
  }
  commit();
});

view.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.step) {
    const step = findTask(el.dataset.id)?.subtasks.find((x) => x.id === el.dataset.step);
    if (step) { step.done = el.checked; commit(); }
  }
  else if (el.dataset.listName) { const l = findList(el.dataset.listName); l.name = el.value.trim() || l.name; commit(); }
  else if (el.dataset.setting) { state.settings[el.dataset.setting] = el.value.trim(); commit(); }
  else if (el.name === 'accent') { state.settings.accent = el.value; commit(); }
  else if (el.id === 'focus-task') { ui.focusTask = el.value; render(); }
  else if (el.id === 'import' && el.files[0]) {
    el.files[0].text().then((text) => {
      const data = JSON.parse(text);
      if (!Array.isArray(data.tasks) || !Array.isArray(data.notes)) throw new Error('format');
      if (!confirm('Remplacer les données actuelles par celles du fichier ?')) return;
      const backup = state;
      state = normalize(data);
      commit();
      toast('Données importées', () => { state = backup; });
    }).catch(() => toast("Ce fichier n'est pas une sauvegarde Organizer."));
    el.value = '';
  }
});

// Glisser-déposer dans le calendrier
view.addEventListener('dragstart', (e) => { if (e.target.dataset?.drag) e.dataTransfer.setData('text/plain', e.target.dataset.drag); });
view.addEventListener('dragover', (e) => { const day = e.target.closest('.day'); if (day) { e.preventDefault(); day.classList.add('over'); } });
view.addEventListener('dragleave', (e) => e.target.closest('.day')?.classList.remove('over'));
view.addEventListener('drop', (e) => {
  const day = e.target.closest('.day');
  const task = findTask(e.dataTransfer.getData('text/plain'));
  if (!day || !task) return;
  e.preventDefault();
  const before = task.due, count = task.postponed;
  reschedule(task, day.dataset.value);
  ui.day = task.due;
  commit();
  toast(`Déplacée au ${fmtDate(task.due)}`, () => { Object.assign(task, { due: before, postponed: count }); });
});

// Glisser vers la droite pour terminer (tactile)
let swipe = null;
view.addEventListener('touchstart', (e) => {
  const row = !e.target.closest('.steps') && e.target.closest('.task[data-task]:not(.done)');
  swipe = row && { row, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 };
}, { passive: true });
view.addEventListener('touchmove', (e) => {
  if (!swipe) return;
  const dx = e.touches[0].clientX - swipe.x;
  if (Math.abs(e.touches[0].clientY - swipe.y) > Math.abs(dx)) return;
  swipe.dx = dx;
  swipe.row.style.transform = `translateX(${Math.max(-120, Math.min(dx, 120))}px)`;
}, { passive: true });
const endSwipe = (e) => {
  if (!swipe) return;
  swipe.row.style.transform = '';
  const id = swipe.row.dataset.task;
  if (e.type === 'touchend' && swipe.dx > 90) toggle(id);
  else if (e.type === 'touchend' && swipe.dx < -90) openDialog(postponeDialog(findTask(id)));
  swipe = null;
};
view.addEventListener('touchend', endSwipe);
view.addEventListener('touchcancel', endSwipe);

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || dialog.open || e.target.matches('input, textarea, select')) {
    if (e.key === 'Escape' && e.target === search) { search.value = ''; searchBar.hidden = true; render(); }
    return;
  }
  if (e.key === 'n') { e.preventDefault(); addTask(); }
  else if (e.key === '/') { e.preventDefault(); searchBar.hidden = false; search.focus(); }
  else if (NAV[Number(e.key) - 1]) location.hash = `#/${NAV[Number(e.key) - 1][0]}`;
});

search.addEventListener('input', render);
view.addEventListener('input', (e) => { if (e.target.id === 'folder-search') filterFolders(); });

function startQueue(dialogView, tasks) {
  planView = dialogView;
  planQueue = [...tasks].sort(bySmart).map((t) => t.id);
  planTotal = planQueue.length;
  planBackup = structuredClone(state.tasks);
  planNext();
}

// --- Trier les projets : tirer la poignée, ou maintenir la carte ---
let drag = null, holdTimer, justDragged = false;

function saveOrder(names) {
  state.categories.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
  save();
}
const projectNames = (list) => [...list.querySelectorAll('[data-project]')].map((el) => el.dataset.project);

view.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('#project-list .project');
  if (!card || e.button || e.target.closest('.project-tasks, [data-action]')) return;
  const begin = () => {
    drag = { card, list: card.parentElement };
    // Pendant le tri, les tâches se replient : les cartes restent courtes et la carte tenue reste sous le doigt.
    const top = card.getBoundingClientRect().top;
    drag.list.classList.add('sorting');
    window.scrollBy(0, card.getBoundingClientRect().top - top);
    card.classList.add('dragging');
    navigator.vibrate?.(15);
  };
  if (e.target.closest('.handle')) { e.preventDefault(); begin(); return; }
  const { clientX: x, clientY: y } = e;
  holdTimer = setTimeout(begin, 400);
  const cancel = (ev) => {
    if (ev.type === 'pointermove' && Math.hypot(ev.clientX - x, ev.clientY - y) < 8) return;
    clearTimeout(holdTimer);
    ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => removeEventListener(n, cancel));
  };
  ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => addEventListener(n, cancel));
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('#project-list .project');
  if (!over || over === drag.card) return;
  const after = drag.card.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING;
  drag.list.insertBefore(drag.card, after ? over.nextSibling : over);
});
const drop = () => {
  if (!drag) return;
  drag.card.classList.remove('dragging');
  drag.list.classList.remove('sorting');
  saveOrder(projectNames(drag.list));
  drag = null;
  justDragged = true;
  setTimeout(() => { justDragged = false; }, 50);
};
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
view.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
view.addEventListener('click', (e) => { if (justDragged) e.preventDefault(); }, true);
view.addEventListener('contextmenu', (e) => { if (e.target.closest('.project')) e.preventDefault(); });
view.addEventListener('keydown', (e) => {
  const handle = e.target.closest('#project-list .handle');
  if (!handle || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const card = handle.closest('.project'), list = card.parentElement;
  const other = e.key === 'ArrowUp' ? card.previousElementSibling : card.nextElementSibling;
  if (!other) return;
  list.insertBefore(card, e.key === 'ArrowUp' ? other : other.nextSibling);
  saveOrder(projectNames(list));
  handle.focus();
});
window.addEventListener('hashchange', () => { search.value = ''; searchBar.hidden = true; render(); window.scrollTo(0, 0); });
window.addEventListener('storage', (e) => { if (e.key === KEY) { state = loadState(); render(); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

// Après minuit, « Aujourd'hui » doit changer.
let shownDay = today();
setInterval(() => {
  tick();
  if (today() !== shownDay && !dialog.open) { shownDay = today(); ui.day = today(); render(); }
}, 1000);

document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
