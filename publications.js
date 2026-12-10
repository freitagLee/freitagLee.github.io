
'use strict';

const publicationTypes = ['journal', 'internationalConference', 'domesticConference', 'thesis', 'presentation', 'posterExhibition'];

function publicationType(record) {
  return record.type === 'invitedTalk' ? 'presentation' : record.type;
}

function publicationAuthors(record, language = lang) {
  return (language === 'en' ? record.authorsEn : record.authorsKo) || record.authors || record.reviewAuthors || [];
}

function preferredPublicationTitle(record, language = lang) {
  if (publicationType(record) === 'presentation') return record.title[language] || originalPublicationTitle(record);
  return record.type === 'domesticConference' && language === 'en' &&
    ['official', 'authorConfirmed'].includes(record.englishTitleStatus) && record.title.en ?
    record.title.en : originalPublicationTitle(record);
}

function originalPublicationTitle(record) {
  if (record.type === 'domesticConference' || record.type === 'thesis') {
    return record.title.ko || record.title.en;
  }
  return record.title.en || record.title.ko;
}

function publicationSearchKey(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu, '');
}

function findPublications(items, filters) {
  const query = publicationSearchKey(filters.query);
  return items.filter(record => {
    if (filters.year && !record.startDate?.startsWith(filters.year)) return false;
    if (filters.type && record.type !== filters.type) return false;
    if (filters.author && record.authorship !== filters.author) return false;
    if (filters.status && record.publicationState !== filters.status) return false;
    const searchable = [record.title.ko, record.title.en, record.displayTitle?.ko, record.displayTitle?.en,
      record.bibliography?.venue || record.organization, record.bibliography?.venueEn,
      ...publicationAuthors(record, 'en'), ...publicationAuthors(record, 'ko'),
      ...(record.authorHighlights?.length ? Object.values(profile.name || {}) : []),
    ].filter(Boolean);
    return !query || searchable.some(value => publicationSearchKey(value).includes(query));
  }).sort((a, b) => {
    if (!a.startDate || !b.startDate) return Number(!a.startDate) - Number(!b.startDate) || a.id.localeCompare(b.id);
    const byDate = a.startDate.localeCompare(b.startDate);
    return (filters.order === 'oldest' ? byDate : -byDate) || a.id.localeCompare(b.id);
  });
}

function publicationDoi(doi) {
  return typeof doi === 'string' && /^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/iu.test(doi) ? 'https://doi.org/' + doi : null;
}

function referenceData(record) {
  const details = record.bibliography || {};
  const authorNames = publicationAuthors(record);
  const title = preferredPublicationTitle(record);
  const year = record.startDate?.slice(0, 4);
  const venue = (lang === 'en' && details.venueEn) || details.venue || record.organization;
  const status = record.publicationState;
  const journal = status === 'published';
  const proceedings = status === 'proceedingsConfirmed';
  const doi = publicationDoi(record.doi) ? record.doi : undefined;
  const url = (journal || proceedings) ? externalUrl(details.publicationUrl) || externalUrl(record.url) : undefined;
  const verifiedTitle = record.type !== 'domesticConference' || record.title.ko || ['official', 'authorConfirmed'].includes(record.englishTitleStatus);
  const complete = Boolean(title && verifiedTitle && record.authors?.length && year && venue &&
    ((journal && details.volume && details.pages) || (proceedings && (details.pages || doi))));
  return { ...details, authorNames, title, year, venue, journal, proceedings, doi, url, complete,
    conferenceStatus: record.conferenceStatus };
}

function citationText(record, format) {
  const ref = referenceData(record);
  if (format === 'ieee') {
    const authorText = ref.authorNames.length > 1 ?
      ref.authorNames.slice(0, -1).join(', ') + ' and ' + ref.authorNames.at(-1) : ref.authorNames[0];
    const pageLabel = ref.pages && (/[-–—]/u.test(ref.pages) ? 'pp. ' : 'p. ');
    const parts = [
      authorText, ref.title && '“' + ref.title + '”',
      ref.venue && (ref.proceedings ? 'in Proc. ' : '') + ref.venue,
      ref.volume && 'vol. ' + ref.volume, ref.issue && 'no. ' + ref.issue,
      ref.pages && pageLabel + ref.pages, ref.year, ref.doi && 'doi: ' + ref.doi,
      !ref.doi && ref.url,
    ].filter(Boolean);
    return (ref.complete || ref.conferenceStatus ? '' : '[Draft citation] ') + parts.join(', ') + '.';
  }

  const escapes = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '%': '\\%', '&': '\\&',
    '#': '\\#', '$': '\\$', '_': '\\_', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}' };
  const escapeValue = value => value.replace(/[\\{}%&#$_^~]/gu, character => escapes[character]);
  const entry = ref.journal ? 'article' : ref.proceedings ? 'inproceedings' : 'misc';
  const bibliography = {
    title: ref.title,
    [ref.journal ? 'journal' : ref.proceedings ? 'booktitle' : 'howpublished']: ref.venue,
    year: ref.year, volume: ref.volume, number: ref.issue,
    pages: ref.pages?.replace(/\s*[-–—]\s*/gu, '--'), doi: ref.doi, url: ref.url,
  };
  const fields = Object.entries(bibliography).filter(([, value]) => value).map(([key, value]) => {
    const escaped = escapeValue(value);
    return '  ' + key + ' = {' + (key === 'title' ? '{' + escaped + '}' : escaped) + '}';
  });
  if (ref.authorNames.length) {
    fields.unshift('  author = {' + ref.authorNames.map(name => '{' + escapeValue(name) + '}').join(' and ') + '}');
  }
  return (ref.complete || ref.conferenceStatus ? '' : '% Draft bibliography — check the source record.\n') + '@' +
    entry + '{' + record.id + ',\n' + fields.join(',\n') + '\n}';
}

function copyActions(record, strings) {
  const panel = el('div', 'publication-actions');
  const message = el('small', 'record-note');
  message.setAttribute('role', 'status');
  const fallback = el('textarea', 'citation-fallback');
  fallback.hidden = true;
  fallback.readOnly = true;
  fallback.setAttribute('aria-label', strings.manualCopy);
  for (const [format, label] of [['ieee', strings.copyIeee], ['bibtex', strings.copyBib]]) {
    const button = el('button', 'contact-link', label);
    button.type = 'button';
    button.dataset.format = format;
    button.addEventListener('click', async () => {
      const text = citationText(record, format);
      try {
        await navigator.clipboard.writeText(text);
        fallback.hidden = true;
        message.textContent = strings.copied;
      } catch {
        fallback.value = text;
        fallback.hidden = false;
        fallback.focus();
        fallback.select();
        message.textContent = strings.manualCopy;
      }
    });
    panel.append(button);
  }
  return [panel, message, fallback];
}

function publicationCard(record) {
  const strings = current().catalog;
  const type = publicationType(record);
  const typeLabel = record.type === 'invitedTalk' ? strings.invited : strings.types[type];
  const heading = record.displayTitle ? localized(record.displayTitle) : preferredPublicationTitle(record);
  const talkStatus = type === 'presentation' && strings.talkStatus[record.status];
  const statuses = [
    record.publicationNumber ? el('span', 'detail-tag publication-number', record.publicationNumber) : null,
    el('span', 'detail-tag', typeLabel),
    record.publicationState && (!record.conferenceStatus || reviewMode) ? el('span', 'detail-tag', current().publicationState[record.publicationState]) : null,
    talkStatus ? el('span', 'detail-tag', talkStatus) : null,
    record.authorship ? el('span', 'detail-tag', strings.authors[record.authorship]) : null,
  ];
  const authors = publicationAuthors(record);
  const markers = new Set((lang === 'en' && record.authorsEn ? record.authorHighlightsEn :
    lang === 'ko' && record.authorsKo ? record.authorHighlightsKo : record.authorHighlights) || []);
  const authorLine = authors.flatMap((author, index) => [
    index ? '; ' : '',
    markers.has(index) ? el('strong', 'self-author', author) : author,
  ]);
  const info = record.bibliography || {};
  const hasPublication = ['published', 'proceedingsConfirmed'].includes(record.publicationState);
  const date = record.conferenceStatus ? '' : dateSpan(record);
  const dateLabel = type === 'thesis' ? strings.degreeDate : record.publicationState ?
    (hasPublication ? strings.publishedOn : strings.filters.year) : strings.eventDate;
  const venue = (lang === 'en' && info.venueEn) || info.venue || record.organization;
  const imprint = [info.volume && strings.volume + ' ' + info.volume, info.issue && strings.issue + ' ' + info.issue,
    info.pages && strings.pages + ' ' + info.pages].filter(Boolean).join(' · ');
  const doi = publicationDoi(record.doi);
  const official = externalUrl(info.publicationUrl);
  const source = externalUrl(record.url);
  const canCite = !['presentation', 'posterExhibition'].includes(type);
  const englishStatus = strings.titleStatus[record.englishTitleStatus];
  const card = el('article', 'publication-card',
    el('div', 'detail-tags', statuses, approval(record)),
    el('h2', 'entry-title', heading),
    record.displayTitleSource ? el('p', 'record-note', current().reference + ' · ' + record.displayTitleSource) : null,
    lang === 'en' && record.title.ko && heading !== record.title.ko ?
      el('p', 'record-note', record.title.ko) : null,
    englishStatus && (reviewMode || ['official', 'authorConfirmed'].includes(record.englishTitleStatus)) &&
      record.title.en !== heading ? el('p', 'record-note', [englishStatus, record.title.en].filter(Boolean).join(' · ')) : null,
    type === 'thesis' && lang === 'en' && record.title.en && record.title.en !== heading ?
      el('p', 'record-note', record.title.en) : null,
    authors.length ? el('p', 'publication-authors', authorLine) : null,
    record.reviewAuthors ? el('p', 'record-note', strings.reviewAuthors) : null,
    venue ? el('p', 'publication-venue', venue) : null,
    localized(record.description) ? el('p', 'record-note', localized(record.description)) : null,
    info.presentationDate || info.programDate ? el('p', 'record-note',
      [info.presentationDate ? strings.eventDate + ' ' + formatDate(info.presentationDate) :
        strings.programDate + ' ' + formatDate(info.programDate), info.session, info.location].filter(Boolean).join(' · ')) : null,
    info.workshop ? el('p', 'record-note', info.workshop) : null,
    info.presenter ? el('p', 'record-note', strings.presenter + ' · ' + info.presenter) : null,
    record.conferenceStatus ? el('p', 'publication-status-note', strings.conferenceStatus[record.conferenceStatus]) : null,
    date || imprint ? el('p', 'record-note', [date && dateLabel + ' ' + date, imprint].filter(Boolean).join(' · ')) : null,
    !canCite || record.conferenceStatus || referenceData(record).complete ? null : el('p', 'record-note citation-draft', strings.draft),
    doi || official || source ? el('div', 'publication-actions',
      doi ? anchor('DOI ' + record.doi, doi, 'contact-link', true) : null,
      official ? anchor(referenceData(record).complete ? strings.publisher : strings.source, official, 'contact-link', true) : null,
      source && source !== official ? anchor(record.publicationState === 'proceedingsConfirmed' ?
        strings.publisher : strings.source, source, 'contact-link', true) : null) : null,
    canCite ? copyActions(record, strings) : null,
    canCite && type !== 'thesis' ? relatedCardLinks(record, ['presentation', 'invitedTalk']) :
      relatedCardLinks(record, ['personalResearch', 'featuredResearch']));
  card.id = 'entry-' + record.id;
  card.tabIndex = -1;
  return card;
}

const defaultPublicationFilters = { query: '', type: '', year: '', author: '', status: '', order: 'newest' };
const publicationFilters = {};
const publicationTabs = { papers: publicationTypes.slice(0, 3), theses: ['thesis'], talks: ['presentation', 'invitedTalk'],
  posters: ['posterExhibition'] };

function publicationView() {
  const strings = current().catalog;
  const metrics = data.metrics.publications;
  const catalog = data.records.filter(record => publicationTypes.includes(publicationType(record)));
  const requested = entryFromHash();
  const hashPart = location.hash.split('/')[1];
  const category = requested ? Object.keys(publicationTabs).find(key =>
    publicationTabs[key].includes(records.get(requested).type)) : hashPart;
  const tab = category && Object.hasOwn(publicationTabs, category) ? category : 'papers';
  const types = publicationTabs[tab];
  const items = catalog.filter(record => types.includes(record.type));
  const tabs = el('div', 'catalog-tabs', Object.entries(publicationTabs).map(([key, accepted]) => {
    const count = catalog.filter(record => accepted.includes(record.type)).length;
    const link = anchor(strings.tabs[key] + ' (' + count + ')', key === 'papers' ? '#publications' : '#publications/' + key,
      'contact-link');
    if (tab === key) link.setAttribute('aria-current', 'page');
    return link;
  }));
  tabs.setAttribute('role', 'navigation');
  tabs.setAttribute('aria-label', strings.tabLabel);
  let filters = publicationFilters[tab] || { ...defaultPublicationFilters };
  if (items.some(record => record.id === requested) && !findPublications(items, filters).some(record => record.id === requested)) {
    filters = { ...defaultPublicationFilters };
  }
  const count = [catalog.length, metrics.verifiedPublications, metrics.pendingVerification,
    catalog.filter(record => !reviewMode || record.approval === 'approved').length];
  const labels = current().academic.metrics.labels;
  const publicItems = [
    ['journalOrMagazine', metrics.journalOrMagazine], ['internationalConference', metrics.internationalConference],
    ['domesticConference', metrics.domesticConference], ['first', metrics.byAuthorship.first || 0],
    ['coauthor', metrics.byAuthorship.coauthor || 0],
  ];
  const summary = reviewMode ? el('dl', 'metric-grid catalog-metrics', count.map((value, index) =>
    el('div', 'metric', el('dt', null, strings.summary[index]), el('dd', null, String(value))))) :
    metricTiles(publicItems.map(([key, value]) => [labels[key], value]));
  const intro = reviewMode ? el('p', 'section-note', strings.reviewScope) : null;
  if (!items.length) return [intro, summary, tabs, el('p', 'empty', strings.emptyTabs[tab])];

  const typeOptions = types.flatMap(type => {
    const total = items.filter(record => record.type === type).length;
    const label = type === 'invitedTalk' ? strings.invited : strings.types[type];
    return total ? [[type, label + ' (' + total + ')']] : [];
  });
  const options = {
    ...(tab === 'theses' ? {} : { type: typeOptions }),
    year: [...new Set(items.map(record => record.startDate?.slice(0, 4)).filter(Boolean))].sort().reverse()
      .map(year => [year, year]),
    ...(tab === 'papers' ? { author: Object.entries(strings.authors),
      status: Object.entries(current().publicationState) } : {}),
    order: Object.entries(strings.order),
  };
  const form = el('form', 'publication-filters');
  form.setAttribute('role', 'search');
  form.addEventListener('submit', event => event.preventDefault());
  const results = el('div', 'publication-results');
  const matchCount = el('p', 'section-note catalog-count');
  matchCount.setAttribute('role', 'status');
  const search = el('input');
  search.type = 'search';
  search.name = 'query';
  search.value = filters.query;
  search.placeholder = strings.searchHint;
  form.append(el('label', 'publication-search', el('span', null, strings.searchTabs[tab]), search));

  const apply = () => {
    publicationFilters[tab] = { ...defaultPublicationFilters, ...Object.fromEntries(new FormData(form)) };
    const matches = findPublications(items, publicationFilters[tab]);
    matchCount.textContent = strings.result(matches.length, items.length);
    results.replaceChildren(...(matches.length ? matches.map(publicationCard) : [el('p', 'empty', strings.noMatch)]));
  };
  for (const [name, values] of Object.entries(options)) {
    const entries = name === 'order' ? values : [['', strings.all], ...values];
    const select = el('select', null, entries.map(([value, title]) => {
      const option = el('option', null, title);
      option.value = value;
      return option;
    }));
    select.name = name;
    select.value = filters[name];
    select.addEventListener('change', apply);
    form.append(el('label', null, el('span', null, strings.filters[name]), select));
  }
  const reset = el('button', 'contact-link', strings.reset);
  reset.type = 'button';
  reset.addEventListener('click', () => {
    for (const field of form.elements) {
      if (field.name) field.value = field.name === 'order' ? 'newest' : '';
    }
    apply();
    search.focus();
  });
  const footer = el('div', 'filter-footer', matchCount, reset);
  form.append(footer);
  search.addEventListener('input', apply);
  apply();
  return [intro, summary, tabs, form, results];
}
