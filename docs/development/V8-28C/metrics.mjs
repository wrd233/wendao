// Self-contained evaluator for Playwright. Only count text whose range intersects the
// visible portion of the pane, including clipping by local scrollers.
export function measure() {
  const rect = e => e.getBoundingClientRect()
  const dialogs = [...document.querySelectorAll('dialog[open]')]
  const root = dialogs.at(-1) || document.body
  const shown = e => {
    const r = rect(e)
    return e.checkVisibility({opacityProperty:true,visibilityProperty:true}) && r.width && r.height &&
      r.right>0 && r.left<innerWidth && r.bottom>0 && r.top<innerHeight
  }
  const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let chars = 0
  while(walker.nextNode()){
    const n = walker.currentNode, e=n.parentElement
    if(!n.textContent.trim()||!shown(e)||e.closest('svg,script,style,.sr-only,[aria-hidden=true]'))continue
    range.selectNodeContents(n)
    const r=rect(range)
    let top=0,bottom=innerHeight,left=0,right=innerWidth
    for(let a=e;a;a=a.parentElement){
      if(getComputedStyle(a).overflowY==='visible')continue
      const b=rect(a)
      top=Math.max(top,b.top); bottom=Math.min(bottom,b.bottom)
      left=Math.max(left,b.left); right=Math.min(right,b.right)
    }
    if(r.top<bottom&&r.bottom>top&&r.left<right&&r.right>left)chars+=n.textContent.replace(/\s/g,'').length
  }
  const elements=s=>[...root.querySelectorAll(s)].filter(shown)
  const controls=elements('button:enabled,summary,select:enabled')
  const hit=e=>{
    const r=rect(e)
    return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }
  const spot=elements('[data-coach]')[0]
  const target=spot&&elements(spot.dataset.selector)[0]
  const tip=spot?.querySelector('.sd-spot-tip')
  const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))
  return {chars,dialogs:dialogs.length,controls:controls.filter(hit).length,
    framed:elements('div,section,article,aside,nav,header,footer').filter(e=>{
      const r=rect(e),s=getComputedStyle(e)
      return r.width>=100&&r.height>=40&&parseFloat(s.borderTopWidth)>0&&parseFloat(s.borderLeftWidth)>0
    }).length,
    primary:controls.filter(e=>hit(e)&&e.matches('.ink-primary,.vt-enter,[data-pick=true],.hub-quest-slip,[data-inner-act=unseal]')).length,
    spot:spot?{name:spot.dataset.coach,hit:!!target&&hit(target),overlap:target&&tip?overlap(rect(tip),rect(target)):null}:null,
    focus:document.activeElement?.getAttribute('data-guide'),outer:[scrollX,scrollY]}
}
