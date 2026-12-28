FROM haskell:9.14.1-bookworm AS build
ENV LANG=C.UTF-8
WORKDIR /build
COPY SimKedin/server.hs SimKedin/server.toml ./
RUN cabal update && cabal build -j2 server.hs && cp "$(cabal list-bin server.hs)" /server

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgmp10 libnuma1 libffi8 zlib1g
WORKDIR /app/SimKedin
COPY --from=build /server /usr/local/bin/simkedin
COPY . /app/
ENV SIMKEDIN_PORTAL=1 NODE_ENV=production LANG=C.UTF-8
CMD ["simkedin"]
