# Third-party notices

`flm-harness` es código original escrito en Blood. Incluye o adapta los siguientes componentes de
terceros:

## lolblood (bloodcat)

- Fuente: https://github.com/scaryrawr/lolblood
- Uso: `blood_pool.blood` adapta el motor de simulación líquida (ecuaciones de onda, rampa de
  sangre, shading e histéresis) y `intro.blood` se inspira en su enfoque de render half-block con
  `terminal.Screen`/diff.
- Licencia: MIT

```
MIT License

Copyright (c) 2026 Mike Wallio

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Blood toolchain y paquetes estándar

Las dependencias `http`, `http.tls`, `tls`, `tui`, `terminal`, `ui.tokens` provienen del proyecto
Blood ([blood-lang.org](https://blood-lang.org) · [GitHub](https://github.com/anomalyco/blood)) y
se resuelven vía `package.lock`; no se vendorizan en este repositorio. Revisar sus licencias y
`THIRD-PARTY-NOTICES.md` propios al distribuir binarios.
