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

export async function initAndLoadDocuments(seedDocuments) {
  const db = await openDatabase();
  try {
    const checkTx = db.transaction([META_STORE, DOCUMENTS_STORE], 'readonly');
    const seededMeta = await runRequest(
      checkTx.objectStore(META_STORE).get('seeded')
    );
    const existingDocs = await runRequest(
      checkTx.objectStore(DOCUMENTS_STORE).getAll()
    );
    await awaitTransaction(checkTx);

    if (!seededMeta) {
      const seedTx = db.transaction([DOCUMENTS_STORE, META_STORE], 'readwrite');
      const docStore = seedTx.objectStore(DOCUMENTS_STORE);
      const baseTime = Date.now();
      const seededRecords = seedDocuments.map((doc, index) => ({
        ...doc,
        createdAt: doc.createdAt || baseTime - index * 1000,
      }));
      for (const doc of seededRecords) {
        docStore.put(doc);
      }
      seedTx.objectStore(META_STORE).put({ key: 'seeded', value: true });
      await awaitTransaction(seedTx);
      return seededRecords;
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

export async function resetSeedDocuments(seedDocuments) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(
      [DOCUMENTS_STORE, FILES_STORE, META_STORE],
      'readwrite'
    );
    tx.objectStore(DOCUMENTS_STORE).clear();
    tx.objectStore(FILES_STORE).clear();
    const baseTime = Date.now();
    const seededRecords = seedDocuments.map((doc, index) => ({
      ...doc,
      createdAt: baseTime - index * 1000,
    }));
    const docStore = tx.objectStore(DOCUMENTS_STORE);
    for (const doc of seededRecords) {
      docStore.put(doc);
    }
    tx.objectStore(META_STORE).put({ key: 'seeded', value: true });
    await awaitTransaction(tx);
    return seededRecords;
  } finally {
    db.close();
  }
}
