# licencia-check

Revisa tus proyectos y avisa de los que no tienen licencia, no tienen README o declaran en `package.json` una licencia distinta de la del archivo. Sin dependencias, Node 18 o superior.

En la carpeta donde guardas tus proyectos (o dentro de uno):

```bash
npx github:M4k0y/licencia-check
```

Ejemplo de salida:

```
✓ enlaces-rotos  MIT
✗ mi-web  —
    sin licencia
✗ otra-cosa  MIT
    sin README

2 de 3 proyectos con problemas.
```

Otra carpeta: añade su ruta. Para usarlo en un script, `--json`.

## Qué revisa

- **Licencia:** busca `LICENSE`, `LICENCE`, `COPYING` (con `.md`, `.txt` o sufijos como `LICENSE-MIT`) y reconoce por su texto MIT, ISC, Apache-2.0, GPL-2.0/3.0, LGPL, AGPL-3.0, BSD-2/3, MPL-2.0, Unlicense, BlueOak-1.0.0, Artistic-2.0 y CC0-1.0.
- **package.json:** compara su campo `license` (también las formas antiguas `{type}` y `licenses`) con el archivo. Entiende `(MIT OR Apache-2.0)`, `GPL-3.0-or-later`, `UNLICENSED` y `SEE LICENSE IN archivo`.
- **README:** que exista en la raíz y no esté casi vacío.

Cuenta como proyecto una carpeta con `.git` o `package.json`. Si la carpeta indicada no lo es, revisa sus subcarpetas (un nivel).

Códigos de salida: `0` todo en orden, `1` algún proyecto con problemas (sirve para CI), `2` error de uso. Los avisos (`!`) no cambian el código de salida.

## Límites

- No es asesoría legal: reconoce textos comunes por frases clave, no valida que la licencia esté completa ni que sea la adecuada.
- Una licencia que no reconoce sale como aviso, no como error.
- No mira más de un nivel por debajo ni dentro de `node_modules` o carpetas ocultas.
- No consulta GitHub: revisa lo que hay en tu disco, no lo publicado.
- No lee archivos de más de 1 MB.

## Privacidad

Solo lee archivos de tu disco y no usa la red (`npx` sí la usa para descargar la herramienta). No guarda ni envía nada.

Tests: `npm test`. Licencia: MIT.
