interface WhatsAppFloatingButtonProps {
  whatsappVentas: string;
  hasStickyMobileBar: boolean;
}

export function WhatsAppFloatingButton({
  whatsappVentas,
  hasStickyMobileBar,
}: WhatsAppFloatingButtonProps) {
  const supportUrl = `https://wa.me/${whatsappVentas}?text=${encodeURIComponent(
    '¡Hola SERGEL PERÚ! Necesito atención al cliente y asesoría para elegir una bomba de agua.'
  )}`;

  return (
    <a
      href={supportUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Atención al cliente por WhatsApp"
      className={`fixed right-4 md:right-6 z-30 inline-flex items-center justify-center sm:gap-2.5 w-12 h-12 sm:w-auto sm:h-auto sm:px-4 sm:py-3 rounded-full bg-emerald-700 text-white shadow-lg hover:bg-emerald-800 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
        hasStickyMobileBar ? 'bottom-16 md:bottom-6' : 'bottom-4 md:bottom-6'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="w-5 h-5 fill-current shrink-0"
        aria-hidden="true"
      >
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.77 14.01c-.24.68-1.41 1.3-1.95 1.38-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.51-.15.18-.32.4-.45.54-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.16 1.03 2.13 1.35 2.43 1.5.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.08.13.08.74-.16 1.42z" />
      </svg>
      <span className="text-xs font-semibold whitespace-nowrap hidden sm:inline">
        Atención WhatsApp
      </span>
    </a>
  );
}
