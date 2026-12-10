'use strict';

function localPDFDownload(link, url, message, label) {
  if (location.protocol !== 'file:') return;
  link.addEventListener('click', event => {
    event.preventDefault();
    if (link.getAttribute('aria-busy') === 'true') return;
    link.setAttribute('aria-busy', 'true');
    message.hidden = true;
    const payload = el('script');
    payload.src = url + '.js';
    const finish = () => {
      link.removeAttribute('aria-busy');
      payload.remove();
    };
    payload.onerror = () => {
      message.textContent = label;
      message.hidden = false;
      finish();
    };
    payload.onload = () => {
      try {
        const encoded = payload.dataset.pdf;
        if (!encoded || !encoded.startsWith('JVBERi0')) throw new Error('CV unavailable');
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const objectURL = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const download = el('a');
        download.href = objectURL;
        download.download = link.download;
        download.hidden = true;
        document.body.append(download);
        download.click();
        download.remove();
        setTimeout(() => URL.revokeObjectURL(objectURL), 30_000);
      } catch {
        message.textContent = label;
        message.hidden = false;
      } finally {
        finish();
      }
    };
    document.head.append(payload);
  });
}

function cvDocuments() {
  const labels = current().cvDocs;
  const cv = data.cv;
  const scopes = reviewMode ? ['review', 'public'] : ['public'];
  const sections = scopes.flatMap(scope => {
    const files = cv?.[scope];
    if (!files) return [];
    const cards = ['en', 'ko'].flatMap(language => {
      const url = files[language];
      if (!/^(?:\.\.\/\.\.\/public\/)?cv\/Seung-Jae_Lee_CV_(?:EN|KO)(?:_Review)?\.pdf$/u.test(url || '')) return [];
      const preview = anchor(labels.preview, url, 'contact-link cv-preview');
      preview.target = '_blank';
      preview.rel = 'noopener';
      preview.setAttribute('aria-label', labels[language] + ' · ' + labels.preview);
      const download = anchor(labels.download, url, 'contact-link cv-download');
      download.setAttribute('download', url.split('/').at(-1));
      download.setAttribute('aria-label', labels[language] + ' · ' + labels.download);
      const status = el('p', 'record-note cv-action-status');
      status.setAttribute('role', 'status');
      status.hidden = true;
      localPDFDownload(download, url, status, labels.unavailable);
      return [el('article', 'publication-card cv-document',
        el('h3', 'entry-title', labels[language]),
        el('div', 'cv-actions', preview, download), status)];
    });
    if (!cards.length) return [];
    const section = infoSection(labels[scope], el('div', 'cv-documents', cards));
    section.dataset.cvScope = scope;
    return [section];
  });
  return sections.length ? [
    el('p', 'section-note cv-date', labels.generated + ' · ', el('time', null, formatDate(cv.date)), ' · ', labels.note),
    ...sections,
  ] : [el('p', 'empty cv-unavailable', labels.unavailable)];
}
