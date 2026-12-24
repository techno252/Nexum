const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nexumDesktop", { connectLibrary: (token) => ipcRenderer.invoke("connect-library", token) });
