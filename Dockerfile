# Use lightweight Node.js v20 image as the build stage
FROM node:20-slim AS builder

WORKDIR /app

# Copy package configurations
COPY package*.json ./

# Install all dependencies including devDependencies for building
RUN npm ci

# Copy the entire source code
COPY . .

# Build the client static assets and compile server.ts to dist/server.cjs
RUN npm run build

# Use a fresh slim Node.js image for production
FROM node:20-slim

WORKDIR /app

# Copy package configurations
COPY package*.json ./

# Only install production dependencies to keep the image small
RUN npm ci --omit=dev

# Copy compiled build artifacts from builder
COPY --from=builder /app/dist ./dist

# Copy the local database file if it exists to preserve initial setup
COPY --from=builder /app/carevoice_db.json* ./

# Hugging Face Spaces automatically routes traffic to port 7860
EXPOSE 7860
ENV PORT=7860
ENV NODE_ENV=production

# Start the bundled Express + Vite production server
CMD ["node", "dist/server.cjs"]
