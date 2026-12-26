FROM node:24-alpine
WORKDIR /app
COPY server.js portal.js npc-profile.js time-machine.js profile-form.js portal.css app.js index.html style.css timeMachine.toml ./
COPY data ./data
ENV NODE_ENV=production SIMKEDIN_PORTAL=1
CMD ["node", "server.js"]
