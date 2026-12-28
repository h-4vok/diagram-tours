#!/usr/bin/env node

import { runCli } from "../lib/cli.js";
import { formatCliError } from "../lib/report.js";

void runCli(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    process.stderr.write(`${formatCliError(error)}\n`);
    process.exitCode = 1;
  });
