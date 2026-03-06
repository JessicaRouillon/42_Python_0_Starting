FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./

# ---- Development ----
FROM base AS dev
RUN npm install
COPY . .
CMD ["npm", "run", "dev"]

# ---- Production ----
FROM base AS prod
RUN npm ci --omit=dev
COPY . .
CMD ["npm", "start"]
