const { contextBridge, ipcRenderer: ipc } = require('electron');
const call = n => (...a) => ipc.invoke(n, ...a);
contextBridge.exposeInMainWorld('desk', { list: call('list'), put: call('put'), del: call('del'), addPic: call('addPic'), delPic: call('delPic'), saveFile: call('saveFile'), ask: call('ask'), settings: call('settings'), setKey: call('setKey'), setModel: call('setModel'), check: call('check'), install: call('install'), folder: call('folder'), on: f => ipc.on('tell', (_, x) => f(x)) });
