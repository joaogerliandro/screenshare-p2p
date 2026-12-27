const {app,BrowserWindow,session,desktopCapturer} = require('electron');
const http = require('node:http');
const {spawn} = require('node:child_process');
const path=require('node:path');
let server;
function waitForServer(){return new Promise(resolve=>{const check=()=>{const req=http.get('http://localhost:5173',()=>resolve());req.on('error',()=>setTimeout(check,150));req.setTimeout(500,()=>{req.destroy();setTimeout(check,150)})};check()})}
function createWindow(){const win=new BrowserWindow({width:1280,height:850,minWidth:980,minHeight:680,backgroundColor:'#100f14',title:'ScreenShare-P2P',webPreferences:{contextIsolation:true,nodeIntegration:false}});win.maximize();win.loadURL('http://localhost:5173');}
app.whenReady().then(async()=>{session.defaultSession.setPermissionRequestHandler((webContents,permission,callback)=>callback(['media','display-capture'].includes(permission)));session.defaultSession.setDisplayMediaRequestHandler(async(request,callback)=>{const sources=await desktopCapturer.getSources({types:['screen','window']});callback({video:sources[0]})});const node=process.env.npm_node_execpath||process.env.NODE||'node';server=spawn(node,[path.join(__dirname,'server.js')],{stdio:'inherit'});await waitForServer();createWindow();app.on('activate',()=>BrowserWindow.getAllWindows().length===0&&createWindow())});
app.on('window-all-closed',()=>{if(server)server.kill();if(process.platform!=='darwin')app.quit()});
