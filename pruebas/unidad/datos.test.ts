import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { primeraRuptura, RENGLONES, sellar, VERSIONES_FALSAS } from '../../src/datos/bitacora';
import { avisoDe, DIAS_DE_AVISO, DOCUMENTOS, porVencer } from '../../src/datos/documentos';
import { describir, hojaDeVida, LIMITE_KM, POSICIONES } from '../../src/datos/llantas';
import { comoAltitud, comoHora, enRuta, PARADAS } from '../../src/datos/ruta';
import { CAMINO_GLSL, caminoY, caminoZ, giroEn, pendienteEn } from '../../src/escena/camino';
import { ambienteEn, MOMENTOS } from '../../src/escena/paleta';
import { PARADAS_3D } from '../../src/escena/tomas';
import { sha256 } from '../../src/lib/sha256';
import { posicionDelViaje } from '../../src/scripts/posicion';

describe('sha256', () => {
  it.each(['', 'abc', 'ñandú y café', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'x'.repeat(1000)])(
    'da lo mismo que Node para %j',
    (texto) => {
      expect(sha256(texto)).toBe(createHash('sha256').update(texto, 'utf8').digest('hex'));
    },
  );
});

describe('bitácora', () => {
  const guardados = sellar(RENGLONES);

  it('no se rompe si nadie toca nada', () => {
    expect(primeraRuptura(guardados, sellar(RENGLONES))).toBe(-1);
  });

  it.each(RENGLONES.map((_, i) => i))('se rompe desde el renglón %i en adelante', (i) => {
    const alterados = RENGLONES.map((r, j) => (j === i ? { ...r, que: VERSIONES_FALSAS[i]! } : r));
    const ahora = sellar(alterados);
    expect(primeraRuptura(guardados, ahora)).toBe(i);
    ahora.forEach((s, j) => (j < i ? expect(s).toBe(guardados[j]) : expect(s).not.toBe(guardados[j])));
  });

  it('la versión falsa siempre es distinta de la real', () => {
    expect(VERSIONES_FALSAS).toHaveLength(RENGLONES.length);
    RENGLONES.forEach((r, i) => expect(VERSIONES_FALSAS[i]).not.toBe(r.que));
  });
});

describe('vencimientos', () => {
  it('avisa a los quince días o menos, como TABDOC', () => {
    expect(DIAS_DE_AVISO).toBe(15);
    expect(porVencer({ ...DOCUMENTOS[0]!, dias: 15 })).toBe(true);
    expect(porVencer({ ...DOCUMENTOS[0]!, dias: 16 })).toBe(false);
  });

  it('el texto coincide con el estado', () => {
    for (const d of DOCUMENTOS) expect(avisoDe(d).startsWith('TABDOC ya avisó')).toBe(porVencer(d));
  });
});

describe('llantas', () => {
  it('son 22, numeradas como en RAB Tires', () => {
    expect(POSICIONES.map((p) => p.numero)).toEqual(Array.from({ length: 22 }, (_, i) => i + 1));
    expect(POSICIONES.filter((p) => p.lado === 'izquierdo').map((p) => p.numero)).toEqual([
      1, 3, 4, 7, 8, 11, 12, 15, 16, 19, 20,
    ]);
    const de = (g: string) => POSICIONES.filter((p) => p.grupo === g).length;
    expect([de('direccional'), de('tracción'), de('tráiler')]).toEqual([2, 8, 12]);
  });

  it('el costo por km sale de precio entre kilómetros', () => {
    for (const { numero } of POSICIONES) {
      const v = hojaDeVida(numero);
      expect(v.costoPorKm).toBeCloseTo(v.precio / v.kmTotal, 8);
      expect(v.kmPosicion).toBeLessThanOrEqual(v.kmTotal);
      expect(v.bajoRendimiento).toBe(v.kmTotal < LIMITE_KM);
    }
  });

  it('ninguna repite código', () => {
    expect(new Set(POSICIONES.map((p) => hojaDeVida(p.numero).codigo)).size).toBe(22);
  });

  it('escribe los miles con punto', () => {
    expect(describir(5).kmTotal).toMatch(/^\d{2,3}\.\d{3} km$/);
  });
});

describe('ruta', () => {
  it('pasa por cada parada y mezcla entre dos', () => {
    PARADAS.forEach((p, i) => expect(enRuta(i).altitud).toBe(p.altitud));
    expect(enRuta(0.5).altitud).toBe((PARADAS[0]!.altitud + PARADAS[1]!.altitud) / 2);
    expect(enRuta(99).cercana.id).toBe('llegada');
  });

  it('escribe horas y alturas en español', () => {
    expect(comoHora(4 * 60 + 40)).toBe('4:40 a. m.');
    expect(comoHora(12 * 60 + 5)).toBe('12:05 p. m.');
    expect(comoAltitud(2600)).toBe('2.600 m');
    expect(comoAltitud(1004)).toBe('1.000 m');
    expect(comoAltitud(220)).toBe('220 m');
  });

  it('hay una toma de cámara por parada', () => {
    expect(PARADAS_3D).toHaveLength(PARADAS.length);
  });
});

describe('scroll', () => {
  const topes = [0, 1700, 3400, 5100, 6800];
  it('nunca retrocede, no salta y llega al final', () => {
    let antes = 0;
    for (let y = 0; y <= 7000; y += 5) {
      const p = posicionDelViaje(y, topes, 900);
      expect(p).toBeGreaterThanOrEqual(antes);
      expect(p - antes).toBeLessThan(0.02);
      antes = p;
    }
    expect(antes).toBe(4);
  });

  it('cada enlace deja la cámara exacta en su parada', () => {
    topes.forEach((t, i) => expect(posicionDelViaje(t, topes, 900)).toBe(i));
  });
});

describe('escena', () => {
  it('la carretera es la misma en JavaScript y en la tarjeta gráfica', () => {
    const formula = (nombre: string) => {
      const linea = CAMINO_GLSL.split('\n').find((l) => l.includes(nombre))!;
      const ondas = [...linea.matchAll(/([\d.]+) \* sin\(x \* ([\d.]+) \+ ([\d.]+)\)/g)].map((m) => m.slice(1).map(Number));
      expect(ondas.length).toBeGreaterThan(1);
      return (x: number) => ondas.reduce((t, [a, f, o]) => t + a! * Math.sin(x * f! + o!), 0);
    };
    for (const x of [0, 137.5, 1200, 39999]) {
      expect(formula('caminoZ')(x)).toBeCloseTo(caminoZ(x), 2);
      expect(formula('caminoY')(x)).toBeCloseTo(caminoY(x), 2);
    }
  });

  it('la mula apunta hacia donde va la vía', () => {
    for (const x of [10, 500, 2200]) {
      const h = 0.01;
      expect(Math.tan(-giroEn(x))).toBeCloseTo((caminoZ(x + h) - caminoZ(x - h)) / (2 * h), 4);
      expect(Math.tan(pendienteEn(x))).toBeCloseTo((caminoY(x + h) - caminoY(x - h)) / (2 * h), 4);
    }
  });

  it('las horas van en orden y los extremos no se salen', () => {
    MOMENTOS.slice(1).forEach((m, i) => expect(m.t).toBeGreaterThan(MOMENTOS[i]!.t));
    expect(ambienteEn(-9)).toEqual(ambienteEn(MOMENTOS[0]!.t));
    expect(ambienteEn(9).noche).toBe(0);
  });
});
