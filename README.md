# babysit-cli

A Node.js CLI tool wrapper that monitors long-running commands and sends notifications on completion.

## Features

- ✅ Plays success sound/notification when commands complete successfully
- ❌ Captures last 10 lines of stderr on failure
- 📱 Desktop notifications on completion
- 🎯 Simple, intuitive interface

## Installation

```bash
npm install -g babysit-cli
```

Or for local development:

```bash
cd babysit-cli
npm link
```

## Usage

```bash
babysit <command> [args...]
```

### Examples

Monitor a long-running build:
```bash
babysit npm run build
```

Watch a deployment:
```bash
babysit kubectl apply -f deployment.yaml
```

Run tests with notification:
```bash
babysit npm test
```

Monitor a script:
```bash
babysit ./long-running-script.sh
```

## Behavior

### On Success
- Plays success sound
- Shows desktop notification
- Exits with code 0

### On Failure
- Plays error sound
- Shows desktop notification with exit code
- Displays last 10 lines of stderr
- Exits with the command's exit code

### No Command
If no command is provided, babysit will:
- Show error message
- Exit with code 1

## Requirements

- Node.js 14+
- Desktop notification support (OSX notification center, Linux libnotify, Windows 10+)

## Development

Run tests:
```bash
npm test
```

## License

MIT
