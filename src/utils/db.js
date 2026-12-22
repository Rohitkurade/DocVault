const DB_NAME = 'docvault_local_db';
const DB_VERSION = 1;
const DOCUMENTS_STORE = 'documents';
const FILES_STORE = 'files';
const META_STORE = 'meta';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(DOCUMENTS_STORE)) {
        db.createObjectStore(DOCUMENTS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        db.createObjectStore(FILES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Failed to open local IndexedDB.'));
  });
}

function runRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function awaitTransaction(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

const DEFAULT_SAMPLE_ID_REGEX = /^doc-(?:[1-9]|1\d|2[0-4])$/;

function isDefaultSeededDoc(doc) {
  if (!doc) return false;
  if (doc.hasLocalFile) return false;
  return Boolean(doc.isSample || DEFAULT_SAMPLE_ID_REGEX.test(doc.id));
}

export async function initAndLoadDocuments() {
  const db = await openDatabase();
  try {
    const checkTx = db.transaction([META_STORE, DOCUMENTS_STORE], 'readonly');
    const cleanupMeta = await runRequest(
      checkTx.objectStore(META_STORE).get('default_docs_removed_v1')
    );
    const existingDocs = await runRequest(
      checkTx.objectStore(DOCUMENTS_STORE).getAll()
    );
    await awaitTransaction(checkTx);

    if (!cleanupMeta) {
      const sampleIdsToRemove = existingDocs
        .filter(isDefaultSeededDoc)
        .map((doc) => doc.id);

      const cleanTx = db.transaction(
        [DOCUMENTS_STORE, FILES_STORE, META_STORE],
        'readwrite'
      );
      const docStore = cleanTx.objectStore(DOCUMENTS_STORE);
      const fileStore = cleanTx.objectStore(FILES_STORE);
      for (const id of sampleIdsToRemove) {
        docStore.delete(id);
        fileStore.delete(id);
      }
      cleanTx
        .objectStore(META_STORE)
        .put({ key: 'default_docs_removed_v1', value: true });
      await awaitTransaction(cleanTx);

      return existingDocs
        .filter((doc) => !isDefaultSeededDoc(doc))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    return existingDocs.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } finally {
    db.close();
  }
}

export async function saveDocumentRecord(docMetadata, fileBlob) {
  const db = await openDatabase();
  try {
    const tx = db.transaction([DOCUMENTS_STORE, FILES_STORE], 'readwrite');
    tx.objectStore(DOCUMENTS_STORE).put(docMetadata);
    if (fileBlob) {
      tx.objectStore(FILES_STORE).put({
        id: docMetadata.id,
        blob: fileBlob,
        mimeType: docMetadata.mimeType,
        fileName: docMetadata.originalFileName || docMetadata.name,
      });
    }
    await awaitTransaction(tx);
  } finally {
    db.close();
  }
}

export async function updateDocumentRecord(docMetadata) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(DOCUMENTS_STORE, 'readwrite');
    tx.objectStore(DOCUMENTS_STORE).put(docMetadata);
    await awaitTransaction(tx);
  } finally {
    db.close();
  }
}

export async function getDocumentFileBlob(docId) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(FILES_STORE, 'readonly');
    const record = await runRequest(tx.objectStore(FILES_STORE).get(docId));
    await awaitTransaction(tx);
    return record || null;
  } finally {
    db.close();
  }
}

export async function deleteDocumentRecord(docId) {
  const db = await openDatabase();
  try {
    const tx = db.transaction([DOCUMENTS_STORE, FILES_STORE], 'readwrite');
    tx.objectStore(DOCUMENTS_STORE).delete(docId);
    tx.objectStore(FILES_STORE).delete(docId);
    await awaitTransaction(tx);
  } finally {
    db.close();
  }
}

export async function clearAllDocuments() {
  const db = await openDatabase();
  try {
    const tx = db.transaction(
      [DOCUMENTS_STORE, FILES_STORE, META_STORE],
      'readwrite'
    );
    tx.objectStore(DOCUMENTS_STORE).clear();
    tx.objectStore(FILES_STORE).clear();
    tx.objectStore(META_STORE).put({
      key: 'default_docs_removed_v1',
      value: true,
    });
    await awaitTransaction(tx);
  } finally {
    db.close();
  }
}
