// 운영 배포: push된 main 확인 → 검사 → Worker 빌드 → D1 마이그레이션 → 업로드 → 운영 확인.
// 로컬에서 `npm run deploy`로 실행한다. 어느 단계든 실패하면 다음 단계로 가지 않는다.
import { execSync } from 'node:child_process';
import process from 'node:process';

const run = (command, env = {}) => execSync(command, { stdio: 'inherit', env: { ...process.env, ...env } });
const read = command => execSync(command, { encoding: 'utf8' }).trim();

const stop = message => {
  console.error(`[deploy] ${message}`);
  process.exit(1);
};

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 19)) stop(`Node.js 22.19 이상이 필요합니다. 현재 ${process.versions.node}`);

if (read('git status --porcelain')) stop('커밋하지 않은 변경이 있습니다.');
run('git fetch --quiet origin main');
if (read('git rev-parse HEAD') !== read('git rev-parse origin/main')) {
  stop('현재 커밋이 origin/main과 다릅니다. main에 병합·push한 뒤 최신 main에서 실행하세요.');
}

run('npm run check:source');
// Docker가 켜져 있어도 배포 빌드는 네이티브로 고정한다. 필요하면 CULTURE_BUILD_BACKEND로 바꾼다.
run('npm run cf:build', { CULTURE_BUILD_BACKEND: process.env.CULTURE_BUILD_BACKEND || 'native' });
run('npm run db:migrate:remote');
run('npm run deploy:verified');

try {
  run('npm run smoke:production', {
    SMOKE_REQUIRE_HEALTHY: 'true',
    SMOKE_MAX_REQUEST_TTFB_MS: '3000',
    SMOKE_MAX_EDGE_HIT_TTFB_MS: '500',
    SMOKE_MAX_READ_MODEL_BYTES: '4000000',
  });
} catch {
  stop('배포는 됐지만 운영 확인에 실패했습니다. 원인을 보고, 필요하면 `npx wrangler rollback`으로 되돌리세요.');
}
