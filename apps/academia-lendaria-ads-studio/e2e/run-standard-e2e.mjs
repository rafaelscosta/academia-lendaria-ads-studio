import { spawn } from 'node:child_process';

const suites = [
  {
    name: 'legacy unified cutover',
    args: ['e2e/story-8-w3-2.mjs'],
  },
  {
    name: 'integrated student journey',
    args: ['--import', 'tsx', '--test', 'e2e/epic-17-student-journey.spec.ts'],
  },
];

function runSuite({ name, args }) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: process.cwd(),
      env: process.env,
      stdio: 'inherit',
    });

    child.once('error', (error) => {
      console.error(`[test:e2e] ${name}: não iniciou: ${error.message}`);
      resolve(false);
    });
    child.once('exit', (code, signal) => {
      if (signal) {
        console.error(`[test:e2e] ${name}: interrompida por ${signal}`);
        resolve(false);
        return;
      }
      const passed = code === 0;
      console.log(`[test:e2e] ${name}: ${passed ? 'PASS' : `FAIL (${code ?? 'sem código'})`}`);
      resolve(passed);
    });
  });
}

let allPassed = true;
for (const suite of suites) {
  const passed = await runSuite(suite);
  allPassed = passed && allPassed;
}

if (!allPassed) process.exitCode = 1;
