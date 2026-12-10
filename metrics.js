
'use strict';

function metricTiles(items) {
  return el('dl', 'metric-grid catalog-metrics', items.map(([label, count, route]) =>
    el('div', 'metric',
      el('dt', null, route ? anchor(label, '#' + route, 'metric-link') : label),
      el('dd', null, String(count)))));
}

function summaryMetricItems() {
  const { publications, patents, software, projects, awards, teaching } = data.metrics;
  const labels = current().academic.metrics.labels;
  const ip = data.ipSummary;
  return [
    ['journalOrMagazine', publications.journalOrMagazine, 'publications'],
    ['internationalConference', publications.internationalConference, 'publications'],
    ['domesticConference', publications.domesticConference, 'publications'],
    ['first', publications.byAuthorship.first || 0, 'publications'],
    ['coauthor', publications.byAuthorship.coauthor || 0, 'publications'],
    ['presentationRecords', publications.presentationRecords, 'publications/talks'],
    ['filings', ip ? ip.patents?.filings : patents.filings, 'ip'],
    ['software', ip ? ip.software?.registrations : software.institutionRegistered, 'ip'],
    ['projects', projects.individualParticipation, 'projects'],
    ['awards', awards.records, 'honors'],
    ['assistant', teaching.assistant, 'teaching'],
    ['thesisRecords', publications.thesisRecords, 'publications/theses'],
  ].filter(([, count]) => count != null).map(([key, count, route]) => [labels[key], count, route]);
}

function metricsScope() {
  const strings = current().academic.metrics;
  return reviewMode ? el('p', 'section-note metric-scope', strings.review, ' ',
    el('strong', null, strings.recordScope + ' · ' + data.metrics.records)) : null;
}

function publicationCounts() {
  const publications = data.metrics.publications;
  const labels = current().academic.metrics.labels;
  const keys = ['uniquePapers', 'verifiedPublications'];
  if (reviewMode) keys.push('proceedingsRecorded', 'publicationUnconfirmed');
  return el('dl', 'publication-counts', keys.map(key =>
    el('div', null, el('dt', null, labels[key]), el('dd', null, String(publications[key])))));
}

const chartColors = ['var(--accent)', 'var(--chart-mid)', 'var(--chart-soft)'];

function chartLegend(series) {
  return el('ul', 'chart-legend', series.map(([label, value, color]) => {
    const swatch = el('span', 'chart-swatch');
    swatch.style.background = color;
    swatch.setAttribute('aria-hidden', 'true');
    return el('li', null, swatch, label, value == null ? null : el('strong', null, String(value)));
  }));
}

function publicationYearChart(publications, labels) {
  const types = ['journal', 'internationalConference', 'domesticConference'];
  const keys = ['journalOrMagazine', 'internationalConference', 'domesticConference'];
  const categories = keys.map((key, i) => [labels[key], null, chartColors[i]]);
  const years = Object.entries(publications.byYear);
  if (!years.length) return empty();
  const maximum = Math.max(...years.map(([, counts]) => types.reduce((total, type) => total + counts[type], 0)));
  const bars = years.map(([year, counts]) => {
    const total = types.reduce((sum, type) => sum + counts[type], 0);
    const layers = types.map((type, index) => {
      const layer = el('span', 'chart-bar');
      layer.style.width = String(100 * counts[type] / maximum) + '%';
      layer.style.background = chartColors[index];
      return layer;
    });
    const bar = el('span', 'chart-track', layers);
    bar.setAttribute('aria-hidden', 'true');
    const row = el('li', 'year-bar', el('span', null, year), bar, el('strong', null, String(total)));
    row.title = types.map((type, index) => labels[keys[index]] + ' ' + counts[type]).join(' · ');
    row.setAttribute('aria-label', year + ' · ' + row.title);
    return row;
  });
  return el('div', 'academic-chart', chartLegend(categories), el('ol', 'year-series', bars));
}

function publicationStatusChart(publications, labels) {
  const keys = reviewMode ? ['verifiedPublications', 'proceedingsRecorded', 'publicationUnconfirmed'] :
    ['journalOrMagazine', 'internationalConference', 'domesticConference'];
  const series = keys.map((key, i) => [labels[key], publications[key], chartColors[i]]);
  const total = series.reduce((sum, [, value]) => sum + value, 0);
  if (!total) return empty();
  let offset = 0;
  const segments = series.map(([, count, color]) => {
    const start = offset;
    offset += 100 * count / total;
    return color + ' ' + start + '% ' + offset + '%';
  });
  const ring = el('div', 'status-ring', el('span', null, String(total)));
  ring.style.backgroundImage = 'conic-gradient(' + segments.join(', ') + ')';
  ring.setAttribute('aria-hidden', 'true');
  return el('div', 'academic-chart status-chart', ring, chartLegend(series));
}

function metricsView() {
  const { publications, patents, awards } = data.metrics;
  const strings = current().academic.metrics;
  const labels = strings.labels;
  const additional = [
    ...(data.ipSummary ? [
      ...(data.ipSummary.patents ? [
        [current().profileContent.ip.domestic, data.ipSummary.patents.domesticFilings, 'ip'],
        [current().profileContent.ip.pct, data.ipSummary.patents.pctFilings, 'ip'],
        [current().profileContent.ip.published, data.ipSummary.patents.publishedFilings, 'ip'],
      ] : []),
      [current().profileContent.courses, data.metrics.teaching.courses, 'teaching'],
      [current().catalog.tabs.posters, publications.posterExhibitions, 'publications/posters'],
    ] : [[labels.grants, patents.grantConfirmed, 'ip'], [labels.families, patents.identifiedFamilies, 'ip']]),
    [labels.team, awards.team, 'honors'], [labels.scholarships, awards.scholarships, 'honors'],
    [labels.funding, awards.funding, 'honors'],
  ];
  return [
    metricsScope(), publicationCounts(),
    recordSection(strings.summary, [metricTiles([...summaryMetricItems(), ...additional])], 'metric-summary'),
    el('div', 'metrics-charts',
      recordSection(strings.year, [publicationYearChart(publications, labels)], 'metric-years'),
      recordSection(reviewMode ? strings.status : current().profileContent.types, [publicationStatusChart(publications, labels)], 'metric-status')),
    publications.undatedPapers ? el('p', 'record-note', strings.undated + ' · ' + publications.undatedPapers) : null,
  ];
}
