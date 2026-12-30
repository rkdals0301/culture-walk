const isWindows = process.platform === 'win32';

if (isWindows) {
  console.warn(
    [
      '[platform] OpenNext on native Windows is a best-effort developer path.',
      '[platform] The deployed Workers runtime is Linux; check production after deploying.',
      '[platform] Use WSL2 when you need Linux-equivalent local OpenNext behavior.',
    ].join('\n')
  );
}
