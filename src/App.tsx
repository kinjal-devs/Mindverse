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
  ChevronRight,
  X,
  Link2,
  Trash2,
  Edit3,
  Check,
  Move,
  PanelRightOpen,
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
  type RelationshipType,
  type WorkspaceSnapshot,
  isValidWorkspace,
  normalizeWorkspace,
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
  const [persistenceEnabled, setPersistenceEnabled] = useState(false);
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
  const [relationshipType, setRelationshipType] = useState<RelationshipType>('related');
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
        setPersistenceEnabled(true);
        setReady(true);
      })
      .catch(error => {
        if (!mounted) return;
        setPersistenceEnabled(false);
        setReady(true);
        setNotice(error instanceof Error
          ? error.message
          : 'Could not load your saved universe. No existing data was changed.');
      });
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
    if (!ready || !persistenceEnabled) return;
    const previous = previousWorkspace.current;
    if (previous !== workspace) {