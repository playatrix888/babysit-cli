#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const CLI_PATH = path.join(__dirname, 'index.js');
const TMP_DIR = path.join(__dirname, 'tmp');

// Color output helpers
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(color, message) {
  console.log(`${color}${message}${colors.reset}`);
}

function runTest(name, testFn) {
  log(colors.blue, `\n📋 Test: ${name}`);
  return testFn()
    .then(() => {
      log(colors.green, `✅ PASS: ${name}`);
      return true;
    })
    .catch((error) => {
      log(colors.red, `❌ FAIL: ${name}`);
      log(colors.red, `   ${error.message}`);
      return false;
    });
}

async function testSuccessfulCommand() {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [CLI_PATH, 'echo', 'Hello World'], {
      stdio: 'pipe'
    });

    let output = '';
    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    child.on('close', (code) => {
      if (code === 0 && output.includes('✅ Command succeeded')) {
        resolve();
      } else {
        reject(new Error(`Expected success message, got code ${code}`));
      }
    });

    child.on('error', reject);
  });
}

async function testFailingCommand() {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [CLI_PATH, 'ls', '/nonexistent/path'], {
      stdio: 'pipe'
    });

    let output = '';
    child.stderr.on('data', (data) => {
      output += data.toString();
    });

    child.on('close', (code) => {
      if (code !== 0 && output.includes('❌ Command failed')) {
        resolve();
      } else {
        reject(new Error(`Expected failure message, got code ${code}`));
      }
    });

    child.on('error', reject);
  });
}

async function testNoCommand() {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [CLI_PATH], {
      stdio: 'pipe'
    });

    let output = '';
    child.stderr.on('data', (data) => {
      output += data.toString();
    });

    child.on('close', (code) => {
      if (code !== 0 && output.includes('No command provided')) {
        resolve();
      } else {
        reject(new Error(`Expected error message for no command`));
      }
    });

    child.on('error', reject);
  });
}

async function testLongRunningCommand() {
  return new Promise((resolve, reject) => {
    // Create a temp script that sleeps
    const scriptPath = path.join(TMP_DIR, 'sleep.sh');
    if (!fs.existsSync(TMP_DIR)) {
      fs.mkdirSync(TMP_DIR, { recursive: true });
    }
    fs.writeFileSync(scriptPath, '#!/bin/bash\nsleep 1\nexit 0\n');
    fs.chmodSync(scriptPath, '755');

    const child = spawn('node', [CLI_PATH, scriptPath], {
      stdio: 'pipe'
    });

    let output = '';
    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    const timeout = setTimeout(() => {
      if (!child.killed) {
        child.kill();
        reject(new Error('Command took too long (over 5s)'));
      }
    }, 5000);

    child.on('close', (code) => {
      clearTimeout(timeout);
      // Cleanup
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Sleep command failed with code ${code}`));
      }
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      reject(err);
    });
  });
}

async function testExitCodeCapture() {
  return new Promise((resolve, reject) => {
    // Create a temp script that exits with code 42
    const scriptPath = path.join(TMP_DIR, 'exit42.sh');
    if (!fs.existsSync(TMP_DIR)) {
      fs.mkdirSync(TMP_DIR, { recursive: true });
    }
    fs.writeFileSync(scriptPath, '#!/bin/bash\nexit 42\n');
    fs.chmodSync(scriptPath, '755');

    const child = spawn('node', [CLI_PATH, scriptPath], {
      stdio: 'pipe'
    });

    let output = '';
    child.stderr.on('data', (data) => {
      output += data.toString();
    });

    child.on('close', (code) => {
      // Cleanup
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      if (code === 42 && output.includes('Exit code: 42')) {
        resolve();
      } else {
        reject(new Error(`Expected exit code 42, got ${code}`));
      }
    });

    child.on('error', (err) => {
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      reject(err);
    });
  });
}

async function testStderrCapture() {
  return new Promise((resolve, reject) => {
    // Create a temp script that outputs multiple lines to stderr
    const scriptPath = path.join(TMP_DIR, 'stderr.sh');
    if (!fs.existsSync(TMP_DIR)) {
      fs.mkdirSync(TMP_DIR, { recursive: true });
    }
    const script = `#!/bin/bash
for i in {1..15}; do
  echo "Error line $i" >&2
done
exit 1
`;
    fs.writeFileSync(scriptPath, script);
    fs.chmodSync(scriptPath, '755');

    const child = spawn('node', [CLI_PATH, scriptPath], {
      stdio: 'pipe'
    });

    let output = '';
    child.stderr.on('data', (data) => {
      output += data.toString();
    });

    child.on('close', (code) => {
      // Cleanup
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      if (code !== 0 && output.includes('Last 10 lines')) {
        resolve();
      } else {
        reject(new Error(`Expected stderr capture message, got: ${output}`));
      }
    });

    child.on('error', (err) => {
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      reject(err);
    });
  });
}

// Run all tests
(async () => {
  log(colors.cyan, '\n🧪 Running babysit-cli tests...\n');

  const results = await Promise.all([
    runTest('Successful command notification', testSuccessfulCommand),
    runTest('Failing command notification', testFailingCommand),
    runTest('No command error handling', testNoCommand),
    runTest('Long-running command monitoring', testLongRunningCommand),
    runTest('Exit code capture', testExitCodeCapture),
    runTest('Stderr capture (last 10 lines)', testStderrCapture)
  ]);

  const passed = results.filter(r => r).length;
  const total = results.length;

  console.log('\n' + '═'.repeat(50));
  log(
    passed === total ? colors.green : colors.red,
    `📊 Results: ${passed}/${total} tests passed`
  );
  console.log('═'.repeat(50));

  // Cleanup tmp dir
  try {
    if (fs.existsSync(TMP_DIR)) {
      fs.rmSync(TMP_DIR, { recursive: true, force: true });
    }
  } catch(e) {}

  process.exit(passed === total ? 0 : 1);
})();
