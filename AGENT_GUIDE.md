# AGENT_GUIDE.md — VeriCam-EC (Hackathon 90 Minutos)

> **Instrucción para el Agente de Programación:** Lee este documento completo antes de escribir código. Este proyecto compite en una hackathon de **90 minutos con votación pública sin pitch**. La plataforma de la hackathon genera automáticamente una vista previa en video (**5–10 segundos, navegador headless en 1280×720, sin clics**) y extrae título, descripción e ícono del HTML. Cada decisión técnica y visual debe priorizar **impacto inmediato ("Efecto WOW") desde el segundo 0, cero fricción y 100% de funcionalidad real**.

---

## 1. Resumen del Proyecto

- **Nombre:** `VeriCam-EC`
- **Concepto:** Convierte cualquier cámara CCTV o móvil en un sistema de vigilancia con **IA 100% local en el navegador** (costo cero en servidores de inferencia) que sella criptográficamente cada intrusión en **Solana Devnet** y transmite alertas en tiempo real mediante **Supabase** para impedir que borren o alteren evidencias.

### Requisitos Obligatorios de la Hackathon

1. **Mínimo 2 servicios de Supabase** — utilizaremos **5 servicios reales**:
   - **Database** (`public.alertas` con RLS activo y lectura pública rápida).
   - **Storage** (bucket público `evidencias` con capturas JPEG tácticas).
   - **Edge Functions** (`seal-evidence`: valida el hash `SHA-256` de la imagen, sube al bucket, firma la transacción en Solana Devnet sin exponer la clave privada al navegador e inserta en `public.alertas`).
   - **Realtime Postgres Changes** (`INSERT` en `public.alertas` sincronizado al instante a todos los votantes conectados).
   - **Realtime Presence** (contador real de operadores monitoreando en vivo: `● X MONITOREANDO`).
2. **Despliegue web en producción con HTTPS** (instancia propia de **Dokploy en `codidevs`**, HTTPS obligatorio para `navigator.mediaDevices.getUserMedia`).
3. **Sin login, sin pantallas de bienvenida, sin modales bloqueantes:** La aplicación debe arrancar activa, verificando blockchain y detectando en movimiento al instante de cargar `/`.

---

## 2. Decisiones de Arquitectura y Producto Acordadas (Q&A)

Esta sección documenta todas las decisiones tomadas junto al autor antes de iniciar la codificación:

| # | Pregunta / Decisión | Resolución Acordada | Impacto Técnico |
| :-: | :--- | :--- | :--- |
| **1** | **Alcance de la fase base del repositorio** | Mantener inicialmente solo documentación + configuración base en git **100% local**, sin remotos ni `git push`. | Cero exposición pública antes de competir. |
| **2** | **Gestión de assets locales (`cctv_demo.mp4`, `.tflite` y `.wasm`)** | **100% automatizado vía script Bun** (`scripts/fetch-assets.ts`). | Descarga `efficientdet_lite0.tflite`, copia los binarios `.wasm` de `@mediapipe/tasks-vision` a `public/wasm/` (cero dependencia de CDN externo en el bot headless) y descarga/optimiza `public/cctv_demo.mp4` (H.264, `< 2 MB`, sin audio). |
| **3** | **Contenido visual de la captura JPEG que se hashea y sella** | **Frame compuesto con HUD táctico quemado** (video + Zona Roja + esquinas `"L"` + etiqueta de confianza + marca de agua `VERICAM-EC // UTC ISO-8601`). | Máximo impacto visual en las miniaturas del historial; el `SHA-256` se calcula exactamente sobre los bytes finales de ese JPEG compuesto. |
| **4** | **Dónde firmar transacciones de Solana Devnet** | **En Supabase Edge Function (`seal-evidence`)**, ocultando `SOLANA_SECRET_KEY` del bundle frontend. | Elimina `VITE_SOLANA_SECRET_KEY` del cliente (nadie puede robar la clave ni spamear la tabla desde DevTools), suma un **5.º servicio de Supabase** y habilita RLS estricto (`SELECT` público, `INSERT` exclusivo vía `service_role`). La **verificación** sigue siendo 100% *trustless* desde el navegador del votante contra Solana RPC. |
| **5** | **Comportamiento al abrir la web ("Efecto WOW" + Antispam)** | **Coreografía automática "Zero-Second WOW" al entrar + Sellado bajo control**:<br>1. Al cargar (`< 500 ms`), se auto-audita en vivo contra Solana Devnet la última evidencia real pre-sembrada (mostrando logs reales y el sello verde brillante durante los 5–10 s del bot headless, sin gastar transacciones nuevas).<br>2. El botón `[📸 CAPTURAR Y SELLAR]` late con halo táctico cuando hay intruso en Zona Roja (cooldown 10 s).<br>3. Incluye switch `[⚡ AUTO-CENTINELA]` (se activa con 1 clic o al pasar a `[🎥 PROBAR CON MI CÁMARA]`): sella automáticamente **1 intrusión real por sesión** en cuanto alguien cruza la Zona Roja. | El bot headless graba un video espectacular con IA + auditoría Solana real sin saturar Devnet; y el votante humano que prueba su cámara ve su propia captura sellada automáticamente en blockchain. |
| **6** | **Infraestructura de despliegue HTTPS** | **Dokploy propio (`codidevs`)**; credenciales almacenadas en el Administrador de Credenciales de Windows (nunca en el repositorio). | Incluir `Dockerfile` multi-stage con **Bun** (`oven/bun:1` → `nginx:alpine`) y `nginx.conf` con soporte SPA + MIME types exactos para `.wasm`, `.tflite` y `.mp4` (`Accept-Ranges`). |
| **7** | **Clases detectadas en el HUD y cámara en móviles** | **Detección multi-clase táctica + selector de cámara móvil:**<br>• `person` (`>= 50%`): objetivo primario crítico (`#EF4444` en Zona Roja).<br>• Objetos clave (`cell phone`, `backpack`, `handbag`, `suitcase`, `laptop`, `car`): objetivo secundario en cian (`#06B6D4`).<br>• Selector `[🔄 FRONTAL / TRASERA]` (`facingMode: 'user' \| 'environment'`) y redibujado táctil (`touch` + `mouse`) de la Zona Roja. | Cuando un votante prueba desde su móvil o muestra su celular/mochila frente a la cámara, el HUD reacciona de inmediato. |
| **8** | **Credenciales, Supabase CLI y chequeo pre-vuelo** | **Supabase CLI (`v3.5.0`) disponible localmente** + scripts Bun (`solana:setup` y `preflight`) para vincular el proyecto (`supabase link`), aplicar SQL (`supabase db query --linked`), inyectar secretos (`supabase secrets set`) y desplegar `seal-evidence` directo por consola. | Automatización 100% por terminal en segundos sin depender del Dashboard web. |
| **9** | **Política de Commits en Git** | **NO crear commits locales (`git commit`) hasta que el autor lo pida explícitamente** (preserva timestamps limpios para auditoría de los 90 min de la hackathon), y **jamás** ejecutar `git push`. | Historial de Git limpio y alineado con la ventana oficial de competencia. |

---

## 3. Stack Tecnológico y Dependencias

- **Runtime y Gestor de Paquetes:** **Bun** (obligatorio para todo; **prohibido usar `npm`**).
- **Frontend:** SPA en TypeScript (**Vite + React**) con **Tailwind CSS**. Una sola ruta (`/`).
- **Backend Serverless:** **Supabase Edge Functions** (Deno / TypeScript) para firma en Solana Devnet e ingesta atómica en Storage + Database.

### Comandos con Bun

```bash
# Inicialización del proyecto (al arrancar la fase de código)
bun create vite . --template react-ts
bun install

# Dependencias de cliente (lectura/verificación Solana, Supabase Realtime y MediaPipe)
bun add @supabase/supabase-js @mediapipe/tasks-vision @solana/web3.js buffer

# Tailwind CSS v4
bun add -d tailwindcss @tailwindcss/vite

# Scripts de preparación y verificación que implementaremos en package.json
bun run assets:setup     # Descarga .tflite, copia WASM local y prepara cctv_demo.mp4
bun run solana:setup     # Genera keypair Devnet, pide airdrop y muestra 'supabase secrets set'
bun run preflight        # Verifica DB, Storage, Edge Function, Solana RPC y assets locales

# Desarrollo y build de producción
bun run dev
bun run build
```

### Polyfill Obligatorio para `@solana/web3.js` en Navegador

En `src/main.tsx` (**antes de cualquier importación de Solana o de `App`**):

```ts
import { Buffer } from 'buffer';
(window as any).Buffer = Buffer;
```

### Assets Locales en `public/` (Generados por `bun run assets:setup`)

- `public/cctv_demo.mp4` — Clip de 6–8 s en bucle, códec **H.264**, sin audio, `< 2 MB`, con intruso visible entre el **segundo 1 y 3**.
- `public/models/efficientdet_lite0.tflite` — Modelo local de MediaPipe Object Detector.
- `public/wasm/*` — Runtime WebAssembly local copiado desde `node_modules/@mediapipe/tasks-vision/wasm` para que `FilesetResolver.forVisionTasks('/wasm')` cargue instantáneamente sin llamadas a CDN externo.

### Variables de Entorno

#### A. Frontend (`.env` — expuestas al navegador con `VITE_`)
```dotenv
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_supabase_anon_key
VITE_SOLANA_RPC_URL=https://devnet.helius-rpc.com/?api-key=tu_api_key   # Solo lectura on-chain (getParsedTransaction)
```

#### B. Secretos de Servidor (Supabase Edge Function `seal-evidence` — **NUNCA** con prefijo `VITE_`)
Configurados con `supabase secrets set`:
```dotenv
SOLANA_RPC_URL=https://devnet.helius-rpc.com/?api-key=tu_api_key
SOLANA_SECRET_KEY=[12,34,56,...]   # Array JSON de 64 bytes EXCLUSIVO de Solana Devnet
```
*(Nota: `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` ya son inyectados automáticamente por el runtime de Supabase Edge Functions).*

---

## 4. Reglas Críticas para la Vista Previa Automática (Bot Headless)

El bot de la plataforma abrirá la URL en **1280×720**, durante **5–10 segundos**, sin hacer clic y posiblemente **sin GPU física**.

1. **Auto-play inmediato en Modo Simulación:**
   - El `<video>` arranca automáticamente con `autoPlay muted loop playsInline` apuntando a `/cctv_demo.mp4`.
   - **NUNCA** invocar `getUserMedia` al cargar `/`; solo cuando el usuario pulse explícitamente `[🎥 PROBAR CON MI CÁMARA]`.
2. **Fallback `GPU → CPU` en MediaPipe:**
   - Inicializar `ObjectDetector.createFromOptions` intentando `delegate: "GPU"` dentro de un `try/catch` y haciendo fallback inmediato a `delegate: "CPU"` (registrando `[EDGE-AI] Delegate activo: GPU|CPU` en la terminal).
3. **Auto-Auditoría Visual en el Segundo 0 ("Zero-Second WOW"):**
   - Apenas cargan las alertas de Supabase (`< 500 ms`), seleccionar automáticamente la alerta más reciente y ejecutar **1 verificación criptográfica real de lectura** contra Solana Devnet para que el bot headless capture en su video tanto el rastreo IA en rojo como la transición al sello esmeralda `✓ INTACTO — VERIFICADO EN SOLANA`.
4. **Above the Fold (`1280×720`):**
   - En pantallas `lg:`, el dashboard completo encaja en `lg:h-screen lg:overflow-hidden` sin barras de scroll externas.
   - En móviles, diseño apilado con `min-h-screen overflow-y-auto` fluido.
5. **Metadatos obligatorios en `index.html`:**

```html
<title>VeriCam — Seguridad IA Local + Evidencia en Blockchain</title>
<meta property="og:title" content="VeriCam — Seguridad IA Local + Evidencia en Blockchain" />
<meta
  name="description"
  content="Convierte cualquier cámara en vigilancia con IA 100% local y sella cada alerta en Solana y Supabase Realtime para impedir que borren o alteren pruebas."
/>
<meta
  property="og:description"
  content="Convierte cualquier cámara en vigilancia con IA 100% local y sella cada alerta en Solana y Supabase Realtime para impedir que borren o alteren pruebas."
/>
<link
  rel="icon"
  type="image/svg+xml"
  href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23050507'/%3E%3Cpath d='M16 24V16h8M48 24V16h-8M16 40v8h8M48 40v8h-8' stroke='%2306B6D4' stroke-width='4' stroke-linecap='round' fill='none'/%3E%3Ccircle cx='32' cy='32' r='10' stroke='%23EF4444' stroke-width='4' fill='none'/%3Ccircle cx='32' cy='32' r='3.5' fill='%23EF4444'/%3E%3C/svg%3E"
/>
```

---

## 5. Diseño Visual (SOC Tactical Dark Mode)

> **Referencia Visual Oficial:** Revisa **[`DESIGN.md`](./DESIGN.md)** y las 3 pantallas de referencia en `docs/design/` (`01-monitor-en-vivo.jpg`, `02-auditoria-blockchain.jpg`, `03-calibrar-zona.jpg`) antes de maquetar la UI. `DESIGN.md` es la fuente de verdad exacta para paleta (Obsidiana + Ámbar `#F59E0B` + Cobalto `#2563EB` + Esmeralda `#10B981` + Rojo `#EF4444`), navegación por 5 pestañas internas en `/`, diagrama de auditoría criptográfica y editor de polígono de 4 vértices.

### Tipografías (Google Fonts)
- **`Space Grotesk`** — Títulos, cabecera, badges de estado y botones tácticos.
- **`JetBrains Mono`** — Hashes SHA-256, firmas de Solana, coordenadas HUD, reloj con milisegundos y terminal de telemetría.

### Paleta Exacta

| Rol Visual | Hex / CSS | Uso |
| :--- | :--- | :--- |
| Fondo principal | `#050507` | Lienzo base del SOC |
| Superficie / Tarjetas | `#111827` (`80%` opacidad) | Paneles con `border: 1px solid rgba(255,255,255,0.08)` |
| Estado Verificado / Seguro | `#10B981` | Sello de integridad on-chain confirmada |
| Estado Alerta / Corrupto | `#EF4444` | Intrusión en Zona Roja y evidencia manipulada |
| Acento Blockchain / HUD | `#06B6D4` | Objetos secundarios IA, enlaces Solana y bordes HUD |

### Distribución de Pantalla (`1280×720`)

#### 1. Barra Superior (Header)
- **Izquierda:** Logo + `VERICAM-EC` + subtítulo `IA LOCAL + CADENA DE CUSTODIA INMUTABLE`.
- **Centro:** Micro-guía interactiva de 3 pasos con estado iluminado:
  `1. Mira la IA detectar al intruso` → `2. Pulsa "Verificar en Solana"` → `3. Pulsa "Simular Hackeo"`
- **Derecha:** Indicadores en vivo (`SUPABASE: CONECTADO`, `SOLANA DEVNET: ONLINE`, `● X MONITOREANDO` vía Presence y reloj con milisegundos).

#### 2. Columna Izquierda (65% — Nodo Cámara HUD)
- **Video + Efecto CCTV:** `filter: contrast(1.15) saturate(0.45) brightness(0.9)` + overlay scanlines (`repeating-linear-gradient` al `5%`) + badge `● REC LIVE` + indicador `FPS` / `DELEGATE: GPU|CPU`.
- **Canvas Táctico Sincronizado:**
  - **Zona Restringida:** Rectángulo rojo semitransparente predefinido sobre la ruta del intruso, redibujable con **arrastre de mouse o touch**.
  - **Marcadores en "L":**
    - `person`: esquinas `"L"` rojas (`#EF4444` si intersecta Zona Roja, ámbar si está fuera) + etiqueta `TARGET: PERSONA [94%]`.
    - Objetos secundarios (`cell phone`, `backpack`, `handbag`, `suitcase`, `laptop`, `car`): esquinas `"L"` cian (`#06B6D4`) + etiqueta traducida `OBJ: CELULAR [91%]`.
  - **Alerta Perimetral:** Destello `box-shadow: inset 0 0 50px rgba(239,68,68,0.75)` + banner `⚠ INTRUSIÓN EN ZONA RESTRINGIDA` cuando una persona entra al área roja.
- **Barra Inferior de Controles:**
  - Switch: `[📹 SIMULACIÓN CCTV]` / `[🎥 PROBAR CON MI CÁMARA]` + botón `[🔄 FRONTAL / TRASERA]` activo en modo cámara.
  - Toggle: `[⚡ AUTO-CENTINELA: OFF/ON]` (máx. 1 auto-sellado por sesión al detectar intrusión; se activa automáticamente al encender la cámara propia).
  - Botón principal con pulso táctico: `[📸 CAPTURAR Y SELLAR EN BLOCKCHAIN]` (cooldown de 10 s).

#### 3. Columna Derecha (35% — Evidencia, Verificación y Telemetría)
- **Tarjeta "Última Alerta Detectada":**
  - Miniatura con HUD táctico quemado, timestamp UTC, etiqueta/confianza, **Hash SHA-256** truncado y enlace directo a `https://explorer.solana.com/tx/{tx_signature}?cluster=devnet`.
  - **Comparador Criptográfico Visible:** Muestra `SHA-256 IMAGEN` vs `SHA-256 MEMO SOLANA` resaltando en rojo la divergencia exacta cuando se simula un hackeo.
  - **Botón 1 (Verde):** `✓ VERIFICAR INTEGRIDAD` → Verifica bytes reales contra Solana Devnet → `✓ INTACTO — VERIFICADO EN SOLANA`.
  - **Botón 2 (Rojo):** `⚠ SIMULAR ALTERACIÓN / HACKEO` → Muta `1 byte` de la imagen en memoria local y re-audita contra Solana → `✕ EVIDENCIA CORRUPTA — NO COINCIDE CON BLOCKCHAIN`.
- **Historial de Evidencias (Supabase Realtime):** Lista scrolleable en vivo; clic en cualquier fila carga la evidencia en el visor forense.
- **Terminal de Telemetría en Vivo:** Consola monoespaciada registrando `[EDGE-AI]`, `[CRYPTO]`, `[SUPABASE]` y `[SOLANA]`.

---

## 6. Arquitectura de Datos, RLS y Pipeline Criptográfico

### A. Supabase (`supabase/init.sql`)

- Tabla `public.alertas` con **RLS habilitado**:
  - Rol `anon` / `authenticated`: permiso exclusivo de `SELECT` (habilita carga inicial `< 500 ms` y suscripción `postgres_changes` en Realtime, impidiendo inyección maliciosa de filas falsas desde el cliente).
  - Rol `service_role` (Edge Function `seal-evidence`): realiza el `INSERT` tras confirmar la firma en Solana Devnet.
- Bucket público `evidencias`:
  - Lectura pública (`SELECT`) para visualización inmediata y descarga de bytes durante la auditoría SHA-256 en el cliente.
  - Subida (`INSERT`) ejecutada desde `seal-evidence` con `service_role`.

### B. Pipeline Exacto de Captura y Sellado

1. **Composición Forense en Cliente:**
   - Dibujar en un `<canvas>` offscreen el frame actual del `<video>` + el overlay activo del `<canvas>` HUD (Zona Roja + esquinas `"L"` + etiquetas) + franja inferior `VERICAM-EC // UTC <ISO> // CONF <X>%`.
   - Exportar a `Blob` (`image/jpeg`, calidad `0.8`, `<= 400 KB`).
2. **Hash Local Pre-envío:**
   - Calcular `clientSha256` en el navegador con `crypto.subtle.digest('SHA-256', arrayBuffer)` y registrar `[CRYPTO] SHA-256 generado localmente: <hash>` en la terminal.
3. **Invocación a Supabase Edge Function (`seal-evidence`):**
   - Enviar `FormData` (`file`, `hash_sha256`, `etiqueta`, `confianza`) a `supabase.functions.invoke('seal-evidence')`.
   - La Edge Function:
     1. Recalcula `SHA-256` de los bytes recibidos y verifica `serverSha256 === clientSha256` (integridad en tránsito).
     2. Sube el archivo JPEG a `evidencias/${Date.now()}-${shortHash}.jpg` y obtiene su `publicUrl`.
     3. Firma y envía una transacción al **SPL Memo Program** de Solana Devnet (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) usando `SOLANA_SECRET_KEY`, grabando el JSON compacto:
        ```json
        {"app":"VeriCam-EC","hash":"<sha256>","det":"person","ts":1730000000}
        ```
     4. Inserta la fila en `public.alertas` y devuelve `{ alerta, tx_signature }`.
4. **Difusión Realtime:**
   - El `INSERT` en `public.alertas` dispara `postgres_changes` instantáneamente a todos los navegadores abiertos.

### C. Verificación Criptográfica *Trustless* en el Cliente

1. Descargar la imagen desde `alerta.imagen_url` (`fetch(url, { cache: 'no-store' }) → arrayBuffer()`).
   - Si se pulsó `⚠ SIMULAR ALTERACIÓN / HACKEO`, clonar el buffer en memoria y alterar `1 byte` (`bytes[Math.floor(bytes.length / 2)] ^= 0xff`), registrando en `[CRYPTO]` la posición del byte adulterado.
2. Calcular `localSha256` mediante `crypto.subtle.digest('SHA-256', bytes)`.
3. Consultar directamente Solana Devnet desde el navegador:
   ```ts
   connection.getParsedTransaction(alerta.tx_signature, {
     maxSupportedTransactionVersion: 0,
     commitment: 'confirmed',
   });
   ```
4. Extraer el JSON del Memo on-chain y comparar `localSha256 === memoJson.hash`:
   - Si coinciden → Estado **Verde Esmeralda** (`✓ INTACTO — VERIFICADO EN SOLANA`).
   - Si difieren → Estado **Rojo Crítico** (`✕ EVIDENCIA CORRUPTA — NO COINCIDE CON BLOCKCHAIN`) mostrando la diferencia completa entre ambos hashes.

---

## 7. Despliegue en Dokploy (`codidevs`)

- **Contenedor Multi-Stage (`Dockerfile`):**
  1. **Stage `build` (`oven/bun:1-alpine`):** Ejecuta `bun install --frozen-lockfile`, verifica/descarga assets estáticos (`bun run assets:setup`) y compila `bun run build` inyectando `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `VITE_SOLANA_RPC_URL` como `ARG`/`ENV` de build.
  2. **Stage `runtime` (`nginx:1.27-alpine`):** Sirve `/usr/share/nginx/html` en puerto `80` detrás del proxy HTTPS (Traefik) de Dokploy.
- **Configuración `nginx.conf` obligatoria:**
  - `try_files $uri $uri/ /index.html;` para la SPA.
  - MIME types explícitos: `application/wasm wasm;`, `application/octet-stream tflite;`, `video/mp4 mp4;` con soporte de `Accept-Ranges: bytes` para bucle fluido de `cctv_demo.mp4`.
  - Compresión `gzip on` para `.js`, `.css`, `.wasm` y `.tflite`.
- **Seguridad de Credenciales:** Las credenciales de acceso a Dokploy (`codidevs`) se consultan exclusivamente desde el **Administrador de Credenciales de Windows** al momento del despliegue y jamás se guardan en archivos del proyecto.

---

## 8. Estructura Completa del Proyecto

```text
VeriCam-EC/
├── public/
│   ├── cctv_demo.mp4                      # Generado/descargado por bun run assets:setup
│   ├── models/
│   │   └── efficientdet_lite0.tflite      # Modelo ObjectDetector local
│   └── wasm/                              # Binarios WASM locales de MediaPipe
├── scripts/
│   ├── fetch-assets.ts                    # Automatiza descarga de .tflite, WASM y cctv_demo.mp4
│   ├── setup-solana.ts                    # Genera Keypair Devnet, pide airdrop y da comando secrets
│   └── preflight.ts                       # Test rápido E2E de Supabase + Edge Fn + Solana RPC
├── src/
│   ├── main.tsx                           # Polyfill Buffer + entrada React
│   ├── App.tsx                            # Layout SOC 1280x720 sin scroll en lg:
│   ├── index.css                          # Tailwind + scanlines + animaciones tácticas
│   ├── types/
│   │   └── alert.ts                       # Interfaces de dominio y telemetría
│   ├── lib/
│   │   ├── crypto.ts                      # SHA-256 Web Crypto + mutación de 1 byte en memoria
│   │   ├── mediapipe.ts                   # ObjectDetector local (/wasm + .tflite) GPU -> CPU
│   │   ├── solanaVerify.ts                # Verificación trustless getParsedTransaction en Devnet
│   │   └── supabase.ts                    # Cliente Supabase + invocación a Edge Function
│   ├── hooks/
│   │   ├── useRealtimeAlerts.ts           # Query inicial + Postgres Changes + Presence
│   │   └── useTelemetry.ts                # Buffer en vivo de eventos [EDGE-AI/CRYPTO/SOLANA]
│   └── components/
│       ├── TopBar.tsx                     # Branding, guía 3 pasos, indicadores y reloj ms
│       ├── CameraHud.tsx                  # Video, Canvas L-corners multi-clase, Zona Roja y cámara móvil
│       ├── EvidenceVerifierCard.tsx       # Auditoría on-chain, comparador de hashes y Simular Hackeo
│       ├── EvidenceHistoryList.tsx        # Historial Realtime interactivo
│       └── TelemetryTerminal.tsx          # Terminal monoespaciada SOC
├── supabase/
│   ├── init.sql                           # Tabla alertas + RLS + Realtime + Bucket evidencias
│   └── functions/
│       └── seal-evidence/
│           └── index.ts                   # Edge Function: valida SHA-256, sube JPEG, firma Solana e inserta
├── Dockerfile                             # Build Bun + runtime Nginx optimizado para Dokploy
├── nginx.conf                             # MIME types (.wasm/.tflite/.mp4) + fallback SPA
├── .env.example
├── index.html                             # Metadatos OG, Google Fonts y favicon SVG inline
└── README.md
```

---

## 9. Plan Cronometrado de Ejecución (90 Minutos)

| Fase | Tiempo | Tareas Críticas |
| :--- | :---: | :--- |
| **1. Scaffold & Assets** | `00 – 15m` | Scaffold Vite + React + Tailwind con `bun`, `scripts/fetch-assets.ts` (`cctv_demo.mp4`, `.tflite`, `/wasm`), `index.html` con metadatos/favicon/fuentes. |
| **2. Supabase & Edge Fn** | `15 – 35m` | Ejecutar `supabase/init.sql`, correr `bun run solana:setup`, desplegar Edge Function `seal-evidence` y validar con `bun run preflight`. |
| **3. Cámara HUD & IA Local** | `35 – 58m` | `mediapipe.ts` (`GPU → CPU`), `CameraHud.tsx` a 60 FPS (`person` rojo + objetos secundarios cian), Zona Roja mouse/touch, captura con HUD quemado y cámara móvil (`user`/`environment`). |
| **4. Panel Forense & WOW** | `58 – 76m` | `TopBar.tsx`, `EvidenceVerifierCard.tsx` (auto-auditoría en segundo 0 + comparador SHA-256 + Simular Hackeo de 1 byte), `EvidenceHistoryList.tsx` y `TelemetryTerminal.tsx`. |
| **5. Dokploy & Pre-siembra** | `76 – 90m` | Desplegar contenedor en **Dokploy (`codidevs`)** con HTTPS, disparar **mínimo 3 capturas reales** pre-sembradas y verificar render `1280×720` headless. |

---

## 10. Reglas Estrictas de Implementación

- **Usar siempre `bun`** para paquetes, scripts y Dockerfiles (prohibido `npm`).
- **Usar `supabase` CLI (`v3.5.0` instalado localmente)** para aplicar `supabase/init.sql`, configurar `supabase secrets set` y desplegar `supabase functions deploy seal-evidence --no-verify-jwt`.
- **NO ejecutar `git commit` por iniciativa propia:** Solo commitear cuando el usuario lo solicite explícitamente (dividiendo por funcionalidad y **sin `git push`**).
- **NO exponer** `SOLANA_SECRET_KEY` ni `SUPABASE_SERVICE_ROLE_KEY` en variables `VITE_*` ni en el repositorio.
- **NO usar** `window.alert()`, `confirm()` ni `prompt()`.
- **NO crear** pantallas de login, modales de bienvenida ni rutas adicionales.
- **Render inicial `< 500 ms`:** El layout SOC, el video y el historial de Supabase deben renderizarse sin esperar a que MediaPipe o el RPC de Solana respondan.
- **Pre-siembra obligatoria:** Entregar la URL con al menos **3 alertas reales verificables en Solana Devnet** ya registradas en `public.alertas`.
