const{app,BrowserWindow,session,desktopCapturer,ipcMain}=require('electron');
const http=require('node:http');
const{spawn}=require('node:child_process');
const path=require('node:path');

let server;
let audioCaptureWebContents=null;
let applicationLoopback=null;
let processWindowList=null;
try{processWindowList=require('application-loopback');const executablesRoot=app.isPackaged?path.join(process.resourcesPath,'app.asar.unpacked','node_modules','application-loopback','bin'):path.join(__dirname,'node_modules','application-loopback','bin');processWindowList.setExecutablesRoot(executablesRoot)}catch{}
try{const{LoopbackCapture}=require('loopback-capture');applicationLoopback=new LoopbackCapture()}catch{}

function waitForServer(){return new Promise(resolve=>{const check=()=>{const req=http.get('http://localhost:5173',()=>resolve());req.on('error',()=>setTimeout(check,150));req.setTimeout(500,()=>{req.destroy();setTimeout(check,150)})};check()})}
function createWindow(){const win=new BrowserWindow({width:1280,height:850,minWidth:980,minHeight:680,backgroundColor:'#100f14',title:'ScreenShare-P2P',webPreferences:{contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}});win.on('enter-full-screen',()=>win.webContents.send('screen-share:fullscreen-changed',true));win.on('leave-full-screen',()=>win.webContents.send('screen-share:fullscreen-changed',false));win.maximize();if(app.isPackaged)win.loadFile(path.join(__dirname,'dist','index.html'));else win.loadURL('http://localhost:5173');return win}
function stopApplicationAudio(){if(applicationLoopback){try{applicationLoopback.stop()}catch{}}audioCaptureWebContents=null}

ipcMain.handle('screen-share:get-sources',async()=>{const sources=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:480,height:270}});let windows=[];if(processWindowList){try{windows=await processWindowList.getActiveWindowProcessIds()}catch{}}const titleKey=value=>String(value||'').toLowerCase().replace(/\s+/g,' ').trim();const handleKeys=value=>{const text=String(value||''),keys=new Set([text]);const decimal=Number(text);if(Number.isFinite(decimal))keys.add(String(decimal));const hexadecimal=parseInt(text.replace(/^0x/i,''),16);if(Number.isFinite(hexadecimal))keys.add(String(hexadecimal));return keys};return sources.map(source=>{const parts=source.id.split(':');const hwnd=parts[0]==='window'?parts[1]:null;const keys=handleKeys(hwnd),sourceTitle=titleKey(source.name);const match=hwnd&&windows.find(item=>[...keys].includes(String(item.hwnd))||titleKey(item.title)===sourceTitle||titleKey(item.title).includes(sourceTitle)||sourceTitle.includes(titleKey(item.title)));return{id:source.id,name:source.name,type:source.id.startsWith('screen:')?'screen':'window',processId:match?.processId||null,thumbnail:source.thumbnail.toPNG().toString('base64')}})});
ipcMain.handle('screen-share:start-audio',async(event,{mode,processId})=>{if(!applicationLoopback||!processId)return false;stopApplicationAudio();try{audioCaptureWebContents=event.sender;const onData=chunk=>{if(audioCaptureWebContents&&!audioCaptureWebContents.isDestroyed())audioCaptureWebContents.send('screen-share:application-audio-chunk',Buffer.from(chunk))};if(mode==='exclude-system')applicationLoopback.startSystemAudio(onData,Number(processId));else applicationLoopback.start(Number(processId),onData);return true}catch{stopApplicationAudio();return false}});
ipcMain.handle('screen-share:stop-application-audio',()=>{stopApplicationAudio();return true});
ipcMain.handle('screen-share:set-fullscreen',(event,enabled)=>{const win=BrowserWindow.fromWebContents(event.sender);if(!win)return false;const fullscreen=Boolean(enabled);win.setFullScreen(fullscreen);return fullscreen});

app.whenReady().then(async()=>{session.defaultSession.setPermissionRequestHandler((webContents,permission,callback)=>callback(['media','display-capture'].includes(permission)));if(app.isPackaged){createWindow()}else{const node=process.env.npm_node_execpath||process.env.NODE||'node';server=spawn(node,[path.join(__dirname,'server.js')],{stdio:'inherit'});await waitForServer();createWindow()}app.on('activate',()=>BrowserWindow.getAllWindows().length===0&&createWindow())});
app.on('window-all-closed',()=>{stopApplicationAudio();if(server)server.kill();if(process.platform!=='darwin')app.quit()});
