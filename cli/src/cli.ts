import {stderr, stdout} from 'node:process'
import assert from 'node:assert'
import fs from 'node:fs/promises'
import {load} from 'js-yaml'

import {Config} from '@ra100-ecg/svg'

import {createPng, renderClip} from './svgToPng'
import {createSvgFile} from './saveSvgFile'

const importFile = (path: string): Promise<string> => fs.readFile(path, 'utf8')

const svg = async (config: Config, output: string) => {
  stdout.write('Assembling svg\n')
  await createSvgFile(config, output)
}

const png = async (config: Config, output: string) => {
  stdout.write('Assembling svg\n')
  const {filename, height} = await createSvgFile(config)

  stdout.write('Creating PNG\n')
  try {
    await createPng(filename, output)
    return {height}
  } finally {
    await fs.unlink(filename).catch((error) => stderr.write(`Error deleting file ${filename}: ${error}`))
  }
}

const render = async (config: Config, output: string, cpuLimit?: number) => {
  stdout.write('Rendering clip\n')
  await renderClip(config, output, cpuLimit)
}

const main = async () => {
  const [_node, _script, input, output, cpuLimit] = process.argv

  if (input === '--help' || input === '-h' || (input === 'help' && !output)) {
    stdout.write(`Usage: npm --workspace=cli start -- <input.yaml> <output> [cpuLimit]

  input.yaml  YAML credits configuration. Paths are relative to the cli directory.
  output      A .svg file, a .png file, or a directory for credits_00001.png,
              credits_00002.png, ... (frame speed is set by ppf in the YAML).
  cpuLimit    Number of workers for frame rendering. Defaults to the CPU count.

PNG output requires Inkscape. Frame rendering also uses dbus-run-session.
Use --help, -h or help to show this message.

Example: npm --workspace=cli start -- ../example.yaml ./credits.svg
`)
    return
  }

  assert(!!input, 'input file needs to be specified')
  assert(!!output, 'output file or folder needs to be specified')

  stdout.write(`Import config ${input}\n`)
  const yamlFile = await importFile(input)
  const config = load(yamlFile) as Config

  if (output.slice(-4) === '.png') {
    await png(config, output)
  } else if (output.slice(-4) === '.svg') {
    await svg(config, output)
  } else {
    await render(config, output, cpuLimit ? Number(cpuLimit) : undefined)
  }

  stdout.write('Done\n')
}

// eslint-disable-next-line unicorn/prefer-top-level-await
main().catch((error) => {
  stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`)
  process.exitCode = 1
})
