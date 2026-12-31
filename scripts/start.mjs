import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const isWindows = process.platform === "win32";
const npmCli = process.env.npm_execpath;

const services = [
  { name: "server", dir: "server", color: "\x1b[36m" },
  { name: "client", dir: "client", color: "\x1b[35m" },
];

function spawnNpm(args, cwd, stdio) {
  if (npmCli) {
    return spawn(process.execPath, [npmCli, ...args], { cwd, stdio });
  }

  return spawn(isWindows ? "npm.cmd" : "npm", args, {
    cwd,
    stdio,
    shell: isWindows,
  });
}

function missingEnv() {
  if (process.env.FIREBASE_DATABASE_URL && process.env.FIREBASE_SERVICE_ACCOUNT) return false;
  return !existsSync(join(root, "server", ".env")) && !existsSync(join(root, ".env.local"));
}

function installIfNeeded({ name, dir }) {
  return new Promise((resolve, reject) => {
    if (existsSync(join(root, dir, "node_modules"))) {
      resolve();
      return;
    }

    console.log(`[start] Installing ${name} dependencies...`);
    const child = spawnNpm(["install"], join(root, dir), "inherit");

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${name} dependencies failed to install (exit code ${code})`));
    });
  });
}

const children = new Set();
let shuttingDown = false;

function stopChildren(code) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (isWindows) {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  }

  setTimeout(() => process.exit(code), 400).unref();
}

function pipeWithPrefix(stream, target, prefix) {
  let buffer = "";

  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) target.write(prefix + line + "\n");
  });

  stream.on("end", () => {
    if (buffer) target.write(prefix + buffer + "\n");
  });
}

function startService({ name, dir, color }) {
  const child = spawnNpm(["run", "dev"], join(root, dir), ["inherit", "pipe", "pipe"]);

  children.add(child);
  const prefix = `${color}[${name}]\x1b[0m `;

  pipeWithPrefix(child.stdout, process.stdout, prefix);
  pipeWithPrefix(child.stderr, process.stderr, prefix);

  child.on("error", (error) => {
    console.error(`${prefix}failed to start: ${error.message}`);
    stopChildren(1);
  });

  child.on("exit", (code, signal) => {
    children.delete(child);
    if (shuttingDown) return;

    console.error(`${prefix}stopped (${signal ?? `exit code ${code}`}). Shutting down...`);
    stopChildren(code ?? 1);
  });
}

process.on("SIGINT", () => stopChildren(0));
process.on("SIGTERM", () => stopChildren(0));

if (missingEnv()) {
  console.error("[start] No database environment was found.");
  console.error("[start] Create server/.env from server/.env.example with FIREBASE_* and CLOUDINARY_* values.");
  console.error("[start] to write .env.local, then try again.");
  process.exit(1);
}

try {
  for (const service of services) {
    await installIfNeeded(service);
  }
} catch (error) {
  console.error(`[start] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

for (const service of services) {
  startService(service);
}

console.log("[start] API:    http://localhost:8790");
console.log(`[start] Client: http://localhost:5173`);
console.log("[start] Press Ctrl+C to stop both services.");
