import { StudentCertificate, GuardianIdCard, AdmitCardRecord } from '../types';

const DB_NAME = 'ccs_school_db';
const DB_VERSION = 3;

// Initialize IndexedDB with required object stores
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains('certificates')) {
        const certStore = db.createObjectStore('certificates', { keyPath: 'id' });
        certStore.createIndex('studentId', 'studentId', { unique: false });
      }

      if (!db.objectStoreNames.contains('guardian_id_cards')) {
        const cardStore = db.createObjectStore('guardian_id_cards', { keyPath: 'id' });
        cardStore.createIndex('studentId', 'studentId', { unique: false });
      }

      if (!db.objectStoreNames.contains('admit_cards')) {
        const admitStore = db.createObjectStore('admit_cards', { keyPath: 'id' });
        admitStore.createIndex('studentId', 'studentId', { unique: false });
        admitStore.createIndex('classId', 'classId', { unique: false });
        admitStore.createIndex('examId', 'examId', { unique: false });
      }

      if (!db.objectStoreNames.contains('student_photos')) {
        db.createObjectStore('student_photos', { keyPath: 'studentId' });
      }

      if (!db.objectStoreNames.contains('persistent_collections')) {
        db.createObjectStore('persistent_collections', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePersistentCollection(key: string, value: any): Promise<void> {
  if (typeof window === 'undefined' || !window.indexedDB) return;
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('persistent_collections', 'readwrite');
      const store = tx.objectStore('persistent_collections');
      store.put({ key, value, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback if IDB is blocked in private mode
  }
}

export async function savePersistentCollectionsBatch(
  entries: Array<{ key: string; value: any }>
): Promise<void> {
  if (typeof window === 'undefined' || !window.indexedDB || entries.length === 0) return;
  try {
    const db = await openDB();
    const now = new Date().toISOString();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('persistent_collections', 'readwrite');
      const store = tx.objectStore('persistent_collections');
      entries.forEach(({ key, value }) => {
        store.put({ key, value, updatedAt: now });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback
  }
}

export async function getPersistentCollection<T = any>(key: string): Promise<T | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return null;
  try {
    const db = await openDB();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction('persistent_collections', 'readonly');
      const store = tx.objectStore('persistent_collections');
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getAllPersistentCollections(): Promise<Record<string, any>> {
  if (typeof window === 'undefined' || !window.indexedDB) return {};
  try {
    const db = await openDB();
    return await new Promise<Record<string, any>>((resolve) => {
      const tx = db.transaction('persistent_collections', 'readonly');
      const store = tx.objectStore('persistent_collections');
      const req = store.getAll();
      req.onsuccess = () => {
        const out: Record<string, any> = {};
        const list = Array.isArray(req.result) ? req.result : [];
        list.forEach((item: any) => {
          if (item && typeof item.key === 'string') {
            out[item.key] = item.value;
          }
        });
        resolve(out);
      };
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

// Client-side Image Compression Helper using HTML5 Canvas
export async function compressImageFile(
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.82
): Promise<{ dataUrl: string; size: number; mimeType: string }> {
  // If PDF, convert directly to data URL without canvas resizing
  if (file.type === 'application/pdf') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        resolve({
          dataUrl,
          size: file.size,
          mimeType: file.type,
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // For image types (JPG, PNG, WebP)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            dataUrl: e.target?.result as string,
            size: file.size,
            mimeType: file.type,
          });
          return;
        }

        // Fill background white for PNG transparency preservation in JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, quality);
        const approxSize = Math.round((dataUrl.length * 3) / 4);

        resolve({
          dataUrl,
          size: approxSize,
          mimeType: mime,
        });
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Client-side Passport Photo Cropping & Compression (Passport Ratio 1:1.2, 300x360 px)
export async function compressPassportPhoto(
  file: File,
  targetWidth = 300,
  targetHeight = 360,
  quality = 0.88
): Promise<{ dataUrl: string; size: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: e.target?.result as string, size: file.size });
          return;
        }

        // Fill white background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);

        // Aspect fit / crop focusing upper-middle (face area)
        const imgAspect = img.width / img.height;
        const targetAspect = targetWidth / targetHeight;
        let sx = 0, sy = 0, sWidth = img.width, sHeight = img.height;

        if (imgAspect > targetAspect) {
          // Source is wider than target aspect ratio - crop horizontal sides
          sWidth = img.height * targetAspect;
          sx = (img.width - sWidth) / 2;
        } else {
          // Source is taller than target aspect ratio - crop bottom (focus on upper body/face)
          sHeight = img.width / targetAspect;
          sy = (img.height - sHeight) * 0.15; // slightly bias towards upper portion for portrait face
          if (sy < 0) sy = 0;
          if (sy + sHeight > img.height) sy = img.height - sHeight;
        }

        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approxSize = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, size: approxSize });
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Student Photos Persistent Storage in IndexedDB
export async function saveStudentPhoto(studentId: string, photoDataUrl: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('student_photos', 'readwrite');
    const store = tx.objectStore('student_photos');
    const request = store.put({ studentId, photoDataUrl, updatedAt: new Date().toISOString() });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getStudentPhoto(studentId: string): Promise<string | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('student_photos', 'readonly');
      const store = tx.objectStore('student_photos');
      const request = store.get(studentId);
      request.onsuccess = () => {
        resolve(request.result ? request.result.photoDataUrl : null);
      };
      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteStudentPhoto(studentId: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('student_photos', 'readwrite');
      const store = tx.objectStore('student_photos');
      const request = store.delete(studentId);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Failed to delete student photo from IDB:', err);
  }
}

// Generate realistic mock sample document image as SVG base64
function createSampleDocSvg(title: string, sub: string, studentName: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" fill="#f8fafc" stroke="${color}" stroke-width="8" rx="16"/>
    <rect x="20" y="20" width="560" height="360" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" rx="8"/>
    <rect x="30" y="30" width="540" height="60" fill="${color}" rx="6"/>
    <text x="300" y="66" fill="#ffffff" font-family="sans-serif" font-size="20" font-weight="bold" text-anchor="middle">Council Collegiate School and College</text>
    <text x="300" y="130" fill="#0f172a" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle">${title}</text>
    <text x="300" y="160" fill="#475569" font-family="sans-serif" font-size="14" text-anchor="middle">${sub}</text>
    <line x1="80" y1="185" x2="520" y2="185" stroke="#e2e8f0" stroke-width="2"/>
    <text x="80" y="220" fill="#334155" font-family="sans-serif" font-size="15" font-weight="bold">শিক্ষার্থীর নাম (Student): ${studentName}</text>
    <text x="80" y="250" fill="#334155" font-family="sans-serif" font-size="14">ইস্যুকারী প্রতিষ্ঠান: কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ</text>
    <text x="80" y="280" fill="#334155" font-family="sans-serif" font-size="14">যাচাইকৃত নথি • EMIS Code: 00702040143</text>
    <rect x="80" y="305" width="140" height="40" fill="#f1f5f9" stroke="#94a3b8" rx="4"/>
    <text x="150" y="330" fill="#059669" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">✓ VERIFIED</text>
    <text x="440" y="325" fill="#1e293b" font-family="serif" font-size="14" font-weight="bold" text-anchor="middle">Md. Sohel Rana</text>
    <text x="440" y="340" fill="#64748b" font-family="sans-serif" font-size="11" text-anchor="middle">প্রধান শিক্ষক</text>
  </svg>`;
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

// -------------------------------------------------------------
// CERTIFICATES STORAGE API
// -------------------------------------------------------------
export async function getCertificatesByStudent(studentId: string): Promise<StudentCertificate[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('certificates', 'readonly');
      const store = tx.objectStore('certificates');
      const index = store.index('studentId');
      const req = index.getAll(IDBKeyRange.only(studentId));

      req.onsuccess = () => {
        const results = req.result as StudentCertificate[];
        // If empty for default student s-1 or s-2, seed with official samples
        if (results.length === 0 && (studentId === 's-1' || studentId === 's-2')) {
          seedDemoCertificates(studentId).then(() => {
            getCertificatesByStudent(studentId).then(resolve).catch(reject);
          });
          return;
        }
        resolve(results || []);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to get certificates from IDB:', err);
    return [];
  }
}

export async function saveCertificate(cert: StudentCertificate): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('certificates', 'readwrite');
    const store = tx.objectStore('certificates');
    const req = store.put(cert);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteCertificate(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('certificates', 'readwrite');
    const store = tx.objectStore('certificates');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// -------------------------------------------------------------
// GUARDIAN ID CARDS STORAGE API
// -------------------------------------------------------------
export async function getGuardianCardsByStudent(studentId: string): Promise<GuardianIdCard[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('guardian_id_cards', 'readonly');
      const store = tx.objectStore('guardian_id_cards');
      const index = store.index('studentId');
      const req = index.getAll(IDBKeyRange.only(studentId));

      req.onsuccess = () => {
        const results = req.result as GuardianIdCard[];
        if (results.length === 0 && (studentId === 's-1' || studentId === 's-2')) {
          seedDemoGuardianCards(studentId).then(() => {
            getGuardianCardsByStudent(studentId).then(resolve).catch(reject);
          });
          return;
        }
        resolve(results || []);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to get guardian cards from IDB:', err);
    return [];
  }
}

export async function saveGuardianCard(card: GuardianIdCard): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('guardian_id_cards', 'readwrite');
    const store = tx.objectStore('guardian_id_cards');
    const req = store.put(card);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteGuardianCard(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('guardian_id_cards', 'readwrite');
    const store = tx.objectStore('guardian_id_cards');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// -------------------------------------------------------------
// ADMIT CARDS ARCHIVE STORAGE API
// -------------------------------------------------------------
export async function getAdmitCardsHistory(classId?: string, examId?: string): Promise<AdmitCardRecord[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('admit_cards', 'readonly');
      const store = tx.objectStore('admit_cards');
      const req = store.getAll();

      req.onsuccess = () => {
        let list = (req.result || []) as AdmitCardRecord[];
        if (classId) {
          list = list.filter((c) => c.classId === classId);
        }
        if (examId) {
          list = list.filter((c) => c.examId === examId);
        }
        resolve(list.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt)));
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to get admit cards from IDB:', err);
    return [];
  }
}

export async function saveAdmitCardsBatch(cards: AdmitCardRecord[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('admit_cards', 'readwrite');
    const store = tx.objectStore('admit_cards');
    cards.forEach((c) => store.put(c));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteAdmitCardRecord(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('admit_cards', 'readwrite');
    const store = tx.objectStore('admit_cards');
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Helper to seed initial sample documents for default students
async function seedDemoCertificates(studentId: string) {
  const studentName = studentId === 's-1' ? 'মাহফুজুর রহমান' : 'সুমাইয়া আক্তার';
  const sample1: StudentCertificate = {
    id: `cert-birth-${studentId}`,
    studentId,
    title: 'ডিজিটাল জন্ম নিবন্ধন সনদ (Birth Certificate)',
    type: 'birth_certificate',
    fileData: createSampleDocSvg('ডিজিটাল জন্ম নিবন্ধন সনদ', 'Government of the People\'s Republic of Bangladesh', studentName, '#065f46'),
    fileName: 'birth_certificate_verified.jpg',
    fileSize: 145000,
    mimeType: 'image/jpeg',
    issueDate: '2020-03-15',
    uploadDate: '2026-01-10',
    notes: 'অরিজিনাল জন্ম নিবন্ধন যাচাইকৃত এবং সংগৃহীত।',
    uploadedBy: 'মোঃ সোহেল রানা (Headteacher)',
  };

  const sample2: StudentCertificate = {
    id: `cert-tc-${studentId}`,
    studentId,
    title: 'পূর্ববর্তী বিদ্যালয়ের প্রশংসাপত্র / ছাড়পত্র (TC)',
    type: 'transfer_certificate',
    fileData: createSampleDocSvg('বিদ্যালয় প্রশংসাপত্র ও চারিত্রিক সনদ', 'Council Collegiate School Academic Board', studentName, '#1e3a8a'),
    fileName: 'testimonial_academic.jpg',
    fileSize: 168000,
    mimeType: 'image/jpeg',
    issueDate: '2025-12-28',
    uploadDate: '2026-01-12',
    notes: 'পূর্ববর্তী শ্রেণি থেকে পাস ও চারিত্রিক সন্তোষজনক সনদ।',
    uploadedBy: 'মোঃ সোহেল রানা (Headteacher)',
  };

  await saveCertificate(sample1);
  await saveCertificate(sample2);
}

async function seedDemoGuardianCards(studentId: string) {
  const fatherName = studentId === 's-1' ? 'আব্দুর রহিম' : 'মোঃ আনোয়ারুল ইসলাম';
  const motherName = studentId === 's-1' ? 'রোকেয়া বেগম' : 'নাজমুন নাহার';

  const fatherCard: GuardianIdCard = {
    id: `gid-father-${studentId}`,
    studentId,
    guardianType: 'father',
    guardianName: fatherName,
    relationship: 'পিতা (Father)',
    cardType: 'smart_card',
    cardNumber: '5928371948291',
    frontImage: createSampleDocSvg('জাতীয় পরিচয়পত্র (NID SMART CARD) - FRONT', 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার • National ID Card', fatherName, '#0f766e'),
    backImage: createSampleDocSvg('জাতীয় পরিচয়পত্র (NID SMART CARD) - BACK', 'ঠিকানা ও রক্তের গ্রুপ সংবলিত পেছনের অংশ', fatherName, '#334155'),
    notes: 'স্মার্ট এনআইডি কার্ডের উভয় পাশ সফলভাবে যাচাইকৃত।',
    uploadDate: '2026-01-10',
    uploadedBy: 'মোঃ সোহেল রানা (Headteacher)',
  };

  const motherCard: GuardianIdCard = {
    id: `gid-mother-${studentId}`,
    studentId,
    guardianType: 'mother',
    guardianName: motherName,
    relationship: 'মাতা (Mother)',
    cardType: 'nid',
    cardNumber: '1984283948291823',
    frontImage: createSampleDocSvg('জাতীয় পরিচয়পত্র (NID) - FRONT', 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার', motherName, '#0369a1'),
    backImage: createSampleDocSvg('জাতীয় পরিচয়পত্র (NID) - BACK', 'ঠিকানা ও প্রযোজ্য বিবরণ', motherName, '#475569'),
    notes: 'মাতার জাতীয় পরিচয়পত্র সংগৃহীত।',
    uploadDate: '2026-01-10',
    uploadedBy: 'মোঃ সোহেল রানা (Headteacher)',
  };

  await saveGuardianCard(fatherCard);
  await saveGuardianCard(motherCard);
}
