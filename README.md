# licencia-check

[![Tests](https://github.com/M4k0y/licencia-check/actions/workflows/tests.yml/badge.svg)](https://github.com/M4k0y/licencia-check/actions/workflows/tests.yml)

Warns you about projects with no license, no README, or a `package.json` license that does not match the license file. No dependencies. Node 18 or later.

*The command output is in Spanish.*

## Use it

Inside a project, or in the folder that holds your projects:

```bash
npx github:M4k0y/licencia-check
```

```
✓ enlaces-rotos  MIT
✗ mi-web  —
    sin licencia

1 de 2 proyectos con problemas.
```

Add a path to check another folder. `--json` prints the result for scripts.

## What it checks

- A `LICENSE`, `LICENCE` or `COPYING` file, recognising by its text MIT, ISC, Apache-2.0, GPL, LGPL, AGPL, BSD, MPL-2.0, Unlicense, BlueOak, Artistic-2.0 and CC0.
- That the `license` field in `package.json` matches it (including `(MIT OR Apache-2.0)` and `UNLICENSED`).
- That there is a README and it is not almost empty.

## Limits

- It is not legal advice: it matches key phrases, it does not validate the license.
- It only reads your disk, one folder level deep. It does not query GitHub or use the network.

Exit code: 0 all good, 1 problems found, 2 usage error. Tests: `npm test`.

## About

I built it with help from Claude. More of my work: **[m4k0y.github.io](https://m4k0y.github.io)**

MIT license.
