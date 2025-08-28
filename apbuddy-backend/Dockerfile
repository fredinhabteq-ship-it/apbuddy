FROM node:24-bookworm AS build
WORKDIR /app

ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x

RUN corepack enable && apt-get update && apt-get install -y openssl libssl-dev

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . ./
RUN pnpm dlx prisma generate && pnpm run build

FROM node:24-bookworm-slim AS prod
WORKDIR /app

ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x \
    GRPC_DNS_AAAA_QUERY=false \
    NODE_OPTIONS="--dns-result-order=ipv4first"

RUN corepack enable && apt-get update && apt-get install -y openssl libssl-dev

COPY --from=build /app/package.json ./
COPY --from=build /app/pnpm-lock.yaml ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src/generated/prisma/libquery_engine-debian-openssl-3.0.x.so.node ./dist/generated/prisma/

EXPOSE 8080

CMD ["sh", "-c", "pnpm run start:prod"]
