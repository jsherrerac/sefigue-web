/**
 * SHA-256 síncrono (FIPS 180-4). `crypto.subtle` solo existe en contextos
 * seguros y es asíncrono; aquí se sellan cinco renglones cortos en cada clic.
 * Es para la demostración de la bitácora, no para proteger nada.
 */
const primos: number[] = [];
for (let n = 2; primos.length < 64; n++) if (primos.every((p) => n % p)) primos.push(n);
const fraccion = (x: number) => ((x - Math.floor(x)) * 2 ** 32) >>> 0;
const K = primos.map((p) => fraccion(Math.cbrt(p)));
const H0 = primos.slice(0, 8).map((p) => fraccion(Math.sqrt(p)));

const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(texto: string): string {
  const datos = new TextEncoder().encode(texto);
  const largo = datos.length;
  const total = Math.ceil((largo + 9) / 64) * 64;
  const bloque = new Uint8Array(total);
  bloque.set(datos);
  bloque[largo] = 0x80;
  const vista = new DataView(bloque.buffer);
  vista.setUint32(total - 8, Math.floor((largo * 8) / 2 ** 32));
  vista.setUint32(total - 4, (largo * 8) >>> 0);

  const h = [...H0];
  const w = new Uint32Array(64);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15]!;
      const b = w[i - 2]!;
      const s0 = rot(a, 7) ^ rot(a, 18) ^ (a >>> 3);
      const s1 = rot(b, 17) ^ rot(b, 19) ^ (b >>> 10);
      w[i] = w[i - 16]! + s0 + w[i - 7]! + s1;
    }
    let [a, b, c, d, e, f, g, z] = h as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      z = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, z].forEach((x, i) => (h[i] = (h[i]! + x) >>> 0));
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}
