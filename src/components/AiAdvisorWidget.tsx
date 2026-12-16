import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ExternalLink,
  RotateCcw,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap.ts';
import { apiDatos, formatPen, formatUsd } from '../services/apiDatos.ts';
import type { AdvisorChatMessage, Producto } from '../types/erp.ts';

interface AiAdvisorWidgetProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  prefillQuery: string | null;
  onConsumePrefill: () => void;
  productos: Producto[];
  tipoCambio: number;
  whatsappVentas: string;
  hasStickyMobileBar: boolean;
  onSelectSku: (sku: string) => void;
  onAddToCart: (producto: Producto) => void;
}

const QUICK_PROMPTS = [
  '¿Qué bomba me recomiendas para un edificio de 4 pisos en Lima?',
  'Diferencia entre presión constante e hidroneumático de 50L',
  'Necesito una bomba sumergible para pozo profundo de 40 metros',
  '¿Qué accesorios necesito para automatizar mi electrobomba?',
];

export function AiAdvisorWidget({
  open,
  onOpen,
  onClose,
  prefillQuery,
  onConsumePrefill,
  productos,
  tipoCambio,
  whatsappVentas,
  hasStickyMobileBar,
  onSelectSku,
  onAddToCart,
}: AiAdvisorWidgetProps) {
  const [messages, setMessages] = useState<AdvisorChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Soy el Asesor Técnico Virtual de Sergel Perú. Cuéntame cuántos pisos tiene tu inmueble, si usas tanque elevado o presión directa, o qué caudal necesitas y te recomendaré los equipos disponibles en nuestro catálogo.',
      preguntas_sugeridas: QUICK_PROMPTS.slice(0, 2),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, onClose);

  useEffect(() => {
    if (open && prefillQuery) {
      setInput(prefillQuery);
      onConsumePrefill();
    }
  }, [open, prefillQuery, onConsumePrefill]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open]);

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const userMsg: AdvisorChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await apiDatos.askAdvisor(trimmed, historyPayload);
      const modelMsg: AdvisorChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: res.respuesta,
        skus_recomendados: res.skus_recomendados,
        preguntas_sugeridas: res.preguntas_sugeridas,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No pudimos conectar con el asesor virtual en este momento.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: 'Conversación reiniciada. Indícame tu aplicación (vivienda, edificio, pozo profundo, riego o piscina) y te sugiero el equipo ideal del catálogo.',
        preguntas_sugeridas: QUICK_PROMPTS.slice(0, 2),
      },
    ]);
    setErrorMsg(null);
  };

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.text;
  const whatsappConsultUrl = `https://wa.me/${whatsappVentas}?text=${encodeURIComponent(
    lastUserMessage
      ? `¡Hola SERGEL PERÚ! Estuve consultando con su asesor virtual sobre: "${lastUserMessage}". Quisiera confirmar disponibilidad y cotización.`
      : '¡Hola SERGEL PERÚ! Necesito asesoría técnica para elegir una electrobomba.'
  )}`;

  return (
    <>
      {/* Floating AI Advisor Trigger Button (icon-only, sits cleanly above WhatsApp button) */}
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Abrir Asesor Virtual con IA"
          title="Asesor Virtual IA"
          className={`fixed right-4 md:right-6 z-30 inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-900 text-white shadow-lg border border-slate-700 hover:bg-slate-800 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 cursor-pointer ${
            hasStickyMobileBar ? 'bottom-32 md:bottom-20' : 'bottom-18 md:bottom-20'
          }`}
        >
          <Bot className="w-5 h-5 text-sky-400 shrink-0" />
        </button>
      )}

      {/* Slide-over / Floating AI Advisor Panel */}
      {open && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px] focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label="Asesor Técnico Virtual con IA"
        >
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl border-l border-slate-200">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-sky-600 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white truncate">
                    Asesor Técnico Virtual
                  </h2>
                  <p className="text-[11px] text-slate-300 truncate">
                    Respuestas basadas en el catálogo real de Sergel Perú
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reiniciar conversación"
                  aria-label="Reiniciar conversación"
                  className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar asesor virtual"
                  className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50">
              {messages.length === 1 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Consultas frecuentes:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendQuestion(q)}
                        className="text-left text-xs text-slate-700 bg-white border border-slate-200 hover:border-sky-400 hover:bg-sky-50/60 px-3 py-2 rounded-lg transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const recommendedProducts = (msg.skus_recomendados ?? [])
                  .map((sku) => productos.find((p) => p.sku === sku))
                  .filter((p): p is Producto => Boolean(p));

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-2`}
                  >
                    <div
                      className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-sky-700 text-white'
                          : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>
                    </div>

                    {/* Recommended Product Cards inside Chat */}
                    {!isUser && recommendedProducts.length > 0 && (
                      <div className="w-full max-w-[92%] space-y-2">
                        {recommendedProducts.map((prod) => {
                          const agotado =
                            prod.stock_actual === 0 && prod.estado_stock === 'AGOTADO';
                          return (
                            <div
                              key={prod.sku}
                              className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[11px] font-mono text-slate-500">
                                    {prod.sku} · {prod.marca}
                                    {prod.potencia_hp ? ` · ${prod.potencia_hp} HP` : ''}
                                  </div>
                                  <div className="text-xs font-bold text-slate-900 leading-snug mt-0.5">
                                    {prod.nombre}
                                  </div>
                                </div>
                                <div className="text-right font-mono tabular-nums shrink-0">
                                  <div className="text-xs font-bold text-slate-900">
                                    {formatPen(prod.precio_usd, tipoCambio)}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {formatUsd(prod.precio_usd)}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                                <span
                                  className={`text-[11px] font-medium ${
                                    prod.stock_actual > 0
                                      ? 'text-emerald-700'
                                      : prod.estado_stock === 'A_PEDIDO'
                                        ? 'text-amber-700'
                                        : 'text-rose-700'
                                  }`}
                                >
                                  {prod.stock_actual > 0
                                    ? `Stock: ${prod.stock_actual} un.`
                                    : prod.estado_stock === 'A_PEDIDO'
                                      ? 'Sobre pedido'
                                      : 'Agotado'}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectSku(prod.sku);
                                    }}
                                    className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                                  >
                                    Ver ficha
                                  </button>
                                  <button
                                    type="button"
                                    disabled={agotado}
                                    onClick={() => onAddToCart(prod)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-45 rounded-md cursor-pointer"
                                  >
                                    <ShoppingBag className="w-3 h-3" />
                                    <span>Cotizar</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Follow-up Suggestions */}
                    {!isUser &&
                      msg.id !== 'welcome' &&
                      msg.preguntas_sugeridas &&
                      msg.preguntas_sugeridas.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 max-w-[92%]">
                          {msg.preguntas_sugeridas.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              disabled={loading}
                              onClick={() => void sendQuestion(sug)}
                              className="text-left text-[11px] text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-start">
                  <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-500">
                    Analizando especificaciones y stock del catálogo...
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 space-y-2">
                  <p>{errorMsg}</p>
                  <a
                    href={whatsappConsultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 hover:underline"
                  >
                    <span>Consultar directamente por WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer & WhatsApp Escalation Footer */}
            <div className="border-t border-slate-200 bg-white p-4 space-y-3 shrink-0">
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  data-autofocus
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ej. Bomba para 3 pisos y 2 baños..."
                  maxLength={1000}
                  className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Enviar consulta"
                  className="inline-flex items-center justify-center p-2.5 bg-sky-700 text-white rounded-lg hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-w-[44px] min-h-[44px] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>¿Prefieres atención humana inmediata?</span>
                <a
                  href={whatsappConsultUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900 whitespace-nowrap"
                >
                  <span>Ir a WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
