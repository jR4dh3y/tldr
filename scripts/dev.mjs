import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const isWindows = process.platform === "win32";
const pnpmCmd = "pnpm";
const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), "..");
const backendHost = process.env.WHATSAPP_SERVICE_HOST || "127.0.0.1";
const backendPort = Number(process.env.WHATSAPP_SERVICE_PORT || 3001);

function spawnWorkspaceTask(filter, script, name) {
  const child = spawn(pnpmCmd, ["--filter", filter, "run", script], {
    cwd: rootDir,
    stdio: "inherit",
    shell: isWindows,
  });
  child.on("error", (err) => {
    console.error(`[dev] failed to start ${name}:`, err);
  });
  return child;
}

function terminate(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  try {
    if (isWindows) {
      child.kill();
    } else {
      child.kill("SIGTERM");
    }
  } catch (err) {
    console.error(`[dev] failed to terminate child:`, err);
  }
}

function waitForExit(child, name) {
  return new Promise((resolve) => {
    child.once("exit", (code, signal) => {
      if (signal) {
        console.log(`[dev] ${name} exited via ${signal}`);
      } else {
        console.log(`[dev] ${name} exited with code ${code ?? 0}`);
      }
      resolve({ code, signal });
    });
  });
}

async function waitForService(port, host, exitedRef, timeoutMs = 40000, intervalMs = 500) {
  // Poll until the backend port opens; bail if the process dies first.
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (exitedRef.current) {
      throw new Error("backend process exited before becoming ready");
    }
    const reachable = await new Promise((resolve) => {
      const socket = net.createConnection({ port, host }, () => {
        socket.end();
        resolve(true);
      });
      socket.on("error", () => {
        socket.destroy();
        resolve(false);
      });
    });
    if (reachable) return;
    await delay(intervalMs);
  }
  throw new Error(`timed out waiting for backend at ${host}:${port}`);
}

async function main() {
  const exitedRef = { current: false };
  const backend = spawnWorkspaceTask("whsapp-service", "dev", "backend");
  const backendExit = waitForExit(backend, "backend").then((result) => {
    exitedRef.current = true;
    return result;
  });

  try {
    await waitForService(backendPort, backendHost, exitedRef);
    console.log(`[dev] backend is reachable at http://${backendHost}:${backendPort}`);
  } catch (err) {
    console.error(`[dev] ${err instanceof Error ? err.message : String(err)}`);
    terminate(backend);
    process.exit(1);
    return;
  }

  const web = spawnWorkspaceTask("web", "dev", "web");
  const webExit = waitForExit(web, "web");

  const cleanup = () => {
    terminate(web);
    terminate(backend);
  };

  backendExit.then(() => terminate(web));
  webExit.then(() => terminate(backend));

  process.on("SIGINT", () => {
    cleanup();
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    cleanup();
    process.exit(0);
  });

  const [backendResult, webResult] = await Promise.all([backendExit, webExit]);
  const exitCode = webResult.code ?? backendResult.code ?? 0;
  process.exit(exitCode === null ? 0 : exitCode);
}

main().catch((err) => {
  console.error("[dev] unexpected error", err);
  process.exit(1);
});
