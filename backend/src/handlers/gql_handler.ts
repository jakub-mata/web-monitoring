import { typeDefs } from "../models/gql_type_defs.ts";
import { resolvers } from "../models/gql_resolvers.ts";
import { GraphQLHTTP } from "@deno-libs/gql";
import { makeExecutableSchema } from "npm:@graphql-tools/schema@latest";
import { RouterContext } from "@oak/oak";

const schema = makeExecutableSchema({
  typeDefs,
  resolvers,
});

export async function GQLHandler(ctx: RouterContext<"/graphql">) {
  const handler = GraphQLHTTP<Request>({
    schema,
    graphiql: true, // Enables GraphQL Playground
  });
  // Convert Oak's request to a native Fetch API Request
  const request = new Request(
    ctx.request.url.href,
    {
      method: ctx.request.method,
      headers: ctx.request.headers,
      body: ["GET", "HEAD"].includes(ctx.request.method)
        ? undefined
        : await ctx.request.body.stream,
    },
  );
  const resp = await handler(request);
  ctx.response.status = resp.status;
  resp.headers.forEach((val, key) => ctx.response.headers.set(key, val));
  ctx.response.body = await resp.text();
}
