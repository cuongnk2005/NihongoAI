import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const backendDir = path.resolve(appDir, '..', 'backend');
const targetDir = path.join(backendDir, 'target');
const resourcesDir = path.join(appDir, 'src-tauri', 'resources');

console.log('[desktop] Packaging Spring Boot backend JAR...');
execSync('mvn -DskipTests package', { cwd: backendDir, stdio: 'inherit' });

const jarFiles = readdirSync(targetDir).filter(
  (name) => name.endsWith('.jar') && !name.endsWith('.jar.original')
);
if (jarFiles.length === 0) {
  throw new Error('Could not find packaged Spring Boot JAR in backend/target');
}

const sourceJar = path.join(targetDir, jarFiles[0]);
if (!existsSync(resourcesDir)) {
  mkdirSync(resourcesDir, { recursive: true });
}
const destJar = path.join(resourcesDir, 'backend.jar');
copyFileSync(sourceJar, destJar);
console.log(`[desktop] Copied ${jarFiles[0]} -> src-tauri/resources/backend.jar`);
