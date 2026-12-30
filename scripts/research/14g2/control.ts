import { benchmark } from './measure'
import { paid, setup, start } from './lab'

const s = start()
benchmark('setup-pair', s, paid(s, 70), (a, b) => {
  const before = setup(a, 165)
  const after = setup(b, 165)
  return after.budget!.targetDps / before.budget!.targetDps - 1
})
