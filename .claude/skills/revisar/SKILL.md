---
name: revisar
description: Revisa los cambios actuales del proyecto con el agente reviewer antes de darlos por terminados.
disable-model-invocation: true
---

1. Lanza el agente `reviewer` para revisar los cambios actuales (`git diff` y `git status`). Si el usuario indicó archivos, una rama o un PR (argumentos: $ARGUMENTS), pásaselos tal cual.
2. Muestra su veredicto y los hallazgos ordenados por severidad, sin agregar texto extra.
3. Si el usuario pide corregir algo, hazlo tú (el reviewer no edita).
