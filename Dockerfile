FROM apify/actor-node:24
COPY package*.json ./
COPY vendor ./vendor
RUN npm ci --omit=dev --no-audit
COPY . ./
CMD ["npm", "start"]
