export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB browser prototype cap

const SUPPORTED_TYPES = [
  {
    fileType: 'PDF',
    mimeTypes: ['application/pdf'],
    extensions: ['.pdf'],
  },
  {
    fileType: 'JPG',
    mimeTypes: ['image/jpeg', 'image/jpg'],
    extensions: ['.jpg', '.jpeg'],
  },
  {
    fileType: 'PNG',
    mimeTypes: ['image/png'],
    extensions: ['.png'],
  },
];

export function detectSupportedFileType(file) {
  if (!file) return null;
  const lowerName = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  for (const entry of SUPPORTED_TYPES) {
    if (
      (mime && entry.mimeTypes.includes(mime)) ||
      entry.extensions.some((ext) => lowerName.endsWith(ext))
    ) {
      return {
        fileType: entry.fileType,
        mimeType: mime || entry.mimeTypes[0],
        defaultExt: entry.extensions[0],
      };
    }
  }
  return null;
}

export function validateUploadFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select a PDF, JPG, or PNG file.' };
  }

  const detected = detectSupportedFileType(file);
  if (!detected) {
    return {
      valid: false,
      error: 'Unsupported file format. Only PDF, JPG, and PNG files are allowed.',
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected file is empty (0 bytes). Please choose a valid file.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 25 MB local browser storage limit.',
    };
  }

  return {
    valid: true,
    fileType: detected.fileType,
    mimeType: detected.mimeType,
    defaultExt: detected.defaultExt,
    sizeMB: Number((file.size / (1024 * 1024)).toFixed(2)),
  };
}

export function normalizeDocumentName(rawName, fallbackExt = '.pdf') {
  const trimmed = rawName.trim();
  if (!trimmed) return '';
  if (/\.(pdf|jpe?g|png)$/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}${fallbackExt}`;
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return 'Unknown date';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getDocumentFileType(doc) {
  if (doc?.fileType) return doc.fileType.toUpperCase();
  const name = (doc?.name || '').toLowerCase();
  if (name.endsWith('.png')) return 'PNG';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'JPG';
  return 'PDF';
}

export function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName || 'document';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
