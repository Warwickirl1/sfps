export { vide } from './cinesang.js';
export const DUREE = 1, prepare = async () => {};
export class Decor { async chauffe() {} remove() {} }
export class Emballement { constructor() { this.u = 0; } tick(dt) { this.u += dt; } get fini() { return this.u >= DUREE; } cam() {} remove() {} }
