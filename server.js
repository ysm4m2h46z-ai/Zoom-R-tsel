'use strict';
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const { Server } = require('socket.io');
const app = express();
app.disable('x-powered-by');
app.use(express.static('public', { etag: true }));
app.get('/health', (_req,res)=>res.json({ok:true}));
const server = http.createServer(app);
const io = new Server(server, {maxHttpBufferSize: 3e6, transports:['websocket','polling']});
const rooms = new Map();
const MAX_PLAYERS=20, MAX_IMAGE=2_500_000;
const text=(v,n=60)=>typeof v==='string'?v.trim().slice(0,n):'';
const token=()=>crypto.randomBytes(24).toString('hex');
const uniquePin=()=>{for(let i=0;i<10000;i++){const pin=String(crypto.randomInt(0,10000)).padStart(4,'0');if(!rooms.has(pin))return pin;}return null};
function publicState(r){return {pin:r.pin,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,score:p.score,online:!!p.socketId})),turn:r.turn,image:r.image,zoom:r.zoom,chat:r.chat.slice(-100),round:r.round,hostOnline:!!r.hostSocketId,finished:r.finished};}
function broadcast(r){io.to(r.pin).emit('state',publicState(r));}
function emitNotice(r,msg){io.to(r.pin).emit('notice',msg);}
function advance(r){const ids=[...r.players.keys()];if(!ids.length)r.turn=null;else {const index=ids.indexOf(r.turn);r.turn=ids[(index+1+ids.length)%ids.length];}r.image=null;r.zoom=8;r.chat=[];r.round++;broadcast(r);}
function attach(s,r,role,id){if(s.data.pin&&s.data.pin!==r.pin)return false;s.join(r.pin);s.data={pin:r.pin,role,id};r.touched=Date.now();return true;}
function validSession(s){const r=rooms.get(s.data.pin);if(!r)return null;if(s.data.role==='host'&&r.hostSocketId===s.id)return r;if(s.data.role==='player'&&r.players.get(s.data.id)?.socketId===s.id)return r;return null;}
function reply(cb,value){if(typeof cb==='function')cb(value)}
io.on('connection',s=>{
 s.on('create',(_,cb)=>{if(s.data.pin)return reply(cb,{error:'Du bist bereits in einem Raum.'});const pin=uniquePin();if(!pin)return reply(cb,{error:'Keine Räume frei.'});const r={pin,hostToken:token(),hostSocketId:s.id,players:new Map(),turn:null,image:null,zoom:8,chat:[],round:1,finished:false,touched:Date.now()};rooms.set(pin,r);attach(s,r,'host','host');reply(cb,{ok:true,pin,role:'host',id:'host',token:r.hostToken});broadcast(r);});
 s.on('join',({pin,name}={},cb)=>{pin=text(pin,4);name=text(name,24);const r=rooms.get(pin);if(!/^\d{4}$/.test(pin)||!r)return reply(cb,{error:'Raum nicht gefunden.'});if(!name)return reply(cb,{error:'Bitte Namen eingeben.'});if(r.players.size>=MAX_PLAYERS)return reply(cb,{error:'Der Raum ist voll.'});if(s.data.pin)return reply(cb,{error:'Bereits in einem Raum.'});const id=crypto.randomUUID(),key=token();r.players.set(id,{id,name,score:0,key,socketId:s.id});if(!r.turn)r.turn=id;attach(s,r,'player',id);reply(cb,{ok:true,pin,role:'player',id,token:key});broadcast(r);});
 s.on('resume',({pin,id,key}={},cb)=>{const r=rooms.get(text(pin,4));if(!r||typeof key!=='string')return reply(cb,{error:'Raum nicht mehr vorhanden.'});if(id==='host'&&key===r.hostToken){if(r.hostSocketId&&r.hostSocketId!==s.id)io.sockets.sockets.get(r.hostSocketId)?.disconnect(true);r.hostSocketId=s.id;attach(s,r,'host','host');reply(cb,{ok:true,pin:r.pin,role:'host',id:'host',token:key});broadcast(r);return;}
 const p=r.players.get(id);if(!p||p.key!==key)return reply(cb,{error:'Sitzung abgelaufen.'});if(p.socketId&&p.socketId!==s.id)io.sockets.sockets.get(p.socketId)?.disconnect(true);p.socketId=s.id;attach(s,r,'player',id);reply(cb,{ok:true,pin:r.pin,role:'player',id,token:key});broadcast(r);});
 s.on('upload',(data,cb)=>{const r=validSession(s);if(!r||s.data.id!==r.turn||r.finished)return reply(cb,{error:'Nicht berechtigt.'});if(typeof data!=='string'||data.length>MAX_IMAGE||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data))return reply(cb,{error:'Bild ungültig oder zu groß. Bitte kleiner als 2 MB hochladen.'});r.image=data;r.zoom=8;r.chat=[];broadcast(r);reply(cb,{ok:true});});
 s.on('zoom',()=>{const r=validSession(s);if(!r||r.turn!==s.data.id||!r.image)return;r.zoom=Math.max(1,Math.round(r.zoom/1.5*100)/100);broadcast(r);});
 s.on('guess',(v)=>{const r=validSession(s);if(!r||r.finished||!r.image||s.data.role!=='player'||r.turn===s.data.id)return;const p=r.players.get(s.data.id);const msg=text(v,100);if(!msg)return;const now=Date.now();if(p.lastGuess&&now-p.lastGuess<600)return;p.lastGuess=now;r.chat.push({id:p.id,name:p.name,text:msg});if(r.chat.length>100)r.chat.shift();broadcast(r);});
 s.on('correct',(id)=>{const r=validSession(s);if(!r||s.data.id!==r.turn||!r.image||!r.players.has(id)||id===r.turn)return;const p=r.players.get(id);p.score++;emitNotice(r,`${p.name} hat richtig geraten! +1 Punkt`);advance(r);});
 s.on('skip',()=>{const r=validSession(s);if(!r||(s.data.role!=='host'&&s.data.id!==r.turn))return;emitNotice(r,'Runde übersprungen');advance(r);});
 s.on('finish',()=>{const r=validSession(s);if(!r||s.data.role!=='host')return;r.finished=!r.finished;broadcast(r);});
 s.on('disconnect',()=>{const r=rooms.get(s.data.pin);if(!r)return;if(s.data.role==='host'&&r.hostSocketId===s.id)r.hostSocketId=null;if(s.data.role==='player'){const p=r.players.get(s.data.id);if(p&&p.socketId===s.id)p.socketId=null;}r.touched=Date.now();broadcast(r);});
});
// In-memory rooms expire after 12 hours without any connected participant.
setInterval(()=>{const now=Date.now();for(const [pin,r] of rooms){if(!r.hostSocketId&&![...r.players.values()].some(p=>p.socketId)&&now-r.touched>12*3600e3)rooms.delete(pin)}},60_000).unref();
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Zoom-Rätsel läuft auf Port '+(process.env.PORT||3000)));
