import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {buildSync,transformSync} from 'esbuild'
import type {Plugin} from 'vite'

function dock(){
  const file=(name:string)=>fileURLToPath(new URL('../src/dock/'+name,import.meta.url))
  const markup=readFileSync(file('view.html'),'utf8')
  const css=transformSync(readFileSync(file('dock.css'),'utf8'),{loader:'css',target:'es2022',minify:true}).code
  const js=buildSync({entryPoints:[file('init.ts')],bundle:true,write:false,format:'iife',minify:true,charset:'utf8',target:'es2022'}).outputFiles[0].text
  return {css,markup:markup+'\n<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>'}
}
// Keep the model and initial controls usable on the first HTML response, even
// over a slow connection. All learning content is rendered by the React app.
export function inlineDock():Plugin{
  return {
    name:'dockyard-first-view',
    transformIndexHtml:{order:'post',handler(html){
      const {css,markup}=dock()
      const fail=' onerror="document.documentElement.dataset.failed=1;window.dispatchEvent(new Event(\'dock-failed\'))"'
      return html.replace('</head>',()=>'<style>'+css+'</style>\n</head>')
        .replace('<div id="landing"></div>',()=>markup)
        .replace(/<script type="module" ([^>]+)>/g,(_,s:string)=>'<script type="module" '+s+fail+'>')
        .replace(/<link rel="stylesheet" ([^>]+)>/g,(_,s:string)=>'<link rel="stylesheet" '+s+' media="print" onload="this.media=\'all\'"'+fail+'>')
    }},
    handleHotUpdate({file,server}){
      if(!file.replaceAll('\\','/').includes('/src/dock/'))return
      server.ws.send({type:'full-reload'})
      return []
    }
  }
}
