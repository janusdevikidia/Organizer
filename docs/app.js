'use strict';

// Les données restent dans le navigateur (localStorage).
const KEY = 'organizer-data';
const PRIORITIES = { 'Urgent': '🔴 Urgent', 'Moyen': '🟠 Moyen', 'Pas-urgent': '🟢 Pas urgent' };
const CATEGORIES = { 'Général': '📂 Général', 'Travail': '💼 Travail', 'Perso': '🏠 Perso', 'Courses': '🛒 Courses' };
const content = document.getElementById('content');

function warn(message) {
    const box = document.getElementById('warning');
    box.textContent = message;
    box.hidden = false;
}

function load() {
    try {
        const data = JSON.parse(localStorage.getItem(KEY) || '{}');
        return { tasks: data.tasks || [], notes: data.notes || [] };
    } catch (e) {
        warn('Impossible de lire les données enregistrées dans ce navigateur.');
        return null;
    }
}

// Relit les données avant d'écrire, pour ne pas écraser ce qu'un autre onglet a ajouté.
function update(change) {
    const data = load();
    if (!data) return false;
    change(data);
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
        return true;
    } catch (e) {
        warn("Impossible d'enregistrer : le stockage du navigateur est bloqué ou plein.");
        return false;
    }
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const esc = (text) => String(text).replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Nombre de jours entre aujourd'hui et une date "AAAA-MM-JJ".
function daysUntil(deadline) {
    const [y, m, d] = deadline.split('-').map(Number);
    const now = new Date();
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

function smartScore(task) {
    let score = { 'Urgent': 50, 'Moyen': 20, 'Pas-urgent': 0 }[task.priority] || 0;
    if (task.deadline) {
        const delta = daysUntil(task.deadline);
        if (delta < 0) score += 1000;
        else if (delta === 0) score += 500;
        else if (delta <= 2) score += 100;
        else if (delta <= 7) score += 50;
        else score -= delta;
    }
    if (task.status === 'En cours') score += 15;
    return score;
}

function friendlyDate(task) {
    if (!task.deadline) return 'Pas de date';
    const delta = daysUntil(task.deadline);
    if (delta < 0) return `Retard de ${-delta}j !`;
    if (delta === 0) return "Aujourd'hui !";
    if (delta === 1) return 'Demain';
    if (delta <= 7) return `Dans ${delta} jours`;
    const [, m, d] = task.deadline.split('-');
    return `${d}/${m}`;
}

function formatCreated(iso) {
    const date = new Date(iso);
    const two = (n) => String(n).padStart(2, '0');
    return `${two(date.getDate())}/${two(date.getMonth() + 1)} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

const options = (list, selected) => Object.entries(list)
    .map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`)
    .join('');

const byNewest = (notes) => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

// --- Pages ---

function homePage({ tasks, notes }) {
    const top = tasks.filter((t) => t.status !== 'Fait')
        .sort((a, b) => smartScore(b) - smartScore(a))
        .slice(0, 3);
    const note = byNewest(notes)[0];
    return `
    <div class="glass-panel">
        <h2>🔥 Urgences du jour</h2>
        ${top.map((t) => `
        <div class="task-card prio-${t.priority}">
            <div>
                <div style="font-weight:bold; font-size:1.1em;">${esc(t.content)}</div>
                <div style="margin-top:5px;">
                    <span class="badge badge-date">⏰ ${friendlyDate(t)}</span>
                    <span class="badge">${esc(t.category)}</span>
                </div>
            </div>
            <button class="btn btn-icon" style="color:#4caf50;" data-action="done" data-id="${t.id}" aria-label="Terminer">✔</button>
        </div>`).join('') || `
        <div style="text-align:center; padding:20px;">
            <div style="font-size:3em;">🎉</div>
            <p>Rien d'urgent. Profite !</p>
        </div>`}
        <a href="#/todo" class="btn btn-add" style="margin-top:10px; background:rgba(255,255,255,0.1);">Voir toutes les tâches</a>
    </div>
    <div class="glass-panel">
        <h2>💡 Dernière pensée</h2>
        ${note ? `
        <p style="font-style:italic; font-size:1.1em; white-space:pre-wrap;">"${esc(note.content)}"</p>
        <div style="text-align:right;"><a href="#/notes" class="btn btn-small">Voir les notes</a></div>`
        : '<p>Pas encore de notes.</p><a href="#/notes" class="btn btn-small">Écrire une note</a>'}
    </div>`;
}

function todoPage({ tasks }, category) {
    const list = tasks.filter((t) => !category || t.category === category)
        .sort((a, b) => (a.status === 'Fait') - (b.status === 'Fait') || smartScore(b) - smartScore(a));
    const filter = (href, label) =>
        `<a href="${href}" class="badge" style="text-decoration:none; color:white; border:1px solid white;">${label}</a>`;
    return `
    <div class="glass-panel">
        <details>
            <summary class="btn btn-add" style="list-style:none; text-align:center;">+ Nouvelle Tâche</summary>
            <form data-form="add-task" style="margin-top:15px;">
                <input type="text" name="content" placeholder="Qu'est-ce qu'il faut faire ?" maxlength="200" required>
                <div class="flex-row">
                    <select name="priority">${options(PRIORITIES, 'Moyen')}</select>
                    <select name="category">${options(CATEGORIES, 'Général')}</select>
                </div>
                <input type="date" name="deadline">
                <button type="submit" class="btn btn-add" style="background:#4facfe;">Sauvegarder</button>
            </form>
        </details>
    </div>
    <div style="display:flex; gap:5px; overflow-x:auto; padding-bottom:10px; margin-bottom:10px;">
        ${filter('#/todo', 'Tout')}${filter('#/todo?cat=Travail', 'Travail')}${filter('#/todo?cat=Perso', 'Perso')}
    </div>
    <div style="padding-bottom:50px;">
        ${list.map((t) => `
        <div class="task-card prio-${t.priority} status-${t.status}">
            <div style="flex:1;">
                <div style="font-size:1.1em; font-weight:600; display:flex; align-items:center; gap:5px;">
                    ${t.priority === 'Urgent' ? '🔴' : ''} ${esc(t.content)}
                </div>
                <div style="font-size:0.85em; opacity:0.8; margin-top:4px;">
                    <span class="badge badge-date">${friendlyDate(t)}</span>
                    <span class="badge">${esc(t.status)}</span>
                </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:5px;">
                ${t.status !== 'Fait' ? `<button class="btn btn-icon" style="background:#4caf50;" data-action="done" data-id="${t.id}" aria-label="Terminer">✔</button>` : ''}
                <a href="#/edit-task/${t.id}" class="btn btn-icon" style="background:#ffa726;" aria-label="Modifier">✏️</a>
                <button class="btn btn-icon" style="background:#ef5350;" data-action="delete-task" data-id="${t.id}" aria-label="Supprimer">🗑</button>
            </div>
        </div>`).join('')}
    </div>`;
}

const formButtons = (cancel) => `
    <div class="flex-row" style="margin-top:20px;">
        <a href="${cancel}" class="btn" style="background:#666; flex:1; text-align:center;">Annuler</a>
        <button type="submit" class="btn btn-add" style="flex:1;">Mettre à jour</button>
    </div>`;

function editTaskPage(task) {
    return `
    <div class="glass-panel">
        <h2>✏️ Modifier la tâche</h2>
        <form data-form="edit-task" data-id="${task.id}">
            <label>Titre</label>
            <input type="text" name="content" value="${esc(task.content)}" maxlength="200" required>
            <label>Priorité</label>
            <select name="priority">${options(PRIORITIES, task.priority)}</select>
            <label>Catégorie</label>
            <select name="category">${options(CATEGORIES, task.category)}</select>
            <label>Date limite</label>
            <input type="date" name="deadline" value="${esc(task.deadline)}">
            ${formButtons('#/todo')}
        </form>
    </div>`;
}

function notesPage({ notes }) {
    return `
    <div class="glass-panel">
        <form data-form="add-note">
            <textarea name="content" placeholder="Écrire une nouvelle note..." required></textarea>
            <button type="submit" class="btn btn-add">Ajouter Note</button>
        </form>
    </div>
    ${byNewest(notes).map((n) => `
    <div class="glass-panel">
        <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
            <small style="opacity:0.6;">${formatCreated(n.createdAt)}</small>
            <div>
                <a href="#/edit-note/${n.id}" style="text-decoration:none; margin-right:10px;" aria-label="Modifier">✏️</a>
                <button class="link-btn" style="color:#ff6b6b;" data-action="delete-note" data-id="${n.id}" aria-label="Supprimer">✕</button>
            </div>
        </div>
        <p style="white-space:pre-wrap; margin:0;">${esc(n.content)}</p>
    </div>`).join('')}`;
}

function editNotePage(note) {
    return `
    <div class="glass-panel">
        <h2>✏️ Modifier la note</h2>
        <form data-form="edit-note" data-id="${note.id}">
            <textarea name="content" style="height:200px;" required>${esc(note.content)}</textarea>
            ${formButtons('#/notes')}
        </form>
    </div>`;
}

// --- Navigation et actions ---

function route() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
    const [page, id] = path.split('/');
    return { page, id, category: new URLSearchParams(query).get('cat') };
}

function render() {
    const { page, id, category } = route();
    const data = load() || { tasks: [], notes: [] };
    const section = { 'edit-task': 'todo', 'edit-note': 'notes' }[page] || page;
    document.querySelectorAll('[data-page]').forEach((a) => a.classList.toggle('active', a.dataset.page === section));

    if (page === 'todo') content.innerHTML = todoPage(data, category);
    else if (page === 'notes') content.innerHTML = notesPage(data);
    else if (page === 'edit-task' || page === 'edit-note') {
        const item = (page === 'edit-task' ? data.tasks : data.notes).find((x) => x.id === id);
        if (!item) return location.replace(page === 'edit-task' ? '#/todo' : '#/notes');
        content.innerHTML = page === 'edit-task' ? editTaskPage(item) : editNotePage(item);
    } else content.innerHTML = homePage(data);
}

content.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    update((data) => {
        if (action === 'done') data.tasks.forEach((t) => { if (t.id === id) t.status = 'Fait'; });
        if (action === 'delete-task') data.tasks = data.tasks.filter((t) => t.id !== id);
        if (action === 'delete-note') data.notes = data.notes.filter((n) => n.id !== id);
    });
    render();
});

content.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    const { form: type, id } = form.dataset;
    const values = Object.fromEntries(new FormData(form));
    if (!values.content.trim()) return;

    const saved = update((data) => {
        if (type === 'add-task') data.tasks.push({ id: newId(), status: 'A faire', ...values });
        if (type === 'edit-task') data.tasks.forEach((t) => { if (t.id === id) Object.assign(t, values); });
        if (type === 'add-note') data.notes.push({ id: newId(), createdAt: new Date().toISOString(), ...values });
        if (type === 'edit-note') data.notes.forEach((n) => { if (n.id === id) Object.assign(n, values); });
    });
    if (!saved) return; // on garde la saisie à l'écran

    if (type === 'edit-task') location.hash = '#/todo';
    else if (type === 'edit-note') location.hash = '#/notes';
    else render();
});

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
render();
