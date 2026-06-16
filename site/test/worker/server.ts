import { setupServer } from "msw/node";

// Shared MSW server for the worker project. Tests register per-case handlers
// with `server.use(...)`; the lifecycle (listen/reset/close) lives in msw.ts.
export const server = setupServer();
