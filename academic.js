
'use strict';

const projectTypes = ['researchProject', 'industryProject'];
const eventTypes = ['industryVisit'];

function recordRoute(record) {
  if (publicationTypes.includes(publicationType(record))) return 'publications';
  if (['patent', 'software'].includes(record.type)) return 'ip';
  if (projectTypes.includes(record.type)) return 'projects';
  if (['award', 'scholarship', 'researchSupport'].includes(record.type)) return 'honors';
  if ([...eventTypes, 'teaching', 'teachingMaterials', 'industryTraining', 'internship',
    'membership', 'professionalActivity', 'outreach', 'academicOutreach', 'researchInfrastructure'].includes(record.type)) return 'teaching';
  if (data.featuredResearch.includes(record.id)) return 'research';
  return null;
}

function relatedCardLinks(record, types) {
  const links = relatedResearchRecords(record).flatMap(entry => {
    if (!types.includes(entry.type)) return [];
    const route = recordRoute(entry);
    if (!route) return [];
    const title = route === 'publications' && publicationType(entry) !== 'presentation' ?
      preferredPublicationTitle(entry) : recordTitle(entry);
    const href = route === 'research' && ['award', ...eventTypes].includes(record.type) ?
      researchDetailPath(entry) : '#' + route + '/' + entry.id;
    return [el('li', null, anchor(title, href))];
  });
  return links.length ? el('div', 'academic-related', el('h4', null, current().researchDetail.related),
    el('ul', 'relationship-list', links)) : null;
}

function detailGrid(fields) {
  const populated = fields.filter(([, value]) => value);
  return populated.length ? el('dl', 'academic-fields', populated.map(([label, value]) =>
    el('div', null, el('dt', null, label), el('dd', null, value)))) : null;
}

function detailCard(record, badges, fields, links, title = recordTitle(record)) {
  const card = el('article', 'publication-card academic-card',
    el('div', 'detail-tags', badges.filter(Boolean).map(label => el('span', 'detail-tag', label)), approval(record)),
    el('h3', 'entry-title', title),
    localized(record.description) ? el('p', 'record-note', localized(record.description)) : null,
    detailGrid(fields), links);
  card.id = 'entry-' + record.id;
  card.tabIndex = -1;
  return card;
}

function recordSection(title, cards, key, showEmpty = false) {
  if (!cards.length && !showEmpty) return null;
  const section = el('section', 'section academic-section', el('h2', null, title),
    cards.length ? el('div', 'publication-results', cards) : empty());
  section.dataset.section = key;
  return section;
}

function archiveList(types, card) {
  return selection(types).sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '') ||
    a.id.localeCompare(b.id)).map(card);
}

function nameList(names, highlights = []) {
  const self = new Set(highlights);
  return names?.length ? el('span', null, names.flatMap((name, i) => [
    i ? '; ' : '', self.has(i) ? el('strong', 'self-author', name) : name,
  ])) : null;
}

function patentCard(record) {
  const strings = current().academic;
  const labels = strings.fields;
  const p = record.patent || {};
  const stage = record.patentStage || {};
  const status = flag => flag ? strings.confirmed : strings.unconfirmed;
  const url = externalUrl(record.url);
  const related = relatedCardLinks(record, [
    'journal', 'internationalConference', 'domesticConference', 'thesis', 'personalResearch',
    'featuredResearch', ...projectTypes,
  ]);
  return detailCard(record, [stage.pct && strings.pct], [
    [labels.inventors, nameList(p.inventors, p.inventorHighlights)],
    [labels.jurisdiction, p.jurisdiction || (stage.pct ? strings.pct : null)],
    [labels.filing, status(stage.filed)], [labels.filingDate, formatDate(p.filingDate)],
    [labels.applicationNumber, p.applicationNumber], [labels.disclosure, status(stage.published)],
    [labels.disclosureDate, formatDate(p.disclosureDate)], [labels.publicationNumber, p.publicationNumber],
    [labels.grant, status(stage.granted)], [labels.grantDate, formatDate(p.grantDate)], [labels.grantNumber, p.grantNumber],
  ], [related, url ? anchor(strings.officialPatent, url, 'contact-link', true) : null]);
}

function softwareCard(record) {
  const { fields } = current().academic;
  const s = record.softwareRecord || {};
  return detailCard(record, [], [
    [fields.creationDate, formatDate(s.creationDate)], [fields.registrationDate, formatDate(s.registrationDate)],
    [fields.registrationNumber, s.registrationNumber], [fields.developers, nameList(s.developers)],
    [fields.developmentRole, record.developerRole], [fields.registrant, record.registrant],
  ], relatedCardLinks(record, ['personalResearch', 'featuredResearch', ...projectTypes]));
}

function intellectualPropertyView() {
  const strings = current().academic;
  if (data.ipSummary) {
    const { patents, software } = data.ipSummary;
    const labels = current().profileContent.ip;
    const sections = [
      patents ? recordSection(strings.sections.patents, [el('article', 'publication-card academic-card',
        detailGrid([
          [labels.filings, String(patents.filings)], [labels.domestic, String(patents.domesticFilings)],
          [labels.pct, String(patents.pctFilings)], [labels.published, String(patents.publishedFilings)],
        ]), el('p', 'record-note', labels.grantStatus))], 'patents') : null,
      software ? recordSection(strings.sections.software, [el('article', 'publication-card academic-card',
        el('p', null, labels.developed(software.developerConfirmed)),
        detailGrid([[labels.registrations, String(software.registrations)]]))], 'software') : null,
    ];
    if (reviewMode && data.ipReview) sections.push(anchor(strings.ipReview.audit, data.ipReview.audit, 'section-link'));
    return sections.length ? sections : [empty()];
  }
  const familyGroups = new Map();
  for (const patent of selection(['patent'])) {
    const key = patent.patentFamily || patent.id;
    if (!familyGroups.has(key)) familyGroups.set(key, []);
    familyGroups.get(key).push(patent);
  }
  const patents = [...familyGroups.values()].map(members => {
    const family = members[0].patentFamily;
    return el('div', 'patent-group', family ? el('h3', 'record-group-title', strings.fields.family + ' · ' + family) : null,
      members.map(patentCard));
  });
  const software = archiveList(['software'], softwareCard);
  const inventory = reviewMode && data.ipReview;
  const review = strings.ipReview;
  const summary = inventory ? el('section', 'publication-card ip-review',
    el('h2', null, review.title), el('p', 'record-note', review.intro),
    detailGrid(Object.entries(review.counts).map(([key, label]) => [label, String(inventory[key])])),
    anchor(review.audit, inventory.audit, 'section-link')) : null;
  const reviewEmpty = label => reviewMode ? [el('p', 'empty', label)] : [];
  return [
    summary,
    recordSection(strings.sections.patents, patents.length ? patents : reviewEmpty(inventory?.filings ? review.patents : current().empty), 'patents', true),
    recordSection(strings.sections.software, software.length ? software : reviewEmpty(inventory?.softwareRegistrations ? review.software : current().empty), 'software', true),
  ];
}

function periodText(period) {
  return period ? [formatDate(period.start), formatDate(period.end)].filter(Boolean).join(' – ') : '';
}

function projectCard(record) {
  const strings = current().academic;
  const { fields } = strings;
  const p = record.project || {};
  const title = localized(record.title);
  const alternate = lang === 'ko' ? record.title.en : record.title.ko;
  const titleDraft = p.englishTitleDraft && current().catalog.titleStatus.draft;
  const alternateLabel = lang === 'ko' && titleDraft ? titleDraft : fields.alternateTitle;
  return detailCard(record, [
    strings.progress[p.progress || 'unconfirmed'], current().scope[record.scope], lang === 'en' && titleDraft,
  ], [
    [fields.participation, p.personal ? [periodText(p.personal),
      !p.personal.end && p.progress === 'ongoing' ? current().current : null].filter(Boolean).join(' – ') : null],
    [fields.contribution, lang === 'en' ? p.contributionEn || p.contribution : p.contribution],
    [fields.role, record.role], [fields.overall, periodText(p.overall)],
    [fields.annual, periodText(p.annual)],
    [fields.recordedPeriod, !p.overall && !p.personal ? dateSpan(record) : null],
    [alternateLabel, alternate && title !== alternate ? alternate : null],
    [fields.projectNumber, p.number], [fields.program, p.program], [fields.ministry, p.ministry],
    [fields.agency, p.agency], [fields.lead, p.lead], [fields.organization, record.organization],
  ], [
    externalUrl(record.url) ? anchor(current().link, externalUrl(record.url), 'section-link', true) : null,
    relatedCardLinks(record, ['journal', 'internationalConference', 'domesticConference', 'patent', 'software',
      'award', 'personalResearch', 'featuredResearch']),
  ]);
}

function projectsView() {
  const { sections } = current().academic;
  return [
    recordSection(sections.national, archiveList(['researchProject'], projectCard), 'national', true),
    recordSection(sections.industry, archiveList(['industryProject'], projectCard), 'industry', true),
  ];
}

function honorCard(record) {
  const { fields, awardScope } = current().academic;
  const grade = record.award?.grade;
  return detailCard(record, record.type === 'award' && (reviewMode || record.scope !== 'unconfirmed') ? [awardScope[record.scope]] : [], [
    [fields.grade, typeof grade === 'string' ? grade : localized(grade)],
    [fields.role, localized(record.roleLabel)],
    [fields.organization, record.organization],
    [fields.recordedPeriod, dateSpan(record)],
  ], relatedCardLinks(record, ['personalResearch', 'featuredResearch', 'undergraduateResearch', ...projectTypes, ...eventTypes]));
}

function honorsHistoryItem(record) {
  const row = el('article', 'honor-history-item',
    el('div', null, el('h3', null, recordTitle(record)), el('p', 'record-note',
      [record.organization, (reviewMode || record.scope !== 'unconfirmed') && current().academic.awardScope[record.scope]]
        .filter(Boolean).join(' · '))),
    el('time', 'record-date', dateSpan(record)), approval(record));
  row.id = 'entry-' + record.id;
  row.tabIndex = -1;
  return row;
}

function honorsView() {
  const { sections } = current().academic;
  const awards = selection(['award']).sort((a,b) => (b.startDate || '').localeCompare(a.startDate || ''));
  return [
    recordSection(sections.selected, awards.filter(record => record.award?.selected).map(honorCard), 'selected', true),
    recordSection(sections.history, awards.filter(record => !record.award?.selected).map(honorsHistoryItem), 'history', true),
    recordSection(sections.funding, archiveList(['scholarship', 'researchSupport'], honorCard), 'funding', true),
  ];
}

function activityCard(record) {
  const { fields } = current().academic;
  const heading = recordTitle(record);
  const active = record.type === 'membership' && record.status === 'Active';
  return detailCard(record, active ? [current().profileContent.active] : [], [
    [fields.organization, record.organization],
    [fields.recordedPeriod, active ? [dateSpan(record), current().current].filter(Boolean).join(' – ') : dateSpan(record)],
    [fields.role, localized(record.roleLabel) || record.role],
  ], relatedCardLinks(record, ['award', 'featuredResearch', 'journal', 'internationalConference', 'domesticConference', ...projectTypes]), heading);
}

function teachingGroups() {
  const groups = new Map();
  for (const record of selection(['teaching']).sort((a,b) => (b.startDate || '').localeCompare(a.startDate || ''))) {
    const key = [record.title.en || record.title.ko, record.organization].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups.values()].map(group => {
    const title = recordTitle(group[0]);
    const list = group.map(record => {
      const term = el('li', 'teaching-term', el('span', null, dateSpan(record)), approval(record));
      term.id = 'entry-' + record.id;
      term.tabIndex = -1;
      return term;
    });
    return el('article', 'publication-card academic-card teaching-course', el('h3', 'entry-title', title),
      el('p', 'record-note', [group[0].organization, group[0].role].filter(Boolean).join(' · ')),
      el('ul', 'teaching-terms', list));
  });
}

function teachingView() {
  const { sections } = current().academic;
  const groups = [
    ['courseDevelopment', ['teachingMaterials']], ['invitedTalks', ['invitedTalk']],
    ['international', eventTypes], ['outreach', ['academicOutreach']], ['infrastructure', ['researchInfrastructure']],
    ['training', ['industryTraining']], ['internship', ['internship']], ['memberships', ['membership']],
    ['service', ['professionalActivity', 'outreach']],
  ];
  return [
    recordSection(sections.teaching, teachingGroups(), 'teaching', true),
    ...groups.map(([name, types]) => recordSection(sections[name], archiveList(types, activityCard), name, !['service', 'outreach', 'infrastructure'].includes(name))),
  ];
}
