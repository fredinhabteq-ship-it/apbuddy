FROM node:22-alpine AS build
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm i

ARG NUXT_UI_PRO_LICENSE
ENV NUXT_UI_PRO_LICENSE=$NUXT_UI_PRO_LICENSE

# Copy the rest of the application files
COPY . ./

# Build the project
RUN pnpm run build

FROM node:22-alpine AS prod
WORKDIR /app

ARG NUXT_UI_PRO_LICENSE
ENV NUXT_UI_PRO_LICENSE=$NUXT_UI_PRO_LICENSE

COPY --from=build /app/.output ./

EXPOSE 3000

CMD ["node", "/app/server/index.mjs"]
