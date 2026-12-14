const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url')
module.exports=async fn=>{
 const root=path.resolve(__dirname,'..')
 const b=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-background-networking','--no-first-run','--disable-sync','--disable-component-update']})
 try{console.log(b.version());await fn(b,pathToFileURL(path.join(root,'prototype/index.html')).href)}finally{await b.close()}
}
