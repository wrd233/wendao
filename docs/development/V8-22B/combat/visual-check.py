"""Real isolated Chromium rendering of the laboratory trace only; never a substitute for the product playtest."""
import argparse, json, os, pathlib, shutil
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument("directory",type=pathlib.Path)
ap.add_argument("--round",choices=["r1","r2"],default="r2")
args=ap.parse_args();root=args.directory.resolve();path=root/"回放.html";assert path.is_file()
target=root/("trajectory-"+args.round);target.mkdir(exist_ok=True)
rows=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROME") or shutil.which("chromium") or None,args=["--disable-dev-shm-usage"])
    try:
        for label,w,h,touch in [("desktop",1280,800,False),("phone",390,844,True)]:
            ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=touch,is_mobile=touch,
                                    device_scale_factor=2 if touch else 1,offline=True)
            page=ctx.new_page();errors=[];net=[]
            page.on("pageerror",lambda err:errors.append(str(err)))
            page.on("request",lambda r:net.append(r.url) if r.url.startswith(("http:","https:")) else None)
            page.goto(path.as_uri());page.get_by_role("heading",name="旧敌照影").wait_for()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            keys=["rapid","charged","timber","net"]+(["thread"] if args.round=="r2" else [])+["singleNine"]
            for key in keys:
                b=page.locator("#take-"+key);(b.tap() if touch else b.click())
                state=page.evaluate("window.audit.state()")
                assert state["key"]==key and state["events"]>0
                if key!="singleNine":
                    page.screenshot(path=str(target/f"{label}-{key}.png"))
            # Actual playback and pause exercise the trace consumer as rendered.
            btn=page.locator("#play");(btn.tap() if touch else btn.click())
            page.wait_for_timeout(135);(btn.tap() if touch else btn.click())
            after=page.evaluate("window.audit.state()")
            assert after["tick"]!=state["tick"]
            perf=[page.evaluate("mode=>window.audit.bench(mode)",mode) for mode in ["rich","eco","still"]]
            row={"view":label,"size":[w,h],"touch":touch,"chrome":browser.version,"modes":perf,"errors":errors,
                 "network":net,"actualClicksOrTaps":len(keys)+2,"shots":len(keys)-1,"surfaces":"isolated trace proof; not game UI"}
            assert not errors and not net
            rows.append(row);ctx.close()
    finally:browser.close()
(target/"run.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(rows,ensure_ascii=False))
