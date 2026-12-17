import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraPreset, SimulationState, VesselType } from '../chemistry/types';

interface LabViewport3DProps {
  simState: SimulationState;
  cameraPreset: CameraPreset;
  onDropReagent: (speciesId: string, moles: number) => void;
  onToggleBurnerFrom3D: () => void;
  onStirFrom3D: () => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0.35, 2.95, 4.95], target: [0, 1.35, 0] },
  vessel: { pos: [0.15, 2.05, 2.85], target: [0, 1.45, 0] },
  burner: { pos: [1.35, 1.15, 2.45], target: [0, 0.72, 0] },
  top: { pos: [0.05, 4.65, 1.45], target: [0, 1.25, 0] },
};

// Reusable math temporaries (Zero GC inside render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function createBenchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle epoxy mineral speckles
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = Math.random() > 0.5 ? 42 : 18;
    ctx.fillStyle = `rgba(${v}, ${v + 8}, ${v + 18}, 0.35)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Subtle scientific grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createBacksplashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182232';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#26354a';
  ctx.lineWidth = 3;
  const tileW = 128;
  const tileH = 64;
  for (let y = 0; y < 512; y += tileH) {
    const offset = (y / tileH) % 2 === 0 ? 0 : tileW / 2;
    for (let x = -tileW; x < 512; x += tileW) {
      ctx.strokeRect(x + offset, y, tileW, tileH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1e2736';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle =
      Math.random() > 0.5
        ? 'rgba(148, 163, 184, 0.08)'
        : 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#2c394f';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createPeriodicTableTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 314);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KIMYOVIY ELEMENTLAR DAVRIY JADVALI', 256, 32);

  const cellW = 24;
  const cellH = 26;
  const startX = 40;
  const startY = 52;
  const palette = ['#fca5a5', '#fdba74', '#fcd34d', '#93c5fd', '#86efac', '#c4b5fd'];

  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 18; col++) {
      if (row === 0 && col > 0 && col < 17) continue;
      if ((row === 1 || row === 2) && col > 1 && col < 12) continue;
      const x = startX + col * cellW;
      const y = startY + row * cellH;
      const colorIdx =
        col === 0 ? 0 : col === 1 ? 1 : col >= 12 && col <= 16 ? 4 : col === 17 ? 5 : 3;
      ctx.fillStyle = palette[colorIdx];
      ctx.fillRect(x, y, cellW - 2, cellH - 2);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cellW - 2, cellH - 2);
    }
  }

  // Lanthanides / Actinides rows
  for (let row = 0; row < 2; row++) {
    for (let col = 2; col < 16; col++) {
      const x = startX + col * cellW;
      const y = startY + (row + 7.5) * cellH;
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(x, y, cellW - 2, cellH - 2);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(x, y, cellW - 2, cellH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWhiteboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 320);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('TERMODINAMIKA VA KINETIKA', 28, 42);

  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 54);
  ctx.lineTo(340, 54);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('k(T) = A · exp(-Ea / RT)', 32, 102);
  ctx.fillText('ΔG = ΔH - T·ΔS', 32, 146);
  ctx.fillText('pH = -log₁₀[H⁺]', 32, 190);
  ctx.fillStyle = '#b45309';
  ctx.fillText('Cu(OH)₂ → CuO↓ + H₂O (T > 80°C)', 32, 238);
  ctx.fillStyle = '#0369a1';
  ctx.fillText('2H₂O₂ —(MnO₂)→ 2H₂O + O₂↑', 32, 280);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWireGauzeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Ceramic heat-diffuser center circle
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGraduationTexture(maxMl: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';

  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    const y = 230 - (i / steps) * 185;
    const ml = Math.round((i / steps) * maxMl);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(220, y);
    ctx.lineTo(265, y);
    ctx.stroke();
    ctx.fillText(`${ml} mL`, 272, y + 5);

    if (i < steps) {
      const subY = y - (185 / steps) * 0.5;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(228, subY);
      ctx.lineTo(252, subY);
      ctx.stroke();
    }
  }

  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('BORO 3.3', 220, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  const origins = [
    { x: 140, y: 120 },
    { x: 350, y: 95 },
    { x: 245, y: 165 },
  ];

  for (const o of origins) {
    for (let b = 0; b < 7; b++) {
      let cx = o.x;
      let cy = o.y;
      let angle = (b / 7) * Math.PI * 2 + 0.25;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 6; seg++) {
        angle += ((seg % 2 === 0 ? 1 : -1) * 0.38);
        cx += Math.cos(angle) * (16 + seg * 3);
        cy += Math.sin(angle) * (14 + seg * 2);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(o.x + 2, o.y + 1);
      ctx.lineTo(cx + 2, cy + 1);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createThermometerScreenCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function drawThermometerScreen(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  tempC: number,
  pH: number
) {
  ctx.fillStyle = '#07131d';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('TEMP / pH METR', 16, 26);

  // Temperature color
  ctx.fillStyle =
    tempC > 75 ? '#fb923c' : tempC < 5 ? '#38bdf8' : '#22d3ee';
  ctx.font = 'bold 38px monospace';
  ctx.fillText(`${tempC.toFixed(1)}°C`, 16, 74);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`pH ${pH.toFixed(2)}`, 16, 108);

  tex.needsUpdate = true;
}

/** Builds a LatheGeometry borosilicate vessel profile centered at bottom Y=0 */
function createVesselGeometries(type: VesselType): {
  glassGeo: THREE.LatheGeometry;
  labelGeo: THREE.CylinderGeometry;
  innerRadiusBottom: number;
  innerRadiusTop: number;
  liquidMaxHeight: number;
  vesselHeight: number;
  neckY: number;
} {
  if (type === 'flask') {
    // Erlenmeyer conical flask: height 1.55, base radius 0.62, neck radius 0.21
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.58, 0.0),
      new THREE.Vector2(0.64, 0.07),
      new THREE.Vector2(0.61, 0.22),
      new THREE.Vector2(0.22, 1.05),
      new THREE.Vector2(0.22, 1.48),
      new THREE.Vector2(0.26, 1.55),
    ];
    const glassGeo = new THREE.LatheGeometry(pts, 48);
    const labelGeo = new THREE.CylinderGeometry(0.32, 0.56, 0.72, 40, 1, true);
    labelGeo.translate(0, 0.5, 0);
    return {
      glassGeo,
      labelGeo,
      innerRadiusBottom: 0.58,
      innerRadiusTop: 0.24,
      liquidMaxHeight: 0.92,
      vesselHeight: 1.55,
      neckY: 1.58,
    };
  }

  if (type === 'testTube') {
    // Tall test tube suspended slightly above gauze: height 1.65, radius 0.25
    const pts: THREE.Vector2[] = [];
    const r = 0.25;
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.sin(a) * r, r - Math.cos(a) * r));
    }
    pts.push(new THREE.Vector2(r, 1.6));
    pts.push(new THREE.Vector2(r + 0.04, 1.65));
    const glassGeo = new THREE.LatheGeometry(pts, 40);
    const labelGeo = new THREE.CylinderGeometry(r + 0.004, r + 0.004, 1.1, 32, 1, true);
    labelGeo.translate(0, 0.75, 0);
    return {
      glassGeo,
      labelGeo,
      innerRadiusBottom: 0.225,
      innerRadiusTop: 0.225,
      liquidMaxHeight: 1.25,
      vesselHeight: 1.65,
      neckY: 1.68,
    };
  }

  // Default: Laboratory Beaker (Stakan) height 1.4, radius 0.56
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.53, 0.0),
    new THREE.Vector2(0.56, 0.05),
    new THREE.Vector2(0.56, 1.34),
    new THREE.Vector2(0.61, 1.40),
  ];
  const glassGeo = new THREE.LatheGeometry(pts, 48);
  const labelGeo = new THREE.CylinderGeometry(0.564, 0.564, 1.05, 40, 1, true);
  labelGeo.translate(0, 0.64, 0);
  return {
    glassGeo,
    labelGeo,
    innerRadiusBottom: 0.535,
    innerRadiusTop: 0.535,
    liquidMaxHeight: 1.14,
    vesselHeight: 1.4,
    neckY: 1.44,
  };
}

export const LabViewport3D: React.FC<LabViewport3DProps> = ({
  simState,
  cameraPreset,
  onDropReagent,
  onToggleBurnerFrom3D,
  onStirFrom3D,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<SimulationState>(simState);
  simRef.current = simState;

  const presetRef = useRef<CameraPreset>(cameraPreset);
  const transitionActiveRef = useRef<boolean>(false);

  const callbacksRef = useRef({ onToggleBurnerFrom3D, onStirFrom3D });
  callbacksRef.current = { onToggleBurnerFrom3D, onStirFrom3D };

  const [isDragOver, setIsDragOver] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hoverHint, setHoverHint] = useState<string | null>(null);

  // Trigger camera transition when cameraPreset prop changes
  useEffect(() => {
    presetRef.current = cameraPreset;
    transitionActiveRef.current = true;
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer & Scene
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#182234');
    scene.fog = new THREE.FogExp2('#182234', 0.016);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls (constrained inside the enclosed room)
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.minDistance = 1.9;
    controls.maxDistance = 5.5;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.minPolarAngle = 0.22;

    controls.addEventListener('start', () => {
      transitionActiveRef.current = false;
    });

    // 4. Studio & Indoor Room Lighting
    const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x283548, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6eb, 1.75);
    keyLight.position.set(3.4, 5.6, 4.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.4;
    keyLight.shadow.camera.right = 3.4;
    keyLight.shadow.camera.top = 3.4;
    keyLight.shadow.camera.bottom = -3.4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.75);
    rimLight.position.set(-4.2, 4.0, -3.5);
    scene.add(rimLight);

    // Subtle interior bounce light so back/front walls are warmly visible on 360° orbit
    const roomFillLight = new THREE.PointLight(0xe0f2fe, 1.35, 18, 1.2);
    roomFillLight.position.set(0, 5.2, 2.5);
    scene.add(roomFillLight);

    // Dynamic Flame / Spark Point Light
    const burnerGlowLight = new THREE.PointLight(0x38bdf8, 0, 5.5, 2);
    burnerGlowLight.position.set(0, 0.58, 0);
    scene.add(burnerGlowLight);

    const sparkGlowLight = new THREE.PointLight(0xfb923c, 0, 6.0, 2);
    sparkGlowLight.position.set(0, 1.45, 0);
    scene.add(sparkGlowLight);

    // 5. Complete Enclosed 3D Laboratory Room + Central Island Workbench
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const benchTex = createBenchTexture();
    benchTex.anisotropy = maxAniso;
    const benchMat = new THREE.MeshStandardMaterial({
      map: benchTex,
      roughness: 0.38,
      metalness: 0.08,
    });

    // Central Island Benchtop (6.6 x 3.4)
    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 0.24, 3.4),
      benchMat
    );
    benchTop.position.set(0, -0.12, 0);
    benchTop.receiveShadow = true;
    scene.add(benchTop);

    // Brushed aluminum trim around all 4 sides of island benchtop
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.82,
      roughness: 0.28,
    });
    const benchTrimFront = new THREE.Mesh(
      new THREE.BoxGeometry(6.66, 0.06, 0.06),
      trimMat
    );
    benchTrimFront.position.set(0, -0.04, 1.71);
    const benchTrimBack = new THREE.Mesh(
      new THREE.BoxGeometry(6.66, 0.06, 0.06),
      trimMat
    );
    benchTrimBack.position.set(0, -0.04, -1.71);
    scene.add(benchTrimFront, benchTrimBack);

    // Island Bench Lower Cabinetry (extends down to floor at y = -2.6)
    const cabinetBodyMat = new THREE.MeshStandardMaterial({
      color: 0x263244,
      roughness: 0.55,
      metalness: 0.15,
    });
    const cabinetDoorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.2,
    });
    const benchBase = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 2.36, 3.0),
      cabinetBodyMat
    );
    benchBase.position.set(0, -1.42, 0);
    benchBase.receiveShadow = true;
    scene.add(benchBase);

    // Cabinet doors & stainless handles on front and back of island bench
    for (let side of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const door = new THREE.Mesh(
          new THREE.BoxGeometry(1.12, 1.65, 0.04),
          cabinetDoorMat
        );
        door.position.set(i * 1.2, -1.45, side * 1.52);
        const handle = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.04, 0.05),
          trimMat
        );
        handle.position.set(i * 1.2, -0.82, side * 1.55);
        scene.add(door, handle);
      }
    }

    // Room Enclosure Dimensions: X in [-7.2, 7.2], Z in [-5.8, 7.0], Y in [-2.6, 6.2]
    const floorTex = createFloorTexture();
    floorTex.anisotropy = maxAniso;
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.55,
      metalness: 0.05,
    });
    const roomFloor = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 13.2), floorMat);
    roomFloor.rotation.x = -Math.PI / 2;
    roomFloor.position.set(0, -2.6, 0.6);
    roomFloor.receiveShadow = true;
    scene.add(roomFloor);

    // Ceiling & Recessed LED Light Panels
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.8,
      metalness: 0.05,
    });
    const roomCeiling = new THREE.Mesh(
      new THREE.PlaneGeometry(14.8, 13.2),
      ceilingMat
    );
    roomCeiling.rotation.x = Math.PI / 2;
    roomCeiling.position.set(0, 6.2, 0.6);
    scene.add(roomCeiling);

    const ledPanelMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    for (const lx of [-2.8, 2.8]) {
      for (const lz of [-2.0, 2.6]) {
        const fixtureFrame = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.08, 0.9),
          trimMat
        );
        fixtureFrame.position.set(lx, 6.16, lz);
        const fixtureGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.9, 0.72),
          ledPanelMat
        );
        fixtureGlow.rotation.x = Math.PI / 2;
        fixtureGlow.position.set(lx, 6.11, lz);
        scene.add(fixtureFrame, fixtureGlow);
      }
    }

    // 4 Enclosed Walls (Tiled lower + Architectural lab slate upper + Baseboard)
    const wallTex = createBacksplashTexture();
    wallTex.anisotropy = maxAniso;
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.62,
      metalness: 0.05,
    });

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 8.8), wallMat);
    backWall.position.set(0, 1.8, -5.8);
    backWall.receiveShadow = true;

    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 8.8), wallMat);
    frontWall.rotation.y = Math.PI;
    frontWall.position.set(0, 1.8, 7.0);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 8.8), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-7.2, 1.8, 0.6);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 8.8), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(7.2, 1.8, 0.6);

    scene.add(backWall, frontWall, leftWall, rightWall);

    // Architectural Baseboards along all 4 walls
    const baseboardMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.5,
      metalness: 0.3,
    });
    const bbBack = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.24, 0.08), baseboardMat);
    bbBack.position.set(0, -2.48, -5.76);
    const bbFront = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.24, 0.08), baseboardMat);
    bbFront.position.set(0, -2.48, 6.96);
    const bbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 13.2), baseboardMat);
    bbLeft.position.set(-7.16, -2.48, 0.6);
    const bbRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 13.2), baseboardMat);
    bbRight.position.set(7.16, -2.48, 0.6);
    scene.add(bbBack, bbFront, bbLeft, bbRight);

    // Back Wall Lab Counter, Reagent Shelf, Glass Cabinet & Periodic Table
    const backCounterTop = new THREE.Mesh(
      new THREE.BoxGeometry(14.2, 0.18, 1.1),
      benchMat
    );
    backCounterTop.position.set(0, -0.45, -5.22);
    const backCounterBody = new THREE.Mesh(
      new THREE.BoxGeometry(14.2, 2.06, 1.02),
      cabinetBodyMat
    );
    backCounterBody.position.set(0, -1.57, -5.26);
    scene.add(backCounterTop, backCounterBody);

    // Back-wall reagent shelf + glass bottles
    const shelfMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.07, 0.5),
      trimMat
    );
    shelfMesh.position.set(-2.6, 1.85, -5.52);
    scene.add(shelfMesh);

    const bgBottleColors = [0x0284c7, 0xd97706, 0x7e22ce, 0x059669, 0x0ea5e9, 0xe11d48];
    bgBottleColors.forEach((col, idx) => {
      const bx = -4.6 + idx * 0.78;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.44, 16),
        new THREE.MeshPhysicalMaterial({
          color: col,
          roughness: 0.15,
          transparent: true,
          opacity: 0.78,
        })
      );
      body.position.set(bx, 2.1, -5.5);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
      );
      cap.position.set(bx, 2.36, -5.5);
      scene.add(body, cap);
    });

    // Periodic Table Poster on Back-Right Wall
    const periodicTex = createPeriodicTableTexture();
    periodicTex.anisotropy = maxAniso;
    const periodicFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.3, 0.06),
      trimMat
    );
    periodicFrame.position.set(2.9, 2.35, -5.75);
    const periodicChart = new THREE.Mesh(
      new THREE.PlaneGeometry(3.42, 2.14),
      new THREE.MeshStandardMaterial({ map: periodicTex, roughness: 0.45 })
    );
    periodicChart.position.set(2.9, 2.35, -5.71);
    scene.add(periodicFrame, periodicChart);

    // Left Wall: Chemistry Formulas Whiteboard
    const whiteboardTex = createWhiteboardTexture();
    whiteboardTex.anisotropy = maxAniso;
    const wbFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 2.4, 3.8),
      trimMat
    );
    wbFrame.position.set(-7.14, 2.3, 0.4);
    const wbBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.64, 2.24),
      new THREE.MeshStandardMaterial({ map: whiteboardTex, roughness: 0.3 })
    );
    wbBoard.rotation.y = Math.PI / 2;
    wbBoard.position.set(-7.09, 2.3, 0.4);
    scene.add(wbFrame, wbBoard);

    // Right Wall: Illuminated Frosted Lab Window + Side Storage Bench
    const rightBench = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.15, 9.0),
      cabinetBodyMat
    );
    rightBench.position.set(6.62, -1.52, 0.4);
    const rightBenchTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.16, 9.1),
      benchMat
    );
    rightBenchTop.position.set(6.6, -0.38, 0.4);
    scene.add(rightBench, rightBenchTop);

    const windowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 2.9, 4.6),
      trimMat
    );
    windowFrame.position.set(7.14, 2.4, 0.4);
    const windowGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(4.36, 2.66),
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.28,
        roughness: 0.25,
      })
    );
    windowGlass.rotation.y = -Math.PI / 2;
    windowGlass.position.set(7.08, 2.4, 0.4);
    scene.add(windowFrame, windowGlass);

    // Front Wall (Behind default camera — visible when rotating 180°): Lab Door & Glass Partition
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 4.6, 0.14),
      trimMat
    );
    doorFrame.position.set(0, -0.3, 6.92);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 4.44, 0.08),
      cabinetDoorMat
    );
    doorLeaf.position.set(0, -0.34, 6.91);
    const doorWindow = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.5, 0.1),
      new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    );
    doorWindow.position.set(0, 0.65, 6.91);
    const doorHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 0.14),
      trimMat
    );
    doorHandle.position.set(0.68, -0.45, 6.86);
    scene.add(doorFrame, doorLeaf, doorWindow, doorHandle);

    // Side Cabinet on Front-Left Wall
    const frontCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 4.4, 1.0),
      cabinetBodyMat
    );
    frontCabinet.position.set(-4.4, -0.4, 6.45);
    const frontCabinetGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.2),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        roughness: 0.15,
        transparent: true,
        opacity: 0.32,
      })
    );
    frontCabinetGlass.rotation.y = Math.PI;
    frontCabinetGlass.position.set(-4.4, 0.5, 5.94);
    scene.add(frontCabinet, frontCabinetGlass);

    // 6. Retort Stand (Metall Shtativ) & Support Ring
    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.45,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.18,
      metalness: 0.92,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.28,
      metalness: 0.85,
    });

    const standGroup = new THREE.Group();
    const standBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.06, 1.0),
      castIronMat
    );
    standBase.position.set(-0.95, 0.03, -0.35);
    standBase.castShadow = true;
    standBase.receiveShadow = true;
    standGroup.add(standBase);

    const standRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 3.35, 20),
      chromeMat
    );
    standRod.position.set(-1.25, 1.7, -0.55);
    standRod.castShadow = true;
    standGroup.add(standRod);

    // Clamp arm holding the thermometer & ring stand
    const ringBoss = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.14),
      castIronMat
    );
    ringBoss.position.set(-1.25, 0.92, -0.55);
    standGroup.add(ringBoss);

    // Tripod + Wire Gauze Platform (at Y = 0.92)
    const platformY = 0.92;
    const tripodGroup = new THREE.Group();
    const tripodRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.028, 14, 42),
      castIronMat
    );
    tripodRing.rotation.x = Math.PI / 2;
    tripodRing.position.set(0, platformY, 0);
    tripodRing.castShadow = true;
    tripodGroup.add(tripodRing);

    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, 0.96, 12),
        castIronMat
      );
      leg.position.set(Math.cos(ang) * 0.72, platformY * 0.5, Math.sin(ang) * 0.72);
      leg.rotation.z = Math.cos(ang) * 0.12;
      leg.rotation.x = -Math.sin(ang) * 0.12;
      leg.castShadow = true;
      tripodGroup.add(leg);
    }

    const gauzeTex = createWireGauzeTexture();
    gauzeTex.anisotropy = maxAniso;
    const gauzeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.67, 0.67, 0.014, 36),
      new THREE.MeshStandardMaterial({
        map: gauzeTex,
        transparent: true,
        roughness: 0.7,
        metalness: 0.4,
      })
    );
    gauzeMesh.position.set(0, platformY + 0.022, 0);
    gauzeMesh.receiveShadow = true;
    tripodGroup.add(gauzeMesh);
    scene.add(standGroup, tripodGroup);

    // 7. Bunsen Burner (Clickable Group)
    const burnerGroup = new THREE.Group();
    burnerGroup.userData.interactive = 'burner';
    const burnerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.28, 0.08, 24),
      castIronMat
    );
    burnerBase.position.y = 0.04;
    burnerBase.castShadow = true;
    burnerGroup.add(burnerBase);

    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.16, 12),
      brassMat
    );
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(-0.18, 0.11, 0);
    burnerGroup.add(nozzle);

    const airCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.12, 20),
      brassMat
    );
    airCollar.position.y = 0.14;
    burnerGroup.add(airCollar);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.056, 0.36, 20),
      chromeMat
    );
    barrel.position.y = 0.34;
    barrel.castShadow = true;
    burnerGroup.add(barrel);

    // Flame inner & outer cones
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.38, 20, 1, true),
      outerFlameMat
    );
    outerFlame.position.y = 0.7;
    burnerGroup.add(outerFlame);

    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.22, 16),
      innerFlameMat
    );
    innerFlame.position.y = 0.62;
    burnerGroup.add(innerFlame);
    scene.add(burnerGroup);

    // 8. Ice Bath Tub (Muz hammomi — slides in when thermalMode === 'ice')
    const iceBathGroup = new THREE.Group();
    const tubOuterMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const tubMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.76, 0.62, 36, 1, true),
      tubOuterMat
    );
    tubMesh.position.y = 0.31;
    iceBathGroup.add(tubMesh);

    const tubBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.04, 36),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, transparent: true, opacity: 0.55 })
    );
    tubBase.position.y = 0.02;
    iceBathGroup.add(tubBase);

    const iceWater = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.75, 0.46, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        roughness: 0.1,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    iceWater.position.y = 0.25;
    iceBathGroup.add(iceWater);

    // 22 Ice cubes inside bath
    const iceCubeGeo = new THREE.BoxGeometry(0.14, 0.12, 0.14);
    const iceCubeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.15,
      transparent: true,
      opacity: 0.82,
    });
    const iceCubes = new THREE.InstancedMesh(iceCubeGeo, iceCubeMat, 22);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.4;
      const r = 0.55 + (i % 3) * 0.08;
      _dummy.position.set(Math.cos(a) * r, 0.15 + (i % 4) * 0.09, Math.sin(a) * r);
      _dummy.rotation.set(i * 0.5, i * 0.9, i * 0.3);
      _dummy.scale.setScalar(0.85 + (i % 3) * 0.15);
      _dummy.updateMatrix();
      iceCubes.setMatrixAt(i, _dummy.matrix);
    }
    iceCubes.instanceMatrix.needsUpdate = true;
    iceBathGroup.add(iceCubes);
    iceBathGroup.position.set(0, platformY + 0.03, 0);
    iceBathGroup.visible = false;
    scene.add(iceBathGroup);

    // 9. Active Vessel Group (Beaker / Flask / TestTube)
    const vesselRoot = new THREE.Group();
    vesselRoot.position.set(0, platformY + 0.035, 0);
    scene.add(vesselRoot);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 1.0,
      ior: 1.47,
      thickness: 0.35,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const gradTex = createGraduationTexture(250);
    gradTex.anisotropy = maxAniso;
    const gradMat = new THREE.MeshBasicMaterial({
      map: gradTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const crackTex = createCrackTexture();
    crackTex.anisotropy = maxAniso;
    const crackMat = new THREE.MeshBasicMaterial({
      map: crackTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xcceeff,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.35,
      ior: 1.33,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });

    let currentVesselType: VesselType = simRef.current.vessel;
    let vesselSpec = createVesselGeometries(currentVesselType);

    let glassMesh = new THREE.Mesh(vesselSpec.glassGeo, glassMat);
    glassMesh.renderOrder = 6;
    glassMesh.castShadow = true;

    let labelMesh = new THREE.Mesh(vesselSpec.labelGeo, gradMat);
    labelMesh.renderOrder = 7;

    let crackMesh = new THREE.Mesh(vesselSpec.labelGeo, crackMat);
    crackMesh.scale.set(1.006, 1.0, 1.006);
    crackMesh.renderOrder = 8;
    crackMesh.visible = false;

    let liquidMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(
        vesselSpec.innerRadiusTop,
        vesselSpec.innerRadiusBottom,
        1,
        40
      ),
      liquidMat
    );
    liquidMesh.renderOrder = 3;
    liquidMesh.visible = false;

    // Meniscus ring on liquid top
    const meniscusMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.05,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    let meniscusMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.0, 0.5, 40),
      meniscusMat
    );
    meniscusMesh.rotation.x = -Math.PI / 2;
    meniscusMesh.renderOrder = 4;
    meniscusMesh.visible = false;

    // Sediment / Precipitate layer at bottom of vessel
    const sedimentMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.05,
    });
    let sedimentMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(
        vesselSpec.innerRadiusBottom * 0.96,
        vesselSpec.innerRadiusBottom * 0.98,
        0.08,
        32
      ),
      sedimentMat
    );
    sedimentMesh.position.y = 0.04;
    sedimentMesh.visible = false;
    sedimentMesh.renderOrder = 2;

    vesselRoot.add(glassMesh, labelMesh, crackMesh, liquidMesh, meniscusMesh, sedimentMesh);

    const rebuildVessel = (newType: VesselType) => {
      vesselRoot.remove(glassMesh, labelMesh, crackMesh, liquidMesh, meniscusMesh, sedimentMesh);
      glassMesh.geometry.dispose();
      labelMesh.geometry.dispose();
      liquidMesh.geometry.dispose();
      sedimentMesh.geometry.dispose();

      vesselSpec = createVesselGeometries(newType);

      glassMesh = new THREE.Mesh(vesselSpec.glassGeo, glassMat);
      glassMesh.renderOrder = 6;
      glassMesh.castShadow = true;

      labelMesh = new THREE.Mesh(vesselSpec.labelGeo, gradMat);
      labelMesh.renderOrder = 7;

      crackMesh = new THREE.Mesh(vesselSpec.labelGeo, crackMat);
      crackMesh.scale.set(1.006, 1.0, 1.006);
      crackMesh.renderOrder = 8;
      crackMesh.visible = false;

      liquidMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(
          vesselSpec.innerRadiusTop,
          vesselSpec.innerRadiusBottom,
          1,
          40
        ),
        liquidMat
      );
      liquidMesh.renderOrder = 3;

      sedimentMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(
          vesselSpec.innerRadiusBottom * 0.95,
          vesselSpec.innerRadiusBottom * 0.97,
          0.08,
          32
        ),
        sedimentMat
      );
      sedimentMesh.position.y = 0.04;
      sedimentMesh.renderOrder = 2;

      vesselRoot.add(glassMesh, labelMesh, crackMesh, liquidMesh, meniscusMesh, sedimentMesh);
      currentVesselType = newType;
    };

    // 10. Instanced Particle Systems inside/around Vessel
    // A. Solid chunks (metals, powders)
    const CHUNK_COUNT = 16;
    const chunkGeo = new THREE.DodecahedronGeometry(0.055, 0);
    const chunkMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.45,
      metalness: 0.55,
    });
    const chunkInstances = new THREE.InstancedMesh(chunkGeo, chunkMat, CHUNK_COUNT);
    chunkInstances.frustumCulled = false;
    chunkInstances.renderOrder = 2;
    vesselRoot.add(chunkInstances);

    // B. Precipitate suspended particles
    const PRECIP_COUNT = 140;
    const precipGeo = new THREE.SphereGeometry(0.016, 6, 6);
    const precipMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
    });
    const precipInstances = new THREE.InstancedMesh(
      precipGeo,
      precipMat,
      PRECIP_COUNT
    );
    precipInstances.frustumCulled = false;
    precipInstances.renderOrder = 2;
    vesselRoot.add(precipInstances);

    const precipData = Array.from({ length: PRECIP_COUNT }, () => ({
      angle: Math.random() * Math.PI * 2,
      rad: Math.random() * 0.85,
      yNorm: Math.random(),
      speed: 0.3 + Math.random() * 0.6,
    }));

    // C. Rising Gas Bubbles
    const BUBBLE_COUNT = 110;
    const bubbleGeo = new THREE.SphereGeometry(0.018, 8, 8);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.05,
      transparent: true,
      opacity: 0.72,
    });
    const bubbleInstances = new THREE.InstancedMesh(
      bubbleGeo,
      bubbleMat,
      BUBBLE_COUNT
    );
    bubbleInstances.frustumCulled = false;
    bubbleInstances.renderOrder = 4;
    vesselRoot.add(bubbleInstances);

    const bubbleData = Array.from({ length: BUBBLE_COUNT }, () => ({
      angle: Math.random() * Math.PI * 2,
      rad: Math.random() * 0.75,
      y: Math.random(),
      speed: 0.5 + Math.random() * 0.9,
      scale: 0.4 + Math.random() * 0.9,
    }));

    // D. Gas / Steam / Colored Vapor Plume (NO2, I2, H2O steam)
    const PLUME_COUNT = 80;
    const plumeGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    const plumeInstances = new THREE.InstancedMesh(
      plumeGeo,
      plumeMat,
      PLUME_COUNT
    );
    plumeInstances.frustumCulled = false;
    plumeInstances.renderOrder = 8;
    vesselRoot.add(plumeInstances);

    const plumeData = Array.from({ length: PLUME_COUNT }, (_, i) => ({
      progress: i / PLUME_COUNT,
      driftX: (Math.random() - 0.5) * 0.35,
      driftZ: (Math.random() - 0.5) * 0.35,
      speed: 0.35 + Math.random() * 0.25,
    }));

    // E. Exothermic Sparks (Na + H2O, Mg combustion, Fe + S glow)
    const SPARK_COUNT = 36;
    const sparkGeo = new THREE.SphereGeometry(0.022, 6, 6);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkInstances = new THREE.InstancedMesh(
      sparkGeo,
      sparkMat,
      SPARK_COUNT
    );
    sparkInstances.frustumCulled = false;
    sparkInstances.renderOrder = 9;
    vesselRoot.add(sparkInstances);

    const sparkData = Array.from({ length: SPARK_COUNT }, () => ({
      vx: (Math.random() - 0.5) * 1.4,
      vy: 0.6 + Math.random() * 1.8,
      vz: (Math.random() - 0.5) * 1.4,
      phase: Math.random(),
    }));

    // F. Pouring Drop Animation when user adds reagent
    const POUR_COUNT = 18;
    const pourGeo = new THREE.SphereGeometry(0.026, 8, 8);
    const pourMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.2,
    });
    const pourInstances = new THREE.InstancedMesh(pourGeo, pourMat, POUR_COUNT);
    pourInstances.frustumCulled = false;
    pourInstances.renderOrder = 9;
    vesselRoot.add(pourInstances);

    // G. Combustion Fireball & Shockwave Halo inside vessel
    const flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const reactionFlameMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 18, 14),
      flameCoreMat
    );
    reactionFlameMesh.renderOrder = 10;
    reactionFlameMesh.visible = false;
    vesselRoot.add(reactionFlameMesh);

    const flameHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const reactionHaloMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.15, 18, 1, true),
      flameHaloMat
    );
    reactionHaloMesh.renderOrder = 10;
    reactionHaloMesh.visible = false;
    vesselRoot.add(reactionHaloMesh);

    // H. Shattered Borosilicate Glass Shards Physics System
    const SHARD_COUNT = 52;
    const shardGeo = new THREE.TetrahedronGeometry(0.085, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.06,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    const shardInstances = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    shardInstances.frustumCulled = false;
    shardInstances.renderOrder = 8;
    vesselRoot.add(shardInstances);

    const shardData = Array.from({ length: SHARD_COUNT }, () => ({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      sx: 0,
      sy: 0,
      sz: 0,
    }));

    let wasBroken = false;
    let shakeTime = 0;

    let lastPourId = -1;
    let pourAnimTime = 0;

    // 11. 3D Digital Thermometer Probe & LCD Readout mounted to stand
    const thermoGroup = new THREE.Group();
    const thermoClampArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 1.35, 10),
      chromeMat
    );
    thermoClampArm.rotation.z = Math.PI / 2;
    thermoClampArm.position.set(-0.62, 2.55, -0.3);
    thermoGroup.add(thermoClampArm);

    const thermoProbe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.009, 1.5, 12),
      chromeMat
    );
    thermoProbe.position.set(-0.14, 1.85, -0.08);
    thermoGroup.add(thermoProbe);

    const thermoHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.28, 0.08),
      castIronMat
    );
    thermoHead.position.set(-0.14, 2.66, -0.08);
    thermoGroup.add(thermoHead);

    const { ctx: screenCtx, tex: screenTex } = createThermometerScreenCanvas();
    screenTex.anisotropy = maxAniso;
    drawThermometerScreen(
      screenCtx,
      screenTex,
      simRef.current.temperatureC,
      simRef.current.pH
    );

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.49, 0.22),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenMesh.position.set(-0.14, 2.66, -0.036);
    thermoGroup.add(screenMesh);
    scene.add(thermoGroup);

    // 12. 3D Glass Stirring Rod (Clickable!)
    const stirPivot = new THREE.Group();
    stirPivot.position.set(0, platformY + 0.04, 0);
    const stirRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.85, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.08,
        transparent: true,
        opacity: 0.65,
      })
    );
    stirRod.position.set(0.14, 1.02, 0.06);
    stirRod.rotation.z = -0.14;
    stirRod.userData.interactive = 'stirrer';
    stirPivot.add(stirRod);
    scene.add(stirPivot);

    // 13. Raycasting for 3D equipment interaction
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const interactiveMeshes: THREE.Object3D[] = [burnerGroup, stirRod];
    let pointerDownPos = { x: 0, y: 0 };

    const getHitTarget = (e: PointerEvent): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, true);
      if (hits.length === 0) return null;
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (cur.userData?.interactive) return cur.userData.interactive;
        cur = cur.parent;
      }
      return null;
    };

    let lastMoveCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveCheck < 50) return;
      lastMoveCheck = now;
      const target = getHitTarget(e);
      if (target === 'burner') {
        renderer.domElement.style.cursor = 'pointer';
        setHoverHint("Gaz gorelkasini yoqish / o'chirish uchun bosing");
      } else if (target === 'stirrer') {
        renderer.domElement.style.cursor = 'pointer';
        setHoverHint('Eritmani aralashtirish uchun bosing');
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverHint(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // Was a drag/orbit, not a click
      const target = getHitTarget(e);
      if (target === 'burner') {
        callbacksRef.current.onToggleBurnerFrom3D();
      } else if (target === 'stirrer') {
        callbacksRef.current.onStirFrom3D();
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Pre-warm shaders if hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 14. Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 15. Animation Loop with Software-WebGL Pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let smoothedLiquidLevel = 0;
    let lastScreenUpdate = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const sim = simRef.current;

      // Vessel switching check
      if (sim.vessel !== currentVesselType) {
        rebuildVessel(sim.vessel);
      }

      // Smooth Camera Preset Transitions
      if (transitionActiveRef.current) {
        const preset = CAMERA_PRESETS[presetRef.current];
        _targetPos.set(...preset.pos);
        _targetLook.set(...preset.target);
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _targetPos.x,
          5.5,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _targetPos.y,
          5.5,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _targetPos.z,
          5.5,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _targetLook.x,
          5.5,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _targetLook.y,
          5.5,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _targetLook.z,
          5.5,
          dt
        );
        if (camera.position.distanceTo(_targetPos) < 0.02) {
          transitionActiveRef.current = false;
        }
      }
      controls.update();

      // Update Burner Flame & Ice Bath visibility
      const isBurner = sim.thermalMode === 'burner' && sim.burnerPower > 0;
      const isIce = sim.thermalMode === 'ice';
      iceBathGroup.visible = isIce;
      burnerGroup.visible = !isIce;

      if (isBurner) {
        const p = sim.burnerPower / 100;
        const flicker =
          1 + Math.sin(elapsed * 28) * 0.05 + Math.cos(elapsed * 43) * 0.04;
        outerFlameMat.opacity = 0.52 + p * 0.3;
        innerFlameMat.opacity = 0.65 + p * 0.3;

        // Low power = yellow/orange safety flame, high power = crisp roaring blue cone
        _color.set(p < 0.35 ? 0xf59e0b : 0x38bdf8);
        outerFlameMat.color.lerp(_color, 0.2);

        outerFlame.scale.set(
          (0.65 + p * 0.45) * flicker,
          (0.45 + p * 0.95) * flicker,
          (0.65 + p * 0.45) * flicker
        );
        outerFlame.position.y = 0.52 + outerFlame.scale.y * 0.16;

        innerFlame.scale.set(0.6 + p * 0.45, 0.4 + p * 0.9, 0.6 + p * 0.45);
        innerFlame.position.y = 0.52 + innerFlame.scale.y * 0.1;

        burnerGlowLight.intensity = 1.1 + p * 2.4 * flicker;
        burnerGlowLight.color.copy(outerFlameMat.color);
      } else {
        outerFlameMat.opacity = 0;
        innerFlameMat.opacity = 0;
        burnerGlowLight.intensity = 0;
      }

      // Bobbing ice cubes in Ice Bath
      if (isIce) {
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.4;
          const r = 0.56 + (i % 3) * 0.07;
          const bob = Math.sin(elapsed * 2.2 + i) * 0.015;
          _dummy.position.set(
            Math.cos(a) * r,
            0.18 + (i % 4) * 0.08 + bob,
            Math.sin(a) * r
          );
          _dummy.rotation.set(
            i * 0.5 + Math.sin(elapsed + i) * 0.1,
            i * 0.9,
            i * 0.3
          );
          _dummy.scale.setScalar(0.85 + (i % 3) * 0.15);
          _dummy.updateMatrix();
          iceCubes.setMatrixAt(i, _dummy.matrix);
        }
        iceCubes.instanceMatrix.needsUpdate = true;
      }

      // Vessel Fracture & Shatter State Transitions
      if (sim.isVesselBroken && !wasBroken) {
        wasBroken = true;
        shakeTime = 0.55;
        for (let i = 0; i < SHARD_COUNT; i++) {
          const sd = shardData[i];
          const ang = (i / SHARD_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const rStart = 0.25 + Math.random() * 0.28;
          const speed = 1.9 + Math.random() * 3.4;
          sd.x = Math.cos(ang) * rStart;
          sd.y = 0.08 + Math.random() * Math.max(0.6, vesselSpec.vesselHeight * 0.85);
          sd.z = Math.sin(ang) * rStart;
          sd.vx = Math.cos(ang) * speed;
          sd.vy = 1.2 + Math.random() * 3.2;
          sd.vz = Math.sin(ang) * speed;
          sd.rx = Math.random() * Math.PI * 2;
          sd.ry = Math.random() * Math.PI * 2;
          sd.rz = Math.random() * Math.PI * 2;
          sd.vrx = (Math.random() - 0.5) * 14;
          sd.vry = (Math.random() - 0.5) * 14;
          sd.sx = 0.45 + Math.random() * 0.75;
          sd.sy = 0.75 + Math.random() * 0.95;
          sd.sz = 0.14 + Math.random() * 0.14;
        }
      } else if (!sim.isVesselBroken && wasBroken) {
        wasBroken = false;
      }

      if (sim.isVesselBroken) {
        glassMesh.visible = false;
        labelMesh.visible = false;
        crackMesh.visible = false;
        liquidMesh.visible = false;
        meniscusMesh.visible = false;
        sedimentMesh.visible = false;
        stirPivot.visible = false;

        for (let i = 0; i < SHARD_COUNT; i++) {
          const sd = shardData[i];
          sd.vy -= 9.8 * dt;
          sd.x += sd.vx * dt;
          sd.y += sd.vy * dt;
          sd.z += sd.vz * dt;
          sd.rx += sd.vrx * dt;
          sd.ry += sd.vry * dt;

          const radial = Math.hypot(sd.x, sd.z);
          const floorY = radial < 0.67 ? -0.012 : -0.942;
          if (sd.y <= floorY) {
            sd.y = floorY;
            if (Math.abs(sd.vy) > 0.35) {
              sd.vy = -sd.vy * 0.22;
            } else {
              sd.vy = 0;
            }
            sd.vx *= 0.65;
            sd.vz *= 0.65;
            sd.vrx *= 0.45;
            sd.vry *= 0.45;
          }

          _dummy.position.set(sd.x, sd.y, sd.z);
          _dummy.rotation.set(sd.rx, sd.ry, sd.rz);
          _dummy.scale.set(sd.sx, sd.sy, sd.sz);
          _dummy.updateMatrix();
          shardInstances.setMatrixAt(i, _dummy.matrix);
        }
        shardInstances.instanceMatrix.needsUpdate = true;
      } else {
        glassMesh.visible = true;
        labelMesh.visible = true;
        stirPivot.visible = true;

        if (sim.vesselHealth < 65) {
          crackMesh.visible = true;
          crackMat.opacity = THREE.MathUtils.clamp((65 - sim.vesselHealth) / 55, 0.25, 0.96);
        } else {
          crackMesh.visible = false;
          crackMat.opacity = 0;
        }

        for (let i = 0; i < SHARD_COUNT; i++) {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          shardInstances.setMatrixAt(i, _dummy.matrix);
        }
        shardInstances.instanceMatrix.needsUpdate = true;

        // Update Liquid Level & Color
        const targetVolRatio = Math.min(1, sim.liquidVolumeMl / 260);
        smoothedLiquidLevel = THREE.MathUtils.damp(
          smoothedLiquidLevel,
          targetVolRatio,
          6,
          dt
        );

        if (smoothedLiquidLevel > 0.008) {
          const liqH = Math.max(
            0.04,
            smoothedLiquidLevel * vesselSpec.liquidMaxHeight
          );
          const topRadius =
            currentVesselType === 'flask'
              ? THREE.MathUtils.lerp(
                  vesselSpec.innerRadiusBottom,
                  vesselSpec.innerRadiusTop,
                  liqH / vesselSpec.vesselHeight
                )
              : vesselSpec.innerRadiusTop;

          liquidMesh.visible = true;
          liquidMesh.scale.set(
            topRadius / vesselSpec.innerRadiusTop,
            liqH,
            1
          );
          // Better radial match for conical flask: update top/bottom scale uniformly on cone approximation
          if (currentVesselType === 'flask') {
            const frac = liqH / vesselSpec.liquidMaxHeight;
            const avgScale = 1 - frac * 0.32;
            liquidMesh.scale.set(avgScale, liqH, avgScale);
          } else {
            liquidMesh.scale.set(1, liqH, 1);
          }

          const rippleY =
            sim.stirTimer > 0 || sim.gasEvolutionRate > 0.02 || sim.boilingRate > 0.01
              ? Math.sin(elapsed * 12) * 0.008
              : 0;
          liquidMesh.position.y = liqH * 0.5 + 0.025 + rippleY;

          _color.set(sim.liquidColorHex);
          liquidMat.color.lerp(_color, 0.12);
          liquidMat.opacity = THREE.MathUtils.damp(
            liquidMat.opacity,
            sim.liquidOpacity,
            6,
            dt
          );

          meniscusMesh.visible = true;
          meniscusMesh.position.y = liqH + 0.026 + rippleY;
          const menScale =
            currentVesselType === 'flask'
              ? (vesselSpec.innerRadiusBottom * (1 - (liqH / vesselSpec.liquidMaxHeight) * 0.52)) / 0.5
              : vesselSpec.innerRadiusTop / 0.5;
          meniscusMesh.scale.set(menScale, menScale, 1);
          meniscusMat.color.copy(liquidMat.color).offsetHSL(0, 0, 0.12);
        } else {
          liquidMesh.visible = false;
          meniscusMesh.visible = false;
        }

        // Sediment Layer (Precipitate)
        if (sim.precipitateGrams > 0.05) {
          sedimentMesh.visible = true;
          const sedH = Math.min(0.24, 0.02 + sim.precipitateGrams * 0.005);
          sedimentMesh.scale.set(1, sedH / 0.08, 1);
          sedimentMesh.position.y = sedH * 0.5 + 0.015;
          _color.set(sim.precipitateColorHex);
          sedimentMat.color.lerp(_color, 0.15);
        } else {
          sedimentMesh.visible = false;
        }
      }

      // Solid Metal / Powder Chunks
      const activeChunks =
        sim.solidChunkGrams > 0.05
          ? Math.min(CHUNK_COUNT, Math.ceil(sim.solidChunkGrams * 0.9))
          : 0;
      _color.set(sim.solidChunkColorHex);
      chunkMat.color.lerp(_color, 0.18);
      const isAlkaliFizzing =
        (sim.moles['Na'] || 0) > 0.001 && (sim.moles['H2O'] || 0) > 0.05;

      for (let i = 0; i < CHUNK_COUNT; i++) {
        if (i < activeChunks) {
          const ang = i * 2.39996;
          const r = ((i % 4) + 0.5) * (vesselSpec.innerRadiusBottom * 0.18);
          let cy = 0.055 + (i % 2) * 0.02;
          let cx = Math.cos(ang) * r;
          let cz = Math.sin(ang) * r;

          // Sodium darts across water surface!
          if (isAlkaliFizzing && smoothedLiquidLevel > 0.05) {
            const surfY = smoothedLiquidLevel * vesselSpec.liquidMaxHeight + 0.02;
            cy = surfY;
            cx = Math.sin(elapsed * 4.5 + i) * vesselSpec.innerRadiusBottom * 0.45;
            cz = Math.cos(elapsed * 5.2 + i * 2) * vesselSpec.innerRadiusBottom * 0.45;
          }

          _dummy.position.set(cx, cy, cz);
          _dummy.rotation.set(i + elapsed * 0.2, i * 1.4, 0);
          _dummy.scale.setScalar(
            Math.min(1.4, 0.65 + (sim.solidChunkGrams / 25) * 0.5)
          );
        } else {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
        }
        _dummy.updateMatrix();
        chunkInstances.setMatrixAt(i, _dummy.matrix);
      }
      chunkInstances.instanceMatrix.needsUpdate = true;

      // Suspended Precipitate Particles
      const activePrecip =
        sim.precipitateGrams > 0.05 && smoothedLiquidLevel > 0.05
          ? Math.min(PRECIP_COUNT, Math.ceil(sim.precipitateGrams * 8))
          : 0;
      _color.set(sim.precipitateColorHex);
      precipMat.color.lerp(_color, 0.15);

      const liqMaxY = Math.max(0.1, smoothedLiquidLevel * vesselSpec.liquidMaxHeight);
      const swirlBoost = sim.stirTimer > 0 ? 3.5 : 0.6;
      for (let i = 0; i < PRECIP_COUNT; i++) {
        if (i < activePrecip) {
          const pd = precipData[i];
          pd.angle += dt * pd.speed * swirlBoost;
          // Settle down if not stirred
          pd.yNorm =
            sim.stirTimer > 0
              ? (pd.yNorm + dt * 0.35) % 1
              : Math.max(0.03, pd.yNorm - dt * 0.06);
          if (pd.yNorm <= 0.04 && Math.random() < 0.01) pd.yNorm = 0.75;
          const rMax = vesselSpec.innerRadiusBottom * 0.78;
          _dummy.position.set(
            Math.cos(pd.angle) * pd.rad * rMax,
            0.03 + pd.yNorm * liqMaxY * 0.9,
            Math.sin(pd.angle) * pd.rad * rMax
          );
          _dummy.scale.setScalar(1);
        } else {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
        }
        _dummy.updateMatrix();
        precipInstances.setMatrixAt(i, _dummy.matrix);
      }
      precipInstances.instanceMatrix.needsUpdate = true;

      // Rising Gas Bubbles (inside liquid)
      const totalBubbleRate = sim.gasEvolutionRate + sim.boilingRate;
      const activeBubbles =
        smoothedLiquidLevel > 0.04 && totalBubbleRate > 0.002
          ? Math.min(BUBBLE_COUNT, Math.ceil(totalBubbleRate * 320))
          : 0;

      for (let i = 0; i < BUBBLE_COUNT; i++) {
        if (i < activeBubbles) {
          const bd = bubbleData[i];
          bd.y += dt * bd.speed * (1.1 + Math.min(3, totalBubbleRate * 10));
          if (bd.y > 1) {
            bd.y = 0;
            bd.angle = Math.random() * Math.PI * 2;
            bd.rad = Math.random() * 0.78;
          }
          const rMax = vesselSpec.innerRadiusBottom * 0.72;
          _dummy.position.set(
            Math.cos(bd.angle) * bd.rad * rMax,
            0.04 + bd.y * liqMaxY,
            Math.sin(bd.angle) * bd.rad * rMax
          );
          _dummy.scale.setScalar(bd.scale);
        } else {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
        }
        _dummy.updateMatrix();
        bubbleInstances.setMatrixAt(i, _dummy.matrix);
      }
      bubbleInstances.instanceMatrix.needsUpdate = true;

      // Gas / Vapor / Steam Plume rising above vessel
      const activePlume =
        totalBubbleRate > 0.005 || sim.sublimationRate > 0.001
          ? Math.min(
              PLUME_COUNT,
              Math.ceil((totalBubbleRate + sim.sublimationRate * 2) * 260)
            )
          : 0;
      _color.set(sim.gasPlumeColorHex);
      plumeMat.color.lerp(_color, 0.15);
      plumeMat.opacity = activePlume > 0 ? 0.28 : 0;

      for (let i = 0; i < PLUME_COUNT; i++) {
        if (i < activePlume) {
          const pd = plumeData[i];
          pd.progress = (pd.progress + dt * pd.speed) % 1;
          const p = pd.progress;
          const spread = p * 0.55;
          _dummy.position.set(
            pd.driftX * spread + Math.sin(elapsed * 2 + i) * 0.04,
            vesselSpec.neckY - 0.15 + p * 1.65,
            pd.driftZ * spread
          );
          const s = (0.45 + p * 1.45) * (1 - p * 0.35);
          _dummy.scale.setScalar(s);
        } else {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
        }
        _dummy.updateMatrix();
        plumeInstances.setMatrixAt(i, _dummy.matrix);
      }
      plumeInstances.instanceMatrix.needsUpdate = true;

      // Exothermic Sparks / Combustion Fireball / Explosion Flash
      const flashIntensity = Math.max(sim.sparkIntensity, sim.explosionFlash);
      if (sim.explosionFlash > 0.35) {
        shakeTime = Math.max(shakeTime, 0.35);
      }

      if (flashIntensity > 0.04) {
        _color.set(sim.sparkColor);
        sparkMat.color.copy(_color);
        flameHaloMat.color.copy(_color);
        sparkGlowLight.color.copy(_color);
        sparkGlowLight.intensity =
          flashIntensity * (3.5 + sim.explosionFlash * 8.0 + Math.sin(elapsed * 42) * 1.4);

        const baseSparkY =
          !sim.isVesselBroken && smoothedLiquidLevel > 0.05
            ? smoothedLiquidLevel * vesselSpec.liquidMaxHeight + 0.05
            : 0.18;

        // Fireball core & upward flame plume
        const flameFlicker = 1 + Math.sin(elapsed * 38) * 0.14;
        const blastScale = 0.45 + flashIntensity * 1.35 + sim.explosionFlash * 1.25;
        reactionFlameMesh.visible = true;
        reactionFlameMesh.position.set(0, baseSparkY + 0.14, 0);
        reactionFlameMesh.scale.setScalar(blastScale * flameFlicker);
        flameCoreMat.color.copy(_color).lerp(new THREE.Color(0xffffff), 0.55);
        flameCoreMat.opacity = Math.min(0.95, flashIntensity * 0.92);

        reactionHaloMesh.visible = true;
        reactionHaloMesh.position.set(0, baseSparkY + 0.55 * blastScale, 0);
        reactionHaloMesh.scale.set(
          blastScale * 0.95 * flameFlicker,
          blastScale * 1.15 * flameFlicker,
          blastScale * 0.95 * flameFlicker
        );
        flameHaloMat.opacity = Math.min(0.75, flashIntensity * 0.65);

        const activeSparks = Math.ceil(Math.min(1, flashIntensity) * SPARK_COUNT);
        for (let i = 0; i < SPARK_COUNT; i++) {
          if (i < activeSparks) {
            const sd = sparkData[i];
            sd.phase = (sd.phase + dt * 3.1) % 1;
            const t = sd.phase;
            const spread = 0.45 + sim.explosionFlash * 0.85;
            _dummy.position.set(
              sd.vx * t * spread,
              baseSparkY + sd.vy * t * (0.55 + sim.explosionFlash * 0.8) - 1.5 * t * t * 0.4,
              sd.vz * t * spread
            );
            _dummy.scale.setScalar((1 - t) * (1.1 + sim.explosionFlash * 0.9));
          } else {
            _dummy.position.set(0, -10, 0);
            _dummy.scale.setScalar(0);
          }
          _dummy.updateMatrix();
          sparkInstances.setMatrixAt(i, _dummy.matrix);
        }
      } else {
        sparkGlowLight.intensity = 0;
        reactionFlameMesh.visible = false;
        reactionHaloMesh.visible = false;
        flameCoreMat.opacity = 0;
        flameHaloMat.opacity = 0;
        for (let i = 0; i < SPARK_COUNT; i++) {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          sparkInstances.setMatrixAt(i, _dummy.matrix);
        }
      }
      sparkInstances.instanceMatrix.needsUpdate = true;

      // Pouring Drop Animation
      if (sim.lastPourEvent && sim.lastPourEvent.id !== lastPourId) {
        lastPourId = sim.lastPourEvent.id;
        pourAnimTime = 0.65;
        pourMat.color.set(sim.lastPourEvent.color);
      }
      if (pourAnimTime > 0) {
        pourAnimTime = Math.max(0, pourAnimTime - dt);
        const t = 1 - pourAnimTime / 0.65;
        for (let i = 0; i < POUR_COUNT; i++) {
          const offset = i * 0.04;
          const pt = THREE.MathUtils.clamp((t - offset) * 1.7, 0, 1);
          if (pt > 0 && pt < 1) {
            _dummy.position.set(
              Math.sin(i * 1.7) * 0.05,
              THREE.MathUtils.lerp(vesselSpec.neckY + 0.85, 0.25, pt * pt),
              Math.cos(i * 2.1) * 0.05
            );
            _dummy.scale.setScalar(0.85);
          } else {
            _dummy.position.set(0, -10, 0);
            _dummy.scale.setScalar(0);
          }
          _dummy.updateMatrix();
          pourInstances.setMatrixAt(i, _dummy.matrix);
        }
        pourInstances.instanceMatrix.needsUpdate = true;
      } else {
        for (let i = 0; i < POUR_COUNT; i++) {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          pourInstances.setMatrixAt(i, _dummy.matrix);
        }
        pourInstances.instanceMatrix.needsUpdate = true;
      }

      // Stirring Rod Rotation
      if (sim.stirTimer > 0) {
        stirPivot.rotation.y += dt * 9.5;
      } else {
        stirPivot.rotation.y = THREE.MathUtils.damp(
          stirPivot.rotation.y,
          0,
          4,
          dt
        );
      }

      // Update 3D Digital Thermometer LCD ~5 times/sec
      if (elapsed - lastScreenUpdate > 0.2) {
        lastScreenUpdate = elapsed;
        drawThermometerScreen(screenCtx, screenTex, sim.temperatureC, sim.pH);
      }

      let shakeX = 0;
      let shakeY = 0;
      let shakeZ = 0;
      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        const amp = shakeTime * 0.14;
        shakeX = Math.sin(elapsed * 73) * amp;
        shakeY = Math.cos(elapsed * 89) * amp * 0.8;
        shakeZ = Math.sin(elapsed * 61) * amp;
        camera.position.x += shakeX;
        camera.position.y += shakeY;
        camera.position.z += shakeZ;
      }

      renderer.render(scene, camera);

      if (shakeX !== 0 || shakeY !== 0 || shakeZ !== 0) {
        camera.position.x -= shakeX;
        camera.position.y -= shakeY;
        camera.position.z -= shakeZ;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      controls.dispose();
      benchTex.dispose();
      wallTex.dispose();
      floorTex.dispose();
      periodicTex.dispose();
      whiteboardTex.dispose();
      gauzeTex.dispose();
      gradTex.dispose();
      crackTex.dispose();
      screenTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-kimyolab-reagent')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDragOver) setIsDragOver(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const raw = e.dataTransfer.getData('application/x-kimyolab-reagent');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { speciesId: string; moles: number };
      if (parsed.speciesId && parsed.moles > 0) {
        onDropReagent(parsed.speciesId, parsed.moles);
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-slate-950"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Dedicated Three.js Canvas Mount (isolated from React HUD siblings) */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Drag-and-drop highlight ring */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-4 border-2 border-dashed border-cyan-400 rounded-xl bg-cyan-500/10 flex items-center justify-center z-20">
          <div className="px-4 py-2 bg-slate-900/95 border border-cyan-500 rounded-lg text-sm font-semibold text-cyan-200">
            Idishga qo&apos;shish uchun qo&apos;yib yuboring
          </div>
        </div>
      )}

      {/* 3D Interactive Hover Tooltip */}
      {hoverHint && !isDragOver && (
        <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900/90 border border-slate-700 rounded-md text-xs text-slate-200 z-20 whitespace-nowrap">
          {hoverHint}
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center gap-2 text-center p-6 z-30">
          <p className="text-sm font-semibold text-slate-100">
            3D grafik konteksti vaqtincha to&apos;xtatildi
          </p>
          <p className="text-xs text-slate-400">
            Sahifani yangilang yoki brauzer GPU tezlashuvini tekshiring.
          </p>
        </div>
      )}
    </div>
  );
};
