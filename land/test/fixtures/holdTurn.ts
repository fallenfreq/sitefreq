// For queue.test.ts: `node holdTurn.ts <folder> <name> <ms>` takes a turn, holds it, and leaves.
import { setTimeout as sleep } from 'node:timers/promises'
import { Queue } from '../../src/queue.ts'

const [folder, name, ms] = process.argv.slice(2)
if (!folder || !name || !ms) throw new Error('Usage: holdTurn.ts <folder> <name> <ms>')
const queue = new Queue(folder, name)
await queue.take()
console.log(`took ${name}`)
await sleep(Number(ms))
console.log(`left ${name}`)
queue.leave()
