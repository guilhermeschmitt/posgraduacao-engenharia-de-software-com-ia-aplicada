FROM node:24.20.0-alpine AS build

WORKDIR /src/

COPY package.json package-lock.json /src/

COPY . /src/

RUN  npm ci --silent

USER node

CMD npm run start
