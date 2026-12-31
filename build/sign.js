// Seals the finished app with a free local ("ad-hoc") signature. Apple-silicon Macs refuse to run an app with a broken seal.
// With an Apple Developer certificate later, remove this and "identity": null in package.json.
const { execFileSync } = require('child_process'), path = require('path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'darwin' || /-(x64|arm64)-temp$/.test(ctx.appOutDir)) return;
  const app = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app');
  if (process.platform === 'linux') { execFileSync(process.env.RCODESIGN || 'rcodesign', ['sign', app], { stdio: 'inherit' }); return; }
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });
};
