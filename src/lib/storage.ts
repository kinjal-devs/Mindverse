export type KnowledgeKind = 'concept' | 'note' | 'question' | 'resource' | 'reference';

export type RelationshipType =
  | 'related'
  | 'supports'
  | 'contradicts'
  | 'part-of'
  | 'derived-from'
  | 'references';

export interface Collection {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  description?: string;
}

export interface IdeaNode {
  id: string;
  title: string;
  description: string;
  kind?: KnowledgeKind;
  content?: string;
  tags?: string[];
  collection?: string;
  collectionId?: string;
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
  type?: RelationshipType;
  description?: string;
  createdAt?: number;
}

export interface WorkspaceSnapshot {
  name: string;
  nodes: IdeaNode[];
  edges: IdeaEdge[];
  collections?: Collection[];
}

export interface ActivityEvent {
  id: string;
  type: 'created' | 'edited' | 'deleted' | 'connected' | 'disconnected' | 'arranged' | 'moved';
  label: string;
  detail: string;
  at: number;
  before?: IdeaNode;
  after?: IdeaNode;
  beforeEdges?: IdeaEdge[];
  beforeState?: WorkspaceSnapshot;
  afterState?: WorkspaceSnapshot;
}

export interface Workspace {
  schemaVersion?: number;
  name: string;
  nodes: IdeaNode[];
  edges: IdeaEdge[];
  collections?: Collection[];
  updatedAt: number;
  activity?: ActivityEvent[];
  undoHistory?: WorkspaceSnapshot[];
  redoHistory?: WorkspaceSnapshot[];
}

const CURRENT_SCHEMA_VERSION = 2;
const DATABASE_NAME = 'mindverse-local';
const STORE_NAME = 'workspace';
const RECORD_KEY = 'primary';
const RELATIONSHIP_TYPES: RelationshipType[] = [
  'related', 'supports', 'contradicts', 'part-of', 'derived-from', 'references'
];

function isValidIdeaNode(value: unknown): value is IdeaNode {
  if (!value || typeof value !== 'object') return false;
  const node = value as IdeaNode;
  return (
    typeof node.id === 'string' && node.id.length > 0 &&
    typeof node.title === 'string' && node.title.trim().length > 0 &&
    typeof node.description === 'string' &&
    (node.kind === undefined || ['concept', 'note', 'question', 'resource', 'reference'].includes(node.kind)) &&
    (node.content === undefined || (typeof node.content === 'string' && node.content.length <= 12000)) &&
    (node.tags === undefined || (Array.isArray(node.tags) && node.tags.length <= 20 && node.tags.every(tag => typeof tag === 'string' && tag.length <= 40))) &&
    (node.collection === undefined || (typeof node.collection === 'string' && node.collection.length <= 60)) &&
    (node.collectionId === undefined || (typeof node.collectionId === 'string' && node.collectionId.length > 0)) &&
    (node.sourceUrl === undefined || (typeof node.sourceUrl === 'string' && node.sourceUrl.length <= 2048 && (node.sourceUrl === '' || /^https?:\/\//i.test(node.sourceUrl)))) &&
    typeof node.color === 'string' && /^#[0-9a-f]{6}$/i.test(node.color) &&
    typeof node.x === 'number' && Number.isFinite(node.x) && node.x >= 0 && node.x <= 100 &&
    typeof node.y === 'number' && Number.isFinite(node.y) && node.y >= 0 && node.y <= 100 &&
    typeof node.createdAt === 'number' && Number.isFinite(node.createdAt)
  );
}

function isValidEdgeSnapshot(value: unknown): value is IdeaEdge[] {
  if (!Array.isArray(value) || value.length > 50000) return false;
  const ids = new Set<string>();
  return value.every(item => {
    if (!item || typeof item !== 'object') return false;
    const edge = item as IdeaEdge;
    if (
      typeof edge.id !== 'string' || !edge.id || ids.has(edge.id) ||
      typeof edge.from !== 'string' || !edge.from ||
      typeof edge.to !== 'string' || !edge.to || edge.from === edge.to ||
      (edge.type !== undefined && !RELATIONSHIP_TYPES.includes(edge.type)) ||
      (edge.description !== undefined && typeof edge.description !== 'string') ||
      (edge.createdAt !== undefined && (typeof edge.createdAt !== 'number' || !Number.isFinite(edge.createdAt)))
    ) return false;
    ids.add(edge.id);
    return true;
  });
}

export function isValidWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Workspace>;
  if (
    typeof candidate.name !== 'string' ||
    !Array.isArray(candidate.nodes) ||
    !Array.isArray(candidate.edges) ||
    typeof candidate.updatedAt !== 'number' ||
    !Number.isFinite(candidate.updatedAt) ||
    (candidate.schemaVersion !== undefined && candidate.schemaVersion !== 1 && candidate.schemaVersion !== CURRENT_SCHEMA_VERSION) ||
    candidate.nodes.length > 10000 ||
    candidate.edges.length > 50000 ||
    (candidate.activity !== undefined && (!Array.isArray(candidate.activity) || candidate.activity.length > 2000)) ||
    (candidate.undoHistory !== undefined && (!Array.isArray(candidate.undoHistory) || candidate.undoHistory.length > 30)) ||
    (candidate.redoHistory !== undefined && (!Array.isArray(candidate.redoHistory) || candidate.redoHistory.length > 30)) ||
    (candidate.collections !== undefined && (!Array.isArray(candidate.collections) || candidate.collections.length > 10000))
  ) return false;

  const nodeIds = new Set<string>();
  for (const node of candidate.nodes) {
    if (!isValidIdeaNode(node) || nodeIds.has(node.id)) return false;
    nodeIds.add(node.id);
  }

  const edgeIds = new Set<string>();
  for (const edge of candidate.edges) {
    if (!isValidEdgeSnapshot([edge])) return false;
    if (edgeIds.has(edge.id) || !nodeIds.has(edge.from) || !nodeIds.has(edge.to)) return false;
    edgeIds.add(edge.id);
  }

  const collectionIds = new Set<string>();
  if (candidate.collections) {
    for (const value of candidate.collections) {
      if (!value || typeof value !== 'object') return false;
      const collection = value as Collection;
      if (
        typeof collection.id !== 'string' || !collection.id ||
        collectionIds.has(collection.id) ||
        typeof collection.name !== 'string' || !collection.name.trim() || collection.name.length > 60 ||
        typeof collection.createdAt !== 'number' || !Number.isFinite(collection.createdAt) ||
        typeof collection.updatedAt !== 'number' || !Number.isFinite(collection.updatedAt) ||
        (collection.description !== undefined && typeof collection.description !== 'string')
      ) return false;
      collectionIds.add(collection.id);
    }
  }
  if (candidate.nodes.some(node => node.collectionId && !collectionIds.has(node.collectionId))) return false;

  if (candidate.activity) {
    for (const item of candidate.activity) {
      if (!item || typeof item !== 'object') return false;
      const event = item as ActivityEvent;
      if (
        typeof event.id !== 'string' || !event.id ||
        !['created', 'edited', 'deleted', 'connected', 'disconnected', 'arranged', 'moved'].includes(event.type) ||
        typeof event.label !== 'string' ||
        typeof event.detail !== 'string' ||
        typeof event.at !== 'number' || !Number.isFinite(event.at) ||
        (event.before !== undefined && !isValidIdeaNode(event.before)) ||
        (event.after !== undefined && !isValidIdeaNode(event.after)) ||
        (event.beforeEdges !== undefined && !isValidEdgeSnapshot(event.beforeEdges)) ||
        (event.beforeState !== undefined && !isValidWorkspaceSnapshot(event.beforeState)) ||
        (event.afterState !== undefined && !isValidWorkspaceSnapshot(event.afterState))
      ) return false;
    }
  }
  if (candidate.undoHistory?.some(snapshot => !isValidWorkspaceSnapshot(snapshot))) return false;
  if (candidate.redoHistory?.some(snapshot => !isValidWorkspaceSnapshot(snapshot))) return false;
  return true;
}

function isValidWorkspaceSnapshot(value: unknown): value is WorkspaceSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as WorkspaceSnapshot;
  return isValidWorkspace({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    name: snapshot.name,