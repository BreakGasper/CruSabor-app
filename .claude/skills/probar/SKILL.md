---
name: probar
description: Compila el proyecto y corre sus tests con el agente tester, y devuelve un resumen corto.
disable-model-invocation: true
---

1. Lanza el agente `tester` para compilar y correr los tests o linters del proyecto. Si el usuario indicó qué probar (argumentos: $ARGUMENTS), pásaselo tal cual; si no, que descubra el comando del proyecto.
2. Muestra su resultado (PASA / FALLA / NO VERIFICADO), los comandos ejecutados y, si falla, los errores relevantes.
3. Si falla y el usuario pide arreglarlo, hazlo tú (el tester no edita).
