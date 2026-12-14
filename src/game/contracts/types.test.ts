import { expectTypeOf, it } from 'vitest'
import {
  classify, micros, ms, pieces, readProposal, version,
  type BatchId, type ItemId, type EventId, type OperationId, type WorldId, type PersonId,
  type Millis, type Pieces, type Micros, type Proposal, type Receipt, type Version,
} from './index'
import { claim, claimed, fieldRecords, swords } from './vectors'

// Checked by npm run typecheck; Vitest alone transpiles TypeScript without enforcing this proof.
it('keeps ID, unit and durability domains distinct at compile time', () => {
  expectTypeOf<WorldId>().not.toMatchTypeOf<PersonId>()
  expectTypeOf<PersonId>().not.toMatchTypeOf<ItemId>()
  expectTypeOf<ItemId>().not.toMatchTypeOf<BatchId>()
  expectTypeOf<OperationId>().not.toMatchTypeOf<EventId>()
  expectTypeOf<Millis>().not.toMatchTypeOf<Pieces>()
  expectTypeOf<Micros>().not.toMatchTypeOf<Pieces>()
  expectTypeOf<Version>().not.toMatchTypeOf<Millis>()
  expectTypeOf<Proposal>().not.toMatchTypeOf<Receipt>()
  expectTypeOf(ms(0n)).toEqualTypeOf<Millis>()
  expectTypeOf(pieces(1n)).toEqualTypeOf<Pieces>()
  expectTypeOf(micros(1n)).toEqualTypeOf<Micros>()
  expectTypeOf(version(1n)).toEqualTypeOf<Version>()

  function mustNotCompile() {
    // @ts-expect-error an event is not a new player operation
    classify(swords.loan, { ...claim, operation: 'event:首赏' }, true)
    // @ts-expect-error milliseconds cannot be spent as currency or items
    classify(swords.loan, { ...claim, input: { ...claim.input, quantity: ms(10n) } }, true)
    // @ts-expect-error even small JS numbers are not exact decimal boundary values
    pieces(1)
    const plan = readProposal({ ...claimed, kind: 'proposal' })
    // @ts-expect-error a plan cannot be used as evidence of a committed operation
    classify({ ...fieldRecords.normal, receipts: [plan] }, claim, true)
  }
  expectTypeOf(mustNotCompile).toBeFunction()
})
