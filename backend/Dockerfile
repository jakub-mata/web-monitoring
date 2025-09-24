# Build
FROM denoland/deno:2.4.3

WORKDIR /app

COPY . .

CMD ["deno", "run", "--watch", "--allow-net", "--allow-env", "--allow-read", "--allow-import", "src/main.ts"]

#
# Production
#FROM denoland/deno:latest
#
#WORKDIR /app
#
#COPY --from=builder /app .
#
#CMD [ "deno", "run", "--allow-net", "--allow-read", "--allow-env", "src/main.ts"]