export const $ = <T extends Element = HTMLElement>(s: string, en: ParentNode = document) => en.querySelector<T>(s)!;
export const $$ = <T extends Element = HTMLElement>(s: string, en: ParentNode = document) => [
  ...en.querySelectorAll<T>(s),
];
/** La persona pidió menos movimiento en su sistema. */
export const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
