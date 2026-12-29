// For queue.test.ts: `node holdTurn.ts <folder> <name> <ms>` joins, takes a turn, holds it, and
// leaves, saying each as it's done.
import { setTimeout as sleep } from 'node:timers/promises'
import { Queue } from '../../src/queue.ts'

const [folder, name, ms] = process.argv.slice(2)
if (!folder || !name || !ms) throw new Error('Usage: holdTurn.ts <folder> <name> <ms>')
const queue = new Queue(folder, name)
// Its ticket is there once this is called, before it's waited for.
const turn = queue.take()
console.log(`joined ${name}`)
await turn
console.log(`took ${name}`)
await sleep(Number(ms))
console.log(`left ${name}`)
queue.leave()
