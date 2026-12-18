/** An explicit, typed copy-list: reboot boundaries never inherit newly added fields by accident.
 * Only copies the named public properties, in their original insertion order (including undefined). */
type Keys<S extends string> = S extends `${infer H} ${infer T}` ? H | Keys<T> : S;
export function retainFields<T extends object, const S extends string>(
  state: T, names: S & (Exclude<Keys<S>, keyof T> extends never ? unknown : never)
): Pick<T, Extract<Keys<S>, keyof T>> {
  const result = {} as Pick<T, Extract<Keys<S>, keyof T>>;
  for (const k of names.split(' ') as Extract<Keys<S>, keyof T>[]) result[k] = state[k];
  return result;
}
