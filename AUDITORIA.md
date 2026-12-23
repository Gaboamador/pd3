# Auditoría — PD3

Ejecutar los comandos desde la raíz del proyecto.

| Comando | Función |
|---|---|
| `npm run audit:loadout` | Comprueba la integridad del loadout: IDs, referencias, mods fijos y coordenadas de sprites. |
| `npm run audit:assets` | Lista las imágenes faltantes o referencias inválidas de armas, attachments, perks, skills, roles, equipamiento y demás categorías auditadas. |
| `npm run audit:assets:json` | Muestra el informe de assets en formato JSON en la consola. |
| `npm run audit:assets:export` | Exporta el informe a `assets-pendientes.json` en la raíz del proyecto. Sobrescribe el archivo si ya existe. |
| `npm run audit:assets:strict` | Ejecuta la auditoría en modo estricto: las imágenes faltantes también provocan un fallo. |
