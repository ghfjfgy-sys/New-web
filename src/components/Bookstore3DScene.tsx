import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  BookOpen,
  BookPlus,
  ChevronDown,
  ChevronUp,
  UserRound,
  Eye,
  EyeOff,
  Layers,
  MessageSquare,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { ATELIER_CENTERPIECE_BOOK, BINDING_FINISHES } from '../data/books';
import { BindingFinish, BookItem, CameraPreset } from '../types/bookstore';
import { Book3DParts, buildProceduralBook } from '../three/bookBuilder';

interface Bookstore3DSceneProps {
  books: BookItem[];
  selectedBook: BookItem | null;
  onSelectBook: (book: BookItem) => void;
  finish: BindingFinish;
  onChangeFinish: (finish: BindingFinish) => void;
  onOpenDetails: (book: BookItem) => void;
  onAddToCart: (book: BookItem, finish: BindingFinish) => void;
  isDark: boolean;
  isAdmin?: boolean;
  isSignedIn?: boolean;
  onSignIn?: () => void;
  onOpenChat?: () => void;
  onOpenAdminStudio?: () => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { label: 'واجهة العرض', pos: [0.35, 1.75, 4.15], target: [0, 1.15, 0] },
  spine: { label: 'الكعب والذهب', pos: [-2.4, 1.45, 2.35], target: [-0.45, 1.15, 0] },
  open: { label: 'قراءة الصفحات', pos: [0.15, 1.4, 3.1], target: [-0.35, 1.15, 0.25] },
  atelier: { label: 'القاعة الكاملة', pos: [0, 2.9, 6.2], target: [0, 1.1, 0] },
};

// Reusable math objects outside render loop (zero GC)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

function createTravertineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#DDD6C9';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130,118,100,0.08)' : 'rgba(255,252,245,0.16)';
    const x = (i * 73) % 512;
    const y = (i * 37) % 512;
    const w = 30 + (i % 80);
    ctx.fillRect(x, y, w, 2 + (i % 3));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(18, 15, 12, 0.52)');
  grad.addColorStop(0.55, 'rgba(18, 15, 12, 0.18)');
  grad.addColorStop(1, 'rgba(18, 15, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Bookstore3DScene: React.FC<Bookstore3DSceneProps> = ({
  books,
  selectedBook,
  onSelectBook,
  finish,
  onChangeFinish,
  onOpenDetails,
  onAddToCart,
  isDark,
  isAdmin = false,
  isSignedIn = false,
  onSignIn,
  onOpenChat,
  onOpenAdminStudio,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explodeLevel, setExplodeLevel] = useState(0);
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [dockCollapsed, setDockCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  const [zenMode, setZenMode] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Mutable refs so React UI updates never recreate WebGLRenderer
  const stateRef = useRef({
    explodeLevel: 0,
    isBookOpen: false,
    cameraPreset: 'hero' as CameraPreset,
    transitionActive: false,
    selectedBookId: selectedBook?.id || '',
    finish,
    isDark,
  });

  const sceneApiRef = useRef<{
    rebuildHeroBook: (book: BookItem | null, fin: BindingFinish) => void;
    rebuildShelfBooks: (list: BookItem[]) => void;
    updateTheme: (dark: boolean) => void;
    triggerPreset: (preset: CameraPreset) => void;
    requestRender: () => void;
  } | null>(null);

  const onSelectBookRef = useRef(onSelectBook);
  onSelectBookRef.current = onSelectBook;
  const booksRef = useRef(books);
  booksRef.current = books;

  useEffect(() => {
    stateRef.current.explodeLevel = explodeLevel;
    stateRef.current.transitionActive = true;
    sceneApiRef.current?.requestRender();
  }, [explodeLevel]);

  useEffect(() => {
    stateRef.current.isBookOpen = isBookOpen;
    stateRef.current.transitionActive = true;
    if (isBookOpen && cameraPreset !== 'open') {
      setCameraPreset('open');
      sceneApiRef.current?.triggerPreset('open');
    }
    sceneApiRef.current?.requestRender();
  }, [isBookOpen]);

  useEffect(() => {
    stateRef.current.selectedBookId = selectedBook?.id || '';
    stateRef.current.finish = finish;
    sceneApiRef.current?.rebuildHeroBook(selectedBook, finish);
  }, [selectedBook, finish]);

  useEffect(() => {
    sceneApiRef.current?.rebuildShelfBooks(books);
  }, [books]);

  useEffect(() => {
    stateRef.current.isDark = isDark;
    sceneApiRef.current?.updateTheme(isDark);
  }, [isDark]);

  // Keyboard shortcut H for Zen Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setZenMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 640;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const isCompactViewport = width < 768;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCompactViewport ? 1.75 : 2),
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const lightBgColor = new THREE.Color('#EFECE4');
    const darkBgColor = new THREE.Color('#141311');
    const initialBg = stateRef.current.isDark ? darkBgColor : lightBgColor;
    scene.background = initialBg.clone();
    scene.fog = new THREE.FogExp2(initialBg.getHex(), 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initAspect = width / height;
    const getResponsiveFov = (aspect: number) => (aspect < 1 ? 52 : aspect < 1.35 ? 45 : 40);
    const camera = new THREE.PerspectiveCamera(
      getResponsiveFov(initAspect),
      initAspect,
      0.1,
      80,
    );
    const heroZ = initAspect < 1 ? 5.2 : CAMERA_PRESETS.hero.pos[2];
    camera.position.set(CAMERA_PRESETS.hero.pos[0], CAMERA_PRESETS.hero.pos[1], heroZ);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();

    // Three-point studio lighting + warm/cool hemisphere fill
    const hemiLight = new THREE.HemisphereLight(0xdce7f5, 0x6b5642, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffdfb8, 0.9);
    rimLight.position.set(-4.2, 4.0, -4.0);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff6ea, 2.4, 3.2, 1.8);
      softbox.position.set(2.8, 3.2, 2.8);
      softbox.lookAt(0, 1.2, 0);
      scene.add(softbox);
    }

    // Architectural Pedestal & Gallery Shelves
    const envGeos: THREE.BufferGeometry[] = [];
    const envMats: THREE.Material[] = [];
    const envTexs: THREE.Texture[] = [];

    const travertineTex = createTravertineTexture();
    const contactShadowTex = createContactShadowTexture();
    envTexs.push(travertineTex, contactShadowTex);

    const floorGeo = new THREE.CircleGeometry(18, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: stateRef.current.isDark ? 0x181614 : 0xe5e0d5,
      roughness: 0.92,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);
    envGeos.push(floorGeo);
    envMats.push(floorMat);

    const pedestalGeo = new THREE.CylinderGeometry(1.45, 1.56, 0.24, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = 0.1;
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    scene.add(pedestal);
    envGeos.push(pedestalGeo);
    envMats.push(pedestalMat);

    const brassRingGeo = new THREE.TorusGeometry(1.46, 0.016, 12, 64);
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc99c4a,
      metalness: 0.92,
      roughness: 0.2,
      anisotropy: 0.75,
    });
    const brassRing = new THREE.Mesh(brassRingGeo, brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.22;
    scene.add(brassRing);
    envGeos.push(brassRingGeo);
    envMats.push(brassMat);

    // Contact shadow grounding plane right above pedestal top
    const shadowPlaneGeo = new THREE.PlaneGeometry(2.2, 1.4);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.225;
    scene.add(shadowPlane);
    envGeos.push(shadowPlaneGeo);
    envMats.push(shadowPlaneMat);

    // Curved Library Gallery Shelving Arc in background (InstancedMesh books)
    const shelfArcGeo = new THREE.CylinderGeometry(5.6, 5.6, 0.09, 48, 1, true, Math.PI * 0.72, Math.PI * 0.56);
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    for (const sy of [0.85, 1.95, 3.05]) {
      const shelf = new THREE.Mesh(shelfArcGeo, walnutMat);
      shelf.position.y = sy;
      scene.add(shelf);
    }
    envGeos.push(shelfArcGeo);
    envMats.push(walnutMat);

    // Instanced background gallery volumes (>20 identical repeated geometries)
    const bgBookGeo = new THREE.BoxGeometry(0.14, 0.68, 0.46);
    const bgBookMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.05,
    });
    const totalBgBooks = 54;
    const bgInstanced = new THREE.InstancedMesh(bgBookGeo, bgBookMat, totalBgBooks);
    const dummy = new THREE.Object3D();
    const paletteTint = new THREE.Color();
    const shelfColors = ['#2C363F', '#5A3A28', '#22382E', '#6B2D36', '#C8BFA8', '#1F242D'];
    for (let i = 0; i < totalBgBooks; i++) {
      const row = Math.floor(i / 18);
      const col = i % 18;
      const angle = Math.PI * 0.76 + (col / 17) * Math.PI * 0.48;
      const radius = 5.45;
      const scaleY = 0.85 + ((i * 17) % 30) / 100;
      dummy.position.set(
        Math.sin(angle) * radius,
        0.9 + row * 1.1 + (0.68 * scaleY) / 2,
        Math.cos(angle) * radius,
      );
      dummy.rotation.set(0, angle + Math.PI, 0);
      dummy.scale.set(0.9 + (i % 3) * 0.15, scaleY, 1);
      dummy.updateMatrix();
      bgInstanced.setMatrixAt(i, dummy.matrix);
      paletteTint.set(shelfColors[i % shelfColors.length]);
      bgInstanced.setColorAt(i, paletteTint);
    }
    bgInstanced.instanceMatrix.needsUpdate = true;
    if (bgInstanced.instanceColor) bgInstanced.instanceColor.needsUpdate = true;
    bgInstanced.computeBoundingSphere();
    scene.add(bgInstanced);
    envGeos.push(bgBookGeo);
    envMats.push(bgBookMat);

    // Sculpted Brass Library Lamp beside the pedestal
    const lampGroup = new THREE.Group();
    lampGroup.position.set(1.18, 0.22, -0.55);
    const lampBaseGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.06, 24);
    const lampBase = new THREE.Mesh(lampBaseGeo, brassMat);
    lampBase.position.y = 0.03;
    lampGroup.add(lampBase);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.06, 0),
      new THREE.Vector3(0.08, 0.95, 0),
      new THREE.Vector3(-0.18, 1.48, 0.12),
      new THREE.Vector3(-0.34, 1.38, 0.18),
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 20, 0.018, 8, false);
    const armMesh = new THREE.Mesh(armGeo, brassMat);
    lampGroup.add(armMesh);

    const shadeGeo = new THREE.ConeGeometry(0.18, 0.14, 24, 1, true);
    const shadeMesh = new THREE.Mesh(shadeGeo, brassMat);
    shadeMesh.position.set(-0.36, 1.32, 0.19);
    shadeMesh.rotation.z = 0.45;
    lampGroup.add(shadeMesh);
    scene.add(lampGroup);
    envGeos.push(lampBaseGeo, armGeo, shadeGeo);

    // Secondary Orbiting Preview Books around the pedestal (clickable via raycaster!)
    const miniBooksGroup = new THREE.Group();
    scene.add(miniBooksGroup);
    const miniPartsList: Book3DParts[] = [];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Smooth animation state
    let currentExplode = 0;
    let currentOpenAngle = 0;
    let heroTiltY = -0.24;
    let camLerpActive = false;

    // On-demand render scheduler with SwiftShader pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    // Hero Featured Book Group centered on pedestal
    const heroAnchor = new THREE.Group();
    heroAnchor.position.set(0, 0.24, 0);
    scene.add(heroAnchor);

    let heroBookParts: Book3DParts | null = null;
    const mountHeroBook = (book: BookItem | null, fin: BindingFinish) => {
      if (heroBookParts) {
        heroAnchor.remove(heroBookParts.root);
        heroBookParts.dispose();
        heroBookParts = null;
      }
      const targetBook = book || ATELIER_CENTERPIECE_BOOK;
      heroBookParts = buildProceduralBook(
        targetBook,
        fin,
        maxAniso,
        targetBook.id,
        requestRender,
      );
      heroAnchor.add(heroBookParts.root);
      stateRef.current.transitionActive = true;
      requestRender();
    };

    const rebuildShelfBooks = (list: BookItem[]) => {
      miniPartsList.forEach((m) => {
        miniBooksGroup.remove(m.root);
        m.dispose();
      });
      miniPartsList.length = 0;
      if (list.length > 0) {
        list.forEach((b, idx) => {
          const mini = buildProceduralBook(
            b,
            'original',
            maxAniso,
            b.id,
            requestRender,
          );
          const angle = (idx / list.length) * Math.PI * 2;
          const dist = 2.65;
          mini.root.scale.setScalar(0.42);
          mini.root.position.set(Math.sin(angle) * dist, 0.0, Math.cos(angle) * dist);
          mini.root.rotation.y = angle + Math.PI * 0.12;
          miniBooksGroup.add(mini.root);
          miniPartsList.push(mini);
        });
      }
      requestRender();
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const delta = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        const targetExplode = stateRef.current.explodeLevel;
        const targetOpen = stateRef.current.isBookOpen ? -2.18 : 0;

        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 7, delta);
        currentOpenAngle = THREE.MathUtils.damp(currentOpenAngle, targetOpen, 7, delta);
        heroTiltY = THREE.MathUtils.damp(
          heroTiltY,
          stateRef.current.isBookOpen ? 0.12 : -0.24,
          6,
          delta,
        );

        if (heroBookParts) {
          heroBookParts.root.rotation.y = heroTiltY;
          heroBookParts.frontPivot.rotation.y = currentOpenAngle;
          heroBookParts.frontPivot.position.z =
            0.28 / 2 - 0.032 / 2 + currentExplode * 0.48;
          heroBookParts.backCover.position.z =
            -0.28 / 2 + 0.032 / 2 - currentExplode * 0.42;
          heroBookParts.spineGroup.position.x = -1.68 / 2 - currentExplode * 0.36;
          heroBookParts.emblemMesh.position.z = 0.032 / 2 + 0.008 + currentExplode * 0.24;
          heroBookParts.ribbonMesh.position.y = 0.08 - currentExplode * 0.18;
        }

        if (camLerpActive) {
          const presetSpec = CAMERA_PRESETS[stateRef.current.cameraPreset];
          _camGoalPos.set(...presetSpec.pos);
          _camGoalTarget.set(...presetSpec.target);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 6, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 6, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 6, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 6, delta);
          if (
            camera.position.distanceTo(_camGoalPos) < 0.02 &&
            controls.target.distanceTo(_camGoalTarget) < 0.02
          ) {
            camLerpActive = false;
          }
        }

        const stillSettling =
          camLerpActive ||
          Math.abs(currentExplode - targetExplode) > 0.004 ||
          Math.abs(currentOpenAngle - targetOpen) > 0.004 ||
          Math.abs(heroTiltY - (stateRef.current.isBookOpen ? 0.12 : -0.24)) > 0.004;

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillSettling) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlsStart = () => {
      camLerpActive = false;
    };
    const onControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);

    // Raycasting on click for selecting orbiting mini-books
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(miniBooksGroup.children, true);
      if (hits.length > 0) {
        const hitBookId = hits[0].object.userData.bookId as string | undefined;
        if (hitBookId) {
          const found = booksRef.current.find((b) => b.id === hitBookId);
          if (found) onSelectBookRef.current(found);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 640;
      const aspect = w / h;
      camera.fov = getResponsiveFov(aspect);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    sceneApiRef.current = {
      rebuildHeroBook: mountHeroBook,
      rebuildShelfBooks,
      updateTheme: (dark: boolean) => {
        const bg = dark ? darkBgColor : lightBgColor;
        scene.background = bg.clone();
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(bg);
        }
        floorMat.color.setHex(dark ? 0x181614 : 0xe5e0d5);
        requestRender();
      },
      triggerPreset: (preset: CameraPreset) => {
        stateRef.current.cameraPreset = preset;
        camLerpActive = true;
        requestRender();
      },
      requestRender,
    };

    rebuildShelfBooks(booksRef.current);
    mountHeroBook(selectedBook, finish);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      heroBookParts?.dispose();
      miniPartsList.forEach((m) => m.dispose());
      envGeos.forEach((g) => g.dispose());
      envMats.forEach((m) => m.dispose());
      envTexs.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  const handlePresetClick = (preset: CameraPreset) => {
    setCameraPreset(preset);
    if (preset === 'open') {
      setIsBookOpen(true);
    } else if (isBookOpen && preset !== 'hero') {
      setIsBookOpen(false);
    }
    sceneApiRef.current?.triggerPreset(preset);
  };

  return (
    <section
      id="gallery-3d"
      className="relative w-full border-b border-stone-200 dark:border-stone-800 bg-[#EFECE4] dark:bg-[#141311]"
    >
      <div className="relative w-full h-[380px] sm:h-[520px] lg:h-[660px] overflow-hidden">
        {/* Dedicated empty WebGL mount container */}
        <div
          ref={mountRef}
          dir="ltr"
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="عارض الكتب ثلاثي الأبعاد التفاعلي"
        />

        {/* WebGL fallback if context lost */}
        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EFECE4] dark:bg-[#141311] p-6 text-center">
            <p className="text-sm font-medium text-stone-800 dark:text-stone-200 mb-3">
              تم إيقاف السياق ثلاثي الأبعاد مؤقتاً لتوفير طاقة المتصفح.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm bg-stone-900 text-white rounded-lg cursor-pointer"
            >
              إعادة تنشيط العرض
            </button>
          </div>
        )}

        {/* Desktop Floating Spec Card (hidden on mobile so 3D viewport stays clean) */}
        {!zenMode && (
          <div className="pointer-events-none absolute top-4 inset-x-4 md:top-5 md:inset-x-5 flex items-start justify-between gap-4 z-10">
            {selectedBook ? (
              <div className="hidden md:block pointer-events-auto max-w-sm bg-white/95 dark:bg-[#1C1A17]/95 border border-stone-200 dark:border-stone-800 rounded-xl px-5 py-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 mb-1">
                  <span>{selectedBook.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedBook.bindingLabel}</span>
                </div>
                <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 leading-snug">
                  {selectedBook.titleAr}
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
                  {selectedBook.authorAr} · <span className="font-mono-tabular">${selectedBook.price}</span>
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddToCart(selectedBook, finish)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-amber-800 hover:bg-amber-900 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    أضف للسلة
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetails(selectedBook)}
                    className="px-3.5 py-2 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    التفاصيل والتعليقات
                  </button>
                </div>
              </div>
            ) : (
              <div className="hidden md:block pointer-events-auto max-w-sm bg-white/95 dark:bg-[#1C1A17]/95 border border-stone-200 dark:border-stone-800 rounded-xl px-5 py-4 shadow-sm">
                <p className="text-[11px] text-amber-800 dark:text-amber-400 font-medium mb-1">
                  دار المدار · مجلد العرض التفاعلي
                </p>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {isAdmin
                    ? 'قاعة العرض جاهزة لنشر كتابك الأول'
                    : 'معرض الكتاب التفاعلي'}
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  {isAdmin
                    ? 'جرّب أدوات 3D على المجسم أو انشر أول إصدار حقيقي من استوديو المالك ليظهر فوراً للزوار.'
                    : 'يمكنك تدوير وفتح المجسم ثلاثي الأبعاد بالأسفل، أو التواصل مباشرة مع مالك المكتبة لطلب كتابك.'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {isAdmin && onOpenAdminStudio ? (
                    <button
                      type="button"
                      onClick={onOpenAdminStudio}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg cursor-pointer"
                    >
                      <BookPlus className="w-3.5 h-3.5" />
                      نشر أول كتاب الآن
                    </button>
                  ) : (
                    <>
                      {onOpenChat && (
                        <button
                          type="button"
                          onClick={onOpenChat}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          اطلب من المالك
                        </button>
                      )}
                      {!isSignedIn && onSignIn && (
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-amber-700/50 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg cursor-pointer"
                        >
                          <UserRound className="w-3.5 h-3.5" />
                          تسجيل الدخول
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setZenMode(true)}
              className="pointer-events-auto mr-auto inline-flex items-center gap-1.5 px-3 py-1.5 md:px-3.5 md:py-2 text-xs font-medium bg-white/95 dark:bg-[#1C1A17]/95 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="وضع التأمل (H)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إخفاء الواجهة</span>
            </button>
          </div>
        )}

        {zenMode && (
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="absolute top-4 left-4 z-20 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/95 dark:bg-[#1C1A17]/95 border border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 rounded-lg shadow-sm cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            إظهار الأدوات
          </button>
        )}

        {/* Unified Collapsible Bottom Control Dock (Compact single-row scroll on mobile) */}
        {!zenMode && (
          <div
            className="absolute bottom-3 md:bottom-5 left-1/2 -translate-x-1/2 z-10 w-[min(920px,95vw)] transition-transform duration-200"
            style={{ transform: `translate(-50%, ${dockCollapsed ? 'calc(100% - 32px)' : '0'})` }}
          >
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setDockCollapsed((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] md:text-xs font-medium bg-white/95 dark:bg-[#1C1A17]/95 border border-b-0 border-stone-200 dark:border-stone-800 rounded-t-lg text-stone-700 dark:text-stone-300 cursor-pointer"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    أدوات العرض 3D
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    طي الأدوات
                  </>
                )}
              </button>
            </div>

            <div className="bg-white/95 dark:bg-[#1C1A17]/95 border border-stone-200 dark:border-stone-800 rounded-xl px-3 md:px-4 py-2.5 md:py-3 shadow-sm flex items-center justify-between gap-3 md:gap-4 overflow-x-auto flex-nowrap md:flex-wrap atelier-scroll">
              {/* Exploded View Slider */}
              <div className="flex items-center gap-2 shrink-0">
                <Layers className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
                <label htmlFor="explode-range" className="text-xs font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap">
                  تفكيك
                </label>
                <input
                  id="explode-range"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explodeLevel * 100)}
                  onChange={(e) => setExplodeLevel(Number(e.target.value) / 100)}
                  className="w-20 md:w-24 accent-amber-700 cursor-pointer"
                />
              </div>

              {/* Open Cover Toggle */}
              <button
                type="button"
                onClick={() => setIsBookOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isBookOpen
                    ? 'bg-amber-800 text-white border-amber-800'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                {isBookOpen ? 'إغلاق' : 'فتح'}
              </button>

              {/* Material / Binding Finish Swatches */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap hidden sm:inline">التجليد:</span>
                {BINDING_FINISHES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeFinish(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    className={`w-6 h-6 rounded-full border-2 transition-transform shrink-0 cursor-pointer ${
                      finish === item.id
                        ? 'border-amber-600 scale-110'
                        : 'border-stone-300 dark:border-stone-700 hover:scale-105'
                    }`}
                    style={{ backgroundColor: item.swatchHex }}
                  />
                ))}
              </div>

              {/* Camera Presets */}
              <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800/80 rounded-lg shrink-0">
                {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handlePresetClick(key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cameraPreset === key
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setExplodeLevel(0);
                    setIsBookOpen(false);
                    handlePresetClick('hero');
                  }}
                  title="إعادة ضبط المشهد"
                  className="p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sleek Mobile-Only Selected Book / Action Bar Below Canvas (Zero Viewport Occlusion) */}
      {selectedBook ? (
        <div className="md:hidden bg-white dark:bg-[#191715] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
              {selectedBook.category} · {selectedBook.authorAr}
            </p>
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
              {selectedBook.titleAr}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenDetails(selectedBook)}
              className="min-h-[40px] px-3 py-2 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 rounded-lg whitespace-nowrap cursor-pointer"
            >
              التفاصيل
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(selectedBook, finish)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-800 text-white rounded-lg whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="font-mono-tabular">${selectedBook.price}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="md:hidden bg-white dark:bg-[#191715] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-amber-800 dark:text-amber-400 truncate">
              دار المدار · مجلد العرض التفاعلي
            </p>
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
              {isAdmin ? 'جاهز لنشر أول كتاب' : 'اكتشف الإصدارات وسجّل دخولك'}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && onOpenAdminStudio ? (
              <button
                type="button"
                onClick={onOpenAdminStudio}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-800 text-white rounded-lg whitespace-nowrap cursor-pointer"
              >
                <BookPlus className="w-3.5 h-3.5" />
                نشر كتاب
              </button>
            ) : (
              <>
                {onOpenChat && (
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-amber-800 text-white rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    راسلني
                  </button>
                )}
                {!isSignedIn && onSignIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-amber-700/50 text-amber-900 dark:text-amber-300 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <UserRound className="w-3.5 h-3.5" />
                    المالك
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
