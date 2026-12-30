# Versionado de BreatheCut

BreatheCut utiliza **Versionado Semántico (SemVer)** con el formato `MAJOR.MINOR.PATCH`.

- **MAJOR**: cambios importantes que rompen compatibilidad o modifican de forma significativa el proyecto.
- **MINOR**: nuevas funciones compatibles con proyectos y flujos existentes.
- **PATCH**: correcciones, ajustes y mejoras compatibles.

## Primera versión

La primera versión oficial es **1.0.0**, publicada con la etiqueta Git `v1.0.0`.

## Cómo publicar una versión nueva

1. Cambia el campo `version` de `package.json` a la siguiente versión.
2. Integra los cambios en la rama `main`.
3. GitHub Actions valida el número, instala dependencias, ejecuta la comprobación de TypeScript y construye la aplicación y el instalador NSIS para Windows.
4. Solo si todas las comprobaciones y la generación del instalador terminan correctamente, el workflow crea la GitHub Release con la etiqueta `vX.Y.Z`.
5. La publicación debe incluir el instalador `.exe`, `latest.yml` y el archivo `.exe.blockmap`. Estos dos últimos son necesarios para el actualizador integrado.

No reutilices una versión ni una etiqueta ya publicada. Si el proceso falla antes de publicar, corrige el error y vuelve a ejecutar el workflow con la misma versión, siempre que no se haya creado la etiqueta.

## Convención de etiquetas

- `v1.0.0`
- `v1.0.1`
- `v1.1.0`
- `v2.0.0`

Las versiones estables se publican como releases normales, no como prereleases.
