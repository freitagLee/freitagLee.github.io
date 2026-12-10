
'use strict';

const relationGroups = [
  { name: 'theses', route: 'publications', types: ['thesis'] },
  { name: 'papers', route: 'publications', types: ['journal', 'internationalConference', 'domesticConference'] },
  { name: 'projects', route: 'projects', types: ['researchProject', 'industryProject'] },
  { name: 'patents', route: 'ip', types: ['patent'] },
  { name: 'software', route: 'ip', types: ['software'] },
  { name: 'awards', route: 'honors', types: ['award', 'scholarship'] },
  { name: 'international', route: 'teaching', types: ['industryVisit'] },
  { name: 'talks', route: 'publications', types: ['presentation', 'invitedTalk', 'posterExhibition'] },
];

function relatedResearchRecords(record) {
  const ids = new Set(record.relatedIds || []);
  for (const candidate of records.values()) {
    if (candidate.relatedIds?.includes(record.id)) ids.add(candidate.id);
  }
  return [...ids].map(id => records.get(id)).filter(Boolean);
}

function researchRelated(record, list = false) {
  const strings = current().researchDetail;
  const related = relatedResearchRecords(record);
  const groups = relationGroups.flatMap(group => {
    const entries = related.filter(entry => group.types.includes(entry.type));
    if (!entries.length) return [];
    const links = entries.map(entry => {
      const title = group.name === 'papers' ? preferredPublicationTitle(entry) : recordTitle(entry);
      return el('li', null, anchor(title, '#' + group.route + '/' + entry.id));
    });
    return [el('section', 'relationship-group', el(list ? 'h4' : 'h3', null, strings.relations[group.name]),
      el('ul', 'relationship-list', links))];
  });
  if (!groups.length && !list) return null;
  return el('section', 'research-relationships', el(list ? 'h3' : 'h2', null, strings.related),
    groups.length ? groups : el('p', 'record-note', strings.noRelated));
}

function hasResearchDetail(record) {
  return Boolean(record?.research?.sections?.length || record?.research?.illustration);
}

function researchDetailPath(record) {
  return '#research/' + record.id + (hasResearchDetail(record) ? '/detail' : '');
}

function requestedResearchDetail() {
  const parts = location.hash.slice(1).split('/');
  if (parts.length !== 3 || parts[0] !== 'research' || parts[2] !== 'detail' ||
      !data.featuredResearch.includes(parts[1])) return null;
  const record = records.get(parts[1]);
  return hasResearchDetail(record) ? record : null;
}

function researchFigure(illustration, extraClass) {
  if (!illustration) return null;
  const image = el('img', 'research-illustration');
  image.src = illustration.src;
  image.alt = localized(illustration.alt);
  image.width = 320;
  image.height = 240;
  image.decoding = 'async';
  const label = illustration.type === 'conceptual' ?
    el('strong', null, current().researchDetail.conceptual) : null;
  return el('figure', extraClass ? 'research-figure ' + extraClass : 'research-figure', image,
    el('figcaption', null, label, localized(illustration.caption),
      illustration.credit ? el('span', 'research-credit', illustration.credit) : null));
}

function researchTags(record) {
  const kind = current().researchDetail.kinds[record.research?.kind];
  return el('div', 'detail-tags', kind ? el('span', 'detail-tag', kind) : null, approval(record));
}

function researchKeywords(record) {
  const keywords = record.research?.keywords || [];
  return keywords.length ? el('ul', 'topics', keywords.map(keyword => el('li', null, localized(keyword)))) : null;
}

function researchView() {
  const items = data.featuredResearch.map(id => records.get(id)).filter(Boolean);
  const strings = current().researchDetail;
  if (!items.length) return el('p', 'empty', strings.empty);
  return el('div', 'research-overviews', items.map(record => {
    const figure = researchFigure(record.research?.illustration);
    const body = el('div', figure ? 'research-overview-main with-figure' : 'research-overview-main',
      el('div', 'research-overview-copy', researchTags(record), el('h2', null, recordTitle(record)),
        record.research?.summary ? el('p', 'research-summary', localized(record.research.summary)) : null,
        researchKeywords(record), hasResearchDetail(record) ?
          anchor(strings.readDetail, researchDetailPath(record), 'contact-link research-more') : null), figure);
    const entry = el('article', 'research-overview', body, researchRelated(record, true));
    entry.id = 'entry-' + record.id;
    entry.tabIndex = -1;
    return entry;
  }));
}

function researchDetailView(record) {
  const strings = current().researchDetail;
  const overview = record.research;
  const sections = Map.groupBy(overview.sections || [], section => section.type);
  const section = (type, paragraphs) => paragraphs.length ?
    el('section', 'research-case-section', el('h2', null, strings.studySections?.[record.research.kind]?.[type] || strings.sections[type]),
      paragraphs.map(text => el('p', null, text))) : null;
  const contents = el('article', 'research-case publication-card',
    anchor(strings.back, '#research/' + record.id, 'section-link research-back'),
    researchTags(record), el('h1', 'page-title', recordTitle(record)), researchKeywords(record),
    el('div', overview.illustration ? 'research-overview-main with-figure' : 'research-overview-main',
      section('overview', sections.has('overview') ?
        sections.get('overview').map(item => localized(item.text)) : [localized(overview.summary)].filter(Boolean)),
      researchFigure(overview.illustration)),
    [...sections].filter(([type]) => type !== 'overview').map(([type, entries]) =>
      section(type, entries.map(item => localized(item.text)))),
    researchRelated(record),
    reviewMode ? el('p', 'record-note research-review-note', strings.reviewMaterial) : null);
  contents.id = 'entry-' + record.id;
  contents.tabIndex = -1;
  return contents;
}
