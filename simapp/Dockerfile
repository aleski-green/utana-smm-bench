FROM node:24-alpine
WORKDIR /app/SimKedin
COPY SimKedin/ ./
COPY data/ /app/data/
ENV NODE_ENV=production SIMKEDIN_PORTAL=1
CMD ["node", "server.js"]
