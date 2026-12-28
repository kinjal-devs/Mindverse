import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { IdeaEdge, IdeaNode } from '../lib/storage';

interface Universe3DProps {
  nodes: IdeaNode[];
  edges: IdeaEdge[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function makeLabel(text: string, color: string) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.width = 512;
  canvas.height = 128;
  if (!context) return null;
  context.font = '600 34px Inter, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#e5edf7';
  context.shadowColor = color;
  context.shadowBlur = 10;
  context.fillText(text.length > 24 ? text.slice(0, 23) + '…' : text, 256, 64, 480);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(10, 2.5, 1);
  return sprite;
}

export function Universe3D({ nodes, edges, selectedId, onSelect }: Universe3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setUnsupported(true);
      return;
    }
    setUnsupported(false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor('#101827', 1);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#101827', 75, 190);
    const camera = new THREE.PerspectiveCamera(48, host.clientWidth / Math.max(host.clientHeight, 1), 0.1, 400);
    camera.position.set(0, 0, 82);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 24;
    controls.maxDistance = 150;
    controls.enablePan = true;
    scene.add(new THREE.AmbientLight('#b8d4f2', 1.7));
    const keyLight = new THREE.PointLight('#8db9e8', 95, 180);
    keyLight.position.set(18, 24, 35);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight('#527da9', 55, 160);
    fillLight.position.set(-35, -20, -25);
    scene.add(fillLight);

    const positions = new Map<string, THREE.Vector3>();
    nodes.forEach((node, index) => {
      const angle = index * 2.399963;
      const depth = Math.sin(index * 1.73) * 13;
      positions.set(node.id, new THREE.Vector3((node.x - 50) * 0.72, (50 - node.y) * 0.72, depth));
    });

    const edgeMaterial = new THREE.LineBasicMaterial({ color: '#7198bf', transparent: true, opacity: 0.55 });
    edges.forEach(edge => {
      const from = positions.get(edge.from);
      const to = positions.get(edge.to);
      if (!from || !to) return;
      const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
      scene.add(new THREE.Line(geometry, edgeMaterial));
    });

    const sphereGeometry = new THREE.SphereGeometry(1.15, 24, 18);
    const hitTargets: THREE.Mesh[] = [];
    nodes.forEach(node => {
      const position = positions.get(node.id);
      if (!position) return;
      const material = new THREE.MeshStandardMaterial({
        color: node.color,
        emissive: node.color,
        emissiveIntensity: selectedId === node.id ? 0.55 : 0.2,
        roughness: 0.35,
        metalness: 0.12,
      });
      const sphere = new THREE.Mesh(sphereGeometry, material);
      sphere.position.copy(position);
      sphere.scale.setScalar(selectedId === node.id ? 1.5 : 1);
      sphere.userData.nodeId = node.id;
      scene.add(sphere);
      hitTargets.push(sphere);
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(selectedId === node.id ? 2.5 : 1.9, 20, 16),
        new THREE.MeshBasicMaterial({ color: node.color, transparent: true, opacity: 0.11, side: THREE.BackSide })
      );
      halo.position.copy(position);
      scene.add(halo);
      const label = makeLabel(node.title, node.color);
      if (label) {
        label.position.copy(position);
        label.position.y -= 2.5;
        label.scale.set(11, 2.75, 1);
        scene.add(label);
      }
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => { pointerDown = { x: event.clientX, y: event.clientY }; };
    const onPointerUp = (event: PointerEvent) => {
      if (!pointerDown || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 5) return;
      const bounds = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(hitTargets, false)[0];
      const id = hit?.object.userData.nodeId;
      if (typeof id === 'string') onSelect(id);
      pointerDown = null;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!host.clientWidth || !host.clientHeight) return;
      camera.aspect = host.clientWidth / host.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    });
    resizeObserver.observe(host);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Sprite) {
          object.geometry?.dispose?.();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => {
            if ('map' in material && material.map) material.map.dispose();
            material.dispose();
          });
        }
      });
      sphereGeometry.dispose();
      edgeMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [nodes, edges, selectedId, onSelect]);

  return (
    <div className="universe-3d" ref={hostRef} role="group" aria-label="Interactive three-dimensional knowledge universe">
      {unsupported && <div className="webgl-fallback">3D rendering is unavailable in this browser. Switch back to 2D to continue exploring.</div>}
      <div className="three-hint" aria-hidden="true">Drag to orbit · Pinch or scroll to zoom · Select a node</div>
      <div className="sr-only" role="group" aria-label="Select an idea in the 3D universe">
        {nodes.map(node => <button key={node.id} type="button" onClick={() => onSelect(node.id)}>{node.title}</button>)}
      </div>
    </div>
  );
}
