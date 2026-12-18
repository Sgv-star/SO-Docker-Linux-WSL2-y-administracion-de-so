# -----------------------------------------------------------------------------
# App web de estres (Actividad 2) - Next.js 14 + App Router + TypeScript
# Multi-stage: dependencias -> build -> runtime ligero.
# -----------------------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

EXPOSE 3001
# next start escucha en 0.0.0.0 para que Docker publique el puerto.
CMD ["npx", "next", "start", "-p", "3001", "-H", "0.0.0.0"]
