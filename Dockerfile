FROM node:25-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --include=dev --no-audit --no-fund && npm cache clean --force
COPY . .
RUN npm run build && chown -R node:node /app/.next
ENV NODE_ENV=production DISPATCH_WORKER=true PORT=3000 COOKIE_SECURE=true
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --start-period=60s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1))"
CMD ["sh","-c","npm run setup && exec node node_modules/next/dist/bin/next start -H 0.0.0.0"]
