export type ReagentCategory =
  | 'all'
  | 'metal'
  | 'acid'
  | 'base'
  | 'salt'
  | 'solvent'
  | 'indicator';

export type PhysicalState = 's' | 'l' | 'aq' | 'g';

export type VesselType = 'beaker' | 'flask' | 'testTube';

export type ThermalMode = 'ambient' | 'burner' | 'ice';

export type CameraPreset = 'overview' | 'vessel' | 'burner' | 'top';

export interface ChemicalSpecies {
  id: string;
  formula: string;
  displayFormula: string;
  nameUz: string;
  nameIupac: string;
  category: Exclude<ReagentCategory, 'all'>;
  defaultState: PhysicalState;
  molarMass: number; // g/mol
  density: number; // g/cm3 (for volume/mass estimation)
  specificHeat: number; // J/(g*K)
  color: string; // Hex color of pure/solution appearance
  opacity: number; // 0.05 (clear) to 1.0 (opaque solid/precipitate)
  precipitateColor?: string;
  isSoluble: boolean;
  isCatalyst?: boolean;
  isIndicator?: boolean;
  /** Acid/base strength: positive = strong/weak acid Ka factor, negative = base */
  acidStrength?: number; // +1 strong monoprotic, +2 strong diprotic, +0.018 weak acid, -1 strong base, -2 strong dibasic, -0.018 weak base
  /** Chromophore absorption color when dissolved in water */
  ionColor?: string;
  ionIntensity?: number; // 0 to 1 visual strength per mol/L
  descriptionUz: string;
  /** Whether available in the 2D catalog for direct addition (products like AgCl or CuO might also be in catalog or product-only) */
  inCatalog: boolean;
  defaultMolarity?: number; // if aqueous reagent added from bottle (mol/L)
}

export interface StoichTerm {
  speciesId: string;
  coeff: number;
}

export interface ReactionDefinition {
  id: string;
  equation: string;
  nameUz: string;
  typeUz: string;
  reactants: StoichTerm[];
  products: StoichTerm[];
  /** Optional catalyst species ID (not consumed, dramatically lowers Ea) */
  catalystId?: string;
  /** Activation energy in kJ/mol without catalyst */
  activationEnergy: number;
  /** Activation energy in kJ/mol when catalyst is present */
  catalyzedActivationEnergy?: number;
  /** Minimum temperature in Celsius required to initiate (e.g. thermal decomposition or ignition) */
  minTempC?: number;
  /** Reaction enthalpy in kJ per mole of reaction extent (negative = exothermic, positive = endothermic) */
  enthalpyKJ: number;
  /** Pre-exponential rate multiplier */
  rateFactor: number;
  /** Requires water/aqueous medium to proceed (ionic reactions) */
  requiresAqueous?: boolean;
  /** Gas species produced if any */
  gasId?: string;
  gasColor?: string;
  /** Precipitate species produced if any */
  precipitateId?: string;
  precipitateColor?: string;
  /** Visual sparks/flame during vigorous exothermic reaction */
  hasSparks?: boolean;
  sparkColor?: string;
  /** Explosion / shockwave power (0..1) that can crack/shatter glass vessel if large enough */
  explosionFactor?: number;
  /** Description of observation in Uzbek */
  observationUz: string;
  /** Scientific law explanation */
  lawNoteUz: string;
}

export interface ActiveReactionStatus {
  reactionId: string;
  equation: string;
  nameUz: string;
  rateMolPerSec: number; // current reaction velocity
  totalReactedMoles: number; // cumulative extent (xi)
  limitingReagentId: string | null;
  limitingReagentFormula: string | null;
  blockedReasonUz: string | null; // e.g., "Qizdirish kerak: T > 80°C" or "Erituvchi (H2O) kerak"
  isActive: boolean;
  enthalpyKJ: number;
  observationUz: string;
  lawNoteUz: string;
}

export interface LabLogEntry {
  id: string;
  timestamp: string;
  messageUz: string;
  equation?: string;
  tempC: number;
  kind: 'addition' | 'reaction' | 'thermal' | 'phase' | 'system';
}

export interface SimulationState {
  /** Moles of each species currently inside the vessel */
  moles: Record<string, number>;
  /** Temperature in degrees Celsius */
  temperatureC: number;
  /** Thermal control mode */
  thermalMode: ThermalMode;
  /** Burner intensity 0..100% */
  burnerPower: number;
  /** Ice bath target cooling power 0..100% */
  icePower: number;
  /** Active stirring boost timer (seconds remaining) */
  stirTimer: number;
  /** Total accumulated gas evolved (moles) */
  gasEvolvedMoles: Record<string, number>;
  /** Cumulative reaction extents by reactionId */
  reactionExtents: Record<string, number>;
  /** Instantaneous pH (0..14) */
  pH: number;
  /** Instantaneous heat flow (kW = kJ/s) from reactions */
  reactionHeatFlowKW: number;
  /** Instantaneous boiling rate (mol H2O/s evaporating) */
  boilingRate: number;
  /** Sublimation rate (mol I2/s) */
  sublimationRate: number;
  /** Spark / combustion intensity 0..1 */
  sparkIntensity: number;
  sparkColor: string;
  /** Vessel structural integrity 0..100 (cracks < 60, shatters at 0) */
  vesselHealth: number;
  /** Whether the glass vessel has shattered */
  isVesselBroken: boolean;
  /** Reason the vessel broke */
  breakReasonUz: string | null;
  /** Explosion flash timer (seconds) */
  explosionFlash: number;
  /** Liquid volume in mL */
  liquidVolumeMl: number;
  /** Calculated blended liquid color hex */
  liquidColorHex: string;
  /** Liquid visual opacity 0.15..0.95 */
  liquidOpacity: number;
  /** Suspended/settled precipitate amount (grams) & blended color */
  precipitateGrams: number;
  precipitateColorHex: string;
  /** Solid metal/chunk grams undissolved & color */
  solidChunkGrams: number;
  solidChunkColorHex: string;
  /** Active gas plume color & intensity */
  gasPlumeColorHex: string;
  gasEvolutionRate: number; // mol/s
  /** Active reactions list for UI */
  activeReactions: ActiveReactionStatus[];
  /** Vessel type */
  vessel: VesselType;
  /** Pour animation trigger counter & color */
  lastPourEvent: {
    id: number;
    color: string;
    isSolid: boolean;
    formula: string;
  } | null;
}

export interface PresetExperiment {
  id: string;
  titleUz: string;
  subtitleUz: string;
  categoryUz: string;
  recommendedVessel: VesselType;
  initialThermalMode: ThermalMode;
  initialBurnerPower: number;
  reagents: Array<{ speciesId: string; moles: number }>;
  instructionsUz: string;
  expectedLawUz: string;
}
