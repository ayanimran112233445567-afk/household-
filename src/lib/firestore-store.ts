import { firebaseConfig } from './firebase-config';

function getServerFirebaseCreds() {
  const projectId =
    process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId || '';
  const apiKey =
    process.env.FIREBASE_API_KEY || firebaseConfig.apiKey || '';
  return { projectId, apiKey };
}

function getFirestoreEndpoints() {
  const { projectId, apiKey } = getServerFirebaseCreds();
  if (!projectId || !apiKey) {
    throw new Error(
      'Firebase environment variables are missing. Please configure .env locally or set Environment Variables in Vercel.'
    );
  }
  const baseDocRoot = `projects/${projectId}/databases/(default)/documents`;
  const restBase = `https://firestore.googleapis.com/v1/${baseDocRoot}`;
  const apiKeyQs = `key=${encodeURIComponent(apiKey)}`;
  return { projectId, baseDocRoot, restBase, apiKeyQs };
}

export class FirebasePermissionError extends Error {
  code = 'FIREBASE_PERMISSION_DENIED';
  constructor(message?: string) {
    const { projectId } = getServerFirebaseCreds();
    super(
      message ||
        `Firebase Firestore permission denied on project "${projectId || 'unknown'}". Please publish the Firestore Rules from firestore.rules in Firebase Console -> Firestore Database -> Rules.`
    );
    this.name = 'FirebasePermissionError';
  }
}

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { doubleValue: 0 };
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function toFirestoreFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

function fromFirestoreDocument<T>(doc: FirestoreDocument): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out as T;
}

async function handleErrorResponse(res: Response, context: string): Promise<never> {
  const text = await res.text().catch(() => '');
  if (res.status === 403 || text.includes('PERMISSION_DENIED')) {
    throw new FirebasePermissionError();
  }
  throw new Error(`Firestore ${context} failed (${res.status}): ${text}`);
}

export async function getDocById<T>(
  collection: string,
  docId: string
): Promise<T | null> {
  const { restBase, apiKeyQs } = getFirestoreEndpoints();
  const url = `${restBase}/${encodeURIComponent(collection)}/${encodeURIComponent(
    docId
  )}?${apiKeyQs}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) await handleErrorResponse(res, `GET ${collection}/${docId}`);
  const doc = (await res.json()) as FirestoreDocument;
  return fromFirestoreDocument<T>(doc);
}

export async function setDoc<T extends object>(
  collection: string,
  docId: string,
  data: T
): Promise<void> {
  const { restBase, apiKeyQs } = getFirestoreEndpoints();
  const url = `${restBase}/${encodeURIComponent(collection)}/${encodeURIComponent(
    docId
  )}?${apiKeyQs}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: toFirestoreFields(data as Record<string, unknown>),
    }),
    cache: 'no-store',
  });
  if (!res.ok) await handleErrorResponse(res, `SET ${collection}/${docId}`);
}

export async function patchDoc(
  collection: string,
  docId: string,
  partialData: Record<string, unknown>
): Promise<void> {
  const keys = Object.keys(partialData).filter((k) => partialData[k] !== undefined);
  if (keys.length === 0) return;

  const { restBase, apiKeyQs } = getFirestoreEndpoints();
  const maskParams = keys
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');
  const url = `${restBase}/${encodeURIComponent(collection)}/${encodeURIComponent(
    docId
  )}?${maskParams}&${apiKeyQs}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFirestoreFields(partialData) }),
    cache: 'no-store',
  });
  if (!res.ok) await handleErrorResponse(res, `PATCH ${collection}/${docId}`);
}

export async function deleteDocById(
  collection: string,
  docId: string
): Promise<void> {
  const { restBase, apiKeyQs } = getFirestoreEndpoints();
  const url = `${restBase}/${encodeURIComponent(collection)}/${encodeURIComponent(
    docId
  )}?${apiKeyQs}`;
  const res = await fetch(url, { method: 'DELETE', cache: 'no-store' });
  if (res.status === 404) return;
  if (!res.ok) await handleErrorResponse(res, `DELETE ${collection}/${docId}`);
}

export async function queryByField<T>(
  collection: string,
  field: string,
  value: unknown
): Promise<T[]> {
  const { restBase, apiKeyQs } = getFirestoreEndpoints();
  const url = `${restBase}:runQuery?${apiKeyQs}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: {
          fieldFilter: {
            field: { fieldPath: field },
            op: 'EQUAL',
            value: toFirestoreValue(value),
          },
        },
      },
    }),
    cache: 'no-store',
  });
  if (!res.ok) await handleErrorResponse(res, `QUERY ${collection} where ${field}`);
  const rows = (await res.json()) as { document?: FirestoreDocument }[];
  return rows
    .filter((r) => Boolean(r.document))
    .map((r) => fromFirestoreDocument<T>(r.document!));
}

export async function queryDocIdsByField(
  collection: string,
  field: string,
  value: unknown
): Promise<string[]> {
  const { restBase, apiKeyQs } = getFirestoreEndpoints();
  const url = `${restBase}:runQuery?${apiKeyQs}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        select: { fields: [{ fieldPath: '__name__' }] },
        from: [{ collectionId: collection }],
        where: {
          fieldFilter: {
            field: { fieldPath: field },
            op: 'EQUAL',
            value: toFirestoreValue(value),
          },
        },
      },
    }),
    cache: 'no-store',
  });
  if (!res.ok) await handleErrorResponse(res, `QUERY IDs ${collection}`);
  const rows = (await res.json()) as { document?: FirestoreDocument }[];
  return rows
    .filter((r) => Boolean(r.document?.name))
    .map((r) => {
      const parts = r.document!.name!.split('/');
      return parts[parts.length - 1];
    });
}

export async function batchWriteDocs(
  writes: { collection: string; id: string; data: object }[],
  deletes: { collection: string; id: string }[] = []
): Promise<void> {
  const { baseDocRoot, restBase, apiKeyQs } = getFirestoreEndpoints();
  const ops: unknown[] = [
    ...writes.map((w) => ({
      update: {
        name: `${baseDocRoot}/${w.collection}/${w.id}`,
        fields: toFirestoreFields(w.data as Record<string, unknown>),
      },
    })),
    ...deletes.map((d) => ({
      delete: `${baseDocRoot}/${d.collection}/${d.id}`,
    })),
  ];

  // Firestore :commit supports up to 500 writes atomically using Web API key + Security Rules
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const url = `${restBase}:commit?${apiKeyQs}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: chunk }),
      cache: 'no-store',
    });
    if (!res.ok) await handleErrorResponse(res, 'COMMIT');
  }
}

export async function checkFirestoreHealth(): Promise<{
  connected: boolean;
  permissionDenied: boolean;
  missingConfig: boolean;
  projectId: string;
  error?: string;
}> {
  const { projectId, apiKey } = getServerFirebaseCreds();
  if (!projectId || !apiKey) {
    return {
      connected: false,
      permissionDenied: false,
      missingConfig: true,
      projectId: '',
      error:
        'Firebase environment variables are not configured. Copy .env.example to .env locally or set them in Vercel Environment Variables.',
    };
  }
  try {
    await getDocById('app_meta', 'health_check');
    return {
      connected: true,
      permissionDenied: false,
      missingConfig: false,
      projectId,
    };
  } catch (err) {
    if (err instanceof FirebasePermissionError) {
      return {
        connected: false,
        permissionDenied: true,
        missingConfig: false,
        projectId,
        error: err.message,
      };
    }
    return {
      connected: false,
      permissionDenied: false,
      missingConfig: false,
      projectId,
      error: err instanceof Error ? err.message : 'Unknown Firestore error',
    };
  }
}
