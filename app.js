
'use strict';

const byId = id => document.getElementById(id);
const data = JSON.parse(byId('portfolio-data').textContent);
const profile = data.profile || {};
const reviewMode = document.body.dataset.mode === 'review';
const records = new Map(data.records.map(record => [record.id, record]));
const stateKeys = { language: 'jlee-portfolio-language', theme: 'jlee-portfolio-theme' };
const hashPages = [
  'home', 'research', 'publications', 'ip', 'projects', 'honors', 'teaching', 'metrics', 'cv',
];
const externalProfile = [
  ['scholar', 'Google Scholar'], ['orcid', 'ORCID'], ['github', 'GitHub'],
];
const controls = {
  languages: [...document.querySelectorAll('[data-lang]')],
  theme: byId('theme'), menu: byId('menu'), nav: byId('navigation'),
};
function setting(key, value) {
  try {
    if (value) localStorage.setItem(stateKeys[key], value);
    else return localStorage.getItem(stateKeys[key]);
  } catch {
    // The current tab still works when storage is disabled.
  }
}

let lang = setting('language') === 'ko' ? 'ko' : 'en';
let theme = setting('theme') === 'dark' ? 'dark' : 'light';

const current = () => copy[lang];
const localized = value => value?.[lang] || value?.en || value?.ko || '';
const recordTitle = record => localized(record.displayTitle || record.title);
const selection = type => data.records.filter(record => type.includes(record.type));

function el(tag, className, ...content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content.flat(Infinity).filter(part => part !== null && part !== undefined));
  return node;
}

function anchor(label, href, className, outbound = false) {
  const link = el('a', className, label);
  link.setAttribute('href', href);
  if (outbound) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const arrow = el('span', 'outbound', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    link.append(arrow);
  }
  return link;
}

function externalUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function route() {
  const [name] = location.hash.slice(1).split('/');
  return hashPages.includes(name) ? name : 'home';
}

function entryFromHash() {
  const [, id] = location.hash.slice(1).split('/');
  return records.has(id) ? id : undefined;
}

function focusEntry() {
  const entry = document.getElementById('entry-' + entryFromHash());
  if (!entry) return false;
  entry.focus({ preventScroll: true });
  entry.scrollIntoView({ block: 'start' });
  return true;
}

function infoSection(title, ...children) {
  return el('section', 'section', el('h2', null, title), ...children);
}

function empty() {
  return el('p', 'empty', current().empty);
}

function approval(record) {
  return ['pending', 'blocked'].includes(record.approval) ?
    el('small', 'approval', current()[record.approval]) : null;
}

function profileTerm(value) {
  const terms = current().profileTerms;
  return terms && Object.hasOwn(terms, value) ? terms[value] : value;
}

function profileHero() {
  const strings = current();
  const name = localized(profile.name);
  const details = el('div', 'hero-copy');
  const role = profile.role && el('p', 'hero-role', profileTerm(profile.role));
  const institutions = profile.affiliations || [];
  const nameHeading = el('h1', 'hero-title', name || strings.portfolio);
  const contact = el('div', 'contact');
  if (profile.institutionalEmail && /^[\w.+-]+@hanyang\.ac\.kr$/iu.test(profile.institutionalEmail)) {
    const email = anchor(profile.institutionalEmail, 'mailto:' + profile.institutionalEmail, 'contact-link');
    email.setAttribute('aria-label', strings.email + ' · ' + profile.institutionalEmail);
    contact.append(email);
  }
  for (const [key, label] of externalProfile) {
    const href = externalUrl(profile.links?.[key]);
    if (href) contact.append(anchor(label, href, 'contact-link', true));
  }
  if (data.cv?.public || data.cv?.review) contact.append(anchor(strings.routes.cv, '#cv', 'contact-link profile-cv'));
  details.append(
    el('div', 'hero-heading', el('p', 'eyebrow', strings.academicProfile), nameHeading, role || null),
    el('div', 'hero-meta',
      ...institutions.map((institution, i) => el('p', i === 0 ? 'university' : 'affiliation', profileTerm(institution))),
    ...(profile.advisor ? [el('p', 'advisor', el('span', null, strings.advisor + ' · '), profileTerm(profile.advisor))] : []),
      contact.childElementCount ? contact : null),
  );
  const hero = el('section', 'hero', details);
  if (profile.image === 'assets/profile.jpg') {
    const photo = el('img', 'portrait');
    photo.src = profile.image;
    photo.alt = lang === 'en' && name ? strings.photo + ' ' + name : strings.photo;
    hero.append(el('div', 'photo-frame', photo));
  } else {
    hero.classList.add('hero-text');
  }
  return hero;
}

function featured() {
  const entries = data.featuredResearch.map(id => records.get(id)).filter(Boolean);
  if (!entries.length) return empty();
  return el('div', 'research-grid', entries.map(record =>
    el('article', 'research-card',
      record.research?.illustration ? researchFigure(record.research.illustration, 'research-card-figure') : null,
      el('div', 'research-caption',
        el('h3', null, anchor(recordTitle(record), researchDetailPath(record), 'research-card-link')), approval(record)))));
}

function formatDate(date) {
  if (!date || date.length === 4) return date || '';
  const withDay = date.length === 10;
  return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en', {
    timeZone: 'UTC', year: 'numeric', month: 'short', ...(withDay ? { day: 'numeric' } : {}),
  }).format(new Date(date + (withDay ? 'T00:00:00Z' : '-01T00:00:00Z')));
}

function dateSpan(record) {
  const end = record.endDate || (record.status === '재학 기록' ? current().current : '');
  const last = record.endDate ? formatDate(end) : end;
  return [formatDate(record.startDate), last].filter(Boolean).join(' – ');
}

function school(record) {
  const name = record.organization || '';
  const parts = name.split(' / ');
  if (parts.length === 2 && /[\uac00-\ud7af]/u.test(parts[0]) && !/[\uac00-\ud7af]/u.test(parts[1])) {
    return parts[lang === 'ko' ? 0 : 1];
  }
  return name;
}

function education() {
  const degrees = selection(['education']).sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
  if (!degrees.length) return empty();
  return el('ul', 'education', degrees.map(record => {
    const date = dateSpan(record);
    return el('li', null, el('div', null, el('h3', null, localized(record.title)),
      el('p', null, school(record))), date ? el('span', 'record-date', date) : null);
  }));
}

function metricGrid() {
  return el('div', null, metricsScope(), publicationCounts(), metricTiles(summaryMetricItems()));
}

function recordList(items) {
  if (!items.length) return empty();
  const strings = current();
  return el('ul', 'records', items.map(record => {
    const status = [
      strings.publicationState[record.publicationState], strings.scope[record.scope],
      ...Object.entries(record.patentStage || {}).filter(([, flag]) => flag).map(([key]) => strings.patent[key]),
    ].filter(Boolean).join(' · ');
    const doi = typeof record.doi === 'string' && /^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/iu.test(record.doi) &&
      'https://doi.org/' + record.doi;
    const link = doi || externalUrl(record.url);
    const item = el('li', null, el('h2', 'entry-title', recordTitle(record)),
      record.displayTitleSource ? el('p', 'record-note', strings.reference + ' · ' + record.displayTitleSource) : null,
      record.authors?.length ? el('p', null, record.authors.join('; ')) : null,
      el('p', 'record-note', [record.organization, dateSpan(record), status].filter(Boolean).join(' · ')),
      record.registrant ? el('p', 'record-note', record.registrant) : null, approval(record),
      link ? anchor(doi ? strings.doi : strings.link, link, 'entry-link', true) : null);
    item.id = 'entry-' + record.id;
    item.tabIndex = -1;
    return item;
  }));
}

function interestGroups() {
  const entries = data.researchInterests || [];
  if (!entries.length) return null;
  return infoSection(current().interests, el('div', 'interest-groups',
    ['primary', 'additional'].map(group => {
      const terms = entries.filter(item => item.group === group);
      return terms.length ? el('div', null, el('h3', null, current().profileContent[group]),
        el('ul', 'topics', terms.map(item => el('li', null, localized(item.title))))) : null;
    })));
}

function technicalSkills() {
  const skills = data.technicalSkills || [];
  if (!skills.length) return null;
  const strings = current().profileContent;
  const cards = skills.map(skill => {
    const related = relatedCardLinks(skill, ['personalResearch', 'featuredResearch', ...projectTypes, 'thesis',
      'journal', 'internationalConference', 'domesticConference', 'teachingMaterials', 'researchInfrastructure']);
    const details = related ? el('details', 'skill-evidence', el('summary', null, strings.relatedWork),
      related.querySelector('ul')) : null;
    return el('article', 'skill-card', el('h3', null, localized(skill.title)),
      el('ul', 'topics', localized(skill.skills).map(term => el('li', null, term))), details);
  });
  const section = infoSection(strings.expertise, el('div', 'skill-grid', cards));
  section.id = 'technical-skills';
  return section;
}

function researchWorkflow() {
  const skill = data.technicalSkills?.find(item => item.feature === 'ai-workflow');
  if (!skill) return null;
  const strings = current().profileContent.workflow;
  const steps = el('ol', 'workflow-steps', strings.steps.map(([label, details]) =>
    el('li', 'workflow-step', el('h4', null, label),
      details.length ? el('ul', null, details.map(detail => el('li', null, detail))) : null)));
  const figure = el('figure', 'workflow-figure',
    el('figcaption', 'workflow-caption', strings.description), steps,
    el('p', 'workflow-feedback', strings.feedback));
  figure.setAttribute('aria-label', strings.heading);
  const description = localized(skill.description).split(/\n\s*\n/u).filter(Boolean);
  const section = infoSection(strings.heading,
    el('div', 'workflow-intro', description.map(paragraph => el('p', null, paragraph))), figure);
  section.id = 'ai-workflow';
  return section;
}

function home() {
  const strings = current();
  const about = profile.name ? infoSection(strings.about, el('p', 'bio', localized(profile.bio) || strings.bio)) : null;
  const interests = interestGroups();
  return [profileHero(), about || interests ? el('div', 'profile-context', about, interests) : null,
    infoSection(strings.glance, metricGrid()),
    infoSection(strings.selected, featured(),
      data.featuredResearch.length ? anchor(strings.viewResearch, '#research', 'section-link') : null),
    technicalSkills(), researchWorkflow(), infoSection(strings.education, education())];
}

function pageView(page) {
  if (page === 'home') return home();
  const strings = current();
  const heading = el('h1', 'page-title', strings.routes[page]);
  if (page === 'research') {
    const detail = requestedResearchDetail();
    return detail ? [researchDetailView(detail)] : [heading, researchView()];
  }
  if (page === 'publications') return [heading, ...publicationView()];
  if (page === 'ip') return [heading, ...intellectualPropertyView()];
  if (page === 'projects') return [heading, ...projectsView()];
  if (page === 'honors') return [heading, ...honorsView()];
  if (page === 'teaching') return [heading, ...teachingView()];
  if (page === 'metrics') return [heading, ...metricsView()];
  if (page === 'cv') return [heading, ...cvDocuments(), el('p', 'section-note', strings.cvNote),
    infoSection(strings.education, education()), infoSection(strings.thesis, recordList(selection(['thesis'])))];
  return [heading, empty()];
}

function setMenu(open) {
  controls.menu.setAttribute('aria-expanded', String(open));
  controls.menu.textContent = open ? current().closeMenu : current().menu;
  controls.nav.classList.toggle('open', open);
}

function updateTheme() {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark';
  controls.theme.setAttribute('aria-label', dark ? current().light : current().dark);
  controls.theme.title = dark ? current().light : current().dark;
  controls.theme.textContent = dark ? '☀' : '◐';
}

function render() {
  const strings = current();
  const page = route();
  const name = localized(profile.name);
  document.documentElement.lang = lang;
  const detail = requestedResearchDetail();
  const pageTitle = detail ? recordTitle(detail) : page === 'home' ? strings.portfolio : strings.routes[page];
  document.title = page === 'home' && !reviewMode && profile.website ?
    [name, strings.portfolio].filter(Boolean).join(' | ') : [pageTitle, name].filter(Boolean).join(' · ');
  const initials = profile.name?.en?.split(/\s+/u).slice(0, 3).map(part => part[0]).join('') || 'AP';
  byId('brand').replaceChildren(el('span', 'monogram', initials), el('span', null,
    el('strong', null, name || strings.portfolio), name ? el('small', null, strings.portfolio) : null));
  byId('skip').textContent = strings.skip;
  byId('current').textContent = strings.routes[page];
  byId('language').setAttribute('aria-label', strings.language);
  controls.languages.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lang === lang)));
  controls.nav.setAttribute('aria-label', strings.navigation);
  controls.nav.replaceChildren(...hashPages.map(key => {
    const link = anchor(strings.routes[key], '#' + key, 'nav-link');
    if (key === page) link.setAttribute('aria-current', 'page');
    return link;
  }));
  const review = byId('review-label');
  if (review) {
    review.textContent = strings.review;
    byId('review-note').textContent = strings.reviewNote;
    byId('validation-link').textContent = strings.validation;
  }
  const content = pageView(page);
  byId('main').replaceChildren(...content.filter(Boolean));
  const footer = byId('footer');
  const website = !reviewMode && externalUrl(profile.website);
  footer.replaceChildren(el('span', null, [name, strings.portfolio].filter(Boolean).join(' · ')));
  if (website) footer.append(el('span', null, ' · ', anchor(new URL(website).hostname, website, null, true)));
  setMenu(false);
  updateTheme();
}

controls.menu.addEventListener('click', () => setMenu(controls.menu.getAttribute('aria-expanded') !== 'true'));
controls.nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && controls.menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    controls.menu.focus();
  }
});
byId('skip').addEventListener('click', event => {
  event.preventDefault();
  byId('main').focus();
  byId('main').scrollIntoView();
});
controls.languages.forEach(button => button.addEventListener('click', () => {
  lang = button.dataset.lang;
  setting('language', lang);
  render();
}));
controls.theme.addEventListener('click', () => {
  theme = theme === 'light' ? 'dark' : 'light';
  setting('theme', theme);
  updateTheme();
});
window.addEventListener('hashchange', () => {
  render();
  if (!focusEntry()) {
    byId('main').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
});
render();
focusEntry();
