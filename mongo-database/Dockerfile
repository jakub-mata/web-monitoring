FROM mongo:8.0.12-noble

COPY init-mongo/* /docker-entrypoint-initdb.d/

ENV MONGO_INITDB_DATABASE=monitordb

EXPOSE 27017