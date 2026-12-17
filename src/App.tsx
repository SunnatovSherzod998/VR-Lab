import { useCallback, useEffect, useRef, useState } from 'react';
import { SPECIES_MAP } from './chemistry/catalog';
import {
  addReagentToState,
  createInitialSimulationState,
  recalculateDerivedProperties,
  stepChemistrySimulation,
} from './chemistry/engine';
import {
  CameraPreset,
  LabLogEntry,
  PresetExperiment,
  SimulationState,
  ThermalMode,
  VesselType,
} from './chemistry/types';
import { ElementsPanel } from './components/ElementsPanel';
import { LabHUD } from './components/LabHUD';
import { LabViewport3D } from './components/LabViewport3D';
import {
  ModalTab,
  PresetsAndLawsModal,
} from './components/PresetsAndLawsModal';

function formatTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState('beaker')
  );
  const simStateRef = useRef<SimulationState>(simState);
  simStateRef.current = simState;

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [modalTab, setModalTab] = useState<ModalTab>(null);
  const [logs, setLogs] = useState<LabLogEntry[]>([]);
  const [activePresetNote, setActivePresetNote] = useState<string | null>(null);

  const pourCounterRef = useRef(1);
  const seenReactionsRef = useRef<Set<string>>(new Set());
  const wasBoilingRef = useRef(false);
  const wasBrokenRef = useRef(false);

  const appendLog = useCallback(
    (
      messageUz: string,
      kind: LabLogEntry['kind'],
      tempC: number,
      equation?: string
    ) => {
      const entry: LabLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: formatTime(),
        messageUz,
        equation,
        tempC,
        kind,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 120));
    },
    []
  );

  // Continuous physics & chemistry simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiAcc = 0;

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const next = stepChemistrySimulation(simStateRef.current, dt);
      simStateRef.current = next;

      // Detect newly activated reactions for journal logging
      for (const rxn of next.activeReactions) {
        if (rxn.isActive && !seenReactionsRef.current.has(rxn.reactionId)) {
          seenReactionsRef.current.add(rxn.reactionId);
          appendLog(
            `Reaksiya boshlandi: ${rxn.nameUz}`,
            'reaction',
            next.temperatureC,
            rxn.equation
          );
        }
      }

      // Detect boiling start
      const isBoiling = next.boilingRate > 0.005;
      if (isBoiling && !wasBoilingRef.current) {
        wasBoilingRef.current = true;
        appendLog(
          "Eritma qaynash nuqtasiga yetdi (bug'lanish boshlandi).",
          'phase',
          next.temperatureC
        );
      } else if (!isBoiling) {
        wasBoilingRef.current = false;
      }

      // Detect vessel shatter event
      if (next.isVesselBroken && !wasBrokenRef.current) {
        wasBrokenRef.current = true;
        appendLog(
          next.breakReasonUz || 'Shiddatli reaksiya tufayli idish sinib ketdi!',
          'system',
          next.temperatureC
        );
      } else if (!next.isVesselBroken) {
        wasBrokenRef.current = false;
      }

      // Sync React HUD at ~20fps so sliders/UI stay smooth without unnecessary re-renders
      uiAcc += dt;
      if (uiAcc >= 0.05) {
        uiAcc = 0;
        setSimState(next);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [appendLog]);

  const handleAddReagent = useCallback(
    (speciesId: string, moles: number) => {
      if (simStateRef.current.isVesselBroken) {
        appendLog(
          "Idish singan! Tajribani davom ettirish uchun yangi idish qo'ying.",
          'system',
          simStateRef.current.temperatureC
        );
        return;
      }
      const spec = SPECIES_MAP[speciesId];
      if (!spec) return;
      const next = addReagentToState(
        simStateRef.current,
        speciesId,
        moles,
        pourCounterRef.current++
      );
      simStateRef.current = next;
      setSimState(next);
      appendLog(
        `Qo'shildi: ${spec.nameUz} (${spec.displayFormula}, ${moles} mol)`,
        'addition',
        next.temperatureC
      );
      if (next.isVesselBroken && !wasBrokenRef.current) {
        wasBrokenRef.current = true;
        appendLog(
          next.breakReasonUz || 'Termal zarba tufayli idish sinib ketdi!',
          'system',
          next.temperatureC
        );
      }
    },
    [appendLog]
  );

  const handleChangeThermalMode = useCallback(
    (mode: ThermalMode) => {
      const next: SimulationState = {
        ...simStateRef.current,
        thermalMode: mode,
      };
      simStateRef.current = next;
      setSimState(next);

      const label =
        mode === 'burner'
          ? `Gaz gorelkasi yoqildi (${next.burnerPower}% quvvat).`
          : mode === 'ice'
          ? 'Muz hammomi (sovutish) ishga tushirildi.'
          : "Tashqi qizdirish/sovutish o'chirildi (xona harorati).";
      appendLog(label, 'thermal', next.temperatureC);
    },
    [appendLog]
  );

  const handleToggleBurnerFrom3D = useCallback(() => {
    const cur = simStateRef.current.thermalMode;
    handleChangeThermalMode(cur === 'burner' ? 'ambient' : 'burner');
  }, [handleChangeThermalMode]);

  const handleChangeBurnerPower = useCallback((power: number) => {
    const next = { ...simStateRef.current, burnerPower: power };
    simStateRef.current = next;
    setSimState(next);
  }, []);

  const handleChangeIcePower = useCallback((power: number) => {
    const next = { ...simStateRef.current, icePower: power };
    simStateRef.current = next;
    setSimState(next);
  }, []);

  const handleStir = useCallback(() => {
    const next = { ...simStateRef.current, stirTimer: 4.0 };
    simStateRef.current = next;
    setSimState(next);
  }, []);

  const handleChangeVessel = useCallback(
    (vessel: VesselType) => {
      if (simStateRef.current.isVesselBroken) {
        const fresh = createInitialSimulationState(vessel);
        simStateRef.current = fresh;
        seenReactionsRef.current.clear();
        wasBoilingRef.current = false;
        wasBrokenRef.current = false;
        setActivePresetNote(null);
        setSimState(fresh);
        appendLog("Yangi shisha idish o'rnatildi.", 'system', 20.0);
        return;
      }
      const next = { ...simStateRef.current, vessel };
      simStateRef.current = next;
      setSimState(next);
    },
    [appendLog]
  );

  const handleResetVessel = useCallback(() => {
    const fresh = createInitialSimulationState(simStateRef.current.vessel);
    simStateRef.current = fresh;
    seenReactionsRef.current.clear();
    wasBoilingRef.current = false;
    wasBrokenRef.current = false;
    setActivePresetNote(null);
    setSimState(fresh);
    appendLog("Idish tozalandi va harorat 20.0 °C ga tiklandi.", 'system', 20.0);
  }, [appendLog]);

  const handleSelectPreset = useCallback(
    (preset: PresetExperiment) => {
      let next = createInitialSimulationState(preset.recommendedVessel);
      next.thermalMode = preset.initialThermalMode;
      next.burnerPower = preset.initialBurnerPower || 65;

      for (const item of preset.reagents) {
        next = addReagentToState(
          next,
          item.speciesId,
          item.moles,
          pourCounterRef.current++
        );
      }
      next = recalculateDerivedProperties(next);

      simStateRef.current = next;
      seenReactionsRef.current.clear();
      wasBoilingRef.current = false;
      wasBrokenRef.current = false;
      setSimState(next);
      setActivePresetNote(preset.instructionsUz);
      appendLog(
        `Tayyor tajriba yuklandi: ${preset.titleUz}`,
        'system',
        next.temperatureC
      );
    },
    [appendLog]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* 3-Zone Top Bar */}
      <header className="h-14 shrink-0 px-6 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-8 z-30">
        {/* Zone 1: Brand Title */}
        <h1 className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          KimyoLab 3D
        </h1>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="flex items-center gap-6 text-xs font-medium text-slate-300">
          <button
            type="button"
            onClick={() => setModalTab('presets')}
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Tayyor tajribalar
          </button>
          <button
            type="button"
            onClick={() => setModalTab('journal')}
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reaksiya jurnali ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setModalTab('laws')}
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Qonuniyatlar
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleResetVessel}
            className="px-3.5 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Idishni tozalash
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Left 2D Elements List | Right 3D Experiment Zone */}
      <main className="flex-1 flex min-h-0 overflow-hidden">
        <ElementsPanel
          onAddReagent={handleAddReagent}
          vesselMoles={simState.moles}
        />

        <section
          aria-label="3D Laboratoriya Tajriba Maydoni"
          className="flex-1 relative min-w-0 h-full overflow-hidden"
        >
          <LabViewport3D
            simState={simState}
            cameraPreset={cameraPreset}
            onDropReagent={handleAddReagent}
            onToggleBurnerFrom3D={handleToggleBurnerFrom3D}
            onStirFrom3D={handleStir}
          />

          <LabHUD
            simState={simState}
            cameraPreset={cameraPreset}
            onChangeThermalMode={handleChangeThermalMode}
            onChangeBurnerPower={handleChangeBurnerPower}
            onChangeIcePower={handleChangeIcePower}
            onStir={handleStir}
            onChangeVessel={handleChangeVessel}
            onChangeCameraPreset={setCameraPreset}
            onReplaceVessel={handleResetVessel}
          />

          {/* Active Preset Guidance Banner (hidden if broken-vessel alert is shown) */}
          {activePresetNote && !simState.isVesselBroken && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 max-w-md z-10 bg-slate-900/94 border border-cyan-500/40 rounded-lg px-4 py-2.5 flex items-start justify-between gap-3 pointer-events-auto">
              <p className="text-[11px] leading-relaxed text-slate-200">
                {activePresetNote}
              </p>
              <button
                type="button"
                onClick={() => setActivePresetNote(null)}
                className="text-xs text-slate-400 hover:text-slate-100 shrink-0 cursor-pointer"
              >
                Yopish
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Presets / Journal / Laws Modal */}
      <PresetsAndLawsModal
        activeTab={modalTab}
        onClose={() => setModalTab(null)}
        onSelectPreset={handleSelectPreset}
        logs={logs}
        onClearLogs={() => setLogs([])}
      />
    </div>
  );
}
