# Stage 1: Build con Bun
FROM oven/bun:1-alpine AS builder

WORKDIR /app

# Dependencias (layer cacheable)
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Código fuente y assets locales
COPY . .

# Asegura WASM / modelo .tflite / video demo si faltan en el contexto
RUN bun run assets:setup

# Variables públicas de Vite inyectadas en tiempo de build (Dokploy Build Args)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_SOLANA_RPC_URL=https://api.devnet.solana.com

ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_SOLANA_RPC_URL=$VITE_SOLANA_RPC_URL

RUN bun run build

# Stage 2: Runtime Nginx ligero detrás de Traefik (Dokploy HTTPS)
FROM nginx:1.27-alpine AS runtime

COPY --from=builder /app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ > /dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
