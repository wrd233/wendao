import { SAVE_KEY } from '../saveKey'

export const bindingKey = 'wendao:cloud:seal:v1'
export const journalBackupKey = 'wendao:cloud:prior:v1'
export const txKey = 'wendao:cloud:recovery:v1'
export const restoreSlots = [
  SAVE_KEY + ':beforeReplace', SAVE_KEY + ':previous', 'wendao:meridian-book:v1',
  bindingKey, journalBackupKey,
]

// The writer lock is acquired before App imports this module. Restore old
// sidecars iff the main commit did not land; never roll back the main save.
export function recoverCloudRestore() {
  let pending
  try { pending = localStorage.getItem(txKey) } catch { return }
  if (!pending) return
  const prior: unknown = JSON.parse(pending)
  if (!Array.isArray(prior) || prior.length !== restoreSlots.length + 1 ||
      !prior.every(x => x === null || typeof x === 'string')) throw Error('请保留旧卷，稍后再入山。')
  if (prior[0] === localStorage.getItem(SAVE_KEY)) {
    restoreSlots.forEach((key, i) => {
      const value = prior[i + 1]
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    })
  }
  localStorage.removeItem(txKey)
}

recoverCloudRestore()
