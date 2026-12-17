import { SPECIES_MAP } from './catalog';
import { REACTIONS } from './reactions';
import {
  ActiveReactionStatus,
  SimulationState,
  ThermalMode,
  VesselType,
} from './types';

const R_GAS = 8.314e-3; // kJ / (mol * K)

export function createInitialSimulationState(
  vessel: VesselType = 'beaker'
): SimulationState {
  return {
    moles: {},
    temperatureC: 20.0,
    thermalMode: 'ambient',
    burnerPower: 55,
    icePower: 80,
    stirTimer: 0,
    gasEvolvedMoles: {},
    reactionExtents: {},
    pH: 7.0,
    reactionHeatFlowKW: 0,
    boilingRate: 0,
    sublimationRate: 0,
    sparkIntensity: 0,
    sparkColor: '#fb923c',
    vesselHealth: 100,
    isVesselBroken: false,
    breakReasonUz: null,
    explosionFlash: 0,
    liquidVolumeMl: 0,
    liquidColorHex: '#cceeff',
    liquidOpacity: 0.25,
    precipitateGrams: 0,
    precipitateColorHex: '#ffffff',
    solidChunkGrams: 0,
    solidChunkColorHex: '#94a3b8',
    gasPlumeColorHex: '#e2e8f0',
    gasEvolutionRate: 0,
    activeReactions: [],
    vessel,
    lastPourEvent: null,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function lerpColor(hexA: string, hexB: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

/**
 * Adds a chemical reagent from the 2D catalog into the vessel.
 * Aqueous solutions automatically bring their proportional solvent water (H2O).
 */
export function addReagentToState(
  prev: SimulationState,
  speciesId: string,
  amountMoles: number,
  pourCounter: number
): SimulationState {
  if (prev.isVesselBroken) return prev;
  const spec = SPECIES_MAP[speciesId];
  if (!spec || amountMoles <= 0) return prev;

  const nextMoles = { ...prev.moles };
  nextMoles[speciesId] = (nextMoles[speciesId] || 0) + amountMoles;

  // If aqueous reagent (other than pure H2O), add proportional solvent water based on defaultMolarity
  if (spec.defaultState === 'aq' && speciesId !== 'H2O' && spec.defaultMolarity) {
    const liters = amountMoles / spec.defaultMolarity;
    const waterMoles = (liters * 1000) / 18.015;
    nextMoles['H2O'] = (nextMoles['H2O'] || 0) + waterMoles;
  }

  // Check sudden thermal shock when pouring cold liquid onto red-hot dry glass (>260 °C)
  let vesselHealth = prev.vesselHealth;
  let isVesselBroken: boolean = prev.isVesselBroken;
  let breakReasonUz = prev.breakReasonUz;
  let explosionFlash = prev.explosionFlash;

  const addsColdLiquid =
    spec.defaultState === 'aq' || spec.defaultState === 'l';
  if (addsColdLiquid && prev.temperatureC > 260) {
    const shockDmg = Math.min(110, (prev.temperatureC - 220) * 0.65);
    vesselHealth = Math.max(0, vesselHealth - shockDmg);
    if (vesselHealth <= 0) {
      isVesselBroken = true;
      breakReasonUz =
        "Termal shok: qizib turgan shisha idishga sovuq eritma quyilgani sababli shisha darz ketib sindi!";
      explosionFlash = 0.5;
    }
  }

  return recalculateDerivedProperties({
    ...prev,
    moles: nextMoles,
    vesselHealth,
    isVesselBroken,
    breakReasonUz,
    explosionFlash,
    lastPourEvent: {
      id: pourCounter,
      color: spec.color,
      isSolid: spec.defaultState === 's',
      formula: spec.displayFormula,
    },
  });
}

/**
 * Advances the physical & chemical simulation by dt seconds using real laws:
 * - Arrhenius kinetics k(T) = A * exp(-Ea / RT)
 * - Stoichiometry & limiting reagent conservation
 * - Enthalpy balance dT = -dH * dXi / (m * Cp)
 * - Thermal transfer (Bunsen burner, Ice bath, ambient cooling)
 * - Phase changes (Boiling H2O with boiling-point elevation, I2 sublimation)
 * - Le Chatelier temperature-dependent solubility/thermochromism
 */
export function stepChemistrySimulation(
  prev: SimulationState,
  dtRaw: number
): SimulationState {
  const dt = Math.min(Math.max(dtRaw, 0.001), 0.1);

  if (prev.isVesselBroken) {
    const coolTemp = prev.temperatureC + (20 - prev.temperatureC) * Math.min(1, dt * 0.4);
    return {
      ...prev,
      temperatureC: coolTemp,
      reactionHeatFlowKW: 0,
      boilingRate: 0,
      sublimationRate: 0,
      sparkIntensity: Math.max(0, prev.sparkIntensity - dt * 1.4),
      explosionFlash: Math.max(0, prev.explosionFlash - dt * 1.8),
      gasEvolutionRate: Math.max(0, prev.gasEvolutionRate - dt * 0.5),
      liquidVolumeMl: 0,
      activeReactions: [],
    };
  }

  const moles = { ...prev.moles };
  const gasEvolvedMoles = { ...prev.gasEvolvedMoles };
  const reactionExtents = { ...prev.reactionExtents };
  let vesselHealth = prev.vesselHealth;
  let isVesselBroken = false;
  let breakReasonUz = prev.breakReasonUz;
  let explosionFlash = Math.max(0, prev.explosionFlash - dt * 1.8);
  let maxShockReactionName = '';

  let tempC = prev.temperatureC;
  const tempK = Math.max(150, tempC + 273.15);

  // 1. Compute total thermal mass (m * Cp) in J/K (minimum empty glass vessel heat capacity ~ 45 J/K)
  let heatCapacityJPerK = 45;
  let waterMassG = (moles['H2O'] || 0) * 18.015;
  let totalSoluteMoles = 0;

  for (const [id, mol] of Object.entries(moles)) {
    if (mol <= 1e-7) continue;
    const spec = SPECIES_MAP[id];
    if (!spec || spec.defaultState === 'g') continue;
    const massG = mol * spec.molarMass;
    heatCapacityJPerK += massG * spec.specificHeat;
    if (id !== 'H2O' && spec.isSoluble) {
      totalSoluteMoles += mol;
    }
  }

  // Stirring accelerates heterogeneous & diffusion-limited reactions
  const stirTimer = Math.max(0, prev.stirTimer - dt);
  const stirMultiplier = stirTimer > 0 ? 1.85 : 1.0;

  const hasWater = (moles['H2O'] || 0) > 0.05;
  const activeReactions: ActiveReactionStatus[] = [];

  let totalReactionHeatKJ = 0;
  let gasEvolutionRate = 0;
  let gasPlumeColorHex = prev.gasPlumeColorHex;
  let maxGasRateForColor = 0;
  let sparkIntensity = 0;
  let sparkColor = prev.sparkColor;

  // 2. Evaluate all chemical reactions
  for (const rxn of REACTIONS) {
    // Check if all reactants are present in non-negligible amount
    let minLimitingRatio = Infinity;
    let limitingReagentId: string | null = null;
    let allReactantsPresent = true;

    for (const term of rxn.reactants) {
      const avail = moles[term.speciesId] || 0;
      if (avail <= 1e-5) {
        allReactantsPresent = false;
        break;
      }
      const ratio = avail / term.coeff;
      if (ratio < minLimitingRatio) {
        minLimitingRatio = ratio;
        limitingReagentId = term.speciesId;
      }
    }

    if (!allReactantsPresent || minLimitingRatio <= 1e-5) {
      continue;
    }

    const limitingSpec = limitingReagentId
      ? SPECIES_MAP[limitingReagentId]
      : null;

    // Check aqueous requirement
    if (rxn.requiresAqueous && !hasWater) {
      activeReactions.push({
        reactionId: rxn.id,
        equation: rxn.equation,
        nameUz: rxn.nameUz,
        rateMolPerSec: 0,
        totalReactedMoles: reactionExtents[rxn.id] || 0,
        limitingReagentId,
        limitingReagentFormula: limitingSpec?.displayFormula || null,
        blockedReasonUz: "Erituvchi (H₂O) qo'shilishi zarur",
        isActive: false,
        enthalpyKJ: rxn.enthalpyKJ,
        observationUz: rxn.observationUz,
        lawNoteUz: rxn.lawNoteUz,
      });
      continue;
    }

    // Check minimum temperature threshold (activation / ignition / thermal decomposition)
    if (rxn.minTempC !== undefined && tempC < rxn.minTempC) {
      activeReactions.push({
        reactionId: rxn.id,
        equation: rxn.equation,
        nameUz: rxn.nameUz,
        rateMolPerSec: 0,
        totalReactedMoles: reactionExtents[rxn.id] || 0,
        limitingReagentId,
        limitingReagentFormula: limitingSpec?.displayFormula || null,
        blockedReasonUz: `Qizdirish talab etiladi: T ≥ ${rxn.minTempC} °C (hozir ${tempC.toFixed(1)} °C)`,
        isActive: false,
        enthalpyKJ: rxn.enthalpyKJ,
        observationUz: rxn.observationUz,
        lawNoteUz: rxn.lawNoteUz,
      });
      continue;
    }

    // Check catalyst presence
    const hasCatalyst =
      rxn.catalystId !== undefined && (moles[rxn.catalystId] || 0) > 1e-4;
    const ea =
      hasCatalyst && rxn.catalyzedActivationEnergy !== undefined
        ? rxn.catalyzedActivationEnergy
        : rxn.activationEnergy;

    // Arrhenius rate constant k(T) = A * exp(-Ea / RT)
    const kT = rxn.rateFactor * Math.exp(-ea / (R_GAS * tempK));

    // Concentration/amount driving force
    let drivingFactor = 1.0;
    for (const term of rxn.reactants) {
      drivingFactor *= Math.min(2.0, Math.pow(moles[term.speciesId] || 0, 0.7));
    }

    // Special handling for dry thermal reactions where water shouldn't quench if water is absent, or if water blocks high temp
    let rate = kT * drivingFactor * stirMultiplier;

    // Clamp rate so reaction is visually observable and numerically stable
    rate = Math.min(rate, minLimitingRatio / dt);
    if (rate < 1e-6) {
      activeReactions.push({
        reactionId: rxn.id,
        equation: rxn.equation,
        nameUz: rxn.nameUz,
        rateMolPerSec: 0,
        totalReactedMoles: reactionExtents[rxn.id] || 0,
        limitingReagentId,
        limitingReagentFormula: limitingSpec?.displayFormula || null,
        blockedReasonUz: `Harorat past (${tempC.toFixed(0)} °C) — tezlik juda sekin`,
        isActive: false,
        enthalpyKJ: rxn.enthalpyKJ,
        observationUz: rxn.observationUz,
        lawNoteUz: rxn.lawNoteUz,
      });
      continue;
    }

    const dXi = Math.min(minLimitingRatio, rate * dt);

    // Apply stoichiometry: consume reactants, produce products
    for (const term of rxn.reactants) {
      moles[term.speciesId] = Math.max(
        0,
        (moles[term.speciesId] || 0) - term.coeff * dXi
      );
      if (moles[term.speciesId] < 1e-7) delete moles[term.speciesId];
    }

    for (const term of rxn.products) {
      const prodSpec = SPECIES_MAP[term.speciesId];
      if (prodSpec?.defaultState === 'g') {
        gasEvolvedMoles[term.speciesId] =
          (gasEvolvedMoles[term.speciesId] || 0) + term.coeff * dXi;
        const gRate = (term.coeff * dXi) / dt;
        gasEvolutionRate += gRate;
        if (gRate > maxGasRateForColor) {
          maxGasRateForColor = gRate;
          gasPlumeColorHex = rxn.gasColor || prodSpec.color;
        }
      } else {
        moles[term.speciesId] =
          (moles[term.speciesId] || 0) + term.coeff * dXi;
      }
    }

    reactionExtents[rxn.id] = (reactionExtents[rxn.id] || 0) + dXi;

    // Enthalpy heat release/absorption: Q = -dH * dXi (in kJ)
    totalReactionHeatKJ += -rxn.enthalpyKJ * dXi;

    if (rxn.hasSparks && rate > 0.01) {
      sparkIntensity = Math.min(1, Math.max(sparkIntensity, rate * 4));
      sparkColor = rxn.sparkColor || '#fb923c';
    }

    if (rxn.explosionFactor && rxn.explosionFactor > 0) {
      const fragility =
        prev.vessel === 'testTube' ? 1.45 : prev.vessel === 'flask' ? 0.9 : 1.0;
      const shockDamage = rxn.explosionFactor * dXi * 420 * fragility;
      if (shockDamage > 0.2) {
        vesselHealth = Math.max(0, vesselHealth - shockDamage);
        maxShockReactionName = rxn.nameUz;
        if (rxn.explosionFactor >= 0.7 && rate > 0.08) {
          explosionFlash = Math.max(explosionFlash, Math.min(1, rate * 1.5));
        }
      }
    }

    activeReactions.push({
      reactionId: rxn.id,
      equation: rxn.equation,
      nameUz: rxn.nameUz,
      rateMolPerSec: dXi / dt,
      totalReactedMoles: reactionExtents[rxn.id],
      limitingReagentId,
      limitingReagentFormula: limitingSpec?.displayFormula || null,
      blockedReasonUz: null,
      isActive: true,
      enthalpyKJ: rxn.enthalpyKJ,
      observationUz: hasCatalyst
        ? `${rxn.observationUz} (MnO₂ katalizatori bilan tezlashdi!)`
        : rxn.observationUz,
      lawNoteUz: rxn.lawNoteUz,
    });
  }

  // 3. Thermal Physics: Burner Heating, Ice Bath Cooling, Ambient Newton Cooling
  let externalHeatKW = 0;
  if (prev.thermalMode === 'burner' && prev.burnerPower > 0) {
    // Max burner thermal delivery ~ 0.95 kW (950 J/s), scaled cleanly by flame power
    const maxFlameTemp = 260 + (prev.burnerPower / 100) * 690; // up to 950°C
    if (tempC < maxFlameTemp) {
      externalHeatKW = (prev.burnerPower / 100) * 0.95 * (1 - Math.max(0, tempC - 400) / 800);
    }
  } else if (prev.thermalMode === 'ice' && prev.icePower > 0) {
    // Ice bath target ~ -8 °C
    const targetIceTemp = -8;
    const diff = tempC - targetIceTemp;
    externalHeatKW = -0.028 * (prev.icePower / 100) * diff;
  }

  // Ambient Newton heat exchange toward 20 °C
  const ambientLossKW = -0.0022 * (tempC - 20.0);

  const netHeatKJ =
    totalReactionHeatKJ + (externalHeatKW + ambientLossKW) * dt;
  tempC += (netHeatKJ * 1000) / heatCapacityJPerK;

  // 4. Phase transitions: Boiling Water (with ebullioscopic elevation) & I2 Sublimation
  let boilingRate = 0;
  if ((moles['H2O'] || 0) > 0.01) {
    const waterKg = Math.max(0.005, waterMassG / 1000);
    const molality = totalSoluteMoles / waterKg;
    const boilingPointC = 100 + Math.min(12, 0.512 * molality * 1.8);

    if (tempC >= boilingPointC) {
      const excessEnergyJ = (tempC - boilingPointC) * heatCapacityJPerK;
      // Latent heat of vaporization of water = 40,650 J/mol
      const evapMol = Math.min(moles['H2O'], excessEnergyJ / 40650);
      moles['H2O'] -= evapMol;
      if (moles['H2O'] < 1e-6) delete moles['H2O'];
      boilingRate = evapMol / dt;
      tempC = boilingPointC;
      gasEvolutionRate += boilingRate * 0.65;
      if (maxGasRateForColor < boilingRate * 0.5) {
        gasPlumeColorHex = '#f1f5f9';
      }
    }
  }

  // Sublimation of Iodine (I2) > 113.7 °C -> purple vapor!
  let sublimationRate = 0;
  if ((moles['I2'] || 0) > 1e-4 && tempC > 113.7) {
    const subRate = Math.min(
      moles['I2'] / dt,
      0.03 * ((tempC - 113.7) / 40)
    );
    const dSub = subRate * dt;
    moles['I2'] -= dSub;
    if (moles['I2'] < 1e-6) delete moles['I2'];
    sublimationRate = subRate;
    gasEvolutionRate += subRate * 2.5;
    gasPlumeColorHex = '#9333ea'; // Vivid purple iodine vapor
  }

  // Clamp physical temperature range
  tempC = Math.max(-22, Math.min(950, tempC));

  // Thermal shock from sudden Ice Bath on very hot glass (>290 °C)
  if (prev.thermalMode === 'ice' && prev.temperatureC > 290) {
    vesselHealth = Math.max(0, vesselHealth - dt * 140);
    maxShockReactionName = 'Muz hammomida keskin sovish (Termal shok)';
  }

  if (vesselHealth <= 0 && !isVesselBroken) {
    isVesselBroken = true;
    explosionFlash = 1.0;
    sparkIntensity = 1.0;
    breakReasonUz = maxShockReactionName
      ? `Portlash va keskin issiqlik zarbasi (${maxShockReactionName}) tufayli shisha idish chil-chil sindi!`
      : 'Haddan tashqari issiqlik va bosim tufayli shisha idish sindi!';
  }

  return recalculateDerivedProperties({
    ...prev,
    moles: isVesselBroken ? {} : moles,
    temperatureC: tempC,
    stirTimer,
    gasEvolvedMoles,
    reactionExtents,
    reactionHeatFlowKW: totalReactionHeatKJ / dt,
    boilingRate,
    sublimationRate,
    sparkIntensity,
    sparkColor,
    vesselHealth,
    isVesselBroken,
    breakReasonUz,
    explosionFlash,
    gasPlumeColorHex,
    gasEvolutionRate,
    activeReactions: isVesselBroken ? [] : activeReactions,
  });
}

/**
 * Computes liquid volume, pH, real solution color (chromophores + indicators + thermochromism),
 * precipitate grams & color, and solid metal/powder grams & color.
 */
export function recalculateDerivedProperties(
  state: SimulationState
): SimulationState {
  const moles = state.moles;
  const tempC = state.temperatureC;

  // 1. Liquid Volume (mL)
  let liquidVolumeMl = 0;
  for (const [id, mol] of Object.entries(moles)) {
    const spec = SPECIES_MAP[id];
    if (!spec) continue;
    if (id === 'H2O' || spec.defaultState === 'l') {
      liquidVolumeMl += (mol * spec.molarMass) / spec.density;
    } else if (spec.isSoluble && (moles['H2O'] || 0) > 0.01) {
      // Partial molar volume contribution of dissolved solute
      liquidVolumeMl += (mol * spec.molarMass) / (spec.density * 2.5);
    }
  }
  const volumeL = Math.max(0.02, liquidVolumeMl / 1000);

  // 2. Real Acid-Base pH Calculation
  let netProtonMoles = 0;
  for (const [id, mol] of Object.entries(moles)) {
    const spec = SPECIES_MAP[id];
    if (!spec || !spec.acidStrength) continue;
    netProtonMoles += mol * spec.acidStrength;
  }

  let pH = 7.0;
  if (liquidVolumeMl > 1) {
    const concH = netProtonMoles / volumeL;
    if (concH > 1e-6) {
      pH = Math.max(0.1, Math.min(6.95, -Math.log10(concH)));
    } else if (concH < -1e-6) {
      const pOH = Math.max(0.1, Math.min(6.95, -Math.log10(-concH)));
      pH = 14.0 - pOH;
    }
  }

  // 3. Solution Color Blending (Chromophores + Thermochromic Equilibria + Indicators)
  let rAcc = 204;
  let gAcc = 238;
  let bAcc = 255;
  let weightTotal = 0.35; // Base clear water refractive tint
  let opacity = liquidVolumeMl > 1 ? 0.25 : 0.0;

  // Dissolved colored ions
  for (const [id, mol] of Object.entries(moles)) {
    const spec = SPECIES_MAP[id];
    if (!spec || !spec.ionColor || mol <= 1e-5) continue;

    // Special thermochromism for CoCl2 (Le Chatelier equilibrium):
    // [Co(H2O)6]2+ (pink #fb7185) <-> [CoCl4]2- (cobalt blue #1d4ed8) around 52°C
    let ionColor = spec.ionColor;
    if (id === 'CoCl2') {
      const shift = Math.max(0, Math.min(1, (tempC - 30) / 40));
      ionColor = lerpColor('#fb7185', '#1d4ed8', shift);
    }

    const conc = mol / volumeL;
    const w = Math.min(3.0, conc * (spec.ionIntensity || 0.7) * 2.2);
    const [r, g, b] = hexToRgb(ionColor);
    rAcc += r * w;
    gAcc += g * w;
    bAcc += b * w;
    weightTotal += w;
    opacity = Math.max(opacity, Math.min(0.88, 0.28 + w * 0.22));
  }

  // PbI2 hot dissolution (Golden Rain: dissolves above 72°C!)
  const pbi2Moles = moles['PbI2'] || 0;
  const pbi2DissolvedFraction =
    pbi2Moles > 0 ? Math.max(0, Math.min(1, (tempC - 62) / 25)) : 0;
  if (pbi2DissolvedFraction > 0.1) {
    const [r, g, b] = hexToRgb('#fef08a');
    const w = pbi2DissolvedFraction * 0.6;
    rAcc += r * w;
    gAcc += g * w;
    bAcc += b * w;
    weightTotal += w;
  }

  // Indicators!
  if ((moles['Phenolphthalein'] || 0) > 1e-5 && liquidVolumeMl > 1) {
    if (pH > 8.2) {
      const strength = Math.min(1, (pH - 8.2) / 1.8) * 2.6;
      const [r, g, b] = hexToRgb('#ec4899'); // Vibrant magenta-pink
      rAcc += r * strength;
      gAcc += g * strength;
      bAcc += b * strength;
      weightTotal += strength;
      opacity = Math.max(opacity, 0.52);
    }
  }

  if ((moles['MethylOrange'] || 0) > 1e-5 && liquidVolumeMl > 1) {
    let indHex = '#eab308'; // yellow > 4.4
    if (pH < 3.1) indHex = '#ef4444'; // red
    else if (pH <= 4.4) {
      indHex = lerpColor('#ef4444', '#eab308', (pH - 3.1) / 1.3);
    }
    const [r, g, b] = hexToRgb(indHex);
    const strength = 2.2;
    rAcc += r * strength;
    gAcc += g * strength;
    bAcc += b * strength;
    weightTotal += strength;
    opacity = Math.max(opacity, 0.52);
  }

  const liquidColorHex = rgbToHex(
    rAcc / weightTotal,
    gAcc / weightTotal,
    bAcc / weightTotal
  );

  // 4. Precipitates & Solid Chunks
  let precipitateGrams = 0;
  let pR = 0,
    pG = 0,
    pB = 0;
  let solidChunkGrams = 0;
  let sR = 0,
    sG = 0,
    sB = 0;

  for (const [id, mol] of Object.entries(moles)) {
    if (mol <= 1e-5) continue;
    const spec = SPECIES_MAP[id];
    if (!spec) continue;
    if (spec.defaultState === 's' && (!spec.isSoluble || liquidVolumeMl < 2)) {
      let effectiveMol = mol;
      if (id === 'PbI2' && liquidVolumeMl > 5) {
        effectiveMol = mol * (1 - pbi2DissolvedFraction);
      }
      if (effectiveMol <= 1e-5) continue;

      const grams = effectiveMol * spec.molarMass;
      const col = spec.precipitateColor || spec.color;
      const [r, g, b] = hexToRgb(col);

      if (spec.category === 'metal' || id === 'S' || id === 'I2' || id === 'CaCO3' || id === 'CuO' || id === 'MnO2' || id === 'KMnO4') {
        solidChunkGrams += grams;
        sR += r * grams;
        sG += g * grams;
        sB += b * grams;
      } else {
        precipitateGrams += grams;
        pR += r * grams;
        pG += g * grams;
        pB += b * grams;
      }
    }
  }

  const precipitateColorHex =
    precipitateGrams > 0
      ? rgbToHex(pR / precipitateGrams, pG / precipitateGrams, pB / precipitateGrams)
      : '#ffffff';

  const solidChunkColorHex =
    solidChunkGrams > 0
      ? rgbToHex(sR / solidChunkGrams, sG / solidChunkGrams, sB / solidChunkGrams)
      : '#94a3b8';

  return {
    ...state,
    liquidVolumeMl,
    pH,
    liquidColorHex,
    liquidOpacity: opacity,
    precipitateGrams,
    precipitateColorHex,
    solidChunkGrams,
    solidChunkColorHex,
  };
}

export function setThermalModeInState(
  prev: SimulationState,
  mode: ThermalMode
): SimulationState {
  return { ...prev, thermalMode: mode };
}
