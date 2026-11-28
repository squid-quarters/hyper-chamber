import {execFileSync} from 'node:child_process';
import {basename} from 'node:path';

function identityMatches(expected, current) {
	return current?.started === expected.started;
}

export function recordDescendants(snapshot, owned) {
	const children = new Map();
	for (const process of snapshot.values()) {
		const peers = children.get(process.parent) ?? [];
		peers.push(process);
		children.set(process.parent, peers);
	}
	const parents = [...owned.values()].filter(entry =>
		identityMatches(entry, snapshot.get(entry.pid)),
	);
	for (const parent of parents) {
		for (const child of children.get(parent.pid) ?? []) {
			// Windows can keep a historical parent PID after that process exits.
			// The current holder of that PID cannot have an older child.
			if (!owned.has(child.pid) && child.started >= parent.started) {
				owned.set(child.pid, child);
				parents.push(child);
			}
		}
	}
}

export function livingIdentities(snapshot, owned) {
	return [...owned.values()].filter(entry => {
		const current = snapshot.get(entry.pid);
		return identityMatches(entry, current) && !current.zombie;
	});
}

function powershell(script) {
	return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
		encoding: 'utf8',
		timeout: 10000,
		windowsHide: true,
	});
}

function processTable() {
	if (process.platform === 'win32') {
		const script = `
$ErrorActionPreference = "Stop"
@(Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,Name |
  Where-Object { $_.CreationDate } |
  ForEach-Object {
    [PSCustomObject]@{
      pid = [int]$_.ProcessId
      parent = [int]$_.ParentProcessId
      name = $_.Name
      started = ([DateTimeOffset]($_.CreationDate)).ToUnixTimeMilliseconds()
    }
  }) | ConvertTo-Json -Compress
`;
		const result = JSON.parse(powershell(script));
		const rows = Array.isArray(result) ? result : [result];
		return new Map(rows.filter(row => row.pid > 0).map(row => [row.pid, row]));
	}
	const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,stat=,lstart='], {
		encoding: 'utf8',
		env: {...process.env, LC_ALL: 'C'},
		timeout: 10000,
	})
		.trim()
		.split('\n');
	return new Map(
		rows.map(row => {
			const match = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(row);
			if (!match) throw new Error('Could not read the process table.');
			const entry = {
				pid: Number(match[1]),
				parent: Number(match[2]),
				zombie: match[3].startsWith('Z'),
				started: Date.parse(match[4]),
			};
			if (!Number.isFinite(entry.started))
				throw new Error('Could not verify process creation time.');
			return [entry.pid, entry];
		}),
	);
}

function signalVerified(entry, signal) {
	if (process.platform === 'win32') {
		// Hold a handle to the instance before comparing its creation time.
		// Terminate that instance, even if its numeric PID is later recycled.
		powershell(`
$ErrorActionPreference = "Stop"
$instance = Get-Process -Id ${entry.pid} -ErrorAction SilentlyContinue
if ($null -ne $instance -and -not $instance.HasExited) {
  try {
    $null = $instance.SafeHandle
    if (([DateTimeOffset]($instance.StartTime)).ToUnixTimeMilliseconds() -eq ${entry.started}) {
      $instance.Kill()
    }
  } catch {
    if (-not $instance.HasExited) { throw }
  } finally {
    $instance.Dispose()
  }
}
`);
		return;
	}
	if (!identityMatches(entry, processTable().get(entry.pid))) return;
	try {
		process.kill(entry.pid, signal);
	} catch (error) {
		if (error.code !== 'ESRCH') throw error;
	}
}

export function trackOwnedProcess(child, launchedAt) {
	const owned = new Map();
	const minimumStart =
		process.platform === 'win32' ? launchedAt : Math.floor(launchedAt / 1000) * 1000;
	const childRunning = () => child.pid && child.exitCode === null && child.signalCode === null;
	function observe() {
		const snapshot = processTable();
		const root = snapshot.get(child.pid);
		const expectedExecutable =
			process.platform !== 'win32' ||
			root?.name?.toLowerCase() === basename(child.spawnfile).toLowerCase();
		if (
			childRunning() &&
			!child.killed &&
			!owned.has(child.pid) &&
			root?.parent === process.pid &&
			root.started >= minimumStart &&
			expectedExecutable
		) {
			owned.set(child.pid, root);
		}
		recordDescendants(snapshot, owned);
		return livingIdentities(snapshot, owned);
	}
	return {
		observe,
		pids: () => [...new Set([child.pid, ...owned.keys()].filter(Boolean))],
		running: () => observe().some(entry => entry.pid !== child.pid) || Boolean(childRunning()),
		signal(signal) {
			try {
				for (const entry of observe().reverse()) {
					if (entry.pid !== child.pid) signalVerified(entry, signal);
				}
			} finally {
				if (childRunning()) child.kill(signal);
			}
		},
	};
}
