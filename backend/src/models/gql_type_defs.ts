import { gql } from "https://deno.land/x/graphql_tag@0.1.2/mod.ts";

export const typeDefs = gql`
  type Query {
    projects: [Project!]!
    status(monitorIdentifier: String!, from: Int, to: Int): [Status!]
  }

  type Project {
    identifier: ID!
    label: ID!
    description: ID!
    monitors: [Monitor!]
  }

  type Monitor {
    identifier: ID!
    periodicity: Int
    label: ID!
    type: String!
    host: String
    url: String
    badgeUrl: String!
  }

  type Status {
    date: String!
    ok: Boolean!
    responseTime: Int
  }
`;
