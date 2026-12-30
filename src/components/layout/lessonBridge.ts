// Only a mounted optional course listens. The command always runs once, even on refusal.
type Action = 'contract' | 'grow' | 'cave' | 'alchemy' | 'press' | 'breakthrough' | 'forge' | null;
type Witness = <T>(action: Action, id: string, perform: () => T) => T;
let listener: Witness | undefined;
export function listenForLesson(observe: Witness) {
  listener = observe;
  return () => {
    if (listener === observe) listener = undefined;
  };
}
export function witness<T>(action: Action, id: string, perform: () => T): T {
  return listener ? listener(action, id, perform) : perform();
}
export const witnessTrial = (id: string, success: boolean) => witness('forge', id, () => success);
