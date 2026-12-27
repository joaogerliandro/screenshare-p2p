const {app,BrowserWindow,session,desktopCapturer,ipcMain} = require('electron');
const http = require('node:http');
const {spawn} = require('node:child_process');
const path=require('node:path');
let server;
function waitForServer(){return new Promise(resolve=>{const check=()=>{const req=http.get('http://localhost:5173',()=>resolve());req.on('error',()=>setTimeout(check,150));req.setTimeout(500,()=>{req.destroy();setTimeout(check,150)})};check()})}
function createWindow(){const win=new BrowserWindow({width:1280,height:850,minWidth:980,minHeight:680,backgroundColor:'#100f14',title:'ScreenShare-P2P',webPreferences:{contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}});win.maximize();if(app.isPackaged)win.loadFile(path.join(__dirname,'dist','index.html'));else win.loadURL('http://localhost:5173');}
ipcMain.handle('screen-share:get-sources',async()=>{const sources=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:480,height:270}});return sources.map(source=>({id:source.id,name:source.name,type:source.id.startsWith('screen:')?'screen':'window',thumbnail:source.thumbnail.toPNG().toString('base64')}))});
app.whenReady().then(async()=>{session.defaultSession.setPermissionRequestHandler((webContents,permission,callback)=>callback(['media','display-capture'].includes(permission)));if(app.isPackaged){createWindow()}else{const node=process.env.npm_node_execpath||process.env.NODE||'node';server=spawn(node,[path.join(__dirname,'server.js')],{stdio:'inherit'});await waitForServer();createWindow()}app.on('activate',()=>BrowserWindow.getAllWindows().length===0&&createWindow())});
app.on('window-all-closed',()=>{if(server)server.kill();if(process.platform!=='darwin')app.quit()});
