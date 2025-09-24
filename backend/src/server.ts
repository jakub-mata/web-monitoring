import { Application } from "jsr:@oak/oak/application";
import router from "./routes.ts";

// Set up application
const app = new Application();
app.use(router.routes());
app.use(router.allowedMethods());
export { app };
