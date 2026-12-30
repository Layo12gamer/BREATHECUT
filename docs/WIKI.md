# Wiki de BreatheCut
**BreatheCut · layCO Software**

Documentación oficial del producto. Esta wiki evoluciona junto con las funciones verificadas de la aplicación. Las características futuras se identifican como planificadas y no como disponibles.

## Contenido
1. [Instalación](#1-instalación)
2. [Actualizaciones](#2-actualizaciones)
3. [Proyectos](#3-proyectos)
4. [Biblioteca multimedia](#4-biblioteca-multimedia)
5. [Timeline](#5-timeline)
6. [Atajos](#6-atajos-de-teclado)
7. [Solución de problemas](#7-solución-de-problemas)
8. [Soporte](#8-soporte-y-versiones)

## 1. Instalación
Descarga `BreatheCut-Setup-*-x64.exe` desde [GitHub Releases](https://github.com/Layo12gamer/BREATHECUT/releases/latest) y ejecútalo directamente. No es un ZIP y no requiere descompresión. El asistente instala BreatheCut, permite elegir ubicación y crea accesos directos al menú Inicio y escritorio.

Descarga únicamente desde las publicaciones oficiales de este repositorio.

## 2. Actualizaciones
La aplicación instalada comprueba actualizaciones estables al iniciar y cada seis horas. Cuando detecta una versión nueva:
1. Inicia la descarga en segundo plano.
2. El centro de actualizaciones muestra el progreso.
3. Al terminar, pulsa **Instalar y reiniciar**.
4. BreatheCut se cierra, aplica la actualización y vuelve a abrirse.

Cada publicación debe incluir el instalador, `latest.yml` y el archivo blockmap. Las compilaciones web y de desarrollo no se actualizan automáticamente.

## 3. Proyectos
Los proyectos utilizan la extensión `.bcut`. Crea uno desde **File → New Project** y vuelve a abrirlo desde **File → Open Project**. Guarda con **Ctrl+S**. El proyecto conserva la estructura de edición y referencias multimedia, no incorpora los vídeos originales completos.

## 4. Biblioteca multimedia
BreatheCut utiliza medios enlazados. Al importar un archivo, conserva una referencia a su ubicación original. No lo copia automáticamente a la carpeta del proyecto ni modifica el archivo fuente.

Si el archivo se mueve o deja de estar disponible, aparecerá como medio ausente. Utiliza la opción de volver a localizarlo cuando esté disponible.

## 5. Timeline
El timeline combina pistas profesionales de vídeo y audio con un modelo flexible de capas para superposiciones, títulos y composiciones. Consulta las notas de cada versión para conocer las operaciones habilitadas en esa compilación.

## 6. Atajos de teclado
| Atajo | Acción |
|---|---|
| Ctrl+N | Nuevo proyecto |
| Ctrl+O | Abrir proyecto |
| Ctrl+S | Guardar |
| Ctrl+I | Importar medios |
| Ctrl+Z | Deshacer |
| Ctrl+Shift+Z / Ctrl+Y | Rehacer |
| Espacio | Reproducir / Pausar |
| Flecha izquierda/derecha | Avanzar un fotograma |
| Shift + flecha | Avanzar cinco fotogramas |
| Home / End | Inicio / final del timeline |
| Delete | Eliminar clip seleccionado |

## 7. Solución de problemas
### El actualizador no encuentra versiones
Comprueba que instalaste la versión oficial de Windows desde Releases. Las vistas previas web y las compilaciones de desarrollo no incluyen autoactualización.

### La descarga no avanza
Comprueba la conexión y vuelve a intentarlo. Si persiste, descarga el instalador oficial más reciente y ejecútalo sobre la instalación existente.

### Falta un archivo multimedia
El proyecto apunta a la ruta original. Devuelve el archivo a esa ubicación o utiliza la función de relocalización cuando esté disponible.

### La aplicación no inicia
Reinicia Windows e intenta abrir BreatheCut desde Inicio. Si continúa, informa la versión de Windows, versión de BreatheCut y el mensaje de error en [Issues](https://github.com/Layo12gamer/BREATHECUT/issues).

## 8. Soporte y versiones
- [Última versión estable](https://github.com/Layo12gamer/BREATHECUT/releases/latest)
- [Historial y notas](https://github.com/Layo12gamer/BREATHECUT/releases)
- [Reportar errores y sugerir mejoras](https://github.com/Layo12gamer/BREATHECUT/issues)

La documentación se actualiza cuando las funciones están implementadas. Una función planificada no significa que esté disponible en la versión actual.
