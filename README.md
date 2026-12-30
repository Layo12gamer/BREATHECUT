<p align="center"><img src="https://raw.githubusercontent.com/Layo12gamer/PrintApp/main/public/assets/aistudio/laycologo_aec6c855.png" alt="layCO Software" width="220"/></p>
<h1 align="center">BreatheCut</h1>
<p align="center"><strong>Edición de vídeo, diseñada con intención.</strong><br/>Un editor de escritorio de layCO Software.</p>
<p align="center"><a href="https://github.com/Layo12gamer/BREATHECUT/releases/latest"><strong>DESCARGAR PARA WINDOWS</strong></a> · <a href="https://github.com/Layo12gamer/BREATHECUT/releases">Versiones</a> · <a href="https://github.com/Layo12gamer/BREATHECUT/issues">Soporte</a> · <a href="docs/WIKI.md">Wiki</a></p>

## Acerca de
BreatheCut es un editor de vídeo independiente para Windows desarrollado por **layCO Software**. Combina herramientas de edición profesionales con una experiencia clara y accesible.

El proyecto se desarrolla por hitos. Una función solo se anuncia como disponible cuando está implementada y probada.

## Instalación en Windows
1. Abre [la última versión oficial](https://github.com/Layo12gamer/BREATHECUT/releases/latest).
2. Descarga `BreatheCut-Setup-*-x64.exe`.
3. Ejecuta el instalador. No hay que descomprimir archivos ZIP ni preparar carpetas manualmente.
4. Selecciona la ubicación si lo deseas y completa el asistente.
5. Inicia BreatheCut desde el menú Inicio o el acceso directo del escritorio.

El instalador NSIS instala la aplicación, registra la extensión `.bcut` y crea accesos directos. La desinstalación no elimina los proyectos ni datos del usuario por defecto.

## Versiones y publicaciones

La primera versión oficial es **1.0.0**. BreatheCut utiliza versionado semántico `MAJOR.MINOR.PATCH`. Consulta [la política de versiones](docs/VERSIONING.md) y el [historial de cambios](CHANGELOG.md). Cada publicación se genera mediante GitHub Actions: el instalador solo se publica después de superar las comprobaciones y generarse correctamente los archivos requeridos.

## Actualizaciones automáticas
Las versiones instaladas en Windows comprueban GitHub Releases poco después de iniciar y periódicamente mientras la aplicación está abierta. Cuando existe una versión estable nueva, BreatheCut la descarga en segundo plano, muestra el progreso y ofrece **Instalar y reiniciar** al terminar.

Cada release debe publicar juntos el instalador, `latest.yml` y el blockmap. El actualizador no funciona en la vista previa web ni en modo desarrollo. Descarga instaladores únicamente desde las publicaciones oficiales de este repositorio.

## Desarrollo
Requisitos: Node.js 20+ o Bun, Git y Windows para empaquetar.

```bash
bun install
bun run lint
bun run build
bun run build:electron
bunx electron-builder --win nsis --x64 --publish never
```

## Documentación
Consulta la [Wiki de BreatheCut](docs/WIKI.md) para instalación, proyectos, medios enlazados, timeline, atajos y solución de problemas.

## Estado del proyecto
BreatheCut sigue en desarrollo. La exportación de vídeo, los efectos avanzados y algunas capacidades de reproducción no se consideran terminadas hasta que estén implementadas y verificadas.

## layCO Software
BreatheCut es un producto de **layCO Software**. El repositorio mantiene su documentación, versiones y soporte.

- [Última versión](https://github.com/Layo12gamer/BREATHECUT/releases/latest)
- [Historial de versiones](https://github.com/Layo12gamer/BREATHECUT/releases)
- [Reportar un problema](https://github.com/Layo12gamer/BREATHECUT/issues)
