FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./

# ---- Development ----
# Installs all dependencies including devDependencies.
# Vite's dev server runs on port 5173 with hot module replacement (HMR).
FROM base AS dev
RUN npm install
COPY . .
CMD ["npm", "run", "dev", "--", "--host"]
# Other Docker containers will now able to access to server thansk to "--host".
# Without "--host", Vite would only listen to localhost from inside its container.

# ---- Production build ----
# Compiles React into static files in /app/dist.
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

# ---- Production serve ----
# Serves the compiled static files via nginx.
FROM nginx:alpine AS prod
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
