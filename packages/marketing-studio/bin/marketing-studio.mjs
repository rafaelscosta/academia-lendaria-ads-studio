#!/usr/bin/env node
import { runCli } from '../src/cli.mjs'

const result = await runCli(process.argv.slice(2))
if (result.output) process.stdout.write(`${result.output}\n`)
if (result.error) process.stderr.write(`${result.error}\n`)
process.exitCode = result.exitCode
