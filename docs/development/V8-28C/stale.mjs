// A storage event may already have opened the save conflict modal while
// the other tab closes. Never click through that modal to a hidden button.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const old=readFileSync('docs/development/V8-25C/forge.mjs','utf8');
const step='await writer.close();\n      await confirm();';
assert(old.includes(step));
const input=old.replace(step,`await writer.close();
      const blocked = p.locator('#save-pane-local [role=status]:has-text("另一页已更新存档")');
      try {
        p.setDefaultTimeout(5000);
        await confirm();
      } catch (error) {
        if(error.name!=='TimeoutError'||!await blocked.isVisible())throw error;
        log.push({interceptedByConflict:true});
      } finally { p.setDefaultTimeout(30000); }`);
const r=spawnSync(process.execPath,['--input-type=module','-',...process.argv.slice(2)],{input,stdio:['pipe','inherit','inherit'],env:process.env});
process.exitCode=r.status??1;
