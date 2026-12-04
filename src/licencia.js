// Funciones puras: reciben textos ya leídos y devuelven datos. No tocan disco ni red.

// Orden importante: las variantes (AGPL, LGPL) antes que GPL.
const FIRMAS = [
  ['AGPL-3.0', (t) => /GNU AFFERO GENERAL PUBLIC LICENSE/i.test(t)],
  ['LGPL-3.0', (t) => /GNU LESSER GENERAL PUBLIC LICENSE/i.test(t) && /Version 3/i.test(t)],
  ['LGPL-2.1', (t) => /GNU (LESSER|LIBRARY) GENERAL PUBLIC LICENSE/i.test(t)],
  ['GPL-3.0', (t) => /GNU GENERAL PUBLIC LICENSE/i.test(t) && /Version 3/i.test(t)],
  ['GPL-2.0', (t) => /GNU GENERAL PUBLIC LICENSE/i.test(t) && /Version 2/i.test(t)],
  ['Apache-2.0', (t) => /Apache License/i.test(t) && /Version 2\.0/i.test(t)],
  ['MPL-2.0', (t) => /Mozilla Public License,? (Version|v\.?) ?2\.0/i.test(t)],
  ['Unlicense', (t) => /free and unencumbered software released into the public domain/i.test(t)],
  ['ISC', (t) => /Permission to use, copy, modify, and\/or distribute this software for any purpose/i.test(t)],
  ['BlueOak-1.0.0', (t) => /Blue Oak Model License/i.test(t)],
  ['Artistic-2.0', (t) => /The Artistic License 2\.0/i.test(t)],
  ['CC0-1.0', (t) => /CC0 1\.0 Universal/i.test(t)],
  ['MIT', (t) => /Permission is hereby granted, free of charge/i.test(t)],
  ['BSD-3-Clause', (t) => /Redistribution and use in source and binary forms/i.test(t) && /Neither the name/i.test(t)],
  ['BSD-2-Clause', (t) => /Redistribution and use in source and binary forms/i.test(t)],
];

/** Identificador SPDX aproximado a partir del texto de una licencia, o null. */
export function detectarLicencia(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  const firma = FIRMAS.find(([, prueba]) => prueba(t));
  return firma ? firma[0] : null;
}

/** "GPL-3.0-or-later" → "GPL-3.0"; "(MIT OR Apache-2.0)" → ["MIT", "Apache-2.0"]. */
export function idsDeExpresion(expr) {
  return String(expr)
    .replace(/[()]/g, ' ')
    .split(/\s+(?:OR|AND|WITH)\s+|\s+/i)
    .filter(Boolean)
    .map((id) => id.replace(/-(only|or-later)$/i, '').replace(/\+$/, ''));
}

/** Campo de licencia de package.json, incluidas las formas antiguas ({type}, "licenses": [...]). */
export function licenciaDeclarada(pkg) {
  if (!pkg) return null;
  const tipo = (l) => (typeof l === 'string' ? l : l && typeof l.type === 'string' ? l.type : null);
  if (pkg.license) return tipo(pkg.license)?.trim() || null;
  if (Array.isArray(pkg.licenses)) {
    const tipos = pkg.licenses.map(tipo).filter(Boolean);
    return tipos.length ? tipos.join(' OR ') : null;
  }
  return null;
}

export const esLicencia = (nombre) => /^(licen[cs]e|copying)(-[\w-]+)?(\.(md|txt|rst|markdown))?$/i.test(nombre);
export const esReadme = (nombre) => /^readme(\.[a-z]+)?$/i.test(nombre);

/**
 * Revisa un proyecto.
 * @param {{nombre:string, archivos:string[], licencias?:{archivo:string,texto:string}[],
 *          readme?:string|null, pkg?:object|null}} datos
 *   archivos = nombres del primer nivel (las carpetas terminan en "/").
 * @returns {{nombre:string, licencia:string|null, errores:string[], avisos:string[]}}
 */
export function revisarProyecto({ nombre, archivos, licencias = [], readme = null, pkg = null }) {
  const errores = [];
  const avisos = [];
  const declarada = licenciaDeclarada(pkg);
  const detectadas = licencias.map((l) => detectarLicencia(l.texto)).filter(Boolean);

  if (declarada && /^UNLICENSED$/i.test(declarada)) {
    avisos.push('package.json lo marca como privado (UNLICENSED)');
  } else if (declarada && /^SEE LICEN[CS]E IN /i.test(declarada)) {
    const archivo = declarada.replace(/^SEE LICEN[CS]E IN /i, '').trim();
    if (!archivos.includes(archivo)) errores.push(`package.json remite a ${archivo}, que no existe`);
  } else if (licencias.length === 0) {
    errores.push(declarada ? `sin archivo de licencia (package.json dice ${declarada})` : 'sin licencia');
  } else {
    if (detectadas.length === 0) avisos.push(`no reconozco el texto de ${licencias[0].archivo}`);
    if (pkg && !declarada) avisos.push('package.json sin campo "license"');
    if (declarada && detectadas.length) {
      // Acepta nombres no SPDX habituales: "Apache 2.0", "MIT License".
      const norma = (x) => String(x).toLowerCase().replace(/licen[cs]e/g, '').replace(/[^a-z0-9]/g, '');
      const ids = [declarada.replace(/-(only|or-later)$/i, ''), ...idsDeExpresion(declarada)].map(norma);
      const fuera = detectadas.filter((d) => !ids.includes(norma(d)));
      if (fuera.length) errores.push(`package.json dice ${declarada} pero el archivo parece ${fuera.join(', ')}`);
    }
  }

  if (readme === null) errores.push('sin README');
  else if (readme.replace(/\s|#/g, '').length < 20) errores.push('README casi vacío');

  const licencia = detectadas.length ? [...new Set(detectadas)].join(' + ') : declarada;
  return { nombre, licencia, errores, avisos };
}

/** Texto para el terminal. */
export function formatear(resultados) {
  const lineas = resultados.map((r) => {
    const marca = r.errores.length ? '✗' : r.avisos.length ? '!' : '✓';
    const notas = [...r.errores, ...r.avisos.map((a) => `aviso: ${a}`)];
    return `${marca} ${r.nombre}  ${r.licencia || '—'}${notas.length ? '\n    ' + notas.join('\n    ') : ''}`;
  });
  const mal = resultados.filter((r) => r.errores.length).length;
  const n = resultados.length;
  const proyectos = n === 1 ? 'proyecto' : 'proyectos';
  lineas.push('', mal ? `${mal} de ${n} ${proyectos} con problemas.` : `${n} ${proyectos} ${n === 1 ? 'revisado' : 'revisados'}, todo en orden.`);
  return lineas.join('\n') + '\n';
}
