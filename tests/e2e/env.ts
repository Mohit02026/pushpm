import path from "node:path";
import { config as loadDotenv } from "dotenv";

// Must be imported before anything that creates a Prisma client. The app's .env holds real
// third-party credentials, so the ones that could reach a paid service are replaced here, in this
// process and (through Harness.serverEnv) in the server.
loadDotenv({ path: path.resolve(__dirname, "..", "..", ".env"), quiet: true });
Object.assign(process.env, {
  ANTHROPIC_API_KEY: "fake",
  FREEPIK_API_KEY: "fake",
  GHL_API_KEY: "",
  GHL_LOCATION_ID: "",
  GHL_USER_ID: "",
  GHL_DEFAULT_PERSONA_ID: "",
});
