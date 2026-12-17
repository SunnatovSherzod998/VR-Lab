import React, { useState } from 'react';
import {
  Flame,
  Snowflake,
  Thermometer,
  RotateCw,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { SPECIES_MAP } from '../chemistry/catalog';
import {
  CameraPreset,
  SimulationState,
  ThermalMode,
  VesselType,
} from '../chemistry/types';

interface LabHUDProps {
  simState: SimulationState;
  cameraPreset: CameraPreset;
  onChangeThermalMode: (mode: ThermalMode) => void;
  onChangeBurnerPower: (power: number) => void;
  onChangeIcePower: (power: number) => void;
  onStir: () => void;
  onChangeVessel: (vessel: VesselType) => void;
  onChangeCameraPreset: (preset: CameraPreset) => void;
  onReplaceVessel: () => void;
}

function getPhLabel(pH: number): { text: string; colorClass: string } {
  if (pH < 6.4) return { text: 'Kislotali', colorClass: 'text-rose-400' };
  if (pH > 7.6) return { text: 'Ishqoriy', colorClass: 'text-sky-400' };
  return { text: 'Neytral', colorClass: 'text-emerald-400' };
}

export const LabHUD: React.FC<LabHUDProps> = ({
  simState,
  cameraPreset,
  onChangeThermalMode,
  onChangeBurnerPower,
  onChangeIcePower,
  onStir,
  onChangeVessel,
  onChangeCameraPreset,
  onReplaceVessel,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);

  const phInfo = getPhLabel(simState.pH);
  const tempK = simState.temperatureC + 273.15;
  const totalGasMol = Object.values(simState.gasEvolvedMoles).reduce(
    (a, b) => a + b,
    0
  );

  const speciesEntries = Object.entries(simState.moles)
    .filter(([, mol]) => mol > 0.0005)
    .sort((a, b) => b[1] - a[1]);

  return (
    <>
      {/* TOP-LEFT TELEMETRY PANEL (Solid dark surface, no backdrop-filter over WebGL) */}
      <div className="absolute top-4 left-4 z-10 w-[268px] bg-slate-900/92 border border-slate-800 rounded-lg p-3.5 pointer-events-auto">
        <div className="grid grid-cols-2 gap-3">
          {/* Temperature */}
          <div>
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-cyan-400" />
              <span>Harorat (T)</span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-100 mt-0.5">
              {simState.temperatureC.toFixed(1)}
              <span className="text-xs font-normal text-slate-400 ml-1">°C</span>
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              {tempK.toFixed(1)} K
            </div>
          </div>

          {/* pH Level */}
          <div>
            <div className="text-[11px] text-slate-400">Muhit (pH)</div>
            <div className="text-xl font-bold font-mono text-slate-100 mt-0.5">
              {simState.liquidVolumeMl > 1 ? simState.pH.toFixed(2) : '—'}
            </div>
            <div className={`text-[11px] font-medium ${simState.liquidVolumeMl > 1 ? phInfo.colorClass : 'text-slate-500'}`}>
              {simState.liquidVolumeMl > 1 ? phInfo.text : 'Quruq faza'}
            </div>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-800 grid grid-cols-3 gap-2 text-[11px]">
          <div>
            <div className="text-slate-400">Hajm</div>
            <div className="font-mono text-slate-200 font-medium">
              {simState.liquidVolumeMl.toFixed(0)} mL
            </div>
          </div>
          <div>
            <div className="text-slate-400">Cho&apos;kma</div>
            <div className="font-mono text-slate-200 font-medium">
              {simState.precipitateGrams.toFixed(1)} g
            </div>
          </div>
          <div>
            <div className="text-slate-400">Gaz</div>
            <div className="font-mono text-slate-200 font-medium">
              {totalGasMol.toFixed(2)} mol
            </div>
          </div>
        </div>

        {/* Vessel Structural Health */}
        <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Idish holati</span>
          {simState.isVesselBroken ? (
            <span className="font-mono font-semibold text-rose-400">
              Singan (0%)
            </span>
          ) : simState.vesselHealth < 65 ? (
            <span className="font-mono font-semibold text-amber-400">
              Darz ketdi ({Math.round(simState.vesselHealth)}%)
            </span>
          ) : (
            <span className="font-mono font-medium text-emerald-400">
              Mustahkam ({Math.round(simState.vesselHealth)}%)
            </span>
          )}
        </div>

        {/* Thermal / Phase notices */}
        {(simState.boilingRate > 0.005 ||
          simState.sublimationRate > 0.001 ||
          Math.abs(simState.reactionHeatFlowKW) > 0.05) && (
          <div className="mt-2.5 pt-2 border-t border-slate-800 space-y-1 text-[11px]">
            {simState.boilingRate > 0.005 && (
              <div className="text-amber-300 font-medium">
                Eritma qaynayapti (H₂O bug&apos;lanishi)
              </div>
            )}
            {simState.sublimationRate > 0.001 && (
              <div className="text-purple-300 font-medium">
                Yod sublimatsiyasi (I₂ binafsha bug&apos;)
              </div>
            )}
            {simState.reactionHeatFlowKW > 0.05 && (
              <div className="text-orange-300 font-mono">
                Ekzotermik: +{simState.reactionHeatFlowKW.toFixed(2)} kJ/s
              </div>
            )}
            {simState.reactionHeatFlowKW < -0.05 && (
              <div className="text-sky-300 font-mono">
                Endotermik: {simState.reactionHeatFlowKW.toFixed(2)} kJ/s
              </div>
            )}
          </div>
        )}
      </div>

      {/* BROKEN VESSEL ALERT BANNER */}
      {simState.isVesselBroken && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-md bg-rose-950/95 border border-rose-500/70 rounded-xl p-4 shadow-xl pointer-events-auto">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <h3 className="text-xs font-bold text-rose-200">
                Laboratoriya idishi sindi!
              </h3>
              <p className="text-[11px] text-rose-100/90 leading-relaxed mt-1">
                {simState.breakReasonUz ||
                  "Shiddatli kimyoviy reaksiya yoki termal zarba natijasida shisha idish sinib ketdi."}
              </p>
              <button
                type="button"
                onClick={onReplaceVessel}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-rose-500 hover:bg-rose-400 text-slate-950 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yangi idish qo&apos;yish</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP-RIGHT REACTION & CONTENTS INSPECTOR */}
      <div className="absolute top-4 right-4 z-10 w-[310px] max-h-[58vh] flex flex-col bg-slate-900/92 border border-slate-800 rounded-lg pointer-events-auto overflow-hidden">
        <button
          type="button"
          onClick={() => setDetailsCollapsed(!detailsCollapsed)}
          className="px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-100 border-b border-slate-800 hover:bg-slate-800/50 transition-colors cursor-pointer"
        >
          <span>Reaksiyalar va Tarkib</span>
          {detailsCollapsed ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {!detailsCollapsed && (
          <div className="p-3.5 overflow-y-auto lab-scroll space-y-3 text-xs">
            {/* Active / Blocked Reactions */}
            {simState.activeReactions.length > 0 ? (
              <div className="space-y-2.5">
                {simState.activeReactions.map((rxn) => (
                  <div
                    key={rxn.reactionId}
                    className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-md space-y-1"
                  >
                    <div className="font-mono text-[11px] font-semibold text-cyan-300">
                      {rxn.equation}
                    </div>
                    <div className="text-slate-200 font-medium">
                      {rxn.nameUz}
                    </div>
                    {rxn.isActive ? (
                      <div className="text-[11px] text-emerald-400 font-mono">
                        Tezlik: {rxn.rateMolPerSec.toFixed(3)} mol/s · ΔH={rxn.enthalpyKJ} kJ
                      </div>
                    ) : (
                      <div className="text-[11px] text-amber-400 font-medium">
                        {rxn.blockedReasonUz}
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {rxn.observationUz}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 leading-relaxed">
                {speciesEntries.length === 0
                  ? "Idish bo'sh. Chap paneldan element yoki eritma qo'shing."
                  : "Hozircha faol kimyoviy reaksiya yo'q. Boshqa reagent qo'shing yoki haroratni o'zgartiring."}
              </div>
            )}

            {/* Vessel Species Composition */}
            {speciesEntries.length > 0 && (
              <div className="pt-2.5 border-t border-slate-800">
                <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                  Idishdagi moddalar ({speciesEntries.length})
                </div>
                <div className="space-y-1">
                  {speciesEntries.map(([id, mol]) => {
                    const spec = SPECIES_MAP[id];
                    if (!spec) return null;
                    const grams = mol * spec.molarMass;
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between text-[11px] py-0.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0 border border-slate-700"
                            style={{ backgroundColor: spec.color }}
                          />
                          <span className="font-mono text-slate-200 font-medium">
                            {spec.displayFormula}
                          </span>
                          <span className="text-slate-400 truncate">
                            {spec.nameUz}
                          </span>
                        </div>
                        <span className="font-mono text-slate-300 shrink-0 ml-2">
                          {mol.toFixed(2)} mol ({grams.toFixed(1)} g)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM COLLAPSIBLE CONTROL DOCK */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[96%] flex flex-col items-center pointer-events-auto">
        <button
          type="button"
          onClick={() => setDockCollapsed(!dockCollapsed)}
          className="mb-1.5 px-3 py-1 bg-slate-900/95 border border-slate-800 rounded-md text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <Eye className="w-3.5 h-3.5 text-cyan-400" />
              <span>Boshqaruv panelini ochish</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
              <span>Panelni yashirish</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="bg-slate-900/94 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-center gap-4">
            {/* Thermal Mode Control */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeThermalMode('ambient')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    simState.thermalMode === 'ambient'
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Xona (20°C)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeThermalMode('burner')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    simState.thermalMode === 'burner'
                      ? 'bg-orange-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-orange-300'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Gorelka</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeThermalMode('ice')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    simState.thermalMode === 'ice'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-sky-300'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>Muz hammomi</span>
                </button>
              </div>

              {/* Power Slider when Burner or Ice active */}
              {simState.thermalMode === 'burner' && (
                <div className="flex items-center gap-2 pl-1">
                  <label
                    htmlFor="burner-power"
                    className="text-xs text-orange-300 font-mono whitespace-nowrap"
                  >
                    Alanga: {simState.burnerPower}%
                  </label>
                  <input
                    id="burner-power"
                    type="range"
                    min={0}
                    max={100}
                    value={simState.burnerPower}
                    onChange={(e) => onChangeBurnerPower(Number(e.target.value))}
                    className="w-24 accent-orange-500 cursor-pointer"
                  />
                </div>
              )}

              {simState.thermalMode === 'ice' && (
                <div className="flex items-center gap-2 pl-1">
                  <label
                    htmlFor="ice-power"
                    className="text-xs text-sky-300 font-mono whitespace-nowrap"
                  >
                    Sovutish: {simState.icePower}%
                  </label>
                  <input
                    id="ice-power"
                    type="range"
                    min={10}
                    max={100}
                    value={simState.icePower}
                    onChange={(e) => onChangeIcePower(Number(e.target.value))}
                    className="w-24 accent-sky-400 cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-800 hidden sm:block" />

            {/* Stir Action */}
            <button
              type="button"
              onClick={onStir}
              disabled={simState.isVesselBroken}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                simState.isVesselBroken
                  ? 'bg-slate-950 border-slate-800/60 text-slate-600 cursor-not-allowed'
                  : simState.stirTimer > 0
                  ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 cursor-pointer'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Aralashtirish</span>
            </button>

            <div className="h-6 w-px bg-slate-800 hidden sm:block" />

            {/* Vessel Selector */}
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'beaker', label: 'Stakan' },
                  { id: 'flask', label: 'Kolba' },
                  { id: 'testTube', label: 'Probirka' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChangeVessel(v.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    simState.vessel === v.id
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="h-6 w-px bg-slate-800 hidden lg:block" />

            {/* Camera Views */}
            <div className="hidden lg:flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'overview', label: 'Umumiy' },
                  { id: 'vessel', label: 'Idish' },
                  { id: 'burner', label: 'Gorelka' },
                  { id: 'top', label: 'Yuqori' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onChangeCameraPreset(cam.id)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === cam.id
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
