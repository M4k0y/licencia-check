import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { licenciaDeclarada, detectarLicencia, idsDeExpresion, revisarProyecto, formatear, esLicencia, esReadme } from '../src/licencia.js';

const BIN = fileURLToPath(new URL('../bin/licencia-check.js', import.meta.url));
const MIT = readFileSync(fileURLToPath(new URL('../LICENSE', import.meta.url)), 'utf8');
const README = '# Demo\n\nHace una cosa concreta y bien explicada.\n';
const ejecutar = (...a) => spawnSync(process.execPath, [BIN, ...a], { encoding: 'utf8' });

test('detecta licencias comunes por su texto', () => {
  assert.equal(detectarLicencia(MIT), 'MIT');
  assert.equal(detectarLicencia('GNU AFFERO GENERAL PUBLIC LICENSE\nVersion 3'), 'AGPL-3.0');
  assert.equal(detectarLicencia('GNU LESSER GENERAL PUBLIC LICENSE\n Version 3, 29 June 2007'), 'LGPL-3.0');
  assert.equal(detectarLicencia('GNU GENERAL PUBLIC LICENSE\n Version 2, June 1991'), 'GPL-2.0');
  assert.equal(detectarLicencia('Apache License\n Version 2.0, January 2004'), 'Apache-2.0');
  assert.equal(detectarLicencia('Redistribution and use in source and binary forms... Neither the name'), 'BSD-3-Clause');
  assert.equal(detectarLicencia('# Blue Oak Model License\n\nVersion 1.0.0'), 'BlueOak-1.0.0');
  assert.equal(detectarLicencia('GNU GENERAL PUBLIC LICENSE\n Version 3, 29 June 2007'), 'GPL-3.0');
  assert.equal(detectarLicencia('Mozilla Public License Version 2.0'), 'MPL-2.0');
  assert.equal(detectarLicencia('This is free and unencumbered software released into the public domain.'), 'Unlicense');
  assert.equal(detectarLicencia('Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee'), 'ISC');
  assert.equal(detectarLicencia('Redistribution and use in source and binary forms, with or without'), 'BSD-2-Clause');
  assert.equal(detectarLicencia('The Artistic License 2.0'), 'Artistic-2.0');
  assert.equal(detectarLicencia('CC0 1.0 Universal'), 'CC0-1.0');
  assert.equal(detectarLicencia('Todos los derechos reservados'), null);
  assert.equal(licenciaDeclarada({ licenses: [{ type: 'MIT' }, { type: 'Apache-2.0' }] }), 'MIT OR Apache-2.0');
  assert.equal(licenciaDeclarada({ license: { type: 'ISC' } }), 'ISC');
  assert.equal(licenciaDeclarada({ license: 42 }), null);
});

test('expresiones SPDX', () => {
  assert.deepEqual(idsDeExpresion('(MIT OR Apache-2.0)'), ['MIT', 'Apache-2.0']);
  assert.deepEqual(idsDeExpresion('GPL-3.0-or-later'), ['GPL-3.0']);
  assert.deepEqual(idsDeExpresion('GPL-2.0+'), ['GPL-2.0']);
  assert.ok(esLicencia('LICENSE') && esLicencia('licence.md') && esLicencia('LICENSE-MIT') && esLicencia('COPYING'));
  assert.ok(!esLicencia('license-checker.js') && !esLicencia('license.js'), 'código con nombre parecido no es una licencia');
  assert.ok(esReadme('README.md') && esReadme('readme') && !esReadme('README-old.txt'));
});

test('caso normal: proyecto en orden', () => {
  const r = revisarProyecto({ nombre: 'ok', archivos: ['LICENSE', 'README.md', 'package.json'], licencias: [{ archivo: 'LICENSE', texto: MIT }], readme: README, pkg: { license: 'MIT' } });
  assert.deepEqual(r, { nombre: 'ok', licencia: 'MIT', errores: [], avisos: [] });
});

test('caso límite: doble licencia, UNLICENSED, SEE LICENSE IN y README vacío', () => {
  const doble = revisarProyecto({ nombre: 'd', archivos: [], licencias: [{ archivo: 'LICENSE-MIT', texto: MIT }, { archivo: 'LICENSE-APACHE', texto: 'Apache License Version 2.0' }], readme: README, pkg: { license: '(MIT OR Apache-2.0)' } });
  assert.deepEqual(doble.errores, []);
  assert.equal(doble.licencia, 'MIT + Apache-2.0');
  const privado = revisarProyecto({ nombre: 'p', archivos: [], readme: README, pkg: { license: 'UNLICENSED' } });
  assert.deepEqual(privado.errores, []);
  assert.equal(privado.avisos.length, 1);
  const remite = revisarProyecto({ nombre: 's', archivos: ['EULA.txt'], readme: README, pkg: { license: 'SEE LICENSE IN EULA.txt' } });
  assert.deepEqual(remite.errores, []);
  const vacio = revisarProyecto({ nombre: 'v', archivos: [], licencias: [{ archivo: 'LICENSE', texto: MIT }], readme: '# v\n' });
  assert.deepEqual(vacio.errores, ['README casi vacío']);
  const raro = revisarProyecto({ nombre: 'r', archivos: [], licencias: [{ archivo: 'LICENSE', texto: 'Licencia propia' }], readme: README, pkg: { license: 'MIT' } });
  assert.deepEqual(raro.errores, []);
  const informal = revisarProyecto({ nombre: 'i', archivos: [], licencias: [{ archivo: 'LICENSE', texto: 'Apache License Version 2.0' }], readme: README, pkg: { license: 'Apache 2.0' } });
  assert.deepEqual(informal.errores, []);
  assert.match(raro.avisos[0], /no reconozco/);
});

test('caso de error: sin licencia, sin README y licencia que no coincide', () => {
  const nada = revisarProyecto({ nombre: 'n', archivos: [] });
  assert.deepEqual(nada.errores, ['sin licencia', 'sin README']);
  const choque = revisarProyecto({ nombre: 'c', archivos: [], licencias: [{ archivo: 'LICENSE', texto: MIT }], readme: README, pkg: { license: 'ISC' } });
  assert.deepEqual(choque.errores, ['package.json dice ISC pero el archivo parece MIT']);
  const texto = formatear([nada, choque]);
  assert.match(texto, /✗ n/);
  assert.match(texto, /2 de 2 proyectos con problemas/);
});

test('CLI: carpeta con varios proyectos, código de salida y JSON', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'lc-'));
  for (const [nombre, archivos] of Object.entries({
    bueno: { 'package.json': '{"license":"MIT"}', LICENSE: MIT, 'README.md': README },
    malo: { 'package.json': '{"name":"malo"}' },
    'no-proyecto': { 'notas.txt': 'hola' },
  })) {
    mkdirSync(join(raiz, nombre));
    for (const [f, t] of Object.entries(archivos)) writeFileSync(join(raiz, nombre, f), t);
  }
  const r = ejecutar(raiz);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /✓ bueno {2}MIT/);
  assert.match(r.stdout, /✗ malo/);
  assert.ok(!r.stdout.includes('no-proyecto'));
  const j = JSON.parse(ejecutar(raiz, '--json').stdout);
  assert.deepEqual(j.map((x) => x.nombre), ['bueno', 'malo']);
  assert.equal(ejecutar(join(raiz, 'bueno')).status, 0);
});

test('CLI: errores de uso', () => {
  assert.equal(ejecutar('--nada').status, 2);
  const vacia = mkdtempSync(join(tmpdir(), 'lc-'));
  const r = ejecutar(vacia);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /no encuentro proyectos/);
  assert.equal(ejecutar(join(vacia, 'no-existe')).status, 2);
});
