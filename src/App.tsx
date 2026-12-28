import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Orbit,
  Search,
  Plus,
  Download,
  Upload,
  Undo2,
  Redo2,
  AlignCenter,
  Network,
  BookOpen,
  Clock3,
  Settings2,
  ChevronRight,
  X,
  Link2,
  Trash2,
  Edit3,
  Sparkles,
  Menu,
  Check,
  Move,
  Command,
  PanelRightClose,
  PanelRightOpen,
  Globe2,
  LockKeyhole,
  ArrowUpRight,
} from 'lucide-react';
import { Universe3D } from './components/Universe3D';
import {
  loadWorkspace,
  saveWorkspace,
  type KnowledgeKind,
  type IdeaNode,
  type IdeaEdge,
  type Workspace,
  type ActivityEvent,
  isValidWorkspace,
} from './lib/storage';

const starterWorkspace: Workspace = {
  name: 'My first universe',
  nodes: [
    {
      id: 'cs',
      title: 'Computer Science',
      description: 'The foundations of computing and problem solving.',
      color: '#9b8cff',
      x: 50,
      y: 44,
      createdAt: Date.now(),
    },
    {
      id: 'programming',
      title: 'Programming',
      description: 'Languages, logic, algorithms and building software.',
      color: '#69b9ff',
      x: 29,
      y: 25,
      createdAt: Date.now(),
    },
    {
      id: 'design',
      title: 'Design',
      description: 'Interfaces, systems and visual communication.',
      color: '#f4b66d',
      x: 75,
      y: 26,
      createdAt: Date.now(),
    },
    {
      id: 'javascript',
      title: 'JavaScript',
      description: 'A language for interactive experiences on the web.',
      color: '#e7d46d',
      x: 20,
      y: 68,
      createdAt: Date.now(),
    },
    {
      id: 'databases',
      title: 'Databases',
      description: 'How applications store, organize and retrieve information.',
      color: '#70d6bd',
      x: 76,
      y: 68,
      createdAt: Date.now(),
    },
  ],
  edges: [
    { id: 'e1', from: 'cs', to: 'programming' },
    { id: 'e2', from: 'cs', to: 'design' },
    { id: 'e3', from: 'programming', to: 'javascript' },
    { id: 'e4', from: 'cs', to: 'databases' },
  ],
  updatedAt: Date.now(),
};

const colors = [
  '#9b8cff',
  '#69b9ff',
  '#f4b66d',
  '#70d6bd',
  '#f28eae',
  '#e7d46d',
];

function makeId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `idea-${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>(starterWorkspace);
  const [ready, setReady] = useState(false);
  const [activeView, setActiveView] = useState<
    'universe' | 'vault' | 'timeline'
  >('universe');
  const [selectedId, setSelectedId] = useState<string | null>('cs');
  const [query, setQuery] = useState('');
  const [libraryKind, setLibraryKind] = useState<KnowledgeKind | 'all'>('all');
  const [libraryTag, setLibraryTag] = useState('all');
  const [libraryCollection, setLibraryCollection] = useState('all');
  const [librarySort, setLibrarySort] = useState<'recent' | 'alphabetical' | 'oldest'>('recent');
  const [showCreate, setShowCreate] = useState(false);
  const [showMobileList, setShowMobileList] = useState(false);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftKind, setDraftKind] = useState<KnowledgeKind>('concept');
  const [draftContent, setDraftContent] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftCollection, setDraftCollection] = useState('');
  const [draftSourceUrl, setDraftSourceUrl] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newKind, setNewKind] = useState<KnowledgeKind>('concept');
  const [newContent, setNewContent] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newCollection, setNewCollection] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [graphMode, setGraphMode] = useState<'2d' | '3d'>('2d');
  const svgRef = useRef<SVGSVGElement>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{ distance: number; midpointX: number; midpointY: number } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ id: string; pointerId: number; startWorkspace: Workspace } | null>(null);
  const undoStack = useRef<Workspace[]>([]);
  const redoStack = useRef<Workspace[]>([]);
  const previousWorkspace = useRef<Workspace>(starterWorkspace);
  const suppressHistory = useRef(false);

  useEffect(() => {
    let mounted = true;
    loadWorkspace()
      .then(saved => {
        if (!mounted) return;
        if (saved) {
          previousWorkspace.current = saved;
          setWorkspace(saved);
          setSelectedId(saved.nodes[0]?.id ?? null);
        }
        setReady(true);
      })
      .catch(() => setReady(true));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleSearchShortcut);
    return () => window.removeEventListener('keydown', handleSearchShortcut);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const previous = previousWorkspace.current;
    if (previous !== workspace) {
      if (dragRef.current) {
        previousWorkspace.current = workspace;
      } else if (suppressHistory.current) {
        suppressHistory.current = false;
      } else {
        undoStack.current.push(previous);
        if (undoStack.current.length > 80) undoStack.current.shift();
        redoStack.current = [];
      }
      previousWorkspace.current = workspace;
    }
    const timer = window.setTimeout(() => {
      saveWorkspace({ ...workspace, updatedAt: Date.now() }).catch(() => {
        setNotice('Could not save locally. Please export a backup.');
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [workspace, ready]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const selected = workspace.nodes.find(node => node.id === selectedId) ?? null;
  const filteredNodes = useMemo(
    () =>
      workspace.nodes.filter(node =>
        (node.title + ' ' + node.description + ' ' + (node.content ?? '') + ' ' + (node.tags ?? []).join(' ') + ' ' + (node.collection ?? '') + ' ' + (node.sourceUrl ?? ''))
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [workspace.nodes, query]
  );
  const libraryTags = useMemo(() => [...new Set(workspace.nodes.flatMap(node => node.tags ?? []))].sort((a, b) => a.localeCompare(b)), [workspace.nodes]);
  const libraryCollections = useMemo(() => [...new Set(workspace.nodes.map(node => node.collection?.trim()).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)), [workspace.nodes]);
  const libraryNodes = useMemo(() => {
    const result = filteredNodes.filter(node =>
      (libraryKind === 'all' || (node.kind ?? 'concept') === libraryKind) &&
      (libraryTag === 'all' || (node.tags ?? []).includes(libraryTag)) &&
      (libraryCollection === 'all' || (node.collection ?? '') === libraryCollection)
    );
    return result.sort((a, b) => librarySort === 'alphabetical'
      ? a.title.localeCompare(b.title)
      : librarySort === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt);
  }, [filteredNodes, libraryKind, libraryTag, libraryCollection, librarySort]);
  const selectedConnections = selected
    ? workspace.edges.filter(
        edge => edge.from === selected.id || edge.to === selected.id
      )
    : [];
  const selectGraphNode = useCallback((id: string) => setSelectedId(id), []);

  function addActivity(type: ActivityEvent['type'], label: string, detail: string) {
    const event: ActivityEvent = { id: makeId(), type, label, detail, at: Date.now() };
    setWorkspace(current => ({
      ...current,
      activity: [event, ...(current.activity ?? [])].slice(0, 2000),
      updatedAt: Date.now(),
    }));
  }

  function undo() {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(workspace);
    suppressHistory.current = true;
    previousWorkspace.current = previous;
    setWorkspace(previous);
    setSelectedId(previous.nodes[0]?.id ?? null);
    setNotice('Change undone');
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(workspace);
    suppressHistory.current = true;
    previousWorkspace.current = next;
    setWorkspace(next);
    setSelectedId(next.nodes[0]?.id ?? null);
    setNotice('Change restored');
  }

  function arrangeGraph() {
    const count = workspace.nodes.length;
    if (count < 2) return;
    const columns = Math.ceil(Math.sqrt(count * 1.35));
    const rows = Math.ceil(count / columns);
    const nodes = workspace.nodes.map((node, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      return {
        ...node,
        x: columns === 1 ? 50 : 12 + (column * 76) / (columns - 1),
        y: rows === 1 ? 50 : 14 + (row * 72) / (rows - 1),
      };
    });
    const event: ActivityEvent = { id: makeId(), type: 'arranged', label: 'Graph arranged', detail: `Repositioned ${count} ideas`, at: Date.now() };
    setWorkspace(current => ({ ...current, nodes, activity: [event, ...(current.activity ?? [])].slice(0, 2000), updatedAt: Date.now() }));
    setNotice('Ideas arranged into a clear layout');
  }

  function updateNode(id: string, changes: Partial<IdeaNode>) {
    const previousNode = workspace.nodes.find(node => node.id === id);
    const isContentEdit = Object.keys(changes).some(key => key !== 'x' && key !== 'y');
    const event: ActivityEvent | null = isContentEdit && previousNode ? {
      id: makeId(), type: 'edited', label: 'Idea revised',
      detail: previousNode.title, before: previousNode, after: { ...previousNode, ...changes }, at: Date.now()
    } : null;
    setWorkspace(current => ({
      ...current,
      activity: event ? [event, ...(current.activity ?? [])].slice(0, 2000) : current.activity,
      nodes: current.nodes.map(node =>
        node.id === id ? { ...node, ...changes } : node
      ),
      updatedAt: Date.now(),
    }));
  }

  function createIdea(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const sourceUrl = newSourceUrl.trim();
    if (sourceUrl) {
      try { new URL(sourceUrl); } catch { setNotice('Enter a valid source URL'); return; }
    }
    const node: IdeaNode = {
      id: makeId(),
      title,
      description: newDescription.trim(),
      kind: newKind,
      content: newContent.trim(),
      tags: newTags.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 20),
      collection: newCollection.trim().slice(0, 60),
      sourceUrl,
      color: colors[workspace.nodes.length % colors.length],
      x: 50,
      y: 50,
      createdAt: Date.now(),
    };
    const occupied = workspace.nodes.map(existing => ({ x: existing.x, y: existing.y }));
    const slots = Array.from({ length: 100 }, (_, index) => ({
      x: 10 + (index % 10) * 8.8,
      y: 10 + Math.floor(index / 10) * 8.8,
    }));
    const available = slots.find(slot => occupied.every(point =>
      Math.hypot(point.x - slot.x, point.y - slot.y) > 8
    ));
    if (available) { node.x = available.x; node.y = available.y; }
    const activityEvent: ActivityEvent = { id: makeId(), type: 'created', label: 'Idea created', detail: node.title, after: node, at: Date.now() };
    setWorkspace(current => ({
      ...current,
      activity: [activityEvent, ...(current.activity ?? [])].slice(0, 2000),
      nodes: [...current.nodes, node],
      updatedAt: Date.now(),
    }));
    setSelectedId(node.id);
    setNewTitle('');
    setNewDescription('');
    setNewKind('concept');
    setNewContent('');
    setNewTags('');
    setNewCollection('');
    setNewSourceUrl('');
    setShowCreate(false);
    setActiveView('universe');
    setNotice('Idea added to your universe');
  }

  function deleteIdea(id: string) {
    const deletedNode = workspace.nodes.find(node => node.id === id);
    const deletedTitle = deletedNode?.title ?? 'Idea';
    const event: ActivityEvent = { id: makeId(), type: 'deleted', label: 'Idea deleted', detail: deletedTitle, before: deletedNode, at: Date.now() };
    setWorkspace(current => ({
      ...current,
      activity: [event, ...(current.activity ?? [])].slice(0, 2000),
      nodes: current.nodes.filter(node => node.id !== id),
      edges: current.edges.filter(edge => edge.from !== id && edge.to !== id),
      updatedAt: Date.now(),
    }));
    setSelectedId(null);
    setEditing(false);
    setNotice('Idea removed');
  }

  function handleNodeTap(id: string) {
    if (connectMode) {
      if (!connectFrom) {
        setConnectFrom(id);
        setSelectedId(id);
        setNotice('Now choose another idea to connect');
        return;
      }
      if (connectFrom === id) {
        setConnectFrom(null);
        setNotice('Choose a different idea');
        return;
      }
      const exists = workspace.edges.some(
        edge =>
          (edge.from === connectFrom && edge.to === id) ||
          (edge.from === id && edge.to === connectFrom)
      );
      if (!exists) {
        const edge: IdeaEdge = { id: makeId(), from: connectFrom, to: id };
        const fromTitle = workspace.nodes.find(node => node.id === connectFrom)?.title ?? 'Idea';
        const toTitle = workspace.nodes.find(node => node.id === id)?.title ?? 'Idea';
        const event: ActivityEvent = { id: makeId(), type: 'connected', label: 'Ideas connected', detail: `${fromTitle} ↔ ${toTitle}`, at: Date.now() };
        setWorkspace(current => ({
          ...current,
          activity: [event, ...(current.activity ?? [])].slice(0, 2000),
          edges: [...current.edges, edge],
          updatedAt: Date.now(),
        }));
        setNotice('Connection created');
      } else {
        setNotice('These ideas are already connected');
      }
      setConnectMode(false);
      setConnectFrom(null);
      setSelectedId(id);
      return;
    }
    setSelectedId(id);
    setEditing(false);
  }

  function startEdit() {
    if (!selected) return;
    setDraftTitle(selected.title);
    setDraftDescription(selected.description);
    setDraftKind(selected.kind ?? 'concept');
    setDraftContent(selected.content ?? '');
    setDraftTags((selected.tags ?? []).join(', '));
    setDraftCollection(selected.collection ?? '');
    setDraftSourceUrl(selected.sourceUrl ?? '');
    setEditing(true);
  }

  function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !draftTitle.trim()) return;
    const sourceUrl = draftSourceUrl.trim();
    if (sourceUrl) {
      try { new URL(sourceUrl); } catch { setNotice('Enter a valid source URL'); return; }
    }
    updateNode(selected.id, {
      title: draftTitle.trim(),
      description: draftDescription.trim(),
      kind: draftKind,
      content: draftContent.trim(),
      tags: draftTags.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 20),
      collection: draftCollection.trim().slice(0, 60),
      sourceUrl,
    });
    setEditing(false);
    setNotice('Idea updated');
  }

  async function importBackup(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Backup files must be smaller than 10 MB.');
      }
      const parsed: unknown = JSON.parse(await file.text());
      if (!isValidWorkspace(parsed)) {
        throw new Error('This file is not a valid Mindverse workspace backup.');
      }
      await saveWorkspace(parsed);
      setWorkspace(parsed);
      setSelectedId(parsed.nodes[0]?.id ?? null);
      setActiveView('universe');
      setNotice('Backup restored successfully');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not restore this backup.');
    } finally {
      event.target.value = '';
    }
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'mindverse-backup.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('Your backup is ready');
  }

  function restoreActivityVersion(event: ActivityEvent) {
    if (!event.before) return;
    const restored = event.before;
    setWorkspace(current => {
      const exists = current.nodes.some(node => node.id === restored.id);
      const nodes = exists
        ? current.nodes.map(node => node.id === restored.id ? restored : node)
        : [...current.nodes, restored];
      const restoreEvent: ActivityEvent = {
        id: makeId(), type: 'edited', label: 'Previous version restored',
        detail: restored.title, before: current.nodes.find(node => node.id === restored.id), after: restored, at: Date.now()
      };
      return { ...current, nodes, activity: [restoreEvent, ...(current.activity ?? [])].slice(0, 2000), updatedAt: Date.now() };
    });
    setSelectedId(restored.id);
    setActiveView('universe');
    setEditing(false);
    setNotice('Previous version restored');
  }

  function removeConnection(edgeId: string) {
    const edge = workspace.edges.find(item => item.id === edgeId);
    const fromTitle = workspace.nodes.find(node => node.id === edge?.from)?.title ?? 'Idea';
    const toTitle = workspace.nodes.find(node => node.id === edge?.to)?.title ?? 'Idea';
    const event: ActivityEvent = { id: makeId(), type: 'disconnected', label: 'Connection removed', detail: `${fromTitle} ↔ ${toTitle}`, at: Date.now() };
    setWorkspace(current => ({
      ...current,
      activity: [event, ...(current.activity ?? [])].slice(0, 2000),
      edges: current.edges.filter(edge => edge.id !== edgeId),
    }));
    setNotice('Connection removed');
  }

  function beginDrag(event: React.PointerEvent<SVGGElement>, id: string) {
    if (connectMode) return;
    event.preventDefault();
    dragRef.current = { id, pointerId: event.pointerId, startWorkspace: workspace };
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedId(id);
  }

  function moveDrag(event: React.PointerEvent<SVGGElement>) {
    if (!dragRef.current || !svgRef.current) return;
    const bounds = svgRef.current.getBoundingClientRect();
    const visibleSize = 100 / zoom;
    const visibleStartX = 50 - visibleSize / 2 + pan.x;
    const visibleStartY = 50 - visibleSize / 2 + pan.y;
    const x = Math.max(0, Math.min(100, visibleStartX + ((event.clientX - bounds.left) / bounds.width) * visibleSize));
    const y = Math.max(0, Math.min(100, visibleStartY + ((event.clientY - bounds.top) / bounds.height) * visibleSize));
    updateNode(dragRef.current.id, { x, y });
  }

  function graphPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointersRef.current.values()];
    if (points.length === 2) {
      const [a, b] = points;
      gestureRef.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        midpointX: (a.x + b.x) / 2,
        midpointY: (a.y + b.y) / 2,
      };
    }
  }

  function graphPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (dragRef.current || !pointersRef.current.has(event.pointerId)) return;
    const previous = pointersRef.current.get(event.pointerId)!;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointersRef.current.values()];
    const bounds = svgRef.current?.getBoundingClientRect();
    if (!bounds) return;
    if (points.length >= 2) {
      const [a, b] = points;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const midpointX = (a.x + b.x) / 2;
      const midpointY = (a.y + b.y) / 2;
      const previousGesture = gestureRef.current;
      if (previousGesture && previousGesture.distance > 0) {
        setZoom(value => Math.max(0.35, Math.min(2.5, value * (distance / previousGesture.distance))));
        setPan(value => ({
          x: value.x - ((midpointX - previousGesture.midpointX) / bounds.width) * (100 / zoom),
          y: value.y - ((midpointY - previousGesture.midpointY) / bounds.height) * (100 / zoom),
        }));
      }
      gestureRef.current = { distance, midpointX, midpointY };
      return;
    }
    setPan(value => ({
      x: value.x - ((event.clientX - previous.x) / bounds.width) * (100 / zoom),
      y: value.y - ((event.clientY - previous.y) / bounds.height) * (100 / zoom),
    }));
  }

  function graphPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    pointersRef.current.delete(event.pointerId);
    const remaining = [...pointersRef.current.values()];
    if (remaining.length === 2) {
      const [a, b] = remaining;
      gestureRef.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), midpointX: (a.x + b.x) / 2, midpointY: (a.y + b.y) / 2 };
    } else {
      gestureRef.current = null;
    }
  }

  function handleGraphWheel(event: React.WheelEvent<SVGSVGElement>) {
    event.preventDefault();
    const bounds = svgRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const nextZoom = Math.max(0.35, Math.min(2.5, zoom * (event.deltaY < 0 ? 1.12 : 0.89)));
    const ratio = 1 / zoom - 1 / nextZoom;
    const anchorX = (event.clientX - bounds.left) / bounds.width - 0.5;
    const anchorY = (event.clientY - bounds.top) / bounds.height - 0.5;
    setPan(value => ({ x: value.x + anchorX * 100 * ratio, y: value.y + anchorY * 100 * ratio }));
    setZoom(nextZoom);
  }

  function resetGraphView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function endDrag() {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag && drag.startWorkspace !== workspace) {
      undoStack.current.push(drag.startWorkspace);
      if (undoStack.current.length > 80) undoStack.current.shift();
      redoStack.current = [];
      const node = workspace.nodes.find(item => item.id === drag.id);
      if (node) {
        const event: ActivityEvent = { id: makeId(), type: 'moved', label: 'Idea repositioned', detail: node.title, at: Date.now() };
        suppressHistory.current = true;
        setWorkspace(current => ({ ...current, activity: [event, ...(current.activity ?? [])].slice(0, 2000) }));
      }
    }
  }

  const positions = new Map(workspace.nodes.map(node => [node.id, node]));
  const relatedNodes = selectedConnections
    .map(edge => {
      const otherId = edge.from === selected?.id ? edge.to : edge.from;
      return { edge, node: positions.get(otherId) };
    })
    .filter(item => item.node);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Mindverse home">
          <span className="brand-mark">
            <Network size={20} />
          </span>
          <span>
            mindverse<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="topbar-center">
          <span className="status-dot" /> Local workspace{' '}
          <span className="topbar-divider">/</span> {workspace.name}
        </div>
        <div className="topbar-actions">
          <button
            className="icon-button"
            onClick={exportBackup}
            aria-label="Export backup"
            title="Export backup"
          >
            <Download size={18} />
          </button>
          <div className="share-button" aria-label="Workspace data is stored locally">
            <LockKeyhole size={15} /> On this device
          </div>
          <button
            className="icon-button"
            onClick={() => importRef.current?.click()}
            aria-label="Import backup"
            title="Import backup"
          >
            <Upload size={18} />
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={importBackup}
          />
        </div>
      </header>

      <div className="workspace-layout">
        <aside className="left-rail">
          <div className="rail-label">Workspace</div>
          <button
            className={
              activeView === 'universe' ? 'rail-link active' : 'rail-link'
            }
            onClick={() => setActiveView('universe')}
          >
            <Orbit size={17} /> Universe{' '}
            <span className="rail-count">{workspace.nodes.length}</span>
          </button>
          <button
            className={
              activeView === 'vault' ? 'rail-link active' : 'rail-link'
            }
            onClick={() => setActiveView('vault')}
          >
            <BookOpen size={17} /> Library
          </button>
          <button
            className={
              activeView === 'timeline' ? 'rail-link active' : 'rail-link'
            }
            onClick={() => setActiveView('timeline')}
          >
            <Clock3 size={17} /> Timeline
          </button>
          <div className="rail-separator" />
          <div className="rail-section-head">
            <span className="rail-label">Your ideas</span>
            <button
              className="tiny-add"
              onClick={() => setShowCreate(true)}
              aria-label="Add idea"
            >
              <Plus size={15} />
            </button>
          </div>
          <div className="idea-list">
            {filteredNodes.map(node => (
              <button
                key={node.id}
                className={
                  selectedId === node.id ? 'idea-row selected' : 'idea-row'
                }
                onClick={() => handleNodeTap(node.id)}
              >
                <span className="idea-dot" style={{ background: node.color }} />
                <span className="idea-row-title">{node.title}</span>
              </button>
            ))}
            {filteredNodes.length === 0 && (
              <p className="empty-mini">No ideas match your search.</p>
            )}
          </div>
          <div className="rail-bottom">
            <div className="storage-card">
              <LockKeyhole size={15} />
              <span>
                <strong>Private by default</strong>
                <small>Stored on this device</small>
              </span>
            </div>
            <button className="rail-link muted" onClick={exportBackup}>
              <Download size={16} /> Export backup
            </button>
          </div>
        </aside>

        <main className="main-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" /> Mindverse workspace
              </div>
              <h1>
                {activeView === 'universe'
                  ? 'Idea map'
                  : activeView === 'vault'
                    ? 'All ideas'
                    : 'Change history'}
              </h1>
              <p>
                {activeView === 'universe'
                  ? 'Arrange ideas and connect related concepts.'
                  : activeView === 'vault'
                    ? 'Browse the ideas saved in this workspace.'
                    : 'Review the changes made to this workspace.'}
              </p>
            </div>
            <button
              className="primary-button"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={17} /> New idea
            </button>
          </div>

          <div className="toolbar">
            <label className="search-box">
              <Search size={17} />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                ref={searchRef}
                placeholder="Search ideas..."
                aria-label="Search your universe"
              />
              <kbd>⌘ K</kbd>
            </label>
                          <div className="toolbar-right">
                <div className="graph-mode-switch" role="group" aria-label="Graph dimension">
                  <button className={graphMode === '2d' ? 'active' : ''} onClick={() => setGraphMode('2d')} aria-pressed={graphMode === '2d'}>2D</button>
                  <button className={graphMode === '3d' ? 'active' : ''} onClick={() => setGraphMode('3d')} aria-pressed={graphMode === '3d'}>3D</button>
                </div>
                <button className="tool-button" onClick={undo} disabled={undoStack.current.length === 0} aria-label="Undo last change" title="Undo last change"><Undo2 size={16} /> Undo</button>
                <button className="tool-button" onClick={redo} disabled={redoStack.current.length === 0} aria-label="Redo change" title="Redo change"><Redo2 size={16} /> Redo</button>
                <button className="tool-button" onClick={arrangeGraph} disabled={workspace.nodes.length < 2} aria-label="Arrange ideas" title="Arrange ideas"><AlignCenter size={16} /> Arrange</button>
                <button
                className={connectMode ? 'tool-button active' : 'tool-button'}
                onClick={() => {
                  setConnectMode(value => !value);
                  setConnectFrom(null);
                }}
              >
                <Link2 size={16} />{' '}
                {connectMode ? 'Cancel linking' : 'Connect ideas'}
              </button>
              <div className="zoom-control">
                <button
                  onClick={() => setZoom(value => Math.max(0.35, value - 0.1))}
                  aria-label="Zoom out"
                >
                  −
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  onClick={() => setZoom(value => Math.min(2.5, value + 0.1))}
                  aria-label="Zoom in"
                >
                  +
                </button>
                <button className="view-reset" onClick={resetGraphView} aria-label="Reset map view" title="Reset map view">Reset</button>
              </div>
            </div>
          </div>

          {activeView === 'universe' && (
            <div className="universe-layout">
              <section className="graph-card">
                <div className="graph-topline">
                  <span>
                    <span className="map-marker" /> Idea map
                  </span>
                  <span className="graph-hint">
                    {graphMode === '2d' ? <><Move size={13} /> Drag ideas to move · drag empty space to pan · pinch or scroll to zoom</> : 'Rotate the universe · zoom to explore · select an object'}
                  </span>
                </div>
                {connectMode && (
                  <div className="connect-banner">
                    <Link2 size={15} />{' '}
                    {connectFrom
                      ? 'Choose a second idea to create a connection.'
                      : 'Choose the first idea to connect.'}
                  </div>
                )}
                <div className={graphMode === '3d' ? 'graph-stage graph-stage-3d' : 'graph-stage'}>
                  {graphMode === '3d' ? (
                    <Universe3D nodes={workspace.nodes} edges={workspace.edges} selectedId={selectedId} onSelect={selectGraphNode} />
                  ) : <svg
                    ref={svgRef}
                    className="knowledge-graph"
                    viewBox={`${50 - 50 / zoom + pan.x} ${50 - 50 / zoom + pan.y} ${100 / zoom} ${100 / zoom}`}
                    preserveAspectRatio="none"
                    aria-label="Interactive knowledge map. Drag the background to pan, pinch or scroll to zoom."
                    onPointerDown={graphPointerDown}
                    onPointerMove={graphPointerMove}
                    onPointerUp={graphPointerUp}
                    onPointerCancel={graphPointerUp}
                    onWheel={handleGraphWheel}
                  >
                    <defs>
                      <filter id="glow">
                        <feGaussianBlur stdDeviation="1.5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>
                    {workspace.edges.map(edge => {
                      const from = positions.get(edge.from);
                      const to = positions.get(edge.to);
                      if (!from || !to) return null;
                      return (
                        <line
                          key={edge.id}
                          x1={from.x}
                          y1={from.y}
                          x2={to.x}
                          y2={to.y}
                          className="graph-edge"
                        />
                      );
                    })}
                    {workspace.nodes.map(node => (
                      <g
                        key={node.id}
                        className={
                          selectedId === node.id
                            ? 'graph-node selected'
                            : 'graph-node'
                        }
                        transform={`translate(${node.x} ${node.y})`}
                        onPointerDown={event => beginDrag(event, node.id)}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onClick={() => handleNodeTap(node.id)}
                        onKeyDown={event => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            handleNodeTap(node.id);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={`Select ${node.title}`}
                      >
                        <circle
                          r={selectedId === node.id ? 5.3 : 4.2}
                          fill={node.color}
                          opacity=".13"
                        />
                        <circle
                          r={selectedId === node.id ? 2.3 : 1.7}
                          fill={node.color}
                          className="node-core"
                        />
                        <circle
                          r={selectedId === node.id ? 3.3 : 2.7}
                          fill="none"
                          stroke={node.color}
                          strokeOpacity=".65"
                          strokeWidth=".22"
                        />
                        <text y="7" textAnchor="middle" className="node-label">
                          {node.title.length > 17
                            ? node.title.slice(0, 16) + '…'
                            : node.title}
                        </text>
                      </g>
                    ))}
                  </svg>}
                  {workspace.nodes.length === 0 && (
                    <div className="graph-empty">
                      <Orbit size={30} />
                      <strong>Your universe is waiting</strong>
                      <span>
                        Add your first idea to begin connecting knowledge.
                      </span>
                      <button
                        className="primary-button"
                        onClick={() => setShowCreate(true)}
                      >
                        <Plus size={16} /> Create first idea
                      </button>
                    </div>
                  )}
                  <div className="graph-scale">
                    <span>{workspace.nodes.length} Ideas</span>
                    <span>{workspace.edges.length} Connections</span>
                  </div>
                </div>
                <div className="graph-footer">
                  <span>
                    <span className="legend-dot" /> Idea
                  </span>
                  <span>
                    <span className="legend-line" /> Connection
                  </span>
                  <span className="graph-footer-note">
                    Your map saves automatically
                  </span>
                </div>
              </section>

              <aside className="inspector">
                {selected ? (
                  <>
                    <div className="inspector-head">
                      <span className="rail-label">Idea details</span>
                      <button
                        className="tiny-add"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close details"
                      >
                        <X size={15} />
                      </button>
                    </div>
                    {editing ? (
                      <form className="edit-form" onSubmit={saveEdit}>
                        <label>
                          Title
                          <input
                            value={draftTitle}
                            onChange={event =>
                              setDraftTitle(event.target.value)
                            }
                            required
                            maxLength={70}
                          />
                        </label>
                        <label>
                          Description
                          <textarea
                            value={draftDescription}
                            onChange={event => setDraftDescription(event.target.value)}
                            rows={3}
                          />
                        </label>
                        <label>Object type
                          <select value={draftKind} onChange={event => setDraftKind(event.target.value as KnowledgeKind)}>
                            <option value="concept">Concept</option><option value="note">Note</option><option value="question">Question</option><option value="resource">Resource</option><option value="reference">Reference</option>
                          </select>
                        </label>
                        <label>Content
                          <textarea value={draftContent} onChange={event => setDraftContent(event.target.value)} rows={7} placeholder="Write the full explanation, notes or details..." />
                        </label>
                        <label>Tags <span className="optional">(comma separated)</span>
                          <input value={draftTags} onChange={event => setDraftTags(event.target.value)} placeholder="research, fundamentals, project" />
                        </label>
                        <label>Collection <span className="optional">(optional)</span>
                          <input value={draftCollection} onChange={event => setDraftCollection(event.target.value)} maxLength={60} placeholder="e.g. Machine learning" />
                        </label>
                        <label>Source URL <span className="optional">(optional)</span>
                          <input type="url" value={draftSourceUrl} onChange={event => setDraftSourceUrl(event.target.value)} placeholder="https://..." />
                        </label>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => setEditing(false)}
                          >
                            Cancel
                          </button>
                          <button className="primary-button" type="submit">
                            <Check size={15} /> Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div
                          className="inspector-color-mark"
                          style={{ backgroundColor: selected.color }}
                          aria-hidden="true"
                        />
                        <span className="object-type">{selected.kind ?? 'concept'}</span>
                        <h2 className="inspector-title">{selected.title}</h2>
                        <p className="inspector-description">
                          {selected.description ||
                            'No description yet. Add a few details to remember what makes this idea important.'}
                        </p>
                        {selected.content && <div className="object-content">{selected.content}</div>}
                        {!!selected.tags?.length && <div className="object-tags">{selected.tags.map(tag => <span className="object-tag" key={tag}>{tag}</span>)}</div>}
                        {selected.sourceUrl && <a className="object-source" href={selected.sourceUrl} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={13} /></a>}
                        <div className="inspector-actions">
                          <button
                            className="secondary-button"
                            onClick={startEdit}
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                          <button
                            className="secondary-button danger"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete “${selected.title}” and its connections?`
                                )
                              )
                                deleteIdea(selected.id);
                            }}
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                        <div className="inspector-divider" />
                        <div className="inspector-section-title">
                          Connected ideas <span>{relatedNodes.length}</span>
                        </div>
                        {relatedNodes.length ? (
                          relatedNodes.map(
                            ({ edge, node }) =>
                              node && (
                                <button
                                  className="related-row"
                                  key={edge.id}
                                  onClick={() => setSelectedId(node.id)}
                                >
                                  <span
                                    className="idea-dot"
                                    style={{ background: node.color }}
                                  />
                                  {node.title}
                                  <ChevronRight size={15} />
                                  <span
                                    className="remove-edge"
                                    onClick={event => {
                                      event.stopPropagation();
                                      removeConnection(edge.id);
                                    }}
                                    title="Remove connection"
                                  >
                                    <X size={13} />
                                  </span>
                                </button>
                              )
                          )
                        ) : (
                          <p className="empty-mini">
                            No connections yet. Link this idea to another one.
                          </p>
                        )}
                        <button
                          className="connect-inline"
                          onClick={() => {
                            setConnectMode(true);
                            setConnectFrom(selected.id);
                            setNotice('Choose another idea on the map');
                          }}
                        >
                          <Link2 size={15} /> Connect to another idea
                        </button>
                        <div className="inspector-meta">
                          <span>Created</span>
                          <strong>
                            {new Date(selected.createdAt).toLocaleDateString()}
                          </strong>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="inspector-placeholder">
                    <PanelRightOpen size={24} />
                    <strong>Select an idea</strong>
                    <span>
                      Select an idea to view its description and connections.
                    </span>
                  </div>
                )}
              </aside>
            </div>
          )}

          {activeView === 'vault' && (
            <div className="vault-view">
              <div className="vault-intro">
                <BookOpen size={21} />
                <div>
                  <strong>Knowledge Library</strong>
                  <span>{libraryNodes.length} of {workspace.nodes.length} objects · {libraryCollections.length} collections · {libraryTags.length} tags</span>
                </div>
              </div>
              <div className="library-toolbar" aria-label="Filter the knowledge library">
                <label>Type
                  <select value={libraryKind} onChange={event => setLibraryKind(event.target.value as KnowledgeKind | 'all')}>
                    <option value="all">All types</option><option value="concept">Concepts</option><option value="note">Notes</option><option value="question">Questions</option><option value="resource">Resources</option><option value="reference">References</option>
                  </select>
                </label>
                <label>Collection
                  <select value={libraryCollection} onChange={event => setLibraryCollection(event.target.value)}>
                    <option value="all">All collections</option>{libraryCollections.map(collection => <option key={collection} value={collection}>{collection}</option>)}
                  </select>
                </label>
                <label>Tag
                  <select value={libraryTag} onChange={event => setLibraryTag(event.target.value)}>
                    <option value="all">All tags</option>{libraryTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
                  </select>
                </label>
                <label>Sort
                  <select value={librarySort} onChange={event => setLibrarySort(event.target.value as 'recent' | 'alphabetical' | 'oldest')}>
                    <option value="recent">Recently added</option><option value="oldest">Oldest first</option><option value="alphabetical">A to Z</option>
                  </select>
                </label>
              </div>
              <div className="library-collection-heading">{libraryCollection === 'all' ? 'All knowledge' : libraryCollection}</div>
              <div className="vault-grid">
                {libraryNodes.map(node => (
                  <button className="vault-card" key={node.id} onClick={() => { setSelectedId(node.id); setActiveView('universe'); }}>
                    <span className="vault-card-dot" style={{ background: node.color }} />
                    <span className="object-type">{node.kind ?? 'concept'}</span>
                    <strong>{node.title}</strong>
                    <p>{node.description || node.content || 'No description added yet.'}</p>
                    {!!node.collection && <span className="vault-collection">{node.collection}</span>}
                    {!!node.tags?.length && <span className="vault-tags">{node.tags.slice(0, 4).map(tag => `#${tag}`).join('  ')}</span>}
                    <span className="vault-card-link">Open object <ArrowUpRight size={13} /></span>
                  </button>
                ))}
              </div>
              {libraryNodes.length === 0 && <p className="empty-state">No objects match these filters. Try a different type, collection or tag.</p>}
            </div>
          )}

          {activeView === 'timeline' && (
            <div className="timeline-view">
              <div className="timeline-intro">
                <Clock3 size={22} />
                <div>
                  <strong>Knowledge history</strong>
                  <span>{(workspace.activity ?? []).length} recorded changes · edits retain restorable object versions.</span>
                </div>
              </div>
              {(workspace.activity ?? []).map(event => (
                <article className="timeline-row" key={event.id}>
                  <span className="timeline-dot" />
                  <span className="timeline-date">{new Date(event.at).toLocaleString()}</span>
                  <span className="timeline-name">
                    <strong>{event.label}</strong>
                    <small className="timeline-detail">{event.detail}</small>
                    {event.before && <small className="history-version-note">Previous version available · {event.before.kind ?? 'concept'}</small>}
                    {event.after && event.before && <small className="history-version-note">Updated object version saved</small>}
                    {event.before && <button className="history-restore" onClick={() => restoreActivityVersion(event)}>Restore previous version</button>}
                  </span>
                </article>
              ))}
              {(workspace.activity ?? []).length === 0 && (
                <p className="empty-state">No activity recorded yet. New changes will appear here.</p>
              )}
            </div>
          )}
        </main>
      </div>

      <nav className="mobile-nav">
        <button
          className={activeView === 'universe' ? 'mobile-nav-active' : ''}
          onClick={() => setActiveView('universe')}
        >
          <Orbit size={19} />
          <span>Explore</span>
        </button>
        <button
          className={activeView === 'vault' ? 'mobile-nav-active' : ''}
          onClick={() => setActiveView('vault')}
        >
          <BookOpen size={19} />
          <span>Vault</span>
        </button>
        <button className="mobile-create" onClick={() => setShowCreate(true)}>
          <Plus size={21} />
          <span>Create</span>
        </button>
        <button
          className={activeView === 'timeline' ? 'mobile-nav-active' : ''}
          onClick={() => setActiveView('timeline')}
        >
          <Clock3 size={19} />
          <span>Timeline</span>
        </button>
        <button onClick={exportBackup}>
          <Download size={19} />
          <span>Backup</span>
        </button>
      </nav>

      {showCreate && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setShowCreate(false);
          }}
        >
          <form className="create-modal" onSubmit={createIdea}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">Workspace</span>
                <h2>New idea</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowCreate(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Idea name
              <input
                autoFocus
                value={newTitle}
                onChange={event => setNewTitle(event.target.value)}
                placeholder="e.g. Creative coding"
                maxLength={70}
                required
              />
            </label>
            <label>
              Description <span className="optional">(optional)</span>
              <textarea value={newDescription} onChange={event => setNewDescription(event.target.value)} placeholder="A short summary..." rows={2} maxLength={500} />
            </label>
            <label>Object type
              <select value={newKind} onChange={event => setNewKind(event.target.value as KnowledgeKind)}>
                <option value="concept">Concept</option><option value="note">Note</option><option value="question">Question</option><option value="resource">Resource</option><option value="reference">Reference</option>
              </select>
            </label>
            <label>Content <span className="optional">(optional)</span>
              <textarea value={newContent} onChange={event => setNewContent(event.target.value)} placeholder="Add the full explanation, notes or details..." rows={5} maxLength={12000} />
            </label>
            <label>Tags <span className="optional">(comma separated)</span>
              <input value={newTags} onChange={event => setNewTags(event.target.value)} placeholder="research, fundamentals, project" />
            </label>
            <label>Collection <span className="optional">(optional)</span>
              <input value={newCollection} onChange={event => setNewCollection(event.target.value)} maxLength={60} placeholder="e.g. Machine learning" />
            </label>
            <label>Source URL <span className="optional">(optional)</span>
              <input type="url" value={newSourceUrl} onChange={event => setNewSourceUrl(event.target.value)} placeholder="https://..." />
            </label>
            <div className="modal-note">
              <LockKeyhole size={14} /> This idea stays private on your device.
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </button>
              <button className="primary-button" type="submit">
                <Plus size={16} /> Create idea
              </button>
            </div>
          </form>
        </div>
      )}

      {notice && (
        <div className="toast" role="status">
          <Check size={15} />
          {notice}
        </div>
      )}
      {!ready && (
        <div className="loading-screen">
          <Orbit size={27} />
          <span>Opening Mindverse…</span>
        </div>
      )}
    </div>
  );
}

export default App;
