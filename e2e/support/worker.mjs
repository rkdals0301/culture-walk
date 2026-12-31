import worker from '../../worker.js';
export { BucketCachePurge, DOQueueHandler, DOShardedTagCache } from '../../worker.js';

const wrapStatement = (statement, delayMs) => ({
  ...statement,
  bind: (...values) => wrapStatement(statement.bind(...values), delayMs),
  run: (...args) => statement.run(...args),
  async all(...args) {
    await new Promise(resolve => setTimeout(resolve, delayMs));
    return statement.all(...args);
  },
});

// This entrypoint is used only by the isolated local E2E server. Production
// continues to deploy worker.js and cannot accept this test-only delay header.
const testWorker = {
  ...worker,
  fetch(request, env, ctx) {
    const delayMs = Math.min(2000, Math.max(0, Number(request.headers.get('x-culture-test-d1-delay')) || 0));
    if (!delayMs || !env.DB) return worker.fetch(request, env, ctx);
    const db = env.DB;
    return worker.fetch(
      request,
      {
        ...env,
        DB: {
          prepare: query => wrapStatement(db.prepare(query), delayMs),
          batch: statements => db.batch(statements),
        },
      },
      ctx
    );
  },
};

export default testWorker;
