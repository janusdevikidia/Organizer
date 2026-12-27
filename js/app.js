'use strict';
// Navigation, actions et interactions.

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view'), dialog = $('#dialog'), quickInput = $('#quick-input'), search = $('#search');

const NAV = [
  ['today', "Aujourd'hui", "Jour"], ['tasks', 'Tâches', 'Tâches'], ['calendar', 'Calendrier', 'Agenda'],
  ['notes', 'Notes', 'Notes'], ['focus', 'Concentration', 'Focus'], ['stats', 'Statistiques', 'Stats'],
];
const TIMER_KEY = 'organizer-timer';

function loadTimer() {
  try {
    const t = JSON.parse(localStorage.getItem(TIMER_KEY));
    if (t && t.length > 0) return { length: Number(t.length), end: Number(t.end) || 0, left: Number(t.left) || 0 };
  } catch (e) { /* minuteur par défaut */ }
  return { length: 25, end: 0, left: 25 * 60 };
}

const ui = { category: '', showDone: false, month: today().slice(0, 7), day: today(), focusTask: '', timer: loadTimer() };
const currentPage = () => location.hash.replace('#/', '') || 'today';

function applyTheme() {
  const { theme, accent } = state.settings;
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--accent', accent);
  $('meta[name=theme-color]').content = dark ? '#181b25' : '#ffffff';
}

function renderNav(page) {
  const late = state.tasks.filter((t) => !t.done && t.due && t.due <= today()).length;
  const link = ([id, long, short], mobile) => `<a href="#/${id}" class="${page === id ? 'active' : ''}" ${page === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${mobile ? short : long}</span>${!mobile && id === 'today' && late ? `<b class="count">${late}</b>` : ''}</a>`;
  $('#side-nav').innerHTML = NAV.map((n) => link(n)).join('');
  $('#bottom-nav').innerHTML = NAV.map((n) => link(n, true)).join('');
}

function render() {
  const page = currentPage();
  const q = search.value.trim();
  const views = { today: todayView, tasks: tasksView, calendar: calendarView, notes: notesView, focus: focusView, stats: statsView, settings: settingsView };
  view.innerHTML = q ? searchView(q) : (views[page] || todayView)(ui);
  renderNav(views[page] ? page : 'today');
  applyTheme();
  $('#warning').textContent = storageProblem;
  $('#warning').hidden = !storageProblem;
  tick();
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
  dialog.showModal();
}
const editTask = (id) => findTask(id) && openDialog(taskDialog(findTask(id)));
const editNote = (id) => openDialog(noteDialog(state.notes.find((n) => n.id === id) || { id: '', title: '', body: '', color: '', pinned: false }));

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
  state.notes.push({ id: uid(), title: 'Idées', body: 'Une note épinglée reste toujours en haut.', pinned: true, color: COLORS[3], updatedAt: new Date().toISOString() });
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
  reschedule: () => {
    const before = state.tasks.filter((t) => !t.done && t.due && t.due < today()).map((t) => [t.id, t.due]);
    before.forEach(([id]) => { findTask(id).due = today(); });
    commit();
    toast(`${before.length} tâches reportées`, () => before.forEach(([id, due]) => { if (findTask(id)) findTask(id).due = due; }));
  },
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
  'new-on-day': () => { quickInput.value = ` ${fmtDate(ui.day, { day: '2-digit', month: '2-digit', year: 'numeric' })}`; quickInput.focus(); quickInput.setSelectionRange(0, 0); preview(); },
  'timer-set': (el) => { const m = Number(el.dataset.value); ui.timer = { length: m, end: 0, left: m * 60 }; saveTimer(); render(); },
  'timer-toggle': () => {
    const t = ui.timer;
    if (t.end) { t.left = secondsLeft(); t.end = 0; } else t.end = Date.now() + t.left * 1000;
    saveTimer(); render();
  },
  'timer-reset': () => { ui.timer.end = 0; ui.timer.left = ui.timer.length * 60; saveTimer(); render(); },
  'focus-done': () => { const id = ui.focusTask; ui.focusTask = ''; if (findTask(id) && !findTask(id).done) toggle(id); else render(); },
  'delete-category': (el) => {
    if (state.categories.length === 1) return toast('Garde au moins une catégorie.');
    const index = state.categories.findIndex((c) => c.name === el.dataset.value);
    const [gone] = state.categories.splice(index, 1);
    if (ui.category === gone.name) ui.category = '';
    commit();
    toast('Catégorie retirée (les tâches sont conservées)', () => state.categories.splice(index, 0, gone));
  },
  export: () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    link.download = `organizer-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
  wipe: () => {
    if (!confirm('Effacer toutes les tâches, notes et réglages de cet appareil ?')) return;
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

function preview() {
  const p = parseQuick(quickInput.value, state.categories);
  const tags = [];
  if (p.due) tags.push(friendlyDate(p.due));
  if (p.repeat) tags.push(`↻ ${REPEAT[p.repeat]}`);
  if (p.priority !== 'medium') tags.push(`Priorité ${PRIORITY[p.priority].label.toLowerCase()}`);
  if (p.category) tags.push(p.category);
  $('#quick-preview').innerHTML = tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('');
}
quickInput.addEventListener('input', preview);

$('#quick').addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = parseQuick(quickInput.value, state.categories);
  if (!fields.title) return quickInput.focus();
  const page = currentPage();
  if (!fields.category && page === 'tasks') fields.category = ui.category;
  if (!fields.due && page === 'today') fields.due = today();
  if (!fields.due && page === 'calendar') fields.due = ui.day;
  const task = newTask(fields);
  state.tasks.push(task);
  quickInput.value = '';
  preview();
  search.value = '';
  commit();
  toast(task.due ? `Ajoutée pour : ${friendlyDate(task.due).toLowerCase()}` : 'Tâche ajoutée', () => { state.tasks = state.tasks.filter((t) => t.id !== task.id); });
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  const type = form.dataset.form;
  if (!type) return;
  e.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const { id } = form.dataset;
  if (type === 'category') {
    const name = values.name.trim();
    if (!name) return;
    if (state.categories.some((c) => fold(c.name) === fold(name))) return toast('Cette catégorie existe déjà.');
    state.categories.push({ name, color: values.color });
  } else if (type === 'task') {
    const task = findTask(id);
    if (!values.title.trim()) return;
    if (task) {
      if (values.due !== task.due) task.repeatDay = 0;
      Object.assign(task, values, { title: values.title.trim() });
      task.subtasks = [...form.querySelectorAll('.subtask')].map((row) => ({
        id: row.dataset.sub, done: row.querySelector('[type=checkbox]').checked, title: row.querySelector('.input').value.trim(),
      })).filter((s) => s.title);
    }
    dialog.close();
  } else if (type === 'note') {
    if (!values.body.trim()) return;
    const note = { title: values.title.trim(), body: values.body, color: values.color || '', pinned: !!values.pinned, updatedAt: new Date().toISOString() };
    const existing = state.notes.find((n) => n.id === id);
    if (existing) Object.assign(existing, note); else state.notes.push({ id: uid(), ...note });
    dialog.close();
  }
  commit();
});

view.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.setting) { state.settings[el.dataset.setting] = el.value.trim(); commit(); }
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
  const before = task.due;
  task.due = day.dataset.value;
  task.repeatDay = 0;
  ui.day = task.due;
  commit();
  toast(`Déplacée au ${fmtDate(task.due)}`, () => { task.due = before; });
});

// Glisser vers la droite pour terminer (tactile)
let swipe = null;
view.addEventListener('touchstart', (e) => {
  const row = e.target.closest('.task:not(.done)');
  swipe = row && { row, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 };
}, { passive: true });
view.addEventListener('touchmove', (e) => {
  if (!swipe) return;
  const dx = e.touches[0].clientX - swipe.x;
  if (Math.abs(e.touches[0].clientY - swipe.y) > Math.abs(dx)) return;
  swipe.dx = Math.max(0, dx);
  swipe.row.style.transform = `translateX(${Math.min(swipe.dx, 120)}px)`;
}, { passive: true });
const endSwipe = (e) => {
  if (!swipe) return;
  swipe.row.style.transform = '';
  if (e.type === 'touchend' && swipe.dx > 90) toggle(swipe.row.dataset.task);
  swipe = null;
};
view.addEventListener('touchend', endSwipe);
view.addEventListener('touchcancel', endSwipe);

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || dialog.open || e.target.matches('input, textarea, select')) {
    if (e.key === 'Escape' && e.target === search) { search.value = ''; search.blur(); render(); }
    return;
  }
  if (e.key === 'n') { e.preventDefault(); quickInput.focus(); }
  else if (e.key === '/') { e.preventDefault(); search.focus(); }
  else if (NAV[Number(e.key) - 1]) location.hash = `#/${NAV[Number(e.key) - 1][0]}`;
});

search.addEventListener('input', render);
window.addEventListener('hashchange', () => { search.value = ''; render(); window.scrollTo(0, 0); });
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
