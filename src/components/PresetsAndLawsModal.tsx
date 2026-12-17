import React from 'react';
import { X, Play, BookOpen, ScrollText, Download } from 'lucide-react';
import { PRESET_EXPERIMENTS } from '../chemistry/presets';
import { LabLogEntry, PresetExperiment } from '../chemistry/types';

export type ModalTab = 'presets' | 'journal' | 'laws' | null;

interface PresetsAndLawsModalProps {
  activeTab: ModalTab;
  onClose: () => void;
  onSelectPreset: (preset: PresetExperiment) => void;
  logs: LabLogEntry[];
  onClearLogs: () => void;
}

export const PresetsAndLawsModal: React.FC<PresetsAndLawsModalProps> = ({
  activeTab,
  onClose,
  onSelectPreset,
  logs,
  onClearLogs,
}) => {
  if (!activeTab) return null;

  const handleDownloadLogs = () => {
    const lines = logs.map(
      (l) =>
        `[${l.timestamp}] (${l.tempC.toFixed(1)} °C) ${l.messageUz}${
          l.equation ? ` | ${l.equation}` : ''
        }`
    );
    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kimyolab_tajriba_jurnali.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[84vh] bg-slate-900 border border-slate-800 rounded-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            {activeTab === 'presets' && (
              <Play className="w-4 h-4 text-cyan-400" />
            )}
            {activeTab === 'journal' && (
              <ScrollText className="w-4 h-4 text-cyan-400" />
            )}
            {activeTab === 'laws' && (
              <BookOpen className="w-4 h-4 text-cyan-400" />
            )}
            <h2 className="text-base font-semibold text-slate-100">
              {activeTab === 'presets' && 'Tayyor laboratoriya tajribalari'}
              {activeTab === 'journal' && 'Tajriba kuzatuv jurnali'}
              {activeTab === 'laws' && 'Amaldagi kimyo va termodinamika qonuniyatlari'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto lab-scroll p-6">
          {activeTab === 'presets' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PRESET_EXPERIMENTS.map((preset) => (
                <div
                  key={preset.id}
                  className="bg-slate-950/75 border border-slate-800 rounded-lg p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-cyan-400 font-medium mb-1">
                      {preset.categoryUz}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      {preset.titleUz}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      {preset.subtitleUz}
                    </p>
                    <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                      {preset.instructionsUz}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-mono text-slate-400 truncate">
                      {preset.reagents.map((r) => r.speciesId).join(' + ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPreset(preset);
                        onClose();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tajribani yuklash
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'journal' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Jami qaydlar: <strong className="text-slate-200 font-mono">{logs.length}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {logs.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleDownloadLogs}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Yuklab olish (.txt)</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClearLogs}
                        className="px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-950/50 rounded-md transition-colors cursor-pointer"
                      >
                        Tozalash
                      </button>
                    </>
                  )}
                </div>
              </div>

              {logs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Hozircha tajriba qaydlari yo&apos;q. Reagent qo&apos;shib reaksiyani boshlang.
                </div>
              ) : (
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950/60">
                  {logs.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-4 py-2.5 flex items-start justify-between gap-4 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="text-slate-200">{entry.messageUz}</div>
                        {entry.equation && (
                          <div className="font-mono text-cyan-400 text-[11px]">
                            {entry.equation}
                          </div>
                        )}
                      </div>
                      <div className="text-right font-mono text-[11px] text-slate-400 shrink-0">
                        <div>{entry.tempC.toFixed(1)} °C</div>
                        <div>{entry.timestamp}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'laws' && (
            <div className="space-y-5 text-xs leading-relaxed text-slate-300">
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-lg space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  1. Massaning saqlanish qonuni va Stexiometriya
                </h3>
                <p>
                  Har bir reaksiya aniq molyar koeffitsiyentlar asosida hisoblanadi (<span className="font-mono text-cyan-300">n = m / M</span>). Limitlovchi (yetishmaydigan) reagent to&apos;liq sarflanganda reaksiya to&apos;xtaydi, ortib qolgan modda esa idishda qoladi.
                </p>
              </div>

              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-lg space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  2. Arrenius kinetika tenglamasi va Harorat ta&apos;siri
                </h3>
                <p>
                  Reaksiya tezligi haroratga eksponensial bog&apos;liq: <span className="font-mono text-cyan-300">k(T) = A · exp(-Ea / RT)</span>. Gorelka bilan qizdirish tezlikni keskin oshiradi (Vant-Goff qoidasi), muz hammomida esa reaksiyalar sekinlashadi. Qattiq fazali (<span className="font-mono">Fe + S &gt; 180 °C</span>) va termik parchalanish (<span className="font-mono">Cu(OH)₂ &gt; 80 °C</span>) reaksiyalari faqat chegara haroratdan yuqorida boshlanadi.
                </p>
              </div>

              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-lg space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  3. Termodinamika va Entalpiya balansi (ΔH)
                </h3>
                <p>
                  Ekzotermik reaksiyalar (<span className="font-mono text-amber-300">ΔH &lt; 0</span>, masalan <span className="font-mono">Na + H₂O</span> yoki neytrallashish) issiqlik chiqarib haroratni ko&apos;taradi: <span className="font-mono text-cyan-300">ΔT = -ΔH·ξ / (Σm·c)</span>. Endotermik reaksiyalar (<span className="font-mono text-sky-300">ΔH &gt; 0</span>, masalan <span className="font-mono">Ba(OH)₂ + NH₄Cl</span>) esa eritmani sovutadi.
                </p>
              </div>

              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-lg space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  4. Kataliz, Le Shatelye prinsipi va Faza o&apos;tishlari
                </h3>
                <p>
                  <span className="font-mono">MnO₂</span> katalizatori sarflanmasdan <span className="font-mono">H₂O₂</span> aktivlanish energiyasini pasaytiradi. <span className="font-mono">PbI₂</span> va <span className="font-mono">CoCl₂</span> eritmalari haroratga qarab qaytar muvozanatini o&apos;zgartiradi. Suvli eritmalar 100 °C atrofida bug&apos;lanish issiqligini yutib qaynaydi; yod (I₂) esa 113.7 °C da binafsha bug&apos;ga sublimatsiyalanadi.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
