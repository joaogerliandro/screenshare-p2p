const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('screenShare',{getSources:()=>ipcRenderer.invoke('screen-share:get-sources')});
