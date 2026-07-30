# Build the SPA, then serve the static output from nginx with the deep-link fallback in
# deploy/nginx.conf. Mirrors how the backend ships (GameHubz.Api/Dockerfile + docker-compose.yml),
# so this drops into the same stack as one more service.
#
# VITE_* are BUILD-time values: Vite inlines them into the bundle, so changing one means a rebuild,
# not a container restart. Pass them as --build-arg:
#
#   docker build \
#     --build-arg VITE_API_BASE_URL=https://codespheresolutions.dev \
#     --build-arg VITE_PUBLIC_ORIGIN=https://app.example.dev \
#     -t gamehubz-web .

FROM node:22-alpine AS build
WORKDIR /app

# Copy the manifests alone first so `npm ci` is only re-run when dependencies actually change.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL
ARG VITE_PUBLIC_ORIGIN
ARG VITE_APP_VERSION
RUN npm run build

FROM nginx:alpine AS final
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
