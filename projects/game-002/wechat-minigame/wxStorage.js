import { SAVE_KEY } from './src/model.js';
export class WxStorage {
  constructor(host=globalThis.wx){this.host=host;this.lastError=null;}
  read(key=SAVE_KEY){
    try{const value=this.host.getStorageSync(key);this.lastError=null;return value||null;}
    catch(error){this.lastError=error;return null;}
  }
  write(value,key=SAVE_KEY){
    try{this.host.setStorageSync(key,value);this.lastError=null;return true;}
    catch(error){this.lastError=error;return false;}
  }
  writeAsync(value,key=SAVE_KEY){
    if(typeof this.host?.setStorage==='function'){
      try{
        this.host.setStorage({key,data:value,fail:error=>{this.lastError=error;}});
        this.lastError=null;return true;
      }catch(error){this.lastError=error;}
    }
    return this.write(value,key);
  }
}
