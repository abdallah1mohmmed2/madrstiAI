import express from "express";
import app from "./server/index.js";

// Express is intentionally imported at the Vercel entrypoint so the platform
// detects this project as an Express application. The app is exported, not
// bound to a local loopback interface in the serverless runtime.
void express;
export default app;
