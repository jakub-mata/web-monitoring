import { app } from "./server.ts";
import { load } from "https://deno.land/std@0.224.0/dotenv/mod.ts";
import { setupContainer } from "./di/setup-di.ts";

// Load env variables
console.log(Deno.env.toObject());
console.log(await load({ export: true }));
console.log(Deno.env.toObject());

const port: number = Number(Deno.env.get("HTTP_BACKEND_PORT") || "8082");

// Initialize DI container
setupContainer();

console.log(`Server running on port ${port}`);
app.listen({ port: port });
