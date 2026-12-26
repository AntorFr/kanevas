// Preloaded into the server: 100 000 characters on stderr, the line naming the failure, the time of the exit, then exit 3.
process.stderr.write('DEBUT-4471\n' + 'x'.repeat(100000) + `\nFIN-4471 impossible de demarrer\nMARQUE-DEMARRAGE ${Date.now()}\n`);
process.exit(3);
