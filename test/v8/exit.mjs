// Node writes its coverage on a normal exit only, while the test servers are stopped by a signal
process.prependListener('SIGTERM', () => process.exit(0))
