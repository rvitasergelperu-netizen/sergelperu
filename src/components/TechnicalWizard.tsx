import { useState } from 'react';
import { ArrowRight, Bot, Check, RotateCcw } from 'lucide-react';
import type { AplicacionWizard, Producto, VoltajeBomba } from '../types/erp.ts';

export interface WizardCriteria {
  aplicacion: AplicacionWizard | '';
  altura: '1-2' | '3-5' | '5+' | 'pozo' | '';
  voltaje: VoltajeBomba | '';
}

export function matchesWizardCriteria(
  producto: Producto,
  criteria: WizardCriteria | null | undefined
): boolean {
  if (!criteria) return true;
  if (criteria.aplicacion && !producto.aplicaciones.includes(criteria.aplicacion)) {
    return false;
  }
  if (criteria.voltaje && producto.voltaje !== criteria.voltaje) {
    return false;
  }
  if (criteria.altura === 'pozo' && producto.categoria !== 'Sumergibles') {
    return false;
  }
  if (criteria.altura === '5+' && producto.altura_max !== null && producto.altura_max < 35) {
    return false;
  }
  return true;
}

export function formatWizardCriteriaSummary(criteria: WizardCriteria): string {
  const parts: string[] = [];
  const appMatch = APLICACIONES.find((a) => a.id === criteria.aplicacion);
  if (appMatch) parts.push(appMatch.label);
  const altMatch = ALTURAS.find((a) => a.id === criteria.altura);
  if (altMatch) parts.push(altMatch.label);
  if (criteria.voltaje) parts.push(criteria.voltaje);
  return parts.join(' · ');
}

interface TechnicalWizardProps {
  onApply: (criteria: WizardCriteria) => void;
  onReset: () => void;
  onOpenAdvisor?: () => void;
}

const APLICACIONES: { id: AplicacionWizard; label: string; detail: string }[] = [
  { id: 'domestico', label: 'Doméstico / Cisterna a Tanque', detail: 'Viviendas y edificios' },
  { id: 'presion', label: 'Presión Constante', detail: 'Duchas simultáneas sin tanque elevado' },
  { id: 'achique', label: 'Achique / Aguas Servidas', detail: 'Sótanos, desagües y sólidos' },
  { id: 'agricola', label: 'Agrícola / Riego', detail: 'Fundos, canales y pozos' },
  { id: 'piscina', label: 'Piscina y Recirculación', detail: 'Pre-filtro de hojas y cloro' },
];

const ALTURAS: { id: WizardCriteria['altura']; label: string; detail: string }[] = [
  { id: '1-2', label: '1 a 2 pisos', detail: 'Hasta 15 m de altura manométrica' },
  { id: '3-5', label: '3 a 5 pisos', detail: '16 a 35 m de altura manométrica' },
  { id: '5+', label: 'Más de 5 pisos', detail: 'Alta demanda > 35 m' },
  { id: 'pozo', label: 'Pozo profundo (>15 m)', detail: 'Sumergible tubular 4" o mayor' },
];

const VOLTAJES: { id: VoltajeBomba; label: string; detail: string }[] = [
  { id: 'Monofásico 220V', label: 'Monofásico 220V', detail: 'Suministro residencial estándar en Perú' },
  { id: 'Trifásico 220/380V', label: 'Trifásico 220V / 380V', detail: 'Edificios comerciales e industria' },
  { id: 'Combustión', label: 'Combustión (Diésel / Gasolina)', detail: 'Zonas rurales sin red eléctrica' },
];

export function TechnicalWizard({ onApply, onReset, onOpenAdvisor }: TechnicalWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [criteria, setCriteria] = useState<WizardCriteria>({
    aplicacion: '',
    altura: '',
    voltaje: '',
  });

  const handleSelectAplicacion = (id: AplicacionWizard) => {
    const next = { ...criteria, aplicacion: id };
    setCriteria(next);
    setStep(2);
  };

  const handleSelectAltura = (id: WizardCriteria['altura']) => {
    const next = { ...criteria, altura: id };
    setCriteria(next);
    setStep(3);
  };

  const handleSelectVoltaje = (id: VoltajeBomba) => {
    const next = { ...criteria, voltaje: id };
    setCriteria(next);
    onApply(next);
  };

  const handleReset = () => {
    setCriteria({ aplicacion: '', altura: '', voltaje: '' });
    setStep(1);
    onReset();
  };

  return (
    <section
      id="asistente"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 lg:p-8"
      aria-labelledby="wizard-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-100">
        <div>
          <p className="text-xs font-medium text-sky-700 mb-0.5 sm:mb-1">Asistente técnico guiado</p>
          <h2 id="wizard-heading" className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900">
            ¿Qué bomba necesito?
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {onOpenAdvisor && (
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Asesor IA</span>
            </button>
          )}
          {[1, 2, 3].map((s) => {
            const completed =
              (s === 1 && criteria.aplicacion !== '') ||
              (s === 2 && criteria.altura !== '') ||
              (s === 3 && criteria.voltaje !== '');
            const active = step === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStep(s as 1 | 2 | 3)}
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : completed
                      ? 'bg-sky-50 text-sky-800 border border-sky-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {completed && !active ? <Check className="w-3.5 h-3.5" /> : null}
                <span>Paso {s}</span>
              </button>
            );
          })}

          {(criteria.aplicacion || criteria.altura || criteria.voltaje) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          )}
        </div>
      </div>

      <div className="pt-4 sm:pt-5">
        {step === 1 && (
          <div>
            <p className="text-xs sm:text-sm font-medium text-slate-700 mb-3">
              1. Seleccione la aplicación principal del equipo:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
              {APLICACIONES.map((item) => {
                const selected = criteria.aplicacion === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAplicacion(item.id)}
                    className={`text-left p-3 sm:p-4 rounded-lg border transition-colors min-h-[56px] sm:min-h-[72px] cursor-pointer ${
                      selected
                        ? 'border-sky-600 bg-sky-50/70'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5 sm:mt-1">{item.detail}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="text-sm font-medium text-slate-700 mb-3">
              2. Indique la altura de edificación o profundidad requerida:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ALTURAS.map((item) => {
                const selected = criteria.altura === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAltura(item.id)}
                    className={`text-left p-4 rounded-lg border transition-colors min-h-[72px] cursor-pointer ${
                      selected
                        ? 'border-sky-600 bg-sky-50/70'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500 mt-1">{item.detail}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <p className="text-sm font-medium text-slate-700 mb-3">
              3. Elija el suministro eléctrico disponible en obra:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {VOLTAJES.map((item) => {
                const selected = criteria.voltaje === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectVoltaje(item.id)}
                    className={`flex items-center justify-between text-left p-4 rounded-lg border transition-colors min-h-[72px] cursor-pointer ${
                      selected
                        ? 'border-sky-600 bg-sky-50/70'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                      <div className="text-xs text-slate-500 mt-1">{item.detail}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-sky-700 shrink-0 ml-3" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
