FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY server.js ./
COPY public ./public
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=8090
ENV HOST=0.0.0.0
ENV DATA_DIR=/app/data

EXPOSE 8090
CMD ["node", "server.js"]
