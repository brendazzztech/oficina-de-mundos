const fs=require('fs'),dir='../outputs/oficina-v2/',read=f=>fs.readFileSync(dir+f,'utf8');
let css=read('estilo.css').replace(/url\((.*?)\)/g,(_,f)=>'url(data:font/woff2;base64,'+fs.readFileSync(dir+f).toString('base64')+')');
let html=read('index.html').replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>').replace(/<script src="(.*?)"><\/script>/g,(_,f)=>'<script>\n// '+f+'\n'+read(f)+'</script>');
fs.writeFileSync('../outputs/Oficina de Mundos V2.html',html.replace('</head>',()=>['space-grotesk','manrope'].map(f=>'<!-- '+read('fontes/'+f+'-LICENSE.txt').replaceAll('--','—')+' -->').join('\n')+'</head>'));
