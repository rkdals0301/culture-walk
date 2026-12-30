import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const readProjectFile = (relativePath: string) =>
  readFile(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

test('OpenNext commands choose one build path and keep CI Linux-authoritative', async () => {
  const [packageJson, deploy, platformCheck, builder, ci, readme] = await Promise.all([
    readProjectFile('../package.json'),
    readProjectFile('../scripts/deploy.mjs'),
    readProjectFile('../scripts/check-opennext-platform.mjs'),
    readProjectFile('../scripts/build-cloudflare.mjs'),
    readProjectFile('../.github/workflows/ci.yml'),
    readProjectFile('../README.md'),
  ]);

  assert.match(packageJson, /"cf:build": "node scripts\/build-cloudflare\.mjs/);
  assert.match(packageJson, /"deploy": "node scripts\/deploy\.mjs"/);
  // 배포는 push된 main에서만, 검사 → 빌드 → 마이그레이션 → 업로드 → 운영 확인 순서를 지킨다.
  assert.match(deploy, /rev-parse origin\/main[\s\S]*check:source[\s\S]*cf:build[\s\S]*db:migrate:remote[\s\S]*deploy:verified[\s\S]*smoke:production/);
  assert.match(ci, /run: npm run check$/m);
  assert.doesNotMatch(packageJson, /prepare-opennext-output/);
  assert.match(builder, /selectBuildBackend/);
  assert.match(builder, /relative !== '\.open-next'/);
  assert.match(platformCheck, /process\.platform === 'win32'/);
  assert.match(platformCheck, /WSL2/);
  assert.match(ci, /runs-on: ubuntu-latest/);
  assert.match(readme, /Docker/);
  assert.match(readme, /Ubuntu runner/);
});
