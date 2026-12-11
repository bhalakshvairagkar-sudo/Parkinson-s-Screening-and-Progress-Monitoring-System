import React, {
  Component,
  ErrorInfo,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Activity,
  ArrowRight,
  Brain,
  Pause,
  Play,
  RotateCcw,
  Tag,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BRAIN_EXPLORER_UI,
  BRAIN_REGIONS,
  BrainRegionId,
  getBrainRegionById,
  getPrimaryRegionForModality,
} from '../../core/brain/brainRegions';
import {
  buildAnatomicalBrainGroup,
  buildNeuralPathwayCurves,
  getRegionClusterOffsets,
} from '../../core/brain/brainMeshBuilder';
import type { CheckModality } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';
import { useDeviceLayout } from '../../core/responsive/useDeviceLayout';

interface InteractiveBrainExplorerProps {
  activeModality: CheckModality;
  onOpenModality: (modality: CheckModality) => void;
  onCloseExplorer?: () => void;
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Gracefully switches to fallback anatomical explorer when WebGL or GLB fails
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

interface BrainSceneProps {
  selectedRegion: BrainRegionId;
  onSelectRegion: (id: BrainRegionId) => void;
  showLabels: boolean;
  pulseActive: boolean;
  lowPower: boolean;
  compactViewport: boolean;
  zoomStepRef: React.MutableRefObject<number>;
  resetCounter: number;
}

/**
 * Loads ./models/human-brain.glb asynchronously with seamless procedural fallback,
 * avoiding React 19 Suspense remount races inside the R3F reconciler.
 */
const BrainAnatomyMesh: React.FC<{
  lowPower: boolean;
  onSelectRegion: (id: BrainRegionId) => void;
}> = ({ lowPower, onSelectRegion }) => {
  const [glbScene, setGlbScene] = useState<THREE.Group | null>(null);
  const procedural = useMemo(() => buildAnatomicalBrainGroup(lowPower), [lowPower]);

  useEffect(() => {
    let active = true;
    const loader = new GLTFLoader();
    loader.load(
      './models/human-brain.glb',
      (gltf) => {
        if (!active) return;
        const clone = gltf.scene.clone(true);
        clone.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (mesh.name === 'LeftCerebralHemisphere' || mesh.name === 'RightCerebralHemisphere') {
              mesh.material = new THREE.MeshPhysicalMaterial({
                color: new THREE.Color('#ffffff'),
                vertexColors: Boolean(mesh.geometry.attributes.color),
                emissive: new THREE.Color('#083344'),
                emissiveIntensity: 0.42,
                roughness: 0.3,
                metalness: 0.06,
                transparent: true,
                opacity: 0.56,
                depthWrite: false,
              });
            }
          }
        });
        setGlbScene(clone);
      },
      undefined,
      () => {
        // Keep procedural anatomy seamlessly if GLB fails to fetch
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const handlePointerClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      let curr: THREE.Object3D | null = e.object;
      while (curr) {
        const reg = curr.userData?.regionId as BrainRegionId | undefined;
        if (reg) {
          e.stopPropagation();
          onSelectRegion(reg);
          return;
        }
        curr = curr.parent;
      }
    },
    [onSelectRegion]
  );

  return <primitive object={glbScene ?? procedural} onClick={handlePointerClick} />;
};

const NeuralPulseStream: React.FC<{
  pulseActive: boolean;
  lowPower: boolean;
  selectedRegion: BrainRegionId;
}> = ({ pulseActive, lowPower, selectedRegion }) => {
  const curves = useMemo(
    () => buildNeuralPathwayCurves(lowPower ? 6 : 12),
    [lowPower]
  );

  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const phaseRef = useRef(0);

  useFrame((_state, delta) => {
    if (!pulseActive) return;
    phaseRef.current = (phaseRef.current + delta * 0.28) % 1000;
    for (let i = 0; i < curves.length; i++) {
      const mesh = pulseRefs.current[i];
      if (!mesh) continue;
      const t = (phaseRef.current * (curves[i].isCoreTract ? 1.15 : 0.8) + i * 0.19) % 1;
      const point = curves[i].curve.getPoint(t);
      mesh.position.copy(point);
      const s = 0.72 + Math.sin(t * Math.PI) * 0.55;
      mesh.scale.setScalar(s);
    }
  });

  return (
    <group>
      {curves.map((item, idx) => {
        const isHighlighted = item.id.includes(selectedRegion.split('_')[0]) || item.isCoreTract;
        return (
          <mesh
            key={item.id}
            ref={(el) => {
              pulseRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[item.isCoreTract ? 0.032 : 0.02, 10, 10]} />
            <meshBasicMaterial
              color={isHighlighted ? '#a5f3fc' : item.color}
              transparent
              opacity={isHighlighted ? 0.95 : 0.6}
            />
          </mesh>
        );
      })}
    </group>
  );
};

const BrainSceneContent: React.FC<BrainSceneProps> = ({
  selectedRegion,
  onSelectRegion,
  showLabels,
  pulseActive,
  lowPower,
  compactViewport,
  zoomStepRef,
  resetCounter,
}) => {
  const { language } = useTranslation();
  const groupRef = useRef<THREE.Group | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const [hoveredRegion, setHoveredRegion] = useState<BrainRegionId | null>(null);

  useEffect(() => {
    const camDistanceScale = compactViewport ? 1.18 : 1.0;
    camera.position.set(2.35 * camDistanceScale, 0.75 * camDistanceScale, 2.75 * camDistanceScale);
    camera.lookAt(0, 0, 0);
    controlsRef.current?.target.set(0, 0, 0);
    controlsRef.current?.update();
  }, [camera, compactViewport, resetCounter]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.cursor = 'default';
      }
    };
  }, []);

  useFrame((state, delta) => {
    if (groupRef.current && pulseActive) {
      groupRef.current.rotation.y += delta * 0.14;
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.025;
    }

    if (zoomStepRef.current !== 0 && controlsRef.current) {
      const step = zoomStepRef.current;
      zoomStepRef.current = 0;
      const offset = camera.position.clone().sub(controlsRef.current.target);
      const nextLen = THREE.MathUtils.clamp(offset.length() + step, 2.0, 5.8);
      offset.setLength(nextLen);
      camera.position.copy(controlsRef.current.target).add(offset);
      controlsRef.current.update();
    }
  });

  return (
    <>
      <ambientLight intensity={0.85} color="#a5f3fc" />
      <directionalLight position={[3.5, 4.2, 3.2]} intensity={2.2} color="#5eead4" />
      <directionalLight position={[-3.2, 1.5, -2.8]} intensity={1.8} color="#38bdf8" />
      <pointLight position={[0, -2.0, 1.8]} intensity={1.5} color="#06b6d4" />

      <group ref={groupRef} rotation={[0.1, -0.45, 0]}>
        <BrainAnatomyMesh lowPower={lowPower} onSelectRegion={onSelectRegion} />

        <NeuralPulseStream
          pulseActive={pulseActive}
          lowPower={lowPower}
          selectedRegion={selectedRegion}
        />

        {/* Interactive Selectable Region Overlays & 3D Labels */}
        {BRAIN_REGIONS.map((region) => {
          const isSelected = selectedRegion === region.id;
          const isHovered = hoveredRegion === region.id;
          const offsets = getRegionClusterOffsets(region.id);
          const copy = region.copy[language];
          const labelScale = compactViewport ? 0.68 : 0.84;
          const pinPos: [number, number, number] = [
            region.labelOffset[0] * labelScale,
            region.labelOffset[1] * labelScale,
            region.labelOffset[2] * labelScale,
          ];

          return (
            <group key={region.id}>
              {offsets.map((coords, idx) => (
                <mesh
                  key={`${region.id}-${idx}`}
                  position={coords}
                  scale={isSelected ? 1.24 : isHovered ? 1.12 : 1.0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRegion(region.id);
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHoveredRegion(region.id);
                    if (typeof document !== 'undefined') {
                      document.body.style.cursor = 'pointer';
                    }
                  }}
                  onPointerOut={() => {
                    setHoveredRegion((prev) => (prev === region.id ? null : prev));
                    if (typeof document !== 'undefined') {
                      document.body.style.cursor = 'default';
                    }
                  }}
                >
                  <sphereGeometry args={[region.id === 'basal_ganglia' ? 0.14 : 0.13, 18, 18]} />
                  <meshStandardMaterial
                    color={region.color}
                    emissive={region.emissive}
                    emissiveIntensity={isSelected ? 2.4 : isHovered ? 1.7 : 0.9}
                    transparent
                    opacity={isSelected ? 0.96 : 0.65}
                  />
                </mesh>
              ))}

              {showLabels && (
                <Html position={pinPos} center zIndexRange={[10, 0]}>
                  <button
                    type="button"
                    onClick={() => onSelectRegion(region.id)}
                    className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold whitespace-nowrap border shadow-md transition-all cursor-pointer select-none ${
                      isSelected
                        ? 'bg-[#1B7890] text-white border-cyan-300 scale-105'
                        : 'bg-[#09182c]/85 text-cyan-100 border-cyan-500/40 hover:border-cyan-300'
                    }`}
                  >
                    {copy.shortLabel}
                  </button>
                </Html>
              )}
            </group>
          );
        })}
      </group>

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.78}
        zoomSpeed={0.85}
        minDistance={2.0}
        maxDistance={5.8}
      />
    </>
  );
};

export const InteractiveBrainExplorer: React.FC<InteractiveBrainExplorerProps> = ({
  activeModality,
  onOpenModality,
  onCloseExplorer,
}) => {
  const { language } = useTranslation();
  const { effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const device = useDeviceLayout();
  const ui = BRAIN_EXPLORER_UI[language];

  const initialRegion = useMemo(
    () => getPrimaryRegionForModality(activeModality).id,
    [activeModality]
  );

  const [selectedRegion, setSelectedRegion] = useState<BrainRegionId>(initialRegion);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [pulseActive, setPulseActive] = useState<boolean>(() => !device.reducedMotion);
  const [resetCounter, setResetCounter] = useState<number>(0);
  const zoomStepRef = useRef<number>(0);

  const webglSupported = useMemo(() => detectWebGLAvailable(), []);
  const regionSpec = useMemo(() => getBrainRegionById(selectedRegion), [selectedRegion]);
  const regionCopy = regionSpec.copy[language];

  const handleSpeakRegion = () => {
    const spokenCopy = regionSpec.copy[effectiveVoiceLanguage];
    const text = `${spokenCopy.name}. ${spokenCopy.functionTitle}. ${spokenCopy.simpleExplanation} ${spokenCopy.parkinsonsConnection}`;
    speak(text, { force: true });
  };

  const fallback2DStage = (
    <div className="relative w-full h-full min-h-[clamp(220px,38dvh,420px)] bg-[#071322] rounded-xl border border-slate-700/80 flex flex-col items-center justify-center p-4 overflow-hidden">
      <img
        src="./media/home-brain-fallback.webp"
        alt={ui.explorerTitle}
        className="max-h-[260px] object-contain opacity-90 select-none"
      />
      <p className="mt-2 text-[11px] text-cyan-200/80 text-center">
        {ui.webglFallbackNote}
      </p>
    </div>
  );

  return (
    <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm w-full flex-1 flex flex-col gap-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 text-[#1B7890] dark:text-teal-300 shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[#102438] dark:text-slate-100 truncate">
              {ui.explorerTitle}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 truncate">
              {ui.explorerSubtitle}
            </p>
          </div>
        </div>

        {onCloseExplorer && (
          <button
            type="button"
            onClick={onCloseExplorer}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{ui.tryRelatedCheck}</span>
          </button>
        )}
      </div>

      {/* Main Split Stage: Interactive 3D Viewport (7 cols) + Plain Explanation Card (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 items-stretch">
        {/* 3D Canvas Viewport */}
        <div className="lg:col-span-7 xl:col-span-8 relative rounded-xl overflow-hidden bg-[#071322] border border-slate-700/80 min-h-[clamp(220px,38dvh,430px)] flex flex-col">
          {webglSupported ? (
            <SceneErrorBoundary fallback={fallback2DStage}>
              <Canvas
                dpr={device.lowPowerDevice ? [1, 1.25] : [1, 1.8]}
                camera={{ position: [2.35, 0.75, 2.75], fov: 38 }}
                className="w-full h-full flex-1 touch-none"
              >
                <color attach="background" args={['#071322']} />
                <BrainSceneContent
                  selectedRegion={selectedRegion}
                  onSelectRegion={setSelectedRegion}
                  showLabels={showLabels}
                  pulseActive={pulseActive}
                  lowPower={device.lowPowerDevice}
                  compactViewport={device.viewportClass === 'mobile'}
                  zoomStepRef={zoomStepRef}
                  resetCounter={resetCounter}
                />
              </Canvas>
            </SceneErrorBoundary>
          ) : (
            fallback2DStage
          )}

          {/* Top-right Viewport Camera & Animation Controls */}
          <div className="absolute top-2.5 right-2.5 flex flex-wrap items-center gap-1.5 z-20">
            <button
              type="button"
              onClick={() => {
                zoomStepRef.current = -0.55;
              }}
              title={ui.zoomIn}
              aria-label={ui.zoomIn}
              className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-[#09182c]/85 hover:bg-[#102946] text-cyan-100 border border-cyan-500/35 cursor-pointer flex items-center justify-center"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                zoomStepRef.current = 0.55;
              }}
              title={ui.zoomOut}
              aria-label={ui.zoomOut}
              className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-[#09182c]/85 hover:bg-[#102946] text-cyan-100 border border-cyan-500/35 cursor-pointer flex items-center justify-center"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setResetCounter((c) => c + 1)}
              title={ui.resetView}
              aria-label={ui.resetView}
              className="min-h-[32px] px-2 py-1 rounded-lg bg-[#09182c]/85 hover:bg-[#102946] text-cyan-100 border border-cyan-500/35 text-[11px] font-semibold cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{ui.resetView}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`min-h-[32px] px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer flex items-center gap-1 ${
                showLabels
                  ? 'bg-[#1B7890] text-white border-cyan-300/60'
                  : 'bg-[#09182c]/85 text-slate-300 border-slate-700'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{ui.toggleLabels}</span>
            </button>
            <button
              type="button"
              onClick={() => setPulseActive((v) => !v)}
              title={pulseActive ? ui.pausePulse : ui.playPulse}
              aria-label={pulseActive ? ui.pausePulse : ui.playPulse}
              className="min-h-[32px] px-2 py-1 rounded-lg bg-[#09182c]/85 hover:bg-[#102946] text-cyan-100 border border-cyan-500/35 text-[11px] font-semibold cursor-pointer flex items-center gap-1"
            >
              {pulseActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">
                {pulseActive ? ui.pausePulse : ui.playPulse}
              </span>
            </button>
          </div>

          {/* Bottom Interactive Hint */}
          <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full bg-[#09182c]/80 border border-cyan-500/30 text-[10px] font-medium text-cyan-100">
              {ui.controlsHint}
            </span>
          </div>
        </div>

        {/* Right: Region Selector Pills & Plain Explanation Card */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col justify-between gap-2.5">
          {/* Quick Region Pills */}
          <div className="bg-[#F4F7FA] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {ui.selectRegionPrompt}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
              {BRAIN_REGIONS.map((region) => {
                const active = region.id === selectedRegion;
                const copy = region.copy[language];
                return (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => setSelectedRegion(region.id)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-left text-xs font-bold border transition-all flex items-center gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#1B7890] text-white border-[#1B7890] shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-[#102438] dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-[#1B7890]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: region.color }}
                    />
                    <span className="truncate">{copy.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Region Simple Function Explanation */}
          <div className="bg-[#F4F7FA] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: regionSpec.color }}
                    />
                    <span>{regionCopy.functionTitle}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#102438] dark:text-slate-100 mt-1">
                    {regionCopy.name}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={handleSpeakRegion}
                  aria-label={regionCopy.name}
                  className="min-h-[34px] min-w-[34px] p-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-slate-800 border border-teal-200 dark:border-teal-700/60 text-[#1B7890] dark:text-teal-300 cursor-pointer shrink-0 flex items-center justify-center"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {ui.whatItDoes}
                </div>
                <p className="text-xs sm:text-sm text-[#102438] dark:text-slate-200 leading-relaxed">
                  {regionCopy.simpleExplanation}
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#1B7890] dark:text-teal-400">
                  {ui.whyWeCheckIt}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  {regionCopy.parkinsonsConnection}
                </p>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-0.5">
                  {regionCopy.relatedCheckHint}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenModality(regionSpec.primaryModality)}
              className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <span>{ui.tryRelatedCheck}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
