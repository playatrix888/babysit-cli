#!/usr/bin/env node

const { spawn } = require('child_process');
const notifier = require('node-notifier');

/**
 * Capture last N lines from stderr
 */
function getLastErrorLines(stderr, count = 10) {
  const lines = stderr.trim().split('\n').filter(line => line.trim());
  if (lines.length === 0) return '';
  return lines.slice(-count).join('\n');
}

/**
 * Play a system notification sound
 */
function playNotificationSound(success) {
  const sound = success ? 'success' : 'error';
  notifier.notify({
    title: `Babysit: ${success ? 'Success' : 'Failure'}`,
    message: `Command ${success ? 'completed successfully' : 'failed'}`,
    sound: sound
  });
}

/**
 * Monitor a command and report results
 */
async function babysit(commandArgs) {
  if (commandArgs.length === 0) {
    console.error('Error: No command provided');
    console.error('Usage: babysit <command> [args...]');
    process.exit(1);
  }

  const [command, ...args] = commandArgs;
  console.log(`👶 Babysitting: ${command} ${args.join(' ')}`);
  console.log('---');

  let stderr = '';

  const child = spawn(command, args, {
    stdio: ['inherit', 'inherit', 'pipe'],
    shell: true
  });

  // Capture stderr AND forward to terminal
  child.stderr?.on('data', (data) => {
    stderr += data.toString();
    process.stderr.write(data);
  });

  return new Promise((resolve, reject) => {
    child.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Command succeeded!');
        playNotificationSound(true);
        resolve({ success: true, code });
      } else {
        const errorLines = getLastErrorLines(stderr, 10);
        console.error('❌ Command failed!');
        console.error(`Exit code: ${code}`);
        if (errorLines) {
          console.error('\nLast 10 lines of stderr:');
          console.error(errorLines);
        }
        playNotificationSound(false);
        notifier.notify({
          title: 'Babysit: Command Failed',
          message: `Exit code: ${code}`,
          sound: 'error'
        });
        reject({ success: false, code, stderr: errorLines });
      }
    });

    child.on('error', (error) => {
      console.error('❌ Failed to spawn command:', error.message);
      playNotificationSound(false);
      reject({ success: false, error: error.message });
    });
  });
}

// Main execution
(async () => {
  try {
    await babysit(process.argv.slice(2));
    process.exit(0);
  } catch (result) {
    // Already notified, just exit
    process.exit(result.code || 1);
  }
})();
