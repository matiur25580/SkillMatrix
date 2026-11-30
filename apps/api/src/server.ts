import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

async function main() {
  await connectDatabase();
  const server = createApp().listen(env.API_PORT, () => {
    console.info(`SkillMatrix API listening on port ${env.API_PORT}`);
  });
  const shutdown = () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch(error => {
  console.error("API startup failed", error);
  process.exit(1);
});
