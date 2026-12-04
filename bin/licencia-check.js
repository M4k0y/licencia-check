#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { esLicencia, esReadme, formatear, revisarProyecto } from '../src/licencia.js';

const AYUDA = `Uso: licencia-check [carpeta] [--json]

  carpeta  un proyecto, o una carpeta con varios proyectos dentro (por defecto, la actual)
  --json   salida en JSON

Sale con código 1 si algún proyecto tiene problemas (útil en CI) y 2 si hay un error de uso.`;

function salir(mensaje) {
  console.error(`Error: ${mensaje}`);
  process.exit(2);
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(AYUDA);
  process.exit(0);
}
const mala = args.find((a) => a.startsWith('-') && a !== '--json');
if (mala) salir(`opción desconocida: ${mala}. Usa --help.`);
const rutas = args.filter((a) => !a.startsWith('-'));
if (rutas.length > 1) salir('indica una sola carpeta.');
const raiz = resolve(rutas[0] || '.');

const listar = (dir) =>
  readdirSync(dir, { withFileTypes: true }).map((e) => e.name + (e.isDirectory() ? '/' : ''));
const esProyecto = (archivos) => archivos.some((a) => a === '.git/' || a === '.git' || a === 'package.json');
const leer = (dir, archivo) => {
  try {
    if (statSync(join(dir, archivo)).size > 1_000_000) return ''; // no carga archivos enormes
    return readFileSync(join(dir, archivo), 'utf8');
  } catch {
    return null;
  }
};

function revisar(dir) {
  const archivos = listar(dir);
  let pkg = null;
  const crudo = archivos.includes('package.json') ? leer(dir, 'package.json') : null;
  if (crudo !== null) {
    try {
      pkg = JSON.parse(crudo);
    } catch {
      pkg = null;
    }
  }
  const resultado = revisarProyecto({
    nombre: basename(dir),
    archivos,
    pkg: pkg && typeof pkg === 'object' && !Array.isArray(pkg) ? pkg : null,
    licencias: archivos.filter(esLicencia).map((archivo) => ({ archivo, texto: leer(dir, archivo) || '' })),
    readme: (() => {
      const r = archivos.find(esReadme);
      return r ? leer(dir, r) ?? '' : null;
    })(),
  });
  if (crudo !== null && pkg === null) resultado.errores.push('package.json no es JSON válido');
  return resultado;
}

let archivosRaiz;
try {
  archivosRaiz = listar(raiz);
} catch {
  salir(`no se puede abrir la carpeta: ${rutas[0] || '.'}`);
}

let dirs;
if (esProyecto(archivosRaiz)) {
  dirs = [raiz];
} else {
  dirs = archivosRaiz
    .filter((a) => a.endsWith('/') && !a.startsWith('.') && a !== 'node_modules/')
    .map((a) => join(raiz, a.slice(0, -1)))
    .filter((d) => {
      try {
        return esProyecto(listar(d));
      } catch {
        return false;
      }
    })
    .sort();
}
if (dirs.length === 0) salir('no encuentro proyectos (carpetas con .git o package.json) aquí ni un nivel por debajo.');

const resultados = dirs.map(revisar);
process.stdout.write(args.includes('--json') ? JSON.stringify(resultados, null, 2) + '\n' : formatear(resultados));
process.exit(resultados.some((r) => r.errores.length) ? 1 : 0);
