/**
 * A dónde lleva el botón de contacto. El número no está en el código porque el
 * repositorio es público: llega por la variable PUBLIC_WHATSAPP al compilar.
 */
const numero = (import.meta.env.PUBLIC_WHATSAPP ?? '').replace(/\D/g, '');
const saludo = 'Hola, vi la página de Sefigue. Trabajo en una transportadora y quiero preguntarles por';

export const contacto = numero
  ? {
      tipo: 'whatsapp' as const,
      accion: 'Escribir por WhatsApp',
      url: `https://wa.me/${numero}?text=${encodeURIComponent(saludo)}`,
    }
  : {
      tipo: 'github' as const,
      accion: 'Ver nuestro GitHub',
      url: 'https://github.com/jsherrerac',
    };
