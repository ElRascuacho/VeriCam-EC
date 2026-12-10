# VeriCam-EC

**Vigilancia con IA 100% Local en el Navegador + Cadena de Custodia Criptográfica en Solana & Supabase Realtime**

VeriCam-EC transforma cualquier flujo de video CCTV o cámara móvil/web en un nodo táctico de seguridad (**SOC**) con detección de intrusos y objetos clave ejecutada íntegramente en el cliente (**costo $0 en servidores de inferencia**). Cada evidencia capturada se compone con su HUD forense, se firma mediante **SHA-256**, se sella de forma inmutable en **Solana Devnet** a través de una **Supabase Edge Function** (sin exponer claves privadas en el navegador) y se transmite en tiempo real a todos los operadores conectados.

---

## Arquitectura del Sistema

```mermaid
flowchart LR
    V["Video CCTV / Cámara Móvil"] --> AI["MediaPipe Edge AI (GPU -> CPU Fallback)"]
    AI --> HUD["Canvas HUD Táctico (Zona Roja + Multi-Clase L-Corners)"]
    HUD --> CAP["Captura JPEG con HUD + Hash SHA-256 (Web Crypto)"]
    CAP --> EF["Supabase Edge Function (seal-evidence)"]
    EF --> ST["Supabase Storage (Bucket: evidencias)"]
    EF --> SOL["Solana Devnet (SPL Memo Program)"]
    EF --> DB["Supabase Database (Tabla: alertas + RLS)"]
    DB --> RT["Supabase Realtime (Postgres Changes + Presence)"]
    RT --> VER["Auditoría Trustless On-Chain & Simulador de Hackeo (1-byte)"]
```

---

## Características Principales

- **IA Edge Multi-Clase de Costo Cero (`30–60 FPS`):** Detección local con `@mediapipe/tasks-vision` (`efficientdet_lite0.tflite` + runtime WASM 100% local) y fallback automático `GPU → CPU`:
  - **Objetivo Crítico (`person`):** Marcadores tácticos en rojo (`#EF4444`) y alerta perimetral al cruzar la Zona Restringida.
  - **Objetos Clave (`cell phone`, `backpack`, `laptop`, `car`, etc.):** Marcadores secundarios en cian (`#06B6D4`).
- **Experiencia "Zero-Second WOW" (`1280×720`):** Arranque instantáneo sin login ni modales bloqueantes, auto-auditoría criptográfica real contra Solana Devnet al cargar y modo **Auto-Centinela** opcional al probar con cámara propia (soporte de lente frontal/trasera en móviles).
- **5 Servicios Integrados de Supabase:**
  1. **Database (con RLS):** Tabla `public.alertas` protegida contra escrituras anónimas directas.
  2. **Storage:** Bucket público `evidencias` con capturas forenses y HUD táctico quemado.
  3. **Edge Functions (`seal-evidence`):** Valida `SHA-256` en servidor, sube la captura, firma el Memo en Solana Devnet ocultando `SOLANA_SECRET_KEY` e inserta atómicamente la alerta.
  4. **Realtime Postgres Changes:** Difusión en vivo de nuevas evidencias a todos los clientes.
  5. **Realtime Presence:** Contador activo de usuarios monitoreando (`● X MONITOREANDO`).
- **Auditoría *Trustless* y Simulador de Hackeo:**
  - **Verificar Integridad:** El navegador descarga los bytes reales de la imagen, recalcula su `SHA-256` localmente y consulta directamente Solana Devnet (`getParsedTransaction`) para comprobar su autenticidad.
  - **Simular Alteración:** Muta `1 byte` de la evidencia en memoria local y re-audita contra la blockchain, evidenciando visualmente la divergencia de hashes.

---

## Stack Tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Runtime & Paquetes** | [Bun](https://bun.sh/) |
| **Frontend** | React + TypeScript + Vite + Tailwind CSS |
| **Visión Artificial (Edge)** | `@mediapipe/tasks-vision` (TFLite + WASM local) |
| **Criptografía Local** | Web Crypto API (`crypto.subtle.digest('SHA-256')`) |
| **Serverless & Tiempo Real** | Supabase (`Database`, `Storage`, `Edge Functions`, `Realtime Changes & Presence`) |
| **Blockchain** | Solana Devnet (`@solana/web3.js` + SPL Memo Program) |
| **Despliegue HTTPS** | Docker (`oven/bun` + `nginx:alpine`) en **Dokploy** |

---

## Configuración Rápida (Desarrollo Local con Bun)

### 1. Inicializar Base de Datos y Storage en Supabase

Ejecuta el script [`supabase/init.sql`](./supabase/init.sql) en el **SQL Editor** de Supabase para configurar `public.alertas`, RLS, Realtime y el bucket `evidencias`.

### 2. Configurar Variables de Entorno y Secretos

```bash
cp .env.example .env
```

- En `.env` configura `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `VITE_SOLANA_RPC_URL` (solo lectura pública).
- Configura los secretos privados de la Edge Function (nunca en `VITE_*`):
  ```bash
  bun run solana:setup
  supabase secrets set SOLANA_RPC_URL=... SOLANA_SECRET_KEY=...
  supabase functions deploy seal-evidence
  ```

### 3. Preparar Assets Locales y Ejecutar

```bash
bun install
bun run assets:setup   # Descarga modelo .tflite, WASM local y video cctv_demo.mp4
bun run preflight      # Verifica conexión E2E con Supabase, Edge Function y Solana Devnet
bun run dev
```

---

## Guía Maestra del Proyecto

Revisa [`AGENT_GUIDE.md`](./AGENT_GUIDE.md) para consultar todas las decisiones de arquitectura y producto acordadas (Q&A), reglas para el navegador headless `1280×720`, configuración Docker/Nginx para Dokploy y el plan cronometrado de 90 minutos.
