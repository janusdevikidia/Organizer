'use strict';
// Données, dates, saisie rapide. Aucune dépendance.

const KEY = 'organizer-v2';
const OLD_KEY = 'organizer-data'; // ancienne version docs/

const PRIORITY = {
  high: { label: 'Urgente', weight: 50 },
  medium: { label: 'Normale', weight: 20 },
  low: { label: 'Basse', weight: 0 },
};
const REPEAT = { '': 'Jamais', daily: 'Tous les jours', weekly: 'Toutes les semaines', monthly: 'Tous les mois' };
const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
const DEFAULT_CATEGORIES = [
  { name: 'Perso', color: '#10b981' }, { name: 'Travail', color: '#6366f1' },
  { name: 'Études', color: '#0ea5e9' }, { name: 'Courses', color: '#f59e0b' }, { name: 'Général', color: '#64748b' },
];

// --- Dates (toujours en heure locale, format AAAA-MM-JJ) ---
const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => toISO(new Date());
const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
const diffDays = (iso) => Math.round((fromISO(iso) - fromISO(today())) / 86400000);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(fromISO(s)) === s;
const fmtDate = (iso, opts = { day: 'numeric', month: 'short' }) => fromISO(iso).toLocaleDateString('fr-FR', opts);

function friendlyDate(iso) {
  const d = diffDays(iso);
  if (d === 0) return "Aujourd'hui";
  if (d === 1) return 'Demain';
  if (d === -1) return 'Hier';
  if (d < 0) return `Retard de ${-d} j`;
  if (d < 7) return fmtDate(iso, { weekday: 'long' });
  return fmtDate(iso);
}

function addMonth(iso, day) {
  const d = fromISO(iso);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(day, last)));
}

function nextOccurrence(task) {
  const step = (iso) => task.repeat === 'daily' ? addDays(iso, 1)
    : task.repeat === 'weekly' ? addDays(iso, 7)
    : addMonth(iso, task.repeatDay || fromISO(iso).getDate());
  let next = step(task.due || today());
  while (next <= today()) next = step(next);
  return next;
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// --- Saisie rapide : « Appeler Paul demain !urgent #travail » ---
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

function nextWeekday(index) {
  const now = new Date().getDay();
  return addDays(today(), ((index - now + 7) % 7) || 7);
}

function parseQuick(text, categories) {
  const result = { title: '', due: '', priority: 'medium', category: '', repeat: '' };
  let rest = ` ${text} `;
  // La recherche ignore les accents ; on retire les mêmes positions du texte original.
  const take = (regex, apply) => {
    const plain = rest.split('').map((c) => fold(c)[0] || c).join('').replace(/’/g, "'");
    const m = plain.match(regex);
    if (!m) return false;
    if (apply(m) === false) return false;
    rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length);
    return true;
  };
  const end = '(?=\\s|$)';
  const rx = (body) => new RegExp(`(?<=\\s)${body}${end}`);

  take(rx('!(urgente?|haute|basse|normale|!)'), (m) => {
    result.priority = m[1] === 'basse' ? 'low' : m[1] === 'normale' ? 'medium' : 'high';
  });
  take(rx('#([^\\s#]+)'), (m) => {
    const found = categories.find((c) => fold(c.name).replace(/\s+/g, '-') === m[1]);
    if (!found) return false;
    result.category = found.name;
  });
  take(rx(`(?:tous les|chaque) (${WEEKDAYS.join('|')})s?`), (m) => {
    result.repeat = 'weekly';
    result.due = nextWeekday(WEEKDAYS.indexOf(m[1]));
  });
  take(rx('(?:tous les jours|chaque jour)'), () => { result.repeat = 'daily'; });
  take(rx('(?:toutes les semaines|chaque semaine)'), () => { result.repeat = 'weekly'; });
  take(rx('(?:tous les mois|chaque mois)'), () => { result.repeat = 'monthly'; });

  if (!result.due) {
    take(rx("apres[- ]demain"), () => { result.due = addDays(today(), 2); })
    || take(rx('demain'), () => { result.due = addDays(today(), 1); })
    || take(rx("aujourd'?hui"), () => { result.due = today(); })
    || take(rx('dans (\\d{1,3}) (jours?|semaines?)'), (m) => {
      result.due = addDays(today(), Number(m[1]) * (m[2][0] === 's' ? 7 : 1));
    })
    || take(rx(`(${WEEKDAYS.join('|')})(?: prochain)?`), (m) => { result.due = nextWeekday(WEEKDAYS.indexOf(m[1])); })
    || take(rx('(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?'), (m) => {
      const day = Number(m[1]), month = Number(m[2]);
      let year = m[3] ? Number(m[3]) : new Date().getFullYear();
      let iso = `${year}-${pad(month)}-${pad(day)}`;
      if (!m[3] && isDate(iso) && iso < today()) iso = `${year + 1}-${pad(month)}-${pad(day)}`;
      if (!isDate(iso)) return false;
      result.due = iso;
    });
  }
  if (result.repeat && !result.due) result.due = today();
  result.title = rest.replace(/\s+/g, ' ').trim();
  return result;
}

// --- Stockage ---
const str = (v, max) => String(v ?? '').slice(0, max);
const safeId = (v) => /^[\w-]{1,40}$/.test(v) ? v : uid();

// Tout ce qui vient du stockage ou d'un fichier importé passe par ici.
function normalize(raw) {
  const list = (v) => Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [];
  const categories = [];
  for (const c of list(raw.categories)) {
    const name = str(c.name, 30).trim();
    if (name && !categories.some((x) => fold(x.name) === fold(name))) {
      categories.push({ name, color: COLORS.includes(c.color) ? c.color : COLORS[0] });
    }
  }
  if (!categories.length) categories.push(...DEFAULT_CATEGORIES.map((c) => ({ ...c })));
  return {
    categories,
    tasks: list(raw.tasks).map((t) => ({
      id: safeId(t.id),
      title: str(t.title, 200),
      details: str(t.details, 5000),
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time) ? t.time : '',
      due: isDate(t.due) ? t.due : '',
      priority: PRIORITY[t.priority] ? t.priority : 'medium',
      category: str(t.category, 30),
      repeat: REPEAT[t.repeat] ? t.repeat : '',
      repeatDay: Number(t.repeatDay) || 0,
      subtasks: list(t.subtasks).map((s) => ({ id: safeId(s.id), title: str(s.title, 200), done: !!s.done })),
      done: !!t.done,
      doneAt: isDate(t.doneAt) ? t.doneAt : '',
      spawned: t.spawned ? safeId(t.spawned) : '',
      createdAt: str(t.createdAt, 30) || new Date().toISOString(),
    })).filter((t) => t.title),
    lists: list(raw.lists).map((l) => ({
      id: safeId(l.id),
      name: str(l.name, 60) || 'Liste',
      items: list(l.items).map((i) => ({ id: safeId(i.id), title: str(i.title, 200), done: !!i.done })).filter((i) => i.title),
    })),
    habits: list(raw.habits).map((h) => ({
      id: safeId(h.id),
      name: str(h.name, 60),
      log: Array.isArray(h.log) ? [...new Set(h.log.filter(isDate))].sort() : [],
    })).filter((h) => h.name),
    notes: list(raw.notes).map((n) => ({
      id: safeId(n.id),
      title: str(n.title, 120),
      body: str(n.body, 20000),
      pinned: !!n.pinned,
      color: COLORS.includes(n.color) ? n.color : '',
      updatedAt: isNaN(Date.parse(n.updatedAt)) ? new Date().toISOString() : n.updatedAt,
    })),
    focus: Object.fromEntries(Object.entries(raw.focus || {}).filter(([k, v]) => isDate(k) && v > 0).map(([k, v]) => [k, Number(v)])),
    settings: {
      name: str(raw.settings?.name, 30),
      theme: ['auto', 'light', 'dark'].includes(raw.settings?.theme) ? raw.settings.theme : 'auto',
      accent: COLORS.includes(raw.settings?.accent) ? raw.settings.accent : COLORS[0],
    },
  };
}

function migrate(old) {
  const prio = { Urgent: 'high', Moyen: 'medium', 'Pas-urgent': 'low' };
  return {
    tasks: (old.tasks || []).map((t) => ({
      id: t.id, title: t.content, due: t.deadline, priority: prio[t.priority], category: t.category,
      done: t.status === 'Fait',
    })),
    notes: (old.notes || []).map((n) => ({ id: n.id, body: n.content, updatedAt: n.createdAt })),
  };
}

let storageProblem = '';

function loadState() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return normalize(JSON.parse(saved));
    const old = localStorage.getItem(OLD_KEY);
    return normalize(old ? migrate(JSON.parse(old)) : {});
  } catch (e) {
    // Ne jamais écraser des données illisibles.
    storageProblem = 'Les données enregistrées sont illisibles ou le stockage est bloqué. Rien ne sera sauvegardé.';
    return normalize({});
  }
}

let state = loadState();

function save() {
  if (storageProblem.includes('illisibles')) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    storageProblem = '';
    return true;
  } catch (e) {
    storageProblem = "Impossible d'enregistrer : le stockage du navigateur est plein ou bloqué. Exporte tes données dans les Réglages.";
    return false;
  }
}

// Tri : retard, puis échéance proche, puis priorité.
function score(t) {
  let s = PRIORITY[t.priority].weight;
  if (t.due) {
    const d = diffDays(t.due);
    s += d < 0 ? 1000 : d === 0 ? 500 : d <= 2 ? 100 : d <= 7 ? 50 : -Math.min(d, 365);
  }
  return s;
}
const bySmart = (a, b) => (a.done - b.done) || (score(b) - score(a)) || a.createdAt.localeCompare(b.createdAt);

// Nombre de jours d'affilée ; aujourd'hui pas encore coché ne casse pas la série.
function streakOf(dates) {
  const set = new Set(dates);
  let day = set.has(today()) ? today() : addDays(today(), -1), n = 0;
  while (set.has(day)) { n++; day = addDays(day, -1); }
  return n;
}

// Fichier .ics : l'agenda du téléphone se charge du rappel.
function toICS(t) {
  const clean = (v) => String(v).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const day = t.due.replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const rule = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY' }[t.repeat];
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Organizer//FR', 'BEGIN:VEVENT',
    `UID:${t.id}@organizer`, `DTSTAMP:${stamp}`,
    t.time ? `DTSTART:${day}T${t.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${day}`,
    t.time ? 'DURATION:PT30M' : 'DURATION:P1D',
    rule ? `RRULE:FREQ=${rule}` : '',
    `SUMMARY:${clean(t.title)}`, t.details ? `DESCRIPTION:${clean(t.details)}` : '',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${clean(t.title)}`,
    t.time ? 'TRIGGER:-PT10M' : 'TRIGGER:PT9H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
}
