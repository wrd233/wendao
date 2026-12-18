// Keep the original outcome, wallet, worn-item and same-foe assertions.
export function transform(source) {
  for (const id of ['combat','gear']) {
    const trigger = "io.at('[data-hub-entry="+id+"],[data-hub-entry=dock-"+id+"]').filter({visible:true}).first()";
    for (const act of ['use','io.use']) {
      source = source.replaceAll('await '+act+'('+trigger+');',
        "if(await "+trigger+".isVisible())await io.use("+trigger+");else {await io.use('[data-hub-entry=gates]');await io.use('[data-route="+id+"]');}");
    }
  }
  return source.replaceAll("const auto=at('[data-tower=auto]')",
    "if(await at('[data-tower=options]').isVisible())await use('[data-tower=options]');const auto=at('[data-tower=auto]')")
    .replace('await use(control);', `if(await control.isVisible())await use(control);
      else {await use('[data-hub-entry=gates]');await use('[data-route=combat]');}`);
}
