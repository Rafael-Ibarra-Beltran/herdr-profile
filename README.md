# herdr-profile

![Herdr](https://img.shields.io/badge/Herdr-0.1.18-5E81AC?style=flat-square)
![Plataforma](https://img.shields.io/badge/Linux-CachyOS-88C0D0?style=flat-square&logo=linux&logoColor=white)
![Escritorio](https://img.shields.io/badge/KDE_Plasma_6-Wayland-81A1C1?style=flat-square&logo=kde&logoColor=white)
![Tema](https://img.shields.io/badge/tema-Nord-4C566A?style=flat-square)

Mi configuración personal para [Herdr](https://herdr.dev), la app de escritorio para trabajar con terminales y varios agentes de programación en paralelo. Está hecha para usar varios agentes de Claude Code a la vez, con un space por proyecto y una pestaña por tarea.

<p align="center">
  <img src="docs/clawd-party.png" alt="Clawd Party: Guerrero, Mago, Pícaro, Clérigo, Arquero y Bardo" width="760">
</p>

## Descripción

Este repositorio guarda mi perfil completo de Herdr para poder versionarlo y reproducirlo en cualquier máquina:

- **Diseño:** el layout **Nordic**, con su tema, atajos de teclado y ajustes.
- **Mods propios:** los que escribí para mi flujo de trabajo, entre ellos **Clawd Party**, una lista de agentes con personajes RPG animados en pixel art.
- **Terceros:** la selección de mods y layouts de la comunidad que uso, fijados a un commit exacto, con mis modificaciones como parches.
- **Instalación:** scripts para instalar, exportar y mantener todo lo anterior.

No es un mod para distribuir, sino la configuración de mi entorno. Aun así, cada pieza propia es independiente y se puede reutilizar.

## Características

### Layout Nordic
- **Tema:** paleta [Nord](https://www.nordtheme.com/) a juego con el tema Nordic de KDE Plasma (acento `#9DA6C4`).
- **Fuentes:** JetBrains Mono Nerd Font en las terminales y Pixelated MS Sans Serif en la interfaz.
- **Barra lateral:** spaces agrupados en carpetas de colores, la party de agentes y el uso de Claude Code en la barra de estado.
- **Pestañas:** se pueden arrastrar y se reparten en varias líneas. Desde ellas se abren los paneles de Files, Changes, Issues, Branch PR, Branch Issue, GitHub PRs y Agenttrail.
- **Panel derecho:** apilable, con gitview como panel de cambios para revisar, preparar y confirmar lo que hacen los agentes.
- **Avisos:** notificaciones nativas de KDE cuando un agente termina o necesita respuesta y la ventana no está activa.

### Clawd Party
Reemplaza la lista de agentes por una party de RPG:
- **Personajes:** cada agente es uno de seis personajes (Guerrero, Mago, Pícaro, Clérigo, Arquero o Bardo), dibujados en el estilo de la mascota de Claude Code: bloques planos, sin contorno y ojos de rendija.
- **Animación por estado:** en misión, pidiendo ayuda, victoria o descanso. Todo se anima de forma nativa (GPUI), sin temporizadores.
- **Progreso:** cada turno terminado suma experiencia y el nivel aparece en la tarjeta.
- **Clase:** se cambia con clic derecho. Las animaciones se pausan desde la cabecera.
- **Sprites:** se generan por código desde mapas de píxeles (`art/build.mjs` → SVG nítido).

### Mods propios
| Mod | Función |
|---|---|
| `clawd-party` | Lista de agentes como party RPG animada |
| `nordic-toast` | Toast dentro de la ventana o notificación de KDE si Herdr no está activo |
| `urgent` | Salta al agente más urgente: primero los bloqueados, luego los terminados |
| `projects` | Selector de proyectos que abre su space con Claude Code o selecciona el que ya existe |
| `sessions` | Historial de sesiones de Claude Code para retomarlas con `claude --resume` |
| `usage` | Límites de uso de Claude Code (5 h y semanal) en la barra de estado |

### Integraciones de la comunidad
- **Git y GitHub:** gitview, Git Graph, reviewer, Better Changes, issues, PRs, Branch PR y Branch Issue.
- **Productividad:** nombres de pestaña automáticos (auto-title), búsqueda de archivos, explorador de archivos y el mapa de agentes de Agenttrail.
- **Layouts alternativos:** Pixel HQ, Traveler, World of Codecraft y Aurora, accesibles con `Ctrl+Shift+L`.

### Instalación reproducible
- **Terceros fijados:** los mods de terceros se descargan en un commit exacto y mis cambios se aplican como parches.
- **Binarios verificados:** los que hacen falta se compilan en local o se descargan comprobando su checksum.
- **Sin riesgo:** un modo de prueba instala en una carpeta aislada sin tocar nada fuera de ella.

## Stack tecnológico

| Área | Tecnología |
|---|---|
| Aplicación | [Herdr](https://herdr.dev) 0.1.18 (escritorio) y herdr-core (`hc`) |
| Interfaz de los mods | JavaScript sobre **gpui-kit**, que describe elementos de GPUI (el framework nativo de Zed) |
| Agentes | [Claude Code](https://claude.com/claude-code) |
| Scripts | Bash, `jq`, `rsync`, `patch`, `git`, `curl` |
| Arte | Node.js (generador de sprites a SVG) |
| Helpers nativos | Go (Branch PR y Branch Issue), Rust (gitview, binario de release) |
| Servicios | systemd de usuario (auto-title) |
| Sistema | CachyOS, KDE Plasma 6 sobre Wayland, `notify-send` |
| Diseño | Paleta Nord, JetBrains Mono Nerd Font, Pixelated MS Sans Serif y PxPlus IBM VGA |

## Estructura

```
herdr-profile/
├── herdr-app/              # Lo propio, con la misma forma que ~/.config/herdr-app
│   ├── layouts/            # nordic.json y su vista previa
│   ├── themes/             # nordic.json
│   ├── mods/               # clawd-party, nordic-toast, urgent, projects, sessions, usage
│   ├── keys.json
│   └── settings.json
├── extras/                 # Archivos que viven fuera de Herdr
│   ├── herdr-core/templates/   # Plantillas de agentes de hc
│   └── claude/                 # Escritor de uso y skill herdr-core
├── patches/                # Cambios sobre mods y layouts de terceros
├── scripts/
│   ├── install.sh          # Instala el perfil completo
│   ├── export.sh           # Copia la configuración actual al repositorio
│   ├── make-patches.sh     # Regenera los parches de terceros
│   └── lib.sh              # Funciones compartidas
├── docs/                   # Imágenes del README
└── third-party.json        # Terceros: repositorio, commit, archivos e instalador
```

Quedan fuera del repositorio:
- los mods y layouts que trae Herdr;
- el estado que escribe la aplicación;
- los archivos de tipos que genera dentro de cada mod;
- los binarios y el código de terceros, que se descargan al instalar.

## Requisitos

- Herdr (app de escritorio) con herdr-core.
- JetBrains Mono Nerd Font.
- `git`, `curl`, `jq`, `rsync` y `patch`.
- `go` (1.23 o superior) para compilar Branch PR y Branch Issue.
- `gh` con sesión iniciada, para los paneles de GitHub.
- `notify-send`, para las notificaciones de escritorio.
- `node` (20 o superior), opcional, para el mapa de Agenttrail.

## Instalación

1. Abre Herdr una vez, para que cree `~/.config/herdr-app`.
2. Con Herdr abierto, ejecuta:

   ```sh
   git clone <url-del-repositorio> herdr-profile
   cd herdr-profile
   scripts/install.sh
   ```

   El instalador:
   1. hace una copia de seguridad de la configuración actual en `~/.local/share/herdr-app-backups/`;
   2. instala los terceros y aplica los parches;
   3. copia la configuración propia y cambia al layout Nordic;
   4. compila o descarga los binarios necesarios;
   5. comprueba cada mod con `herdr-app check`.

   Se puede ejecutar varias veces.
3. Para que la barra de uso tenga datos, la statusLine de Claude Code debe pasar su entrada al escritor de uso:

   ```sh
   input=$(cat); printf '%s' "$input" | sh "$HOME/.claude/claude-usage-writer.sh" >/dev/null 2>&1
   ```

4. Si algún layout alternativo no aparece, reinicia Herdr una vez para que cargue los temas nuevos.

### Instalación de prueba

```sh
scripts/install.sh --home /tmp/herdr-prueba --test
```

Instala todo en una carpeta aislada. No envía comandos a la ventana, no instala servicios y no modifica nada fuera de esa carpeta.

| Opción | Efecto |
|---|---|
| `--home DIR` | Carpeta de Herdr de destino |
| `--test` | Instalación de prueba aislada |
| `--skip-installers` | Omite gitview, el servicio de auto-title y los helpers de Go |
| `--skip-extras` | No copia las plantillas de hc ni los archivos de Claude Code |

## Atajos de teclado

| Atajo | Acción |
|---|---|
| `Ctrl+Shift+A` | Nueva pestaña con Claude Code |
| `Alt+Space` | Ir al agente más urgente |
| `Ctrl+Shift+N` | Abrir un proyecto |
| `Ctrl+Shift+R` | Retomar una sesión de Claude Code |
| `Ctrl+Shift+G` | Mostrar u ocultar el panel derecho |
| `Ctrl+Alt+G` / `Ctrl+Alt+Shift+G` | gitview en su propia pestaña / en el panel Changes |
| `Ctrl+Alt+I` | Panel de issues |
| `Ctrl+Alt+Shift+P` / `Ctrl+Alt+Shift+I` | Branch PR / Branch Issue |
| `Ctrl+Alt+M` | Mapa de agentes (Agenttrail) |
| `Ctrl+Alt+P` | Pull requests de GitHub |
| `Ctrl+Alt+R` / `Ctrl+Alt+C` / `Ctrl+Alt+L` | reviewer / Better Changes / Git Graph en un pane |
| `Ctrl+Alt+Shift+F` | Explorador Better Files en un pane |
| `Ctrl+Alt+F` / `Ctrl+Alt+,` | Búsqueda / configuración de los mods Better |
| `Ctrl+Alt+A` | Panel de auto-title |
| `Ctrl+Shift+PgUp` / `Ctrl+Shift+PgDn` | Space anterior / siguiente, respetando las carpetas |
| `Ctrl+Shift+L` / `Ctrl+Alt+0` | Siguiente layout / volver a Nordic |

## Mantenimiento

**Guardar cambios de la configuración actual:**

```sh
scripts/export.sh
git add -A && git commit
```

`export.sh` avisa si encuentra un mod que no está registrado. Hay dos casos:
- **Mod propio:** se añade a `OWN_PATHS` en `scripts/lib.sh`.
- **Mod de terceros:** se añade a `third-party.json`.

**Modificar un mod de terceros:** edítalo en `~/.config/herdr-app` y ejecuta `scripts/make-patches.sh` para regenerar su parche.

**Actualizar un tercero:**
1. Cambia su `commit` (y `release`, si lo tiene) en `third-party.json`.
2. Ejecuta `scripts/install.sh`.
3. Si el parche deja de aplicar, rehaz el cambio y vuelve a generarlo.

**Regenerar los sprites de Clawd Party:**

```sh
node herdr-app/mods/clawd-party/art/build.mjs
```

## Componentes de terceros

| Repositorio | Tipo | Uso | Licencia |
|---|---|---|---|
| [rabeeh-ta/herdr-git-graph](https://github.com/rabeeh-ta/herdr-git-graph) | Mod | Git Graph (pane, ctrl-alt-l) | MIT |
| [vytasgavelis/herdr-reviewer](https://github.com/vytasgavelis/herdr-reviewer) | Mod | Revisión del diff tipo PR (pane, ctrl-alt-r) | MIT |
| [jankeesvw/herdr-space-folders](https://github.com/jankeesvw/herdr-space-folders) | Mod | Carpetas en la lista de spaces | MIT o Apache-2.0 |
| [jankeesvw/herdr-issues](https://github.com/jankeesvw/herdr-issues) | Mod | Panel de issues de GitHub | MIT |
| [kryptamine/herdr-auto-title](https://github.com/kryptamine/herdr-auto-title) | Mod | Nombra las pestañas solo (servicio systemd de usuario) | MIT |
| [munza/herdr-mods](https://github.com/munza/herdr-mods) | Mod | Better Tabs/Alerts/Changes/Files/Search/Config/Icons/Sidebar, Branch PR y Branch Issue | Apache-2.0 |
| [mrolafsson/herdr-github](https://github.com/mrolafsson/herdr-github) | Mod | Popup de PRs de GitHub (ctrl-alt-p) | MIT |
| [ChmaraX/herdr-gitview](https://github.com/ChmaraX/herdr-gitview) | Mod | Panel Changes con gitview (instalador oficial, binario de release) | MIT |
| [sodiumsun/agenttrail](https://github.com/sodiumsun/agenttrail) | Mod | Mapa de agentes (panel) | MIT |
| [bnhan2710/pixel-hq](https://github.com/bnhan2710/pixel-hq) | Layout | Pixel HQ (parcheado: sin autoconfiguración ni actualizador) | MIT |
| [franky5440-afk/herdr-traveler](https://github.com/franky5440-afk/herdr-traveler) | Layout | Traveler (sin el panel Inbox, que es solo macOS) | Apache-2.0 (código)¹ |
| [rbkuhn/herdr-aurora](https://github.com/rbkuhn/herdr-aurora) | Layout | Aurora (sin Inbox; el clic suena solo con sonidos activados) | Apache-2.0 |
| [kevinpardo/world-of-codecraft](https://github.com/kevinpardo/world-of-codecraft) | Layout | World of Codecraft | MIT |

¹ El arte PNG de Traveler no concede derechos de uso. Por eso se descarga desde su repositorio y no se redistribuye aquí.

Notas sobre los terceros:
- **Pixel HQ:** está parcheado para que no modifique archivos fuera de Herdr ni busque actualizaciones. No uses su botón *Update*, porque restauraría la versión original.
- **Traveler y Aurora:** se instalan sin su panel Inbox, que solo funciona en macOS.
- **Notificaciones:** los cuatro layouts alternativos usan `nordic-toast`.
- **gitview:** su registro de trazas locales queda desactivado.

## Pendiente

- Integrar **herdr-nvim** en el panel Files cuando Neovim esté instalado.

## Créditos y licencia

Este repositorio contiene mi configuración personal.
- **Herdr:** el tema, el layout y los mods propios están hechos sobre la API de mods de Herdr.
- **Clawd Party:** parte del mod *Agents* que incluye Herdr.
- **Estilo de los personajes:** se inspira en la mascota de Claude Code, de Anthropic.
- **Terceros:** cada componente conserva su autoría y su licencia original, indicadas en la tabla anterior y en su propio repositorio.
