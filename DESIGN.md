# DESIGN.md — Especificación Visual y UI/UX de VeriCam-EC

> **Fuente de verdad visual:** Este documento define la interfaz táctica **SOC (Security Operations Center)** de **VeriCam-EC**. Toda implementación de componentes, estilos, estados y vistas debe replicar fielmente la estética, jerarquía visual y densidad de información de las referencias adjuntas, manteniendo encuadre *above-the-fold* en **`1280×720`** (sin scroll externo en `lg:`) y adaptación fluida en móviles.

---

## 1. Sistema de Diseño (Tokens Visuales)

### Paleta de Colores (SOC Obsidian + Tactical Amber)

| Token / Rol | Valor Hex / CSS | Uso Principal |
| :--- | :--- | :--- |
| **Fondo Principal (Canvas)** | `#090B10` | Lienzo base de toda la aplicación |
| **Superficie de Paneles** | `#11151E` / `rgba(17, 21, 30, 0.92)` | Contenedores principales y tarjetas laterales |
| **Superficie Elevada / Input / Terminal** | `#0B0E14` | Bloques de hash, consola de telemetría, payload JSON |
| **Borde Metálico Sutil** | `rgba(255, 255, 255, 0.09)` | Contorno estándar de tarjetas (`1px solid`) |
| **Borde Activo / Resaltado** | `rgba(245, 158, 11, 0.45)` | Pestaña activa, conectores de auditoría, badges de marca |
| **Acento Marca / Táctico (Ámbar)** | `#F59E0B` (`#D97706` oscuro) | Logo `VERICAM-EC`, pestaña activa, sub-banners de auditoría/calibración, nodos `P1–P4`, conectores criptográficos |
| **Acento Acción Primaria (Azul Cobalto)** | `#2563EB` (`#1D4ED8` hover) | Botones activos (`SIMULACIÓN CCTV`, `MI CÁMARA`), `VER EN SOLANA EXPLORER`, `GUARDAR ÁREA DE SEGURIDAD`, toggles ON |
| **Estado Verificado / Online (Esmeralda)** | `#10B981` (`rgba(16, 185, 129, 0.14)` bg) | `VERIFICAR INTEGRIDAD`, `VERIFICADO: INTACTO`, `SELLADO ON-CHAIN`, `SUPABASE: CONECTADO`, `SOLANA DEVNET: ONLINE` |
| **Estado Alerta / Corrupto (Rojo Crítico)** | `#EF4444` (`rgba(239, 68, 68, 0.14)` bg) | Zona Roja, bounding box `TARGET`, `● REC LIVE`, `INTRUSIÓN`, `SIMULAR ALTERACIÓN / HACKEO`, evidencia corrupta |
| **Texto Primario** | `#F3F4F6` | Títulos de paneles, valores clave, encabezados |
| **Texto Secundario / Etiquetas** | `#9CA3AF` | Metadatos, subtítulos, etiquetas técnicas |
| **Texto Muted** | `#6B7280` | Timestamps secundarios, divisores `//` |

### Tipografía

- **Display / UI (`Space Grotesk` o `Chakra Petch` + `Inter`):** Títulos en `UPPERCASE` con `tracking-wider` (`0.06em`–`0.1em`), pestañas, botones tácticos y encabezados de tarjeta.
- **Datos / Forense (`JetBrains Mono`):** Hashes `SHA-256`, firmas de Solana, coordenadas `[P1: x=142, y=210]`, reloj con milisegundos (`2026-12-09 22:48:12.304`), JSON del Memo y terminales en vivo.

### Efectos y Micro-detalles SOC

- **Scanlines CCTV sobre video:** `repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 1px, transparent 1px, transparent 3px)` + filtro nocturno opcional (`contrast(1.15) saturate(0.45) brightness(0.92)`).
- **Esquinas tácticas en "L":** Tanto en el visor de cámara (esquinas blancas/grises tenues) como en la miniatura de evidencia y los bounding boxes de detección (`#EF4444` para intrusos, `#06B6D4` para objetos secundarios).
- **Glow controlado:** Resplandor sutil en el veredicto de verificación (`box-shadow: 0 0 24px rgba(16,185,129,0.22)` en intacto / `rgba(239,68,68,0.28)` en alterado) y en la línea inferior ámbar de la pestaña activa.
- **Reglas de densidad (`1280×720`):** Padding compacto (`p-3` / `gap-3`), altura de header + tabs + sub-banner + footer calibrada para que el cuerpo principal quepa completo en `lg:h-screen lg:overflow-hidden`.

---

## 2. Shell Persistente (Presente en Todas las Vistas)

### A. Barra Superior (Header HUD)
- **Izquierda (Marca):** Ícono vectorial de escudo con cámara de vigilancia en ámbar `#F59E0B` + título **`VERICAM-EC`** + subtítulo en dos líneas `IA LOCAL + CADENA DE CUSTODIA INMUTABLE // ECUADOR SECURITY OPERATIONS`.
- **Centro (Título Dinámico + Navegación):**
  - Título superior con líneas decorativas horizontales a ambos lados, que cambia según la pestaña activa:
    - Monitor: `SISTEMA DE MONITOREO Y CADENA DE CUSTODIA EN VIVO`
    - Auditoría: `MÓDULO DE AUDITORÍA DE INTEGRIDAD CRIPTOGRÁFICA` (subtítulo `VERICAM-EC`)
    - Calibración / Historial / Config: título correspondiente.
  - **Barra de 5 pestañas en forma de trapecio/contenedor táctico** (estado interno en una sola ruta `/`, sin recargar cámara ni perder stream):
    1. `MONITOR EN VIVO` (con indicador `[● MONITOR EN VIVO]` cuando está activa)
    2. `AUDITORÍA BLOCKCHAIN`
    3. `HISTORIAL`
    4. `CALIBRAR ZONA`
    5. `CONFIGURACIÓN`
  - La pestaña activa lleva texto ámbar `#F59E0B`, fondo translúcido ámbar oscuro y subrayado brillante inferior de `2px`.
- **Derecha (Telemetría del Nodo):** Bloque monoespaciado compacto alineado a la derecha:
  - `[● LIVE NODO ECUADOR]` (ámbar/naranja)
  - `SUPABASE: CONECTADO` (verde)
  - `SOLANA DEVNET: ONLINE` (verde)
  - `IA LOCAL: 60 FPS` (verde/ámbar en tiempo real)
  - `ALERTAS HOY: 24` (ámbar, contador real desde DB)
  - Timestamp UTC/Local con milisegundos (`YYYY-MM-DD HH:MM:SS.mmm`).

### B. Sub-Banner Contextual
Franja delgada de ancho completo justo debajo de las pestañas:
- En **Monitor en Vivo** (tinte azul pizarra): `1. OBSERVA LA IA LOCAL EN ACCIÓN → 2. PULSA "VERIFICAR EN SOLANA" → 3. PULSA "SIMULAR HACKEO" PARA COMPROBAR INTEGRIDAD`
- En **Auditoría Blockchain** (tinte ámbar oscuro): `AUDITORÍA DE INTEGRIDAD EN TIEMPO REAL: COMPROBANDO CADENA DE CUSTODIA ENTRE SUPABASE STORAGE Y SOLANA DEVNET`
- En **Calibrar Zona** (tinte ámbar oscuro): `HAZ CLIC Y ARRASTRA SOBRE EL VIDEO PARA DIBUJAR EL PERÍMETRO RESTRINGIDO (TRIPWIRE) EN VIVO`

### C. Footer Táctico de Estado
Barra inferior fija con 3 bloques separados por divisores verticales:
1. **Supabase:** `⚡ SUPABASE STORAGE: BUCKET "EVIDENCIAS" (OK) // DB: CONECTADA // REALTIME: X PERSONAS MONITOREANDO AHORA` (Presence real).
2. **Solana:** Ícono Solana + `SOLANA DEVNET: MEMO PROGRAM (MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr)`.
3. **Acceso Móvil:** `ESCANEA PARA MONITOR MÓVIL` + código QR pequeño interactivo (abre modal ligero o amplía QR con la URL actual).

---

## 3. Vistas de Referencia

### Vista 1: `MONITOR EN VIVO` (Pantalla Principal — Arranque en Segundo 0)

![Referencia Visual — Monitor en Vivo](./docs/design/01-monitor-en-vivo.jpg)

#### Distribución (`62%` Izquierda / `38%` Derecha)

**Panel Izquierdo — `NODO #01 - CÁMARA DE SEGURIDAD (MODO SIMULACIÓN CCTV EN VIVO)`:**
- **Cabecera del panel:** Título a la izquierda + pill verde `● STATUS` a la derecha.
- **Selector de fuente:**
  - `▶ SIMULACIÓN CCTV (ACTIVO)` (azul cobalto activo)
  - `📹 PROBAR CON MI CÁMARA` (borde ámbar; al activarse muestra selector móvil `🔄 FRONTAL / TRASERA`).
- **Visor de Video + Canvas HUD:**
  - Esquinas tácticas en `"L"`, retícula lateral `REC`, indicador `ELE`/`FPS` y badge superior derecho `● REC [LIVE]`.
  - Polígono rojo translúcido **`ZONA DE ALERTA ACTIVADA`** con borde rojo brillante.
  - Bounding box en esquinas `"L"` rojas alrededor del intruso con etiqueta `TARGET: INTRUSO (PERSONA) [96.4%]` (y esquinas cian `#06B6D4` para objetos secundarios como celular/mochila).
  - Banner flotante inferior rojo cuando hay intrusión: `⚠ ALERTA: ACCESO NO AUTORIZADO - ZONA RESTRINGIDA VIOLADA`.
- **Franja de telemetría inferior del visor:**
  - `MODO: SIMULACIÓN EN BUCLE (7s) // LATENCIA: 12ms // MODELO: MEDIAPIPE OBJECT DETECT // DISPOSITIVO: GPU EDGE` (valores reales dinámicos, mostrando `CPU FALLBACK` si aplica).
- **Barra de controles inferiores (3 botones tácticos):**
  - `■ DETENER MONITOREO` (o `▶ REANUDAR MONITOREO`) + acción principal de sellado (`📸 CAPTURAR Y SELLAR` cuando aplica).
  - `⊕ CALIBRAR ZONA ROJA` (salta a la pestaña `CALIBRAR ZONA`).
  - `⚙ CONFIGURACIÓN SENSIBILIDAD` (salta a `CALIBRAR ZONA` / `CONFIGURACIÓN`).

**Columna Derecha (3 tarjetas apiladas):**
1. **`ÚLTIMA ALERTA DETECTADA (REAL-TIME)`** (con reloj `22:47:05 (HACE 1 MIN)`):
   - Sub-tarjeta con borde rojo oscuro: título `⚠ INTRUSIÓN EN ACCESO PRINCIPAL (ZONA 1)`.
   - Miniatura cuadrada con brackets rojos en las esquinas + columna derecha con:
     - `SHA-256:` hash truncado con botón de copiar al portapapeles.
     - `SOLANA DEVNET TX:` firma truncada.
     - Botón azul `VER EN SOLANA EXPLORER ↗` (abre `explorer.solana.com/tx/{sig}?cluster=devnet`).
     - Pill verde `✓ SELLADO ON-CHAIN (INMUTABLE)`.
   - Botonera doble inferior:
     - Izquierda (verde esmeralda): **`✓ VERIFICAR INTEGRIDAD`** (ejecuta auditoría real o abre/actualiza el resultado en vivo).
     - Derecha (rojo alerta): **`⚠ SIMULAR ALTERACIÓN / HACKEO`** (muta 1 byte en memoria y muestra corrupción inmediata).
2. **`HISTORIAL DE EVIDENCIAS (SUPABASE REALTIME)`:**
   - Lista compacta scrolleable en vivo (`#023 PERSONA DETECTADA - 22:15:30` + badge verde `✓ VERIFICADO: INTACTO`). Hacer clic en una fila la selecciona como evidencia activa.
3. **`TERMINAL DE TELEMETRÍA EN VIVO`:**
   - Consola oscura monoespaciada con scroll automático y etiquetas coloreadas: `[EDGE-AI]`, `[SUPABASE]`, `[CRYPTO]`, `[SOLANA]`, `[REALTIME]`.

---

### Vista 2: `AUDITORÍA BLOCKCHAIN` (Módulo de Integridad Criptográfica)

![Referencia Visual — Auditoría Blockchain](./docs/design/02-auditoria-blockchain.jpg)

#### Distribución (`58%` Izquierda / `42%` Derecha)

**Panel Izquierdo — `AUDITORÍA DE EVIDENCIA #024 (INTRUSIÓN ACCESO PRINCIPAL)`:**
- **Subtítulo:** `ID: ALERTA-YYYYMMDD-HHMMSS // REGISTRADO: HH:MM:SS`.
- **Diagrama Visual de Cadena de Custodia (Interactivo con SVG/CSS):**
  1. **Nodo Superior:** Imagen capturada desde Supabase Storage con brackets blancos + pie `EVIDENCIA CAPTURADA: SUPABASE STORAGE`.
  2. **Ramas luminosas en ámbar (`#F59E0B`):** Conectan la imagen hacia dos tarjetas paralelas:
     - **Izquierda — `HASH LOCAL CALCULADO`:** Subtítulo `From image in Supabase Storage`, caja monoespaciada con `SHA-256` completo y badge verde `CALCULADO DESDE STORAGE ✓` (pasa a rojo si se simuló alteración en memoria).
     - **Derecha — `HASH INMUTABLE EN BLOCKCHAIN`:** Subtítulo `Fetched from Solana Devnet Memo Program`, caja monoespaciada con `SHA-256` recuperado de Solana y badge verde `RECUPERADO DE SOLANA DEVNET ✓`.
     - Flecha horizontal de comparación entre ambos hashes.
  3. **Caja de Veredicto Central (con glow):**
     - **Estado Intacto (Verde):** Escudo + `✓ VERIFICACIÓN EXITOSA: 100% COINCIDENCIA` / `INTEGRIDAD CERTIFICADA — EVIDENCIA INTACTA SIN ALTERACIONES` + candado cerrado.
     - **Estado Alterado / Hackeo Simulado (Rojo):** Alerta + `✕ EVIDENCIA CORRUPTA: HASH NO COINCIDE` / `ALTERACIÓN DETECTADA EN MEMORIA — CADENA DE CUSTODIA ROTA` + candado abierto, resaltando visualmente la divergencia de los hashes.
- **Acciones inferiores centradas:**
  - Botón verde **`↻ RE-VERIFICAR INTEGRIDAD`** (descarga limpia sin caché y recalcula SHA-256 vs Solana).
  - Botón rojo **`⚠ SIMULAR ALTERACIÓN / HACKEO EN MEMORIA`** (muta `1 byte` del `ArrayBuffer` y re-ejecuta la comparación).

**Columna Derecha (2 tarjetas apiladas):**
1. **`DETALLE DEL REGISTRO EN SOLANA DEVNET`:**
   - Tabla clave-valor limpia: `Block Height`, `Timestamp (UTC)`, `Costo Red (Gas)` (`0.000005 SOL (~$0.00000 USD)`), `Transacción`.
   - Botón azul **`VER EN SOLANA EXPLORER ↗`**.
   - Bloque de código `Raw Memo Payload:` mostrando el JSON real extraído de la transacción (`app`, `hash`, `det`, `ts`).
2. **`ESTADO DE AUDITORÍA HISTÓRICA`:**
   - Tabla compacta `# | TIEMPO | HASH | STATUS` seleccionable (clic en cualquier fila audita esa evidencia).
   - Consola inferior monoespaciada trazando paso a paso la auditoría (`Descargando imagen... OK`, `SHA-256 local calculado...`, `Leyendo Solana Devnet Memo Tx...`, `Comparando hashes... 100% COINCIDENCIA ✓`).

---

### Vista 3: `CALIBRAR ZONA` (Perímetro Tripwire & Parámetros IA Local)

![Referencia Visual — Calibrar Zona](./docs/design/03-calibrar-zona.jpg)

#### Distribución (`58%` Izquierda / `42%` Derecha)

**Panel Izquierdo — `NODO #01 - CALIBRACIÓN DE ÁREA (WEBCAM INTERACTIVA)`:**
- **Cabecera del panel:** Título + selector `SIMULACIÓN CCTV` / `MI CÁMARA (ACTIVO)`.
- **Canvas Interactivo de Perímetro (Polígono de 4 puntos):**
  - Permite arrastrar cada vértice (`P1`, `P2`, `P3`, `P4`) con **mouse o touch** en tiempo real sobre el video activo.
  - Cada vértice muestra un nodo circular ámbar brillante + etiqueta flotante de coordenadas (`[P1: x=142, y=210]`, `[P2: x=684, y=210]`, `[P3: x=720, y=540]`, `[P4: x=120, y=540]`).
  - Interior del polígono con relleno rojo translúcido y etiqueta `ZONA RESTRINGIDA #1`.
  - Bounding box activo de detección en vivo (`TARGET: PERSON [94.8%]`) y barra inferior `⚠ CONFIGURANDO ÁREA RESTRINGIDA - ZONA DE ALERTA INTERACTIVA`.
- **Telemetría inferior:** `MODO: WEBCAM EN VIVO (1080p) // LATENCIA: 12ms // MODELO: MEDIAPIPE OBJECT DETECT // DISPOSITIVO: GPU EDGE`.
- **Controles inferiores (3 botones):**
  - Azul: **`GUARDAR ÁREA DE SEGURIDAD`** (persiste en `localStorage` y aplica al Monitor en Vivo).
  - Oscuro: **`BORRAR / DIBUJAR DE NUEVO`** (resetea polígono al default o permite redibujar).
  - Ámbar: **`PRUEBA DE CAPTURA MANUAL`** (dispara captura forense con HUD quemado y sellado real).

**Columna Derecha (2 tarjetas apiladas):**
1. **`CONFIGURACIÓN DE DETECCIÓN IA LOCAL`:**
   - **Sliders tácticos segmentados:**
     - `UMBRAL DE CONFIANZA IA (75%)` (rango `35%–95%`).
     - `COOLDOWN DE SELLADO ON-CHAIN (10s)` (rango `5s–60s`).
   - **Toggles tipo switch azul:**
     - `AUTO-SELLAR EN SOLANA DEVNET (1x SESIÓN)` (Auto-Centinela).
     - `FILTRO VISUAL NOCTURNO CCTV` (activa/desactiva filtro contrast/desaturate + scanlines).
     - `ALERTA SONORA WEB AUDIO` (beep táctico sintetizado vía Web Audio API, sin archivos externos).
   - **Checkboxes de clases detectadas:**
     - `Persona (Person)` (verde/activo por defecto)
     - `Objeto Sospechoso (Backpack/Tool)` (`backpack`, `handbag`, `suitcase`, `cell phone`, `laptop`)
     - `Vehículo / Moto (Vehicle)` (`car`, `motorcycle`)
   - **Bloque `ESTADO DE INTEGRACIÓN & RED`:**
     - `Supabase Storage Bucket:` `evidencias (CONECTADO - LISTO)`
     - `Solana Devnet Wallet:` saldo/estado en vivo
     - `Device Status:` `IA Local MediaPipe (EfficientDet Lite0 - GPU / Fallback CPU: OK)`
   - **Botones de confirmación:**
     - Verde: **`✓ GUARDAR ZONA Y APLICAR`**
     - Rojo: **`✕ LIMPIAR PERÍMETRO`**
2. **`CONSOLA DE CALIBRACIÓN`:**
   - Log monoespaciado en vivo registrando inicialización de cámara, carga del modelo `.tflite`, cambios de polígono, guardado en `localStorage` y pruebas de detección.

---

### Vistas 4 y 5: `HISTORIAL` y `CONFIGURACIÓN` (Coherencia del Sistema)

Mantienen exactamente el mismo shell, tipografía y tarjetas SOC para que ninguna pestaña quede vacía o desconectada:
- **`HISTORIAL`:** Tabla/galería completa de evidencias de `public.alertas` (con miniatura, clase, confianza, timestamp, SHA-256, link a Solana Explorer, filtro por estado/clase y botón `AUDITAR EN BLOCKCHAIN` que abre la evidencia seleccionada en la pestaña `AUDITORÍA BLOCKCHAIN`).
- **`CONFIGURACIÓN`:** Panel consolidado del nodo (`Nombre del Nodo`, selector de cámara frontal/trasera, estado de endpoints Supabase/Solana Devnet RPC, diagnóstico rápido de permisos/WASM/GPU y botón para restablecer preferencias locales).

---

## 4. Reglas de Implementación Visual para el Bot Headless (`1280×720`)

1. La pestaña inicial al cargar `/` **siempre** es **`MONITOR EN VIVO`** con `SIMULACIÓN CCTV (ACTIVO)` reproduciendo `/cctv_demo.mp4` automáticamente (`autoPlay muted loop playsInline`).
2. En `< 500 ms` debe mostrarse el layout completo, el video corriendo con IA local y la tarjeta `ÚLTIMA ALERTA DETECTADA` poblada con la alerta real más reciente de Supabase, disparando su auto-auditoría criptográfica en vivo contra Solana Devnet.
3. Mantener el stream de video y el detector MediaPipe vivos (o con transición instantánea) al cambiar entre `MONITOR EN VIVO`, `AUDITORÍA BLOCKCHAIN` y `CALIBRAR ZONA`.
4. Prohibido usar `window.alert()`, `confirm()`, `prompt()`, pantallas de login o modales bloqueantes al inicio.
