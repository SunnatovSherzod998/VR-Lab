import React, { useMemo, useState } from 'react';
import { Plus, Search, FlaskConical } from 'lucide-react';
import { CHEMICAL_CATALOG } from '../chemistry/catalog';
import { ChemicalSpecies, ReagentCategory } from '../chemistry/types';

interface ElementsPanelProps {
  onAddReagent: (speciesId: string, moles: number) => void;
  vesselMoles: Record<string, number>;
}

const CATEGORIES: Array<{ id: ReagentCategory; label: string }> = [
  { id: 'all', label: 'Barchasi' },
  { id: 'metal', label: 'Metallar' },
  { id: 'acid', label: 'Kislotalar' },
  { id: 'base', label: 'Ishqorlar' },
  { id: 'salt', label: 'Tuz / Oksid' },
  { id: 'solvent', label: 'Erituvchi' },
  { id: 'indicator', label: 'Kataliz / Ind.' },
];

const DOSAGES = [0.05, 0.1, 0.25, 0.5];

const STATE_LABELS: Record<string, string> = {
  s: 'qattiq (q)',
  l: 'suyuq (s)',
  aq: 'eritma (aq)',
  g: 'gaz (g)',
};

function Reagent2DGlyph({ species }: { species: ChemicalSpecies }) {
  const fill = species.color;
  if (species.defaultState === 's') {
    if (species.category === 'metal') {
      // 2D Metallic ingot / ribbon icon
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="34" height="34" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1" />
          <polygon points="10,27 15,13 30,13 25,27" fill={fill} stroke="#94a3b8" strokeWidth="1" />
          <line x1="15" y1="13" x2="22" y2="18" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2" />
        </svg>
      );
    }
    // 2D Crystalline powder / solid icon
    return (
      <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
        <rect x="3" y="3" width="34" height="34" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1" />
        <polygon points="20,9 29,18 24,30 14,29 11,17" fill={fill} stroke="#64748b" strokeWidth="1" />
        <polyline points="20,9 21,21 29,18" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="21" y1="21" x2="14" y2="29" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1" />
      </svg>
    );
  }

  // 2D Liquid / Solution reagent bottle icon
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
      <rect x="3" y="3" width="34" height="34" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1" />
      <path
        d="M16 8 H24 V13 L29 22 V30 C29 31.1 28.1 32 27 32 H13 C11.9 32 11 31.1 11 30 V22 L16 13 V8 Z"
        fill="#1e293b"
        stroke="#64748b"
        strokeWidth="1.2"
      />
      <path
        d="M12.5 22.5 L27.5 22.5 V29.5 C27.5 30.2 27 30.8 26.2 30.8 H13.8 C13 30.8 12.5 30.2 12.5 29.5 Z"
        fill={fill}
        fillOpacity={Math.max(0.45, species.opacity)}
      />
      <rect x="15" y="6.5" width="10" height="2" rx="1" fill="#475569" />
    </svg>
  );
}

function formatEquivalentAmount(species: ChemicalSpecies, moles: number): string {
  if (species.defaultState === 'aq' && species.id !== 'H2O' && species.defaultMolarity) {
    const ml = (moles / species.defaultMolarity) * 1000;
    return `${ml.toFixed(0)} mL`;
  }
  if (species.id === 'H2O') {
    const ml = (moles * species.molarMass) / species.density;
    return `${ml.toFixed(0)} mL`;
  }
  const grams = moles * species.molarMass;
  return `${grams.toFixed(1)} g`;
}

export const ElementsPanel: React.FC<ElementsPanelProps> = ({
  onAddReagent,
  vesselMoles,
}) => {
  const [category, setCategory] = useState<ReagentCategory>('all');
  const [query, setQuery] = useState('');
  const [dosageMol, setDosageMol] = useState<number>(0.1);
  const [selectedInfoId, setSelectedInfoId] = useState<string | null>(null);

  const catalogItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHEMICAL_CATALOG.filter((item) => {
      if (!item.inCatalog) return false;
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.nameUz.toLowerCase().includes(q) ||
        item.formula.toLowerCase().includes(q) ||
        item.nameIupac.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <aside
      aria-label="2D Elementlar va Reagentlar ro'yxati"
      className="w-[340px] xl:w-[375px] shrink-0 h-full flex flex-col bg-slate-900 border-r border-slate-800 select-none z-20"
    >
      {/* Header & Search */}
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FlaskConical className="w-4 h-4 text-cyan-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-100 truncate">
              Reagentlar va Elementlar (2D)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400 shrink-0">
            {catalogItems.length} ta
          </span>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Formula yoki nom (mas. CuSO4, Na)..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
          />
        </div>

        {/* Dosage Selector */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400 whitespace-nowrap">Miqdor (n):</span>
          <div className="flex items-center gap-1 p-0.5 bg-slate-950 border border-slate-800 rounded-lg">
            {DOSAGES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDosageMol(d)}
                className={`px-2 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  dosageMol === d
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {d} mol
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat.id
                  ? 'bg-slate-800 text-cyan-300 border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable 2D Reagent Cards List */}
      <div className="flex-1 overflow-y-auto lab-scroll p-3 space-y-2">
        {catalogItems.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Mos keladigan element yoki reagent topilmadi.
          </div>
        ) : (
          catalogItems.map((species) => {
            const inVessel = vesselMoles[species.id] || 0;
            const isExpanded = selectedInfoId === species.id;
            const eqLabel = formatEquivalentAmount(species, dosageMol);

            return (
              <div
                key={species.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    'application/x-kimyolab-reagent',
                    JSON.stringify({ speciesId: species.id, moles: dosageMol })
                  );
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                className="group bg-slate-950/70 hover:bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-lg p-2.5 transition-colors cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-3">
                  <Reagent2DGlyph species={species} />

                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() =>
                      setSelectedInfoId(isExpanded ? null : species.id)
                    }
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-bold font-mono text-slate-100">
                        {species.displayFormula}
                      </span>
                      <span className="text-xs text-slate-300 font-medium truncate">
                        {species.nameUz}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 font-mono">
                      <span>M={species.molarMass.toFixed(1)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{STATE_LABELS[species.defaultState]}</span>
                      {inVessel > 0.0001 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-cyan-400">
                            {inVessel.toFixed(2)} mol
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddReagent(species.id, dosageMol)}
                    title={`${species.nameUz} qo'shish (${dosageMol} mol ≈ ${eqLabel})`}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-cyan-500 text-slate-100 hover:text-slate-950 border border-slate-700 hover:border-cyan-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{eqLabel}</span>
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] leading-relaxed text-slate-400">
                    <span className="text-slate-300 font-medium">
                      {species.nameIupac}:
                    </span>{' '}
                    {species.descriptionUz}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Subtle footer tip */}
      <div className="px-4 py-2.5 border-t border-slate-800 text-[11px] text-slate-400 bg-slate-950/60">
        Qo&apos;shish uchun tugmani bosing yoki kartochkani 3D idishga sudrab tashlang.
      </div>
    </aside>
  );
};
