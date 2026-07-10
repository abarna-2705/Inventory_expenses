import { jsPDF } from 'jspdf';

const isIos = () => /iPad|iPhone|iPod/i.test(window.navigator.userAgent || '');

const isWebView = () => {
  const ua = (window.navigator.userAgent || '').toLowerCase();
  return ua.includes('wv') || (ua.includes('android') && ua.includes('version/'));
};

export const downloadBlob = (blob, fileName) => {
  if (!blob) return;

  const nav = window.navigator;
  if (typeof nav.msSaveOrOpenBlob === 'function') {
    nav.msSaveOrOpenBlob(blob, fileName);
    return;
  }

  const blobUrl = window.URL.createObjectURL(blob);

  if (isIos() || isWebView()) {
    const popup = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (!popup) {
      window.location.assign(blobUrl);
    }
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    return;
  }

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName || 'download';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 30000);
};

export const installJsPdfSavePatch = () => {
  if (!jsPDF?.API || jsPDF.API.__mobileSavePatched) return;

  const originalSave = typeof jsPDF.API.save === 'function' ? jsPDF.API.save : null;

  jsPDF.API.save = function patchedSave(filename, options) {
    try {
      if (isIos() || isWebView()) {
        const blob = this.output('blob');
        downloadBlob(blob, filename || 'document.pdf');
        return this;
      }

      if (originalSave) {
        return originalSave.call(this, filename, options);
      }

      const fallbackBlob = this.output('blob');
      downloadBlob(fallbackBlob, filename || 'document.pdf');
      return this;
    } catch (error) {
      console.warn('jsPDF save patch failed, forcing blob download fallback', error);
      try {
        const emergencyBlob = this.output('blob');
        downloadBlob(emergencyBlob, filename || 'document.pdf');
        return this;
      } catch (fallbackError) {
        console.error('jsPDF emergency fallback failed', fallbackError);
      }
    }

    return this;
  };

  jsPDF.API.__mobileSavePatched = true;
};
