// HSK Sentinel — conversational interface (command loop).
// Commands: status | positions | pnl | why | set risk low|medium|high |
//           set size <pct> | pause | resume | help | exit
// The same agent state as src/agent.js; the web dashboard will expose the
// same commands as a chat UI.
import readline from 'node:readline'
import { ledger, tick, explainLast, setRiskProfile, setPaused } from './agent.js'

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })

console.log('HSK Sentinel — chat interface (paper mode). Type "help".')
rl.setPrompt('sentinel> ')
rl.prompt()

rl.on('line', async (line) => {
  const [cmd, ...args] = line.trim().split(/\s+/)
  switch (cmd) {
    case 'status': {
      const out = await tick()
      console.log(JSON.stringify(out.summary, null, 2))
      break
    }
    case 'positions':
      console.log(ledger.positions.length ? ledger.positions : 'No open positions.')
      break
    case 'pnl':
      console.log(JSON.stringify(ledger.summary(), null, 2))
      break
    case 'why': {
      console.log(JSON.stringify(explainLast(), null, 2))
      break
    }
    case 'set':
      if (args[0] === 'risk' && ['low', 'medium', 'high'].includes(args[1])) {
        setRiskProfile(args[1])
        console.log(`Risk profile set to ${args[1]}.`)
      } else {
        console.log('Usage: set risk low|medium|high')
      }
      break
    case 'pause':
      setPaused(true)
      console.log('Agent paused — no new trades.')
      break
    case 'resume':
      setPaused(false)
      console.log('Agent resumed.')
      break
    case 'help':
      console.log('status | positions | pnl | why | set risk low|medium|high | pause | resume | exit')
      break
    case 'exit':
      rl.close()
      process.exit(0)
      break
    default:
      console.log(`Unknown command: ${cmd}. Type "help".`)
  }
  rl.prompt()
})
