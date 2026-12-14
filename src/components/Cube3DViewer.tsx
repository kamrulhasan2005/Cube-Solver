import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CubeSize, CubeState, EditableCubeState, FaceName } from '../types/cube';
import { COLOR_META, FACES, getStickerCoords, parseMove } from '../engine/cubeState';
import { PendingAnimation } from '../store/useAppStore';

const EMPTY_STICKER_HEX = '#475569';

interface Cube3DViewerProps {
  size: CubeSize;
  state: CubeState | EditableCubeState;
  pendingAnimation?: PendingAnimation | null;
  animationSpeed?: number;
  highlightFace?: FaceName | null;
  autoRotate?: boolean;
  interactivePaint?: boolean;
  enableSwipeTurns?: boolean;
  onStickerClick?: (face: FaceName, index: number) => void;
  onSwipeMove?: (notation: string) => void;
  onAnimationComplete?: () => void;
  className?: string;
}

function createRoundedSquareShape(side: number, radius: number): THREE.Shape {
  const s = side / 2;
  const r = Math.min(radius, s * 0.35);
  const shape = new THREE.Shape();
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);
  return shape;
}

function layerToMoveNotation(
  axis: 'x' | 'y' | 'z',
  direction: 1 | -1,
  layerVal: number,
  size: CubeSize
): string | null {
  const k = Math.round((layerVal + (size - 1)) / 2);
  if (k < 0 || k >= size) return null;

  const posFace = axis === 'x' ? 'R' : axis === 'y' ? 'U' : 'F';
  const negFace = axis === 'x' ? 'L' : axis === 'y' ? 'D' : 'B';

  if (k === size - 1) {
    return direction === -1 ? posFace : `${posFace}'`;
  }
  if (k === 0) {
    return direction === 1 ? negFace : `${negFace}'`;
  }
  if (size % 2 === 1 && k === Math.floor(size / 2)) {
    const sliceName = axis === 'x' ? 'M' : axis === 'y' ? 'E' : 'S';
    const cwDir: 1 | -1 = axis === 'z' ? -1 : 1;
    return direction === cwDir ? sliceName : `${sliceName}'`;
  }
  if (k > size / 2) {
    const sliceNum = size - k;
    const base = `${sliceNum}${posFace}`;
    return direction === -1 ? base : `${base}'`;
  } else {
    const sliceNum = k + 1;
    const base = `${sliceNum}${negFace}`;
    return direction === 1 ? base : `${base}'`;
  }
}

interface CubieRecord {
  group: THREE.Group;
  ix: number;
  iy: number;
  iz: number;
}

export const Cube3DViewer: React.FC<Cube3DViewerProps> = ({
  size,
  state,
  pendingAnimation = null,
  animationSpeed = 1.2,
  highlightFace = null,
  autoRotate = false,
  interactivePaint = false,
  enableSwipeTurns = false,
  onStickerClick,
  onSwipeMove,
  onAnimationComplete,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<{ face: FaceName; index: number } | null>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cubeRootRef = useRef<THREE.Group | null>(null);
  const cubiesRef = useRef<CubieRecord[]>([]);
  const stickerMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const hoveredMeshRef = useRef<THREE.Mesh | null>(null);
  const highlightRingRef = useRef<THREE.Mesh | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const speedRef = useRef(animationSpeed);
  speedRef.current = animationSpeed;
  const onStickerClickRef = useRef(onStickerClick);
  onStickerClickRef.current = onStickerClick;
  const interactivePaintRef = useRef(interactivePaint);
  interactivePaintRef.current = interactivePaint;
  const enableSwipeRef = useRef(enableSwipeTurns);
  enableSwipeRef.current = enableSwipeTurns;
  const onSwipeMoveRef = useRef(onSwipeMove);
  onSwipeMoveRef.current = onSwipeMove;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const onAnimDoneRef = useRef(onAnimationComplete);
  onAnimDoneRef.current = onAnimationComplete;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const activeAnimRef = useRef<{
    pivot: THREE.Group;
    cubies: CubieRecord[];
    axis: 'x' | 'y' | 'z';
    targetAngle: number;
    startTime: number;
    durationMs: number;
  } | null>(null);

  const lastAnimIdRef = useRef<number>(0);
  const cubieStepRef = useRef<number>(1);

  const syncColorsFromState = (cubeState: CubeState | EditableCubeState) => {
    for (const [key, mesh] of stickerMeshesRef.current.entries()) {
      const [face, idxStr] = key.split(':') as [FaceName, string];
      const idx = parseInt(idxStr, 10);
      const colorCode = cubeState[face]?.[idx];
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      if (colorCode === null || colorCode === undefined) {
        mat.color.set(EMPTY_STICKER_HEX);
      } else {
        mat.color.set(COLOR_META[colorCode].hex);
      }
    }
  };

  const flushActiveAnimation = () => {
    const anim = activeAnimRef.current;
    const root = cubeRootRef.current;
    if (!anim || !root) return;
    for (const c of anim.cubies) {
      root.attach(c.group);
      c.group.position.set(
        c.ix * (cubieStepRef.current / 2),
        c.iy * (cubieStepRef.current / 2),
        c.iz * (cubieStepRef.current / 2)
      );
      c.group.rotation.set(0, 0, 0);
      c.group.updateMatrix();
    }
    root.remove(anim.pivot);
    activeAnimRef.current = null;
    syncColorsFromState(stateRef.current);
  };

  // Helper: rotate camera freely 360° around origin using screen-aligned quaternions (zero gimbal/polar lock!)
  const orbitCameraByDelta = (dx: number, dy: number) => {
    const cam = cameraRef.current;
    if (!cam) return;
    const rotScale = 0.0065;
    const origin = new THREE.Vector3(0, 0, 0);
    const forward = new THREE.Vector3().subVectors(origin, cam.position).normalize();
    const right = new THREE.Vector3().crossVectors(forward, cam.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const qYaw = new THREE.Quaternion().setFromAxisAngle(up, -dx * rotScale);
    const qPitch = new THREE.Quaternion().setFromAxisAngle(right, -dy * rotScale);
    const q = new THREE.Quaternion().multiplyQuaternions(qYaw, qPitch);

    cam.position.applyQuaternion(q);
    cam.up.applyQuaternion(q).normalize();

    // Keep camera.up strictly orthogonal to forward to avoid floating-point drift
    const newForward = new THREE.Vector3().subVectors(origin, cam.position).normalize();
    const newRight = new THREE.Vector3().crossVectors(newForward, cam.up).normalize();
    cam.up.crossVectors(newRight, newForward).normalize();
    cam.lookAt(origin);
  };

  // 1. Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(4.5, 3.8, 5.4);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(6, 9, 7);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.75);
    fillLight.position.set(-7, -4, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.7);
    rimLight.position.set(-4, 6, -8);
    scene.add(rimLight);

    const cubeRoot = new THREE.Group();
    scene.add(cubeRoot);
    cubeRootRef.current = cubeRoot;

    // Outer face highlight ring
    const frameGeo = new THREE.RingGeometry(2.12, 2.24, 4);
    frameGeo.rotateZ(Math.PI / 4);
    const frameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const highlightMesh = new THREE.Mesh(frameGeo, frameMat);
    highlightMesh.visible = false;
    scene.add(highlightMesh);
    highlightRingRef.current = highlightMesh;

    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0, time: 0 };

    // Track active pointers for 1-finger orbit/swipe AND 2-finger pinch zoom
    const activePointers = new Map<number, { x: number; y: number }>();
    let prevPinchDist: number | null = null;
    let isOrbitDragging = false;
    let lastOrbitX = 0;
    let lastOrbitY = 0;
    const inertia = { vx: 0, vy: 0 };

    let activeSwipe: {
      startX: number;
      startY: number;
      point: THREE.Vector3;
      nx: number;
      ny: number;
      nz: number;
      ix: number;
      iy: number;
      iz: number;
      triggered: boolean;
    } | null = null;

    const pickStickerAtEvent = (
      e: PointerEvent
    ): {
      face: FaceName;
      index: number;
      point: THREE.Vector3;
      nx: number;
      ny: number;
      nz: number;
      ix: number;
      iy: number;
      iz: number;
    } | null => {
      const root = cubeRootRef.current;
      if (!root) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(root.children, true);
      for (const hit of hits) {
        const data = hit.object.userData as {
          face?: FaceName;
          index?: number;
          nx?: number;
          ny?: number;
          nz?: number;
          ix?: number;
          iy?: number;
          iz?: number;
        };
        if (data.face !== undefined && data.index !== undefined) {
          return {
            face: data.face,
            index: data.index,
            point: hit.point.clone(),
            nx: data.nx ?? 0,
            ny: data.ny ?? 0,
            nz: data.nz ?? 0,
            ix: data.ix ?? 0,
            iy: data.iy ?? 0,
            iz: data.iz ?? 0,
          };
        }
        break;
      }
      return null;
    };

    const projectVec2 = (worldPt: THREE.Vector3) => {
      const v = worldPt.clone().project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return new THREE.Vector2(
        ((v.x + 1) / 2) * rect.width,
        ((-v.y + 1) / 2) * rect.height
      );
    };

    const clearHoverGlow = () => {
      if (hoveredMeshRef.current) {
        const mat = hoveredMeshRef.current.material as THREE.MeshPhysicalMaterial;
        mat.emissive.setHex(0x000000);
        hoveredMeshRef.current = null;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        isOrbitDragging = false;
        activeSwipe = null;
        return;
      }

      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
      pointerDownPos.time = performance.now();
      inertia.vx = 0;
      inertia.vy = 0;

      if (enableSwipeRef.current && e.button === 0) {
        const picked = pickStickerAtEvent(e);
        if (picked) {
          activeSwipe = {
            startX: e.clientX,
            startY: e.clientY,
            point: picked.point,
            nx: picked.nx,
            ny: picked.ny,
            nz: picked.nz,
            ix: picked.ix,
            iy: picked.iy,
            iz: picked.iz,
            triggered: false,
          };
          return;
        }
      }

      isOrbitDragging = true;
      lastOrbitX = e.clientX;
      lastOrbitY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // 2-finger pinch zoom
      if (activePointers.size === 2 && prevPinchDist !== null) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const delta = prevPinchDist - dist;
        prevPinchDist = dist;
        const len = camera.position.length();
        const nextLen = Math.max(4.2, Math.min(12, len + delta * 0.02));
        camera.position.setLength(nextLen);
        return;
      }

      // Layer swipe in Play Mode
      if (activeSwipe && !activeSwipe.triggered && enableSwipeRef.current) {
        const dx = e.clientX - activeSwipe.startX;
        const dy = e.clientY - activeSwipe.startY;
        if (Math.hypot(dx, dy) >= 20) {
          activeSwipe.triggered = true;
          const { nx, ny, nz, ix, iy, iz, point } = activeSwipe;
          const uAxis = nx !== 0 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
          const vAxis = nz !== 0 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);

          const p0 = projectVec2(point);
          const su = projectVec2(point.clone().add(uAxis)).sub(p0).normalize();
          const sv = projectVec2(point.clone().add(vAxis)).sub(p0).normalize();
          const swipe2D = new THREE.Vector2(dx, dy).normalize();

          const dotU = swipe2D.dot(su);
          const dotV = swipe2D.dot(sv);

          const dirVec =
            Math.abs(dotU) >= Math.abs(dotV)
              ? uAxis.clone().multiplyScalar(dotU >= 0 ? 1 : -1)
              : vAxis.clone().multiplyScalar(dotV >= 0 ? 1 : -1);

          const normalVec = new THREE.Vector3(nx, ny, nz);
          const rotVec = normalVec.clone().cross(dirVec);

          let axis: 'x' | 'y' | 'z' = 'x';
          let dirSign: 1 | -1 = 1;
          let layerVal = ix;
          if (Math.abs(rotVec.x) > 0.5) {
            axis = 'x';
            dirSign = rotVec.x > 0 ? 1 : -1;
            layerVal = ix;
          } else if (Math.abs(rotVec.y) > 0.5) {
            axis = 'y';
            dirSign = rotVec.y > 0 ? 1 : -1;
            layerVal = iy;
          } else if (Math.abs(rotVec.z) > 0.5) {
            axis = 'z';
            dirSign = rotVec.z > 0 ? 1 : -1;
            layerVal = iz;
          }

          const notation = layerToMoveNotation(axis, dirSign, layerVal, sizeRef.current);
          if (notation) {
            onSwipeMoveRef.current?.(notation);
          }
        }
        return;
      }

      // Free 360° Quaternion Camera Orbit
      if (isOrbitDragging) {
        const dx = e.clientX - lastOrbitX;
        const dy = e.clientY - lastOrbitY;
        lastOrbitX = e.clientX;
        lastOrbitY = e.clientY;
        orbitCameraByDelta(dx, dy);
        inertia.vx = dx;
        inertia.vy = dy;
        return;
      }

      // Hover glow when idle
      if ((!interactivePaintRef.current && !enableSwipeRef.current) || activeAnimRef.current) {
        clearHoverGlow();
        setHoveredTarget(null);
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      const picked = pickStickerAtEvent(e);
      if (picked) {
        const key = `${picked.face}:${picked.index}`;
        const stickerMesh = stickerMeshesRef.current.get(key) ?? null;
        if (hoveredMeshRef.current !== stickerMesh) {
          clearHoverGlow();
          if (stickerMesh) {
            const mat = stickerMesh.material as THREE.MeshPhysicalMaterial;
            mat.emissive.setHex(0x334155);
            hoveredMeshRef.current = stickerMesh;
          }
        }
        setHoveredTarget(picked);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        clearHoverGlow();
        setHoveredTarget(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const endPointer = (e: PointerEvent, allowClick: boolean) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) prevPinchDist = null;
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (activeSwipe) {
        activeSwipe = null;
      }
      if (isOrbitDragging) {
        isOrbitDragging = false;
        renderer.domElement.style.cursor = 'grab';
      }

      if (allowClick && interactivePaintRef.current && onStickerClickRef.current) {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        const elapsed = performance.now() - pointerDownPos.time;
        if (dist <= 12 && elapsed <= 450) {
          const picked = pickStickerAtEvent(e);
          if (picked) {
            onStickerClickRef.current(picked.face, picked.index);
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => endPointer(e, true);
    const onPointerCancel = (e: PointerEvent) => endPointer(e, false);
    const onPointerLeave = () => {
      clearHoverGlow();
      setHoveredTarget(null);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const len = camera.position.length();
      const nextLen = Math.max(4.2, Math.min(12, len + e.deltaY * 0.004));
      camera.position.setLength(nextLen);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerCancel);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onContextMenu);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      const anim = activeAnimRef.current;
      if (anim && cubeRootRef.current) {
        const elapsed = now - anim.startTime;
        const t = Math.min(1, elapsed / anim.durationMs);
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        anim.pivot.rotation[anim.axis] = anim.targetAngle * eased;

        if (t >= 1) {
          flushActiveAnimation();
          onAnimDoneRef.current?.();
        }
      } else {
        if (!isOrbitDragging && (Math.abs(inertia.vx) > 0.1 || Math.abs(inertia.vy) > 0.1)) {
          orbitCameraByDelta(inertia.vx, inertia.vy);
          inertia.vx *= 0.88;
          inertia.vy *= 0.88;
        }
        if (autoRotateRef.current && cubeRootRef.current) {
          cubeRootRef.current.rotation.y += 0.0045;
        }
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerCancel);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onContextMenu);
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // 2. Rebuild cubelet geometry whenever `size` changes
  useEffect(() => {
    const root = cubeRootRef.current;
    if (!root) return;

    flushActiveAnimation();
    hoveredMeshRef.current = null;
    while (root.children.length > 0) {
      root.remove(root.children[0]);
    }
    cubiesRef.current = [];
    stickerMeshesRef.current.clear();

    const totalExtent = 2.95;
    const step = totalExtent / size;
    cubieStepRef.current = step;
    const cubieSize = step * 0.945;
    const stickerSize = cubieSize * 0.84;

    const bodyGeo = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.15,
    });

    const stickerShape = createRoundedSquareShape(stickerSize, stickerSize * 0.14);
    const stickerGeo = new THREE.ShapeGeometry(stickerShape);
    const hitGeo = new THREE.PlaneGeometry(cubieSize * 0.98, cubieSize * 0.98);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    const coords = getStickerCoords(size);
    const coordMap = new Map<string, typeof coords>();
    const max = size - 1;

    for (const c of coords) {
      const k = `${c.x},${c.y},${c.z}`;
      const list = coordMap.get(k) ?? [];
      list.push(c);
      coordMap.set(k, list);
    }

    const halfStep = step / 2;
    const stickerOffset = cubieSize / 2 + 0.004;
    const hitOffset = cubieSize / 2 + 0.008;

    for (let ix = -max; ix <= max; ix += 2) {
      for (let iy = -max; iy <= max; iy += 2) {
        for (let iz = -max; iz <= max; iz += 2) {
          if (Math.abs(ix) !== max && Math.abs(iy) !== max && Math.abs(iz) !== max) continue;

          const group = new THREE.Group();
          group.position.set(ix * halfStep, iy * halfStep, iz * halfStep);

          const body = new THREE.Mesh(bodyGeo, bodyMat);
          group.add(body);

          const stickers = coordMap.get(`${ix},${iy},${iz}`) ?? [];
          for (const st of stickers) {
            const rawCode = stateRef.current[st.face]?.[st.index];
            const colorHex = rawCode ? COLOR_META[rawCode].hex : EMPTY_STICKER_HEX;
            const mat = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(colorHex),
              roughness: 0.18,
              metalness: 0.04,
              clearcoat: 0.65,
              clearcoatRoughness: 0.15,
            });
            const stickerMesh = new THREE.Mesh(stickerGeo, mat);
            stickerMesh.position.set(
              st.nx * stickerOffset,
              st.ny * stickerOffset,
              st.nz * stickerOffset
            );

            const hitMesh = new THREE.Mesh(hitGeo, hitMat);
            hitMesh.position.set(st.nx * hitOffset, st.ny * hitOffset, st.nz * hitOffset);

            const orientMesh = (m: THREE.Mesh) => {
              if (st.nx === 1) m.rotation.y = Math.PI / 2;
              else if (st.nx === -1) m.rotation.y = -Math.PI / 2;
              else if (st.ny === 1) m.rotation.x = -Math.PI / 2;
              else if (st.ny === -1) m.rotation.x = Math.PI / 2;
              else if (st.nz === -1) m.rotation.y = Math.PI;
            };
            orientMesh(stickerMesh);
            orientMesh(hitMesh);

            stickerMesh.userData = {
              face: st.face,
              index: st.index,
              nx: st.nx,
              ny: st.ny,
              nz: st.nz,
              ix,
              iy,
              iz,
            };
            hitMesh.userData = {
              face: st.face,
              index: st.index,
              nx: st.nx,
              ny: st.ny,
              nz: st.nz,
              ix,
              iy,
              iz,
              isHitTarget: true,
            };
            group.add(stickerMesh);
            group.add(hitMesh);
            stickerMeshesRef.current.set(`${st.face}:${st.index}`, stickerMesh);
          }

          root.add(group);
          cubiesRef.current.push({ group, ix, iy, iz });
        }
      }
    }
  }, [size]);

  // 3. Handle incoming state changes & pending animations
  useEffect(() => {
    const root = cubeRootRef.current;
    if (!root) return;

    if (pendingAnimation && pendingAnimation.id !== lastAnimIdRef.current) {
      lastAnimIdRef.current = pendingAnimation.id;
      const parsed = parseMove(pendingAnimation.notation, size);
      if (parsed) {
        flushActiveAnimation();

        const layerSet = new Set(parsed.layers);
        const movingCubies = cubiesRef.current.filter((c) => {
          const val = parsed.axis === 'x' ? c.ix : parsed.axis === 'y' ? c.iy : c.iz;
          return layerSet.has(val);
        });

        const pivot = new THREE.Group();
        root.add(pivot);
        for (const c of movingCubies) {
          pivot.attach(c.group);
        }

        const baseMs = parsed.turns === 2 ? 780 : 540;
        activeAnimRef.current = {
          pivot,
          cubies: movingCubies,
          axis: parsed.axis,
          targetAngle: parsed.direction * parsed.turns * (Math.PI / 2),
          startTime: performance.now(),
          durationMs: Math.max(120, baseMs / Math.max(0.25, speedRef.current)),
        };
        return;
      }
    }

    if (!pendingAnimation) {
      flushActiveAnimation();
      syncColorsFromState(state);
    } else if (!activeAnimRef.current) {
      syncColorsFromState(state);
    }
  }, [state, pendingAnimation, size]);

  // 4. Update highlight ring position
  useEffect(() => {
    const ring = highlightRingRef.current;
    if (!ring) return;
    if (!highlightFace) {
      ring.visible = false;
      return;
    }

    ring.visible = true;
    const dist = 1.56;
    ring.rotation.set(0, 0, 0);
    switch (highlightFace) {
      case 'U':
        ring.position.set(0, dist, 0);
        ring.rotation.x = Math.PI / 2;
        break;
      case 'D':
        ring.position.set(0, -dist, 0);
        ring.rotation.x = Math.PI / 2;
        break;
      case 'F':
        ring.position.set(0, 0, dist);
        break;
      case 'B':
        ring.position.set(0, 0, -dist);
        break;
      case 'R':
        ring.position.set(dist, 0, 0);
        ring.rotation.y = Math.PI / 2;
        break;
      case 'L':
        ring.position.set(-dist, 0, 0);
        ring.rotation.y = Math.PI / 2;
        break;
    }
  }, [highlightFace]);

  const snapFace = (face: FaceName | 'UFR') => {
    const cam = cameraRef.current;
    if (!cam) return;
    const posMap: Record<FaceName | 'UFR', { pos: [number, number, number]; up: [number, number, number] }> = {
      UFR: { pos: [4.5, 3.8, 5.4], up: [0, 1, 0] },
      F: { pos: [0, 0, 7.2], up: [0, 1, 0] },
      B: { pos: [0, 0, -7.2], up: [0, 1, 0] },
      R: { pos: [7.2, 0, 0], up: [0, 1, 0] },
      L: { pos: [-7.2, 0, 0], up: [0, 1, 0] },
      U: { pos: [0, 7.2, 0.01], up: [0, 0, -1] },
      D: { pos: [0, -7.2, 0.01], up: [0, 0, 1] },
    };
    const cfg = posMap[face];
    cam.position.set(...cfg.pos);
    cam.up.set(...cfg.up);
    cam.lookAt(0, 0, 0);
  };

  return (
    <div className={`relative w-full h-full select-none ${className}`}>
      <div ref={containerRef} className="w-full h-full touch-none" />

      {interactivePaint && hoveredTarget && (
        <div className="absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-[#0f172a]/90 text-blue-400 border border-[#334b78] pointer-events-none">
          {hoveredTarget.face}[{hoveredTarget.index + 1}]
        </div>
      )}

      <div className="absolute bottom-3 right-3 flex flex-wrap items-center justify-end gap-1 z-10 max-w-[70%]">
        {FACES.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => snapFace(f)}
            className="px-2 py-1 text-[10px] font-mono font-bold rounded-md bg-[#0f172a]/85 text-slate-100 border border-[#334b78]/80 hover:bg-blue-600 hover:border-blue-500 backdrop-blur-sm transition"
            title={`View ${f} face`}
          >
            {f}
          </button>
        ))}
        <button
          type="button"
          onClick={() => snapFace('UFR')}
          className="px-2 py-1 text-[10px] font-mono font-bold rounded-md bg-[#0f172a]/85 text-amber-300 border border-[#334b78]/80 hover:bg-[#192847] backdrop-blur-sm transition"
          title="3D Iso View"
        >
          3D
        </button>
      </div>
    </div>
  );
};
