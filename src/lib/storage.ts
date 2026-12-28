export type KnowledgeKind = 'concept' | 'note' | 'question' | 'resource' | 'reference';

export interface IdeaNode {
  id: string;
  title: string;
  description: string;
  kind?: KnowledgeKind;
  content?: string;
  tags?: string[];
  collection?: string;
  sourceUrl?: string;
  color: string;
  x: number;
  y: number;
  createdAt: number;
}

export interface IdeaEdge {
  id: string;
  from: string;
  to: string;
}

export interface ActivityEvent {
  id: string;
  type: 'created' | 'edited' | 'deleted' | 'connected' | 'disconnected' | 'arranged' | 'moved';
  label: string;
  detail: string;
  at: number;
  before?: IdeaNode;
  after?: IdeaNode;
}

export interface Workspace {
  name: string;
  nodes: IdeaNode[];
  edges: IdeaEdge[];
  updatedAt: number;
  activity?: ActivityEvent[];
}

const DATABASE_NAME = 'mindverse-local';
const STORE_NAME = 'workspace';
const RECORD_KEY = 'primary';

export function isValidWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Workspace>;
  if (
    typeof candidate.name !== 'string' ||
    !Array.isArray(candidate.nodes) ||
    !Array.isArray(candidate.edges) ||
    typeof candidate.updatedAt !== 'number' ||
    !Number.isFinite(candidate.updatedAt) ||
    candidate.nodes.length > 10000 ||
    candidate.edges.length > 50000 ||
    (candidate.activity !== undefined && (!Array.isArray(candidate.activity) || candidate.activity.length > 2000))
  ) return false;

  const nodeIds = new Set<string>();
  for (const item of candidate.nodes) {
    if (!item || typeof item !== 'object') return false;
    const node = item as IdeaNode;
    if (
      typeof node.id !== 'string' || !node.id ||
      nodeIds.has(node.id) ||
      typeof node.title !== 'string' || !node.title.trim() ||
      typeof node.description !== 'string' ||
      (node.kind !== undefined && !['concept', 'note', 'question', 'resource', 'reference'].includes(node.kind)) ||
      (node.content !== undefined && (typeof node.content !== 'string' || node.content.length > 12000)) ||
      (node.tags !== undefined && (!Array.isArray(node.tags) || node.tags.length > 20 || node.tags.some(tag => typeof tag !== 'string' || tag.length > 40))) ||
      (node.collection !== undefined && (typeof node.collection !== 'string' || node.collection.length > 60)) ||
      (node.sourceUrl !== undefined && (typeof node.sourceUrl !== 'string' || node.sourceUrl.length > 2048 || (node.sourceUrl !== '' && !/^https?:\/\//i.test(node.sourceUrl)))) ||
      typeof node.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(node.color) ||
      typeof node.x !== 'number' || !Number.isFinite(node.x) || node.x < 0 || node.x > 100 ||
      typeof node.y !== 'number' || !Number.isFinite(node.y) || node.y < 0 || node.y > 100 ||
      typeof node.createdAt !== 'number' || !Number.isFinite(node.createdAt)
    ) return false;
    nodeIds.add(node.id);
  }

  if (candidate.activity) {
    for (const item of candidate.activity) {
      if (!item || typeof item !== 'object') return false;
      const event = item as ActivityEvent;
      if (
        typeof event.id !== 'string' ||
        !['created', 'edited', 'deleted', 'connected', 'disconnected', 'arranged', 'moved'].includes(event.type) ||
        typeof event.label !== 'string' ||
        typeof event.detail !== 'string' ||
        typeof event.at !== 'number' || !Number.isFinite(event.at) ||
        (event.before !== undefined && (!event.before || typeof event.before !== 'object' || typeof event.before.id !== 'string' || typeof event.before.title !== 'string')) ||
        (event.after !== undefined && (!event.after || typeof event.after !== 'object' || typeof event.after.id !== 'string' || typeof event.after.title !== 'string'))
      ) return false;
    }
  }

  const edgeIds = new Set<string>();
  for (const item of candidate.edges) {
    if (!item || typeof item !== 'object') return false;
    const edge = item as IdeaEdge;
    if (
      typeof edge.id !== 'string' || !edge.id ||
      edgeIds.has(edge.id) ||
      typeof edge.from !== 'string' ||
      typeof edge.to !== 'string' ||
      edge.from === edge.to ||
      !nodeIds.has(edge.from) ||
      !nodeIds.has(edge.to)
    ) return false;
    edgeIds.add(edge.id);
  }
  return true;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open local storage.'));
  });
}

export async function loadWorkspace(): Promise<Workspace | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(RECORD_KEY);
    request.onsuccess = () => {
      database.close();
      resolve((request.result as Workspace | undefined) ?? null);
    };
    request.onerror = () => {
      database.close();
      reject(request.error ?? new Error('Could not load your universe.'));
    };
  });
}

export async function saveWorkspace(workspace: Workspace): Promise<void> {
  if (!isValidWorkspace(workspace)) {
    throw new Error('Workspace data failed validation.');
  }
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(workspace, RECORD_KEY);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Could not save your universe.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Saving was interrupted.'));
    };
  });
}
