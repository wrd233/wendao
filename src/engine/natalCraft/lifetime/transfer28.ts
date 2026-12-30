/** Wallet values in very large imported/evolved worlds are finite doubles, not arbitrary precision.
 * A nominal grant/refund/debit is allowed only if represented with the quoted exact delta. */
export function exactTransfer28(balance:number,change:number) {
 if(!Number.isFinite(balance)||!Number.isFinite(change)||balance<0)return false
 const next=balance+change
 return Number.isFinite(next)&&next>=0&&next-balance===change
}
